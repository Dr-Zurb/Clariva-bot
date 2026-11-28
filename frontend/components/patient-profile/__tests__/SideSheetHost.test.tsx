/**
 * SideSheetHost — unit tests (Vitest + RTL).
 */

import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import SideSheetHost, { useSideSheet } from "@/components/patient-profile/SideSheetHost";

function Opener() {
  const { open, close, register } = useSideSheet();
  React.useEffect(() => {
    return register({
      id: "registered",
      title: "Registered",
      widthPct: 35,
      render: () => <p>Registered body</p>,
    });
  }, [register]);
  return (
    <div>
      <button type="button" onClick={() => open({ id: "a", title: "Sheet A", content: <p>Body A</p> })}>
        Open A
      </button>
      <button
        type="button"
        onClick={() =>
          open({ id: "b", title: "Sheet B", content: <p>Body B</p>, defaultWidth: 400 })
        }
      >
        Open B
      </button>
      <button type="button" onClick={() => open("registered")}>
        Open registered
      </button>
      <button type="button" onClick={() => close()}>
        Close
      </button>
    </div>
  );
}

describe("SideSheetHost", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "requestAnimationFrame",
      (cb: FrameRequestCallback) => {
        cb(0);
        return 0;
      },
    );
  });

  it("opens sheet, dismisses via backdrop and Esc", async () => {
    render(
      <SideSheetHost>
        <Opener />
      </SideSheetHost>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open A" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Sheet A")).toBeInTheDocument();
    expect(screen.getByText("Body A")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Close side sheet"));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Open A" }));
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("replaces the active sheet on second open", () => {
    render(
      <SideSheetHost>
        <Opener />
      </SideSheetHost>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open A" }));
    fireEvent.click(screen.getByRole("button", { name: "Open B" }));

    expect(screen.getByText("Sheet B")).toBeInTheDocument();
    expect(screen.queryByText("Body A")).not.toBeInTheDocument();
    expect(screen.getByText("Body B")).toBeInTheDocument();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("locks scroll and closes a default sheet from Esc and the backdrop", async () => {
    render(
      <SideSheetHost>
        <Opener />
      </SideSheetHost>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open A" }));
    expect(document.body.style.overflow).toBe("hidden");
    expect(screen.getByLabelText("Close side sheet")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps a beside sheet open for chart clicks and outside Esc", async () => {
    const onClosed = vi.fn();
    function Beside() {
      const { open } = useSideSheet();
      return (
        <div>
          <button type="button" onClick={() => open({ id: "halo", title: "Halo Sense", overlay: false, onClosed, content: <textarea aria-label="Message" /> })}>
            Open beside
          </button>
          <button type="button">Chart field</button>
        </div>
      );
    }
    render(
      <SideSheetHost>
        <Beside />
      </SideSheetHost>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open beside" }));
    expect(screen.getByRole("region", { name: "Halo Sense" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Close side sheet")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(screen.getByTestId("side-sheet-host")).toHaveAttribute("data-overlay", "false");

    fireEvent.click(screen.getByRole("button", { name: "Chart field" }));
    expect(screen.getByRole("region", { name: "Halo Sense" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("region", { name: "Halo Sense" })).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("region", { name: "Halo Sense" }), { key: "Escape" });
    expect(onClosed).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByRole("region", { name: "Halo Sense" })).not.toBeInTheDocument();
    });
  });

  it("opens a registered anchor by id", () => {
    render(
      <SideSheetHost>
        <Opener />
      </SideSheetHost>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open registered" }));
    expect(screen.getByText("Registered")).toBeInTheDocument();
    expect(screen.getByText("Registered body")).toBeInTheDocument();
  });
});
