/**
 * prescribe-pad · pad-05 — the top row and layout shortcuts in Prescribe mode.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import CockpitPalette from "../CockpitPalette";
import type { PaneDefinition } from "@/lib/patient-profile/v3/foundation";
import type { CockpitV3Layout } from "@/lib/patient-profile/v3/useCockpitV3Layout";
import type { CockpitLayoutSwitcher } from "@/lib/patient-profile/v3/useCockpitLayoutSwitcher";
import {
  PRESCRIBE_LAYOUTS,
  PRESCRIBE_MODE_TAB_ORDER,
} from "@/lib/patient-profile/v3/default-layouts";
import { useCockpitLayoutHotkeys } from "@/lib/patient-profile/v3/useCockpitLayoutHotkeys";

const presets = vi.hoisted(() => ({ enabledCalls: [] as boolean[] }));

vi.mock("@/lib/patient-profile/v3/useCockpitLayoutPresets", () => ({
  MAX_SAVED_LAYOUTS: 5,
  useCockpitLayoutPresets: (_token: string | undefined, enabled: boolean) => {
    presets.enabledCalls.push(enabled);
    return {
      presets: [],
      isLoading: false,
      canSaveMore: true,
      savePreset: vi.fn(),
      deletePresetById: vi.fn(),
      renamePresetById: vi.fn(),
      refetch: vi.fn(),
    };
  },
}));

function makePanes(): PaneDefinition[] {
  const titles: Record<string, string> = {
    body: "Consult",
    prescribe: "Rx pad",
    "halo-sense": "AxoAid",
  };
  return PRESCRIBE_MODE_TAB_ORDER.map((id) => ({
    id,
    title: titles[id] ?? id,
    render: () => null,
  }));
}

function makeLayout(): CockpitV3Layout {
  return {
    paneState: {
      body: { sizePct: 22, hidden: false },
      prescribe: { sizePct: 78, hidden: false },
      "halo-sense": { sizePct: 33, hidden: true },
    },
    addPane: vi.fn(() => ({ ok: true })),
    removePane: vi.fn(() => ({ ok: true })),
  } as unknown as CockpitV3Layout;
}

function makeSwitcher(applyDefaultLayout = vi.fn()): CockpitLayoutSwitcher {
  return {
    activeLayoutId: "prescribe-consult",
    activeSavedPresetId: null,
    applyDefaultLayout,
    applySavedLayout: vi.fn(),
  };
}

function openLayoutsMenu() {
  const trigger = screen.getByTestId("cockpit-v3-layouts-trigger");
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, bubbles: true, cancelable: true });
  fireEvent.click(trigger);
}

describe("CockpitPalette — Prescribe mode (pad-05)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    presets.enabledCalls = [];
  });

  it("offers Consult and Prescribe, with no S · O · A · P buttons, and the switch", () => {
    render(
      <CockpitPalette
        panes={makePanes()}
        layout={makeLayout()}
        layoutSwitcher={makeSwitcher()}
        token="test-token"
        modeSwitch={<div data-testid="mode-switch-slot" />}
      />,
    );
    const palette = screen.getByTestId("cockpit-v3-palette");
    expect(within(palette).getByTestId("mode-switch-slot")).toBeInTheDocument();
    expect(
      Array.from(palette.querySelectorAll("[data-palette-pane-id]")).map((el) =>
        el.getAttribute("data-palette-pane-id"),
      ),
    ).toEqual(["body", "prescribe"]);
    for (const glyph of ["subjective", "objective", "assessment", "plan"]) {
      expect(palette.querySelector(`[data-palette-pane-id="${glyph}"]`)).toBeNull();
    }
  });

  it("puts the switch after the describe bar, and the pane buttons, before Layouts", () => {
    render(
      <CockpitPalette
        panes={makePanes()}
        layout={makeLayout()}
        layoutSwitcher={makeSwitcher()}
        token="test-token"
        describeSlot={<div data-testid="describe-slot" />}
        modeSwitch={<div data-testid="mode-switch-slot" />}
      />,
    );
    const palette = screen.getByTestId("cockpit-v3-palette");
    const order = Array.from(
      palette.querySelectorAll(
        '[data-testid="mode-switch-slot"], [data-testid="describe-slot"], [data-palette-pane-id], [data-testid="cockpit-v3-layouts-trigger"]',
      ),
    ).map((el) => el.getAttribute("data-testid") ?? el.getAttribute("data-palette-pane-id"));
    expect(order).toEqual([
      "describe-slot",
      "body",
      "prescribe",
      "mode-switch-slot",
      "cockpit-v3-layouts-trigger",
    ]);
  });

  it("has no small AxoAid icon in either mode: AxoAid has its own named button", () => {
    render(
      <CockpitPalette panes={makePanes()} layout={makeLayout()} layoutSwitcher={makeSwitcher()} />,
    );
    expect(document.querySelector('[data-palette-pane-id="halo-sense"]')).toBeNull();
  });

  it("lists the two Prescribe layouts and no saved layouts", async () => {
    const applyDefaultLayout = vi.fn();
    render(
      <CockpitPalette
        panes={makePanes()}
        layout={makeLayout()}
        layoutSwitcher={makeSwitcher(applyDefaultLayout)}
        token="test-token"
      />,
    );
    openLayoutsMenu();
    const menu = await screen.findByTestId("cockpit-v3-layouts-menu");
    expect(within(menu).getByText("Consult + Rx pad")).toBeInTheDocument();
    expect(within(menu).getByText("Rx pad only")).toBeInTheDocument();
    expect(within(menu).queryByText("Call")).not.toBeInTheDocument();
    expect(within(menu).queryByText("My layouts")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cockpit-v3-save-layout")).not.toBeInTheDocument();
    expect(screen.queryByTestId("cockpit-v3-my-layouts-placeholder")).not.toBeInTheDocument();
    // Saved layouts are not even fetched in Prescribe mode.
    expect(presets.enabledCalls.every((enabled) => enabled === false)).toBe(true);

    fireEvent.click(screen.getByTestId("cockpit-v3-layout-prescribe-only"));
    expect(applyDefaultLayout).toHaveBeenCalledWith("prescribe-only");
  });
});

describe("layout shortcuts in Prescribe mode (pad-05 PT-8)", () => {
  function press(digit: string) {
    fireEvent.keyDown(document, { key: digit, ctrlKey: true, metaKey: true, shiftKey: true });
  }

  it("applies the two Prescribe layouts on the first two shortcuts; the other two do nothing", () => {
    const apply = vi.fn();
    renderHook(() => useCockpitLayoutHotkeys(true, apply, PRESCRIBE_LAYOUTS));
    // ctrl and meta both held so the combo matches on any platform check.
    press("1");
    press("2");
    press("3");
    press("4");
    expect(apply.mock.calls).toEqual([["prescribe-consult"], ["prescribe-only"]]);
  });
});
