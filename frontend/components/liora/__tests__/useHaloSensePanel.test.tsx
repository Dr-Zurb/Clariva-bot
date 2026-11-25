import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useHaloSensePanel } from "@/components/liora/useHaloSensePanel";
import { HALO_SENSE_OPEN_KEY } from "@/lib/liora/open-state";

const { enabled } = vi.hoisted(() => ({ enabled: { current: true } }));

vi.mock("@/lib/liora/enabled", () => ({
  isHaloSenseEnabled: () => enabled.current,
}));

function Harness({ path, serverOn = true }: { path: string; serverOn?: boolean | null }) {
  const halo = useHaloSensePanel(path, serverOn);
  return (
    <div>
      <span data-testid="open">{String(halo.open)}</span>
      <span data-testid="offered">{String(halo.offered)}</span>
      <span data-testid="draft">{halo.draft}</span>
      <span data-testid="page">{halo.pageName}</span>
      <button
        type="button"
        onClick={(event) => halo.openPanel("fever for two days", event.currentTarget)}
      >
        Open
      </button>
    </div>
  );
}

describe("useHaloSensePanel", () => {
  beforeEach(() => {
    enabled.current = true;
    window.localStorage.clear();
  });

  it("stays closed when the switch is off", () => {
    enabled.current = false;
    render(<Harness path="/dashboard" />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByTestId("open")).toHaveTextContent("false");
    expect(screen.getByTestId("offered")).toHaveTextContent("false");
  });

  it("drops the text and closes when the doctor enters a one-patient page", () => {
    const { rerender } = render(<Harness path="/dashboard/social" />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByTestId("open")).toHaveTextContent("true");
    expect(screen.getByTestId("draft")).toHaveTextContent("fever for two days");

    rerender(<Harness path="/dashboard/patients-v2/patient-1" />);

    expect(screen.getByTestId("open")).toHaveTextContent("false");
    expect(screen.getByTestId("draft")).toHaveTextContent("");
    expect(window.localStorage.getItem(HALO_SENSE_OPEN_KEY)).toBe("false");
  });

  it("keeps an open panel while the server switch is still loading", () => {
    window.localStorage.setItem(HALO_SENSE_OPEN_KEY, "true");
    const { rerender } = render(<Harness path="/dashboard/social" serverOn={null} />);
    expect(screen.getByTestId("open")).toHaveTextContent("false");
    expect(window.localStorage.getItem(HALO_SENSE_OPEN_KEY)).toBe("true");

    rerender(<Harness path="/dashboard/social" serverOn={true} />);

    expect(screen.getByTestId("open")).toHaveTextContent("true");
    expect(window.localStorage.getItem(HALO_SENSE_OPEN_KEY)).toBe("true");
  });

  it("forgets the open panel when the server switch is off", () => {
    window.localStorage.setItem(HALO_SENSE_OPEN_KEY, "true");
    render(<Harness path="/dashboard/social" serverOn={false} />);
    expect(screen.getByTestId("open")).toHaveTextContent("false");
    expect(window.localStorage.getItem(HALO_SENSE_OPEN_KEY)).toBe("false");
  });

  it("keeps the page name current", () => {
    const { rerender } = render(<Harness path="/dashboard" />);
    expect(screen.getByTestId("page")).toHaveTextContent("Today");
    rerender(<Harness path="/dashboard/settings/practice-setup/booking-rules" />);
    expect(screen.getByTestId("page")).toHaveTextContent(
      "Practice setup → Booking rules",
    );
  });
});
