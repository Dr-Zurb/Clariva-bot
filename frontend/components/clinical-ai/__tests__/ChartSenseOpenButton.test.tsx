/**
 * One AxoAid button on the visit: it opens AxoAid and closes it again.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ChartSenseOpenButton } from "../ChartSenseOpenButton";

const mocks = vi.hoisted(() => ({
  allowed: true,
  sheetOpen: false,
  requestOpen: vi.fn(),
  closeSheet: vi.fn(),
}));

vi.mock("@/lib/clinical-ai/enabled", () => ({ isClinicalAiEnabled: () => true }));
vi.mock("@/lib/cockpit/chart-change-store", () => ({
  requestOpenChartSense: mocks.requestOpen,
  useChartSenseTarget: () => ({ allowed: mocks.allowed, reason: "Agree first." }),
}));
vi.mock("@/components/patient-profile/SideSheetHost", () => ({
  useOptionalSideSheet: () => ({ isOpen: () => mocks.sheetOpen, close: mocks.closeSheet }),
}));

describe("ChartSenseOpenButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.allowed = true;
    mocks.sheetOpen = false;
  });

  it("opens AxoAid when it is closed", () => {
    render(<ChartSenseOpenButton />);
    const button = screen.getByRole("button", { name: "AxoAid" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    expect(mocks.requestOpen).toHaveBeenCalledTimes(1);
  });

  it("closes the pane when AxoAid is open as a pane", () => {
    const onClosePane = vi.fn();
    render(<ChartSenseOpenButton paneOpen onClosePane={onClosePane} />);
    const button = screen.getByRole("button", { name: "AxoAid" });
    expect(button).toHaveAttribute("aria-pressed", "true");
    // Tinted like a tab button that is on; plain when closed.
    expect(button).toHaveClass("bg-ai/15", "text-ai");
    fireEvent.click(button);
    expect(onClosePane).toHaveBeenCalledTimes(1);
    expect(mocks.requestOpen).not.toHaveBeenCalled();
  });

  it("closes the sheet when AxoAid is open as a sheet", () => {
    mocks.sheetOpen = true;
    render(<ChartSenseOpenButton />);
    fireEvent.click(screen.getByRole("button", { name: "AxoAid" }));
    expect(mocks.closeSheet).toHaveBeenCalledTimes(1);
    expect(mocks.requestOpen).not.toHaveBeenCalled();
  });

  it("is disabled with the reason when not allowed, but can still close an open pane", () => {
    mocks.allowed = false;
    const { rerender } = render(<ChartSenseOpenButton />);
    expect(screen.getByRole("button", { name: "Agree first." })).toBeDisabled();
    rerender(<ChartSenseOpenButton paneOpen />);
    expect(screen.getByRole("button", { name: "AxoAid" })).toBeEnabled();
  });
});
