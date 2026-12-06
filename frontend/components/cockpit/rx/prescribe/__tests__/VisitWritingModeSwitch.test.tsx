/**
 * prescribe-pad · pad-05 — the `Rx pad | SOAP` switch and the mode it reads.
 * No patient data: the only values are the mode and a dummy appointment id.
 */

import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  VISIT_WRITING_MODE_SLIDE_MS,
  VisitWritingModeSwitch,
} from "@/components/cockpit/rx/prescribe/VisitWritingModeSwitch";
import {
  VISIT_WRITING_MODE_CACHE_KEY,
  useVisitWritingMode,
} from "@/lib/cockpit/useVisitWritingMode";
import { clearDoctorSettingsSharedCache } from "@/lib/api/doctor-settings-shared";

const api = vi.hoisted(() => ({
  getDoctorSettings: vi.fn(),
  patchDoctorSettings: vi.fn(),
}));
const telemetry = vi.hoisted(() => ({ trackVisitWritingModeSwitched: vi.fn() }));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, ...api };
});
vi.mock("@/lib/patient-profile/telemetry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/patient-profile/telemetry")>();
  return { ...actual, ...telemetry };
});

function settingsWith(mode?: "soap" | "prescribe") {
  return {
    success: true,
    data: { settings: mode ? { visit_writing_mode: mode } : {} },
    meta: { timestamp: "", requestId: "" },
  };
}

function Harness() {
  const m = useVisitWritingMode("test-token", "appt-dummy-1");
  if (!m.mode) return <div data-testid="mode-pending" />;
  return (
    <>
      <div data-testid="mode-now">{m.mode}</div>
      <VisitWritingModeSwitch
        mode={m.mode}
        onChange={m.setMode}
        saving={m.saving}
        saveFailed={m.saveFailed}
        onRetrySave={m.retrySave}
      />
    </>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  clearDoctorSettingsSharedCache();
  window.localStorage.clear();
});

describe("useVisitWritingMode", () => {
  it("draws neither mode until the account answers, then uses the account's mode", async () => {
    let resolve: (v: unknown) => void = () => {};
    api.getDoctorSettings.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => useVisitWritingMode("test-token", "appt-dummy-1"));
    expect(result.current.mode).toBeNull();
    await act(async () => resolve(settingsWith("prescribe")));
    expect(result.current.mode).toBe("prescribe");
    expect(window.localStorage.getItem(VISIT_WRITING_MODE_CACHE_KEY)).toBe("prescribe");
  });

  it("lands on the last mode chosen when the doctor switches back before the first switch has drawn", async () => {
    api.getDoctorSettings.mockResolvedValue(settingsWith("soap"));
    api.patchDoctorSettings.mockResolvedValue(settingsWith("soap"));
    const { result } = renderHook(() => useVisitWritingMode("test-token", "appt-dummy-1"));
    await waitFor(() => expect(result.current.mode).toBe("soap"));
    act(() => {
      // Both calls see the same render, as two quick clicks would.
      const { setMode } = result.current;
      setMode("prescribe");
      setMode("soap");
    });
    expect(result.current.mode).toBe("soap");
    expect(api.patchDoctorSettings).toHaveBeenLastCalledWith("test-token", {
      visit_writing_mode: "soap",
    });
  });

  it("is SOAP when the account has no mode yet", async () => {
    api.getDoctorSettings.mockResolvedValue(settingsWith());
    const { result } = renderHook(() => useVisitWritingMode("test-token", "appt-dummy-1"));
    await waitFor(() => expect(result.current.mode).toBe("soap"));
  });

  it("falls back to the last mode seen in this browser when the account cannot be read", async () => {
    window.localStorage.setItem(VISIT_WRITING_MODE_CACHE_KEY, "prescribe");
    api.getDoctorSettings.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useVisitWritingMode("test-token", "appt-dummy-1"));
    await waitFor(() => expect(result.current.mode).toBe("prescribe"));
  });

  it("falls back to SOAP when the account cannot be read and this browser has seen no mode", async () => {
    api.getDoctorSettings.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useVisitWritingMode("test-token", "appt-dummy-1"));
    await waitFor(() => expect(result.current.mode).toBe("soap"));
  });
});

describe("VisitWritingModeSwitch", () => {
  it("shows the current mode as a labelled two-option group", async () => {
    api.getDoctorSettings.mockResolvedValue(settingsWith("soap"));
    render(<Harness />);
    const group = await screen.findByRole("radiogroup", { name: "Write the visit as" });
    expect(group).toBeInTheDocument();
    // No "Layout" caption: it read as a second Layouts menu (owner, 6 Dec 2026).
    expect(screen.queryByText("Layout")).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "SOAP" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Rx pad" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    // Only the chosen option is in the Tab order.
    expect(screen.getByRole("radio", { name: "SOAP" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "Rx pad" })).toHaveAttribute("tabindex", "-1");
  });

  it("switches, saves the mode to the account and sends one event with ids and the mode only", async () => {
    api.getDoctorSettings.mockResolvedValue(settingsWith("soap"));
    api.patchDoctorSettings.mockResolvedValue(settingsWith("prescribe"));
    render(<Harness />);
    fireEvent.click(await screen.findByRole("radio", { name: "Rx pad" }));
    expect(screen.getByTestId("mode-now")).toHaveTextContent("prescribe");
    expect(api.patchDoctorSettings).toHaveBeenCalledWith("test-token", {
      visit_writing_mode: "prescribe",
    });
    expect(telemetry.trackVisitWritingModeSwitched).toHaveBeenCalledTimes(1);
    expect(telemetry.trackVisitWritingModeSwitched).toHaveBeenCalledWith({
      appointmentId: "appt-dummy-1",
      mode: "prescribe",
    });
    await waitFor(() =>
      expect(screen.queryByTestId("visit-writing-mode-save-failed")).not.toBeInTheDocument(),
    );
  });

  it("moves with the arrow keys", async () => {
    api.getDoctorSettings.mockResolvedValue(settingsWith("soap"));
    api.patchDoctorSettings.mockResolvedValue(settingsWith("prescribe"));
    render(<Harness />);
    fireEvent.keyDown(await screen.findByRole("radio", { name: "SOAP" }), { key: "ArrowLeft" });
    expect(screen.getByTestId("mode-now")).toHaveTextContent("prescribe");
    expect(screen.getByRole("radio", { name: "Rx pad" })).toHaveFocus();
  });

  it("keeps the chosen mode and says it was not saved when saving fails, and can retry", async () => {
    api.getDoctorSettings.mockResolvedValue(settingsWith("soap"));
    api.patchDoctorSettings.mockRejectedValueOnce(new Error("Request failed"));
    render(<Harness />);
    fireEvent.click(await screen.findByRole("radio", { name: "Rx pad" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Not saved to your account");
    expect(screen.getByTestId("mode-now")).toHaveTextContent("prescribe");

    api.patchDoctorSettings.mockResolvedValueOnce(settingsWith("prescribe"));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(api.patchDoctorSettings).toHaveBeenLastCalledWith("test-token", {
      visit_writing_mode: "prescribe",
    });
  });

  it("commits a field the doctor has not left yet before switching", async () => {
    api.getDoctorSettings.mockResolvedValue(settingsWith("soap"));
    api.patchDoctorSettings.mockResolvedValue(settingsWith("prescribe"));
    const onBlur = vi.fn();
    render(
      <>
        <input aria-label="Dummy field" onBlur={onBlur} />
        <Harness />
      </>,
    );
    const radio = await screen.findByRole("radio", { name: "SOAP" });
    screen.getByLabelText("Dummy field").focus();
    fireEvent.keyDown(radio, { key: "ArrowRight" });
    expect(onBlur).toHaveBeenCalled();
  });
});

describe("VisitWritingModeSwitch — the slide (motion allowed)", () => {
  beforeEach(() => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    // jsdom has no matchMedia of its own.
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("moves the highlight on the click and swaps the tabs once the pill has slid", async () => {
    api.getDoctorSettings.mockResolvedValue(settingsWith("soap"));
    api.patchDoctorSettings.mockResolvedValue(settingsWith("prescribe"));
    render(<Harness />);
    const rxPad = await screen.findByRole("radio", { name: "Rx pad" });
    vi.useFakeTimers();
    fireEvent.click(rxPad);
    expect(rxPad).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("visit-writing-mode-indicator")).toHaveClass("translate-x-0");
    expect(screen.getByTestId("mode-now")).toHaveTextContent("soap");
    expect(api.patchDoctorSettings).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(VISIT_WRITING_MODE_SLIDE_MS);
    });
    expect(screen.getByTestId("mode-now")).toHaveTextContent("prescribe");
    expect(api.patchDoctorSettings).toHaveBeenCalledTimes(1);
    expect(rxPad).toHaveAttribute("aria-checked", "true");
  });

  it("does nothing when the doctor clicks back before the slide ends", async () => {
    api.getDoctorSettings.mockResolvedValue(settingsWith("soap"));
    render(<Harness />);
    const rxPad = await screen.findByRole("radio", { name: "Rx pad" });
    vi.useFakeTimers();
    fireEvent.click(rxPad);
    fireEvent.click(screen.getByRole("radio", { name: "SOAP" }));
    act(() => {
      vi.advanceTimersByTime(VISIT_WRITING_MODE_SLIDE_MS * 2);
    });
    expect(screen.getByTestId("mode-now")).toHaveTextContent("soap");
    expect(screen.getByRole("radio", { name: "SOAP" })).toHaveAttribute("aria-checked", "true");
    expect(api.patchDoctorSettings).not.toHaveBeenCalled();
    expect(telemetry.trackVisitWritingModeSwitched).not.toHaveBeenCalled();
  });
});
