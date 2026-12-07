/**
 * `<CockpitV3Shell>` — shell layout tests (cv3s-01 / cv3c-04).
 */

import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import fs from "node:fs";
import path from "node:path";

vi.mock("@/hooks/useMediaQuery", () => ({
  useMediaQuery: vi.fn(() => true),
}));

vi.mock("@/lib/patient-profile/v3/useCockpitLayoutPresets", () => ({
  MAX_SAVED_LAYOUTS: 5,
  useCockpitLayoutPresets: () => ({
    presets: [],
    isLoading: false,
    canSaveMore: true,
    savePreset: vi.fn(),
    deletePresetById: vi.fn(),
    renamePresetById: vi.fn(),
    refetch: vi.fn(),
  }),
}));

import { useMediaQuery } from "@/hooks/useMediaQuery";
import CockpitV3Shell from "../CockpitV3Shell";

function makePanes(ids: string[]) {
  return ids.map((id) => ({
    id,
    title: id,
    render: () => <div data-testid={`pane-body-${id}`}>{id}</div>,
  }));
}

describe("CockpitV3Shell", () => {
  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    localStorage.clear();
  });

  it("fades the canvas in once when the tab set is swapped in place, not on first draw (prescribe-pad)", () => {
    const animate = vi.fn();
    const proto = HTMLElement.prototype as unknown as { animate?: unknown };
    const hadAnimate = "animate" in proto;
    const originalAnimate = proto.animate;
    proto.animate = animate;
    try {
      const { rerender } = render(
        <CockpitV3Shell panes={makePanes(["a"])} storageKey="shell-swap-soap" />,
      );
      expect(animate).not.toHaveBeenCalled();
      rerender(<CockpitV3Shell panes={makePanes(["b"])} storageKey="shell-swap-rx-pad" />);
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate.mock.calls[0]?.[0]).toEqual([{ opacity: 0.55 }, { opacity: 1 }]);
      rerender(<CockpitV3Shell panes={makePanes(["b"])} storageKey="shell-swap-rx-pad" />);
      expect(animate).toHaveBeenCalledTimes(1);
    } finally {
      if (hadAnimate) proto.animate = originalAnimate;
      else delete proto.animate;
    }
  });

  it("desktop renders docks in order (safety → palette → canvas → action)", () => {
    render(
      <CockpitV3Shell
        panes={makePanes(["a"])}
        storageKey="shell-test"
        safetyDock={<div data-testid="dock-safety" />}
        actionDock={<div data-testid="dock-action" />}
      />,
    );

    expect(screen.getByTestId("p1-cockpit-v3-shell-desktop")).toBeInTheDocument();
    expect(screen.getByTestId("cockpit-v3-palette")).toBeInTheDocument();
    expect(screen.getByTestId("dock-safety")).toBeInTheDocument();
    expect(screen.getByTestId("dock-action")).toBeInTheDocument();

    const desktop = screen.getByTestId("p1-cockpit-v3-shell-desktop");
    const children = Array.from(desktop.children);
    expect(children[0]).toContainElement(screen.getByTestId("dock-safety"));
    expect(children[1]).toContainElement(screen.getByTestId("cockpit-v3-palette"));
    expect(desktop).toContainElement(screen.getByTestId("cockpit-v3-empty-state"));
    expect(desktop).toContainElement(screen.getByTestId("dock-action"));
    const safetyIdx = children.findIndex((el) =>
      el.contains(screen.getByTestId("dock-safety")),
    );
    const paletteIdx = children.findIndex((el) =>
      el.contains(screen.getByTestId("cockpit-v3-palette")),
    );
    const canvasIdx = children.findIndex((el) =>
      el.contains(screen.getByTestId("cockpit-v3-empty-state")),
    );
    const actionIdx = children.findIndex((el) =>
      el.contains(screen.getByTestId("dock-action")),
    );
    expect(safetyIdx).toBeLessThan(paletteIdx);
    expect(paletteIdx).toBeLessThan(canvasIdx);
    expect(canvasIdx).toBeLessThan(actionIdx);
  });

  it("mobile renders flat fallback with reachable docks (v3-DL-8 / P3-DL-6)", () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);

    render(
      <CockpitV3Shell
        panes={makePanes(["a"])}
        storageKey="shell-mobile-test"
        safetyDock={<div data-testid="dock-safety" />}
        actionDock={<div data-testid="dock-action" />}
      />,
    );

    expect(screen.getByTestId("p1-cockpit-v3-shell-mobile")).toBeInTheDocument();
    expect(screen.getByTestId("cockpit-v3-mobile-fallback")).toBeInTheDocument();
    expect(screen.getByTestId("cockpit-v3-empty-state")).toBeInTheDocument();
    expect(screen.getByTestId("dock-safety")).toBeInTheDocument();
    expect(screen.getByTestId("dock-action")).toBeInTheDocument();
    expect(screen.queryByTestId("cockpit-v3-palette")).not.toBeInTheDocument();
    expect(document.querySelector("[data-testid='p2-cockpit-v3-dnd-context']")).toBeNull();
  });

  it("desktop puts describeSlot on the palette; mobile keeps it in the safety dock", () => {
    const slot = <div data-testid="describe-slot">Describe</div>;
    const { rerender } = render(
      <CockpitV3Shell
        panes={makePanes(["a"])}
        storageKey="shell-describe-desktop"
        describeSlot={slot}
        safetyDock={<div data-testid="dock-safety" />}
      />,
    );
    expect(screen.getByTestId("cockpit-v3-palette")).toContainElement(
      screen.getByTestId("describe-slot"),
    );
    expect(screen.getByTestId("cockpit-v3-safety-dock")).not.toContainElement(
      screen.getByTestId("describe-slot"),
    );

    vi.mocked(useMediaQuery).mockReturnValue(false);
    rerender(
      <CockpitV3Shell
        panes={makePanes(["a"])}
        storageKey="shell-describe-mobile"
        describeSlot={slot}
        safetyDock={<div data-testid="dock-safety" />}
      />,
    );
    expect(screen.queryByTestId("cockpit-v3-palette")).not.toBeInTheDocument();
    expect(screen.getByTestId("cockpit-v3-mobile-safety-dock")).toContainElement(
      screen.getByTestId("describe-slot"),
    );
  });

  it("renders consultSurfaceHost as a child (portal host for Consult)", () => {
    render(
      <CockpitV3Shell
        panes={makePanes(["body"])}
        storageKey="shell-chrome-host"
        consultSurfaceHost={<div data-testid="consult-surface-host-prop" />}
      />,
    );
    expect(screen.getByTestId("consult-surface-host-prop")).toBeInTheDocument();
  });
});

describe("CockpitV3Shell forbidden imports (P0-DL-4)", () => {
  const v3Dir = path.resolve(__dirname, "..");

  const forbiddenImportPatterns = [
    /from\s+["']@\/components\/patient-profile\/Shell/,
    /from\s+["'][^"']*customize-mode-context/,
    /from\s+["'][^"']*CustomizeBar/,
    /from\s+["'][^"']*PaneDropOverlay/,
  ];

  for (const file of ["CockpitV3Shell.tsx"]) {
    const filePath = path.join(v3Dir, file);
    it(`${file} does not import forbidden modules`, () => {
      const source = fs.readFileSync(filePath, "utf8");
      for (const pattern of forbiddenImportPatterns) {
        expect(source).not.toMatch(pattern);
      }
    });
  }

  it("keeps consultSurfaceHost inside CallStageChromeProvider", () => {
    const source = fs.readFileSync(
      path.join(v3Dir, "CockpitV3Shell.tsx"),
      "utf8",
    );
    const providerOpen = source.indexOf("<CallStageChromeProvider");
    const host = source.indexOf("{consultSurfaceHost}");
    const providerClose = source.indexOf("</CallStageChromeProvider>");
    expect(providerOpen).toBeGreaterThan(-1);
    expect(host).toBeGreaterThan(providerOpen);
    expect(host).toBeLessThan(providerClose);
  });
});
