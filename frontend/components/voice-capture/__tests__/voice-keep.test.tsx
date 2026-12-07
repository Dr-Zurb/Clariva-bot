/**
 * bvr-13 §2, §3, §4.4 — the doctor's "keep the voice recording" tick in
 * the end-call box and on the ended consult, in each state. Dummy ids only.
 */

import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";

import EndCallConfirmModal from "@/components/consultation/EndCallConfirmModal";
import { endBoxKeepChoice, VOICE_KEEP_COPY, VoiceKeepPanel } from "../VoiceKeepChoice";
import { useVoiceKeepChoice } from "@/hooks/useVoiceKeepChoice";
import {
  VoiceCaptureApiError,
  type DoctorVoiceCaptureView,
  type VoiceKeepChoiceView,
} from "@/lib/voice-capture/client";
import { clearPendingKeeps, hasPendingKeep, sendKeepTick } from "@/lib/voice-capture/pending-keep";

const api = vi.hoisted(() => ({
  fetchDoctorVoiceCapture: vi.fn(),
  setVoiceKeepChoice: vi.fn(),
}));
vi.mock("@/lib/voice-capture/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/voice-capture/client")>();
  return { ...real, ...api };
});

const LOCK = "2026-12-07T10:20:00.000Z";

const choice = (patch: Partial<VoiceKeepChoiceView> = {}): VoiceKeepChoiceView => ({
  status: "open",
  keep: false,
  chosen: false,
  locksAt: LOCK,
  hasGaps: false,
  gapSeconds: 0,
  ...patch,
});

const view = (patch: Partial<DoctorVoiceCaptureView> = {}): DoctorVoiceCaptureView => ({
  recordingMode: "browser",
  answer: "yes",
  state: "awaiting_choice",
  recordedSeconds: 600,
  maxSeconds: 7200,
  saving: false,
  keepChoice: choice(),
  ...patch,
});

async function settle() {
  await act(async () => {
    for (let i = 0; i < 8; i += 1) await Promise.resolve();
  });
}

beforeEach(() => {
  clearPendingKeeps();
  api.fetchDoctorVoiceCapture.mockReset().mockResolvedValue(view());
  api.setVoiceKeepChoice
    .mockReset()
    .mockImplementation(async (_s: string, _t: string, keep: boolean) => choice({ keep, chosen: true }));
});

// ---------------------------------------------------------------------------
// The end-call box
// ---------------------------------------------------------------------------

describe("EndCallConfirmModal with the keep tick (§2.1, §2.3–2.5)", () => {
  function openBox(voiceKeep: VoiceKeepChoiceView | null) {
    const onConfirm = vi.fn();
    const utils = render(<EndCallConfirmModal isOpen onCancel={() => undefined} onConfirm={onConfirm} voiceKeep={voiceKeep} />);
    return { ...utils, onConfirm };
  }

  it("without a keep choice (patient side, or recording off) shows no voice part and passes no tick", () => {
    const { onConfirm } = openBox(null);
    expect(screen.queryByTestId("end-call-voice-keep")).toBeNull();
    expect(screen.queryByTestId("end-call-voice-keep-status")).toBeNull();
    fireEvent.click(screen.getByTestId("end-call-confirm-modal-confirm"));
    expect(onConfirm).toHaveBeenCalledWith({ keepVoice: false });
  });

  it("is unticked by default, says what happens, and confirming unticked passes no tick", () => {
    const { onConfirm } = openBox(choice({ locksAt: null }));
    const tick = screen.getByRole("checkbox", { name: VOICE_KEEP_COPY.tickLabel });
    expect(tick).not.toBeChecked();
    expect(screen.getByText(VOICE_KEEP_COPY.unticked)).toBeInTheDocument();
    expect(screen.getByText(VOICE_KEEP_COPY.cannotDelete)).toBeInTheDocument();
    expect(screen.getByText(VOICE_KEEP_COPY.changeForADay)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("end-call-confirm-modal-confirm"));
    expect(onConfirm).toHaveBeenCalledWith({ keepVoice: false });
  });

  it("ticked, it passes the tick; reopened, it starts unticked again", () => {
    const { onConfirm, rerender } = openBox(choice());
    fireEvent.click(screen.getByRole("checkbox", { name: VOICE_KEEP_COPY.tickLabel }));
    fireEvent.click(screen.getByTestId("end-call-confirm-modal-confirm"));
    expect(onConfirm).toHaveBeenLastCalledWith({ keepVoice: true });
    rerender(<EndCallConfirmModal isOpen={false} onCancel={() => undefined} onConfirm={onConfirm} voiceKeep={choice()} />);
    rerender(<EndCallConfirmModal isOpen onCancel={() => undefined} onConfirm={onConfirm} voiceKeep={choice()} />);
    expect(screen.getByRole("checkbox", { name: VOICE_KEEP_COPY.tickLabel })).not.toBeChecked();
  });

  it("can be ticked from the keyboard", () => {
    openBox(choice());
    const tick = screen.getByRole("checkbox", { name: VOICE_KEEP_COPY.tickLabel });
    tick.focus();
    expect(tick).toHaveFocus();
    fireEvent.click(tick); // Space on a focused native checkbox fires click.
    expect(tick).toBeChecked();
  });

  it("says when parts are missing", () => {
    openBox(choice({ hasGaps: true, gapSeconds: 180 }));
    expect(screen.getByText(/Parts of this consult are missing from the recording \(about 3 min\)/)).toBeInTheDocument();
  });

  it.each([
    ["nothing_captured", VOICE_KEEP_COPY.nothingCaptured],
    ["patient_said_no", VOICE_KEEP_COPY.patientSaidNo],
    ["patient_withdrew", VOICE_KEEP_COPY.patientWithdrew],
  ] as const)("when %s, says so and offers no tick", (status, text) => {
    const { onConfirm } = openBox(choice({ status }));
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByTestId("end-call-confirm-modal-confirm"));
    expect(onConfirm).toHaveBeenCalledWith({ keepVoice: false });
  });

  it("endBoxKeepChoice shows the choice whenever there is a capture record, in any mode", () => {
    expect(endBoxKeepChoice(null)).toBeNull();
    expect(endBoxKeepChoice(view({ keepChoice: null }))).toBeNull();
    expect(endBoxKeepChoice(view({ keepChoice: undefined }))).toBeNull();
    expect(endBoxKeepChoice(view())).toEqual(choice());
    expect(endBoxKeepChoice(view({ recordingMode: "off", answer: null, state: null }))).toEqual(choice());
  });
});

// ---------------------------------------------------------------------------
// The ended consult
// ---------------------------------------------------------------------------

describe("VoiceKeepPanel (§2.2, §3.1, §3.2)", () => {
  const panel = (c: VoiceKeepChoiceView | null, patch: Partial<Parameters<typeof VoiceKeepPanel>[0]> = {}) => {
    const onChange = vi.fn();
    render(
      <VoiceKeepPanel choice={c} loading={false} saving={false} error={null} onChange={onChange} onRetry={() => undefined} {...patch} />,
    );
    return onChange;
  };

  it("open: the tick with the time it can change until", () => {
    const onChange = panel(choice());
    expect(screen.getByText(/^You can change this until /)).toBeInTheDocument();
    const tick = screen.getByRole("checkbox", { name: VOICE_KEEP_COPY.tickLabel });
    expect(tick).not.toBeChecked();
    fireEvent.click(tick);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("open and ticked: says a kept recording cannot be deleted; unticking is offered", () => {
    const onChange = panel(choice({ keep: true, chosen: true }));
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(screen.getByText(VOICE_KEEP_COPY.cannotDelete)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it("while saving, the tick is disabled", () => {
    panel(choice(), { saving: true });
    expect(screen.getByRole("checkbox")).toBeDisabled();
  });

  it.each([
    ["kept", VOICE_KEEP_COPY.kept],
    ["not_kept", VOICE_KEEP_COPY.notKept],
    ["nothing_captured", VOICE_KEEP_COPY.nothingCaptured],
    ["patient_said_no", VOICE_KEEP_COPY.patientSaidNo],
    ["patient_withdrew", VOICE_KEEP_COPY.patientWithdrew],
    ["deleted_retention", VOICE_KEEP_COPY.deletedRetention],
    ["deleted_on_request", VOICE_KEEP_COPY.deletedOnRequest],
  ] as const)("%s: one line, no control", (status, text) => {
    panel(choice({ status }));
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("gaps are noted beside the tick", () => {
    panel(choice({ hasGaps: true, gapSeconds: 40 }));
    expect(screen.getByTestId("voice-keep-gaps")).toHaveTextContent("about 40 s");
  });

  it("a failed first read shows an error with a retry", () => {
    const onRetry = vi.fn();
    render(<VoiceKeepPanel choice={null} loading={false} saving={false} error="Could not load." onChange={vi.fn()} onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe("useVoiceKeepChoice", () => {
  it("is hidden when the consult has no capture record", async () => {
    api.fetchDoctorVoiceCapture.mockResolvedValue(view({ recordingMode: "browser", answer: null, state: null, keepChoice: null }));
    const none = renderHook(() => useVoiceKeepChoice({ sessionId: "sess-1", token: "tok" }));
    await settle();
    expect(none.result.current.visible).toBe(false);
  });

  it("shows and sets the choice with the mode off, so a rollback never hides it", async () => {
    api.fetchDoctorVoiceCapture.mockResolvedValue(view({ recordingMode: "off", answer: null, state: null }));
    const hook = renderHook(() => useVoiceKeepChoice({ sessionId: "sess-2", token: "tok" }));
    await settle();
    expect(hook.result.current.visible).toBe(true);
    expect(hook.result.current.choice?.status).toBe("open");
    act(() => hook.result.current.setKeep(true));
    await settle();
    expect(api.setVoiceKeepChoice).toHaveBeenCalledWith("sess-2", "tok", true);
    expect(hook.result.current.choice).toMatchObject({ keep: true, chosen: true });
  });

  it("sets the choice and shows the server's answer", async () => {
    const hook = renderHook(() => useVoiceKeepChoice({ sessionId: "sess-1", token: "tok" }));
    await settle();
    expect(hook.result.current.choice?.keep).toBe(false);
    act(() => hook.result.current.setKeep(true));
    await settle();
    expect(api.setVoiceKeepChoice).toHaveBeenCalledWith("sess-1", "tok", true);
    expect(hook.result.current.choice).toMatchObject({ keep: true, chosen: true });
  });

  it("a refusal after the lock says why and reloads the outcome", async () => {
    const hook = renderHook(() => useVoiceKeepChoice({ sessionId: "sess-1", token: "tok" }));
    await settle();
    api.setVoiceKeepChoice.mockRejectedValueOnce(new VoiceCaptureApiError(409, "VOICE_KEEP_LOCKED"));
    api.fetchDoctorVoiceCapture.mockResolvedValue(view({ state: "pending_deletion", keepChoice: choice({ status: "not_kept" }) }));
    act(() => hook.result.current.setKeep(true));
    await settle();
    expect(hook.result.current.error).toMatch(/24 hours to choose have passed/);
    expect(hook.result.current.choice?.status).toBe("not_kept");
  });

  it("§2.6: a tick held from the end box is sent again when the server shows no choice", async () => {
    api.setVoiceKeepChoice.mockRejectedValueOnce(new Error("offline"));
    await sendKeepTick("sess-1", "tok");
    expect(hasPendingKeep("sess-1")).toBe(true);
    const hook = renderHook(() => useVoiceKeepChoice({ sessionId: "sess-1", token: "tok" }));
    await settle();
    expect(api.setVoiceKeepChoice).toHaveBeenCalledTimes(2);
    expect(hook.result.current.choice).toMatchObject({ keep: true, chosen: true });
    expect(hasPendingKeep("sess-1")).toBe(false);
  });

  it("a held tick is not re-sent over a choice the doctor already made", async () => {
    api.setVoiceKeepChoice.mockRejectedValueOnce(new Error("offline"));
    await sendKeepTick("sess-1", "tok");
    api.fetchDoctorVoiceCapture.mockResolvedValue(view({ keepChoice: choice({ chosen: true, keep: false }) }));
    renderHook(() => useVoiceKeepChoice({ sessionId: "sess-1", token: "tok" }));
    await settle();
    expect(api.setVoiceKeepChoice).toHaveBeenCalledTimes(1);
  });

  it("unticking drops a held tick", async () => {
    api.setVoiceKeepChoice.mockRejectedValueOnce(new Error("offline"));
    await sendKeepTick("sess-1", "tok");
    api.fetchDoctorVoiceCapture.mockResolvedValue(view({ keepChoice: choice({ chosen: true, keep: true }) }));
    const hook = renderHook(() => useVoiceKeepChoice({ sessionId: "sess-1", token: "tok" }));
    await settle();
    act(() => hook.result.current.setKeep(false));
    await settle();
    expect(hasPendingKeep("sess-1")).toBe(false);
  });
});

describe("pending-keep", () => {
  it("a refusal the server will repeat clears the held tick; a network failure keeps it", async () => {
    api.setVoiceKeepChoice.mockRejectedValueOnce(new VoiceCaptureApiError(409, "VOICE_KEEP_NO_CONSENT"));
    await expect(sendKeepTick("sess-1", "tok")).resolves.toBeNull();
    expect(hasPendingKeep("sess-1")).toBe(false);
    api.setVoiceKeepChoice.mockRejectedValueOnce(new VoiceCaptureApiError(500, null));
    await sendKeepTick("sess-1", "tok");
    expect(hasPendingKeep("sess-1")).toBe(true);
  });
});
