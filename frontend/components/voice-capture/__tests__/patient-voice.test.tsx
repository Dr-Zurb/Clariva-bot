/**
 * bvr-11 §2.2, §3.2–3.5, §3.7 — the patient's question and in-call mark.
 */

import { act, fireEvent, render, screen } from "@testing-library/react";

import { PatientVoiceMark } from "../PatientVoiceMark";
import { VoiceConsentQuestion } from "../VoiceConsentQuestion";
import type { PatientVoiceAnswerView } from "@/lib/voice-capture/client";
import { VOICE_NOTICE_VERSION, VOICE_QUESTION } from "@/lib/voice-capture/copy";
import { clearPendingVoiceAnswers, getPendingVoiceAnswer } from "@/lib/voice-capture/pending-answer";

const api = vi.hoisted(() => ({
  fetchPatientVoiceAnswer: vi.fn(),
  sendPatientVoiceAnswer: vi.fn(),
}));
vi.mock("@/lib/voice-capture/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/voice-capture/client")>();
  return { ...real, ...api };
});

const view = (patch: Partial<PatientVoiceAnswerView> = {}): PatientVoiceAnswerView => ({
  recordingMode: "browser",
  answer: null,
  canAnswer: true,
  noticeVersion: VOICE_NOTICE_VERSION,
  saving: false,
  ...patch,
});

async function settle() {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  });
}

beforeEach(() => {
  clearPendingVoiceAnswers();
  api.fetchPatientVoiceAnswer.mockReset().mockResolvedValue(view());
  api.sendPatientVoiceAnswer.mockReset().mockImplementation(async (_s: string, _t: string, i: { answer: string }) =>
    i.answer === "yes" ? "yes" : "no",
  );
});

describe("VoiceConsentQuestion", () => {
  it("shows nothing unless the mode is browser (§3.7)", async () => {
    api.fetchPatientVoiceAnswer.mockResolvedValue(view({ recordingMode: "off" }));
    const { container } = render(<VoiceConsentQuestion sessionId="sess-1" consultToken="consult-token-123" />);
    await settle();
    expect(container).toBeEmptyDOMElement();
    const lobby = render(<VoiceConsentQuestion sessionId={null} consultToken="consult-token-123" lobbyRecordingMode="twilio" />);
    expect(lobby.container).toBeEmptyDOMElement();
  });

  it("asks with two equal buttons, in English or Hindi (§3.2, §3.3)", async () => {
    render(<VoiceConsentQuestion sessionId="sess-1" consultToken="consult-token-123" />);
    await settle();
    const yes = screen.getByRole("button", { name: VOICE_QUESTION.en.yes });
    const no = screen.getByRole("button", { name: VOICE_QUESTION.en.no });
    expect(yes.className).toBe(no.className);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "hi" } });
    expect(screen.getByText(VOICE_QUESTION.hi.title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: VOICE_QUESTION.hi.no })).toBeInTheDocument();
  });

  it("sends the answer with the notice version, language, and who answered", async () => {
    render(<VoiceConsentQuestion sessionId="sess-1" consultToken="consult-token-123" />);
    await settle();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: VOICE_QUESTION.en.no }));
    await settle();
    expect(api.sendPatientVoiceAnswer).toHaveBeenCalledWith("sess-1", "consult-token-123", {
      answer: "no",
      answeredBy: "guardian",
      noticeVersion: VOICE_NOTICE_VERSION,
      noticeLanguage: "en",
    });
    expect(screen.getByText(/Nothing from this consult will be saved/)).toBeInTheDocument();
  });

  it("in the waiting room, holds the answer, lets it change, and sends it once the session exists (§3.4)", async () => {
    const { rerender } = render(
      <VoiceConsentQuestion sessionId={null} consultToken="consult-token-123" lobbyRecordingMode="browser" />,
    );
    fireEvent.click(screen.getByRole("button", { name: VOICE_QUESTION.en.yes }));
    expect(api.sendPatientVoiceAnswer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Change answer" }));
    fireEvent.click(screen.getByRole("button", { name: VOICE_QUESTION.en.no }));
    expect(getPendingVoiceAnswer("consult-token-123")).toMatchObject({ answer: "no" });

    api.fetchPatientVoiceAnswer.mockResolvedValue(view({ answer: "no", canAnswer: false }));
    rerender(<VoiceConsentQuestion sessionId="sess-1" consultToken="consult-token-123" />);
    await settle();
    expect(api.sendPatientVoiceAnswer).toHaveBeenCalledTimes(1);
    expect(api.sendPatientVoiceAnswer).toHaveBeenCalledWith(
      "sess-1",
      "consult-token-123",
      expect.objectContaining({ answer: "no" }),
    );
    expect(getPendingVoiceAnswer("consult-token-123")).toBeNull();
  });
});

describe("PatientVoiceMark", () => {
  it("shows the server's truth: being saved, or not (§2.2)", async () => {
    api.fetchPatientVoiceAnswer.mockResolvedValue(view({ answer: "yes", saving: true }));
    render(<PatientVoiceMark sessionId="sess-1" consultToken="consult-token-123" pollMs={60_000} />);
    await settle();
    expect(screen.getByTestId("patient-voice-mark")).toHaveAttribute("data-saving", "true");
    expect(screen.getByText("Voice is being saved")).toBeInTheDocument();
  });

  it("a yes changes to no in one tap (§3.5, BR-3)", async () => {
    api.fetchPatientVoiceAnswer.mockResolvedValue(view({ answer: "yes", saving: true }));
    render(<PatientVoiceMark sessionId="sess-1" consultToken="consult-token-123" pollMs={60_000} />);
    await settle();
    api.fetchPatientVoiceAnswer.mockResolvedValue(view({ answer: "withdrawn", canAnswer: false, saving: false }));
    fireEvent.click(screen.getByRole("button", { name: "Stop saving my voice" }));
    await settle();
    expect(api.sendPatientVoiceAnswer).toHaveBeenCalledWith(
      "sess-1",
      "consult-token-123",
      expect.objectContaining({ answer: "no" }),
    );
    expect(screen.getByText("Voice is not being saved")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop saving my voice" })).toBeNull();
  });

  it("says paused during a pause, even before the server's flag catches up (bvr-12), and still offers the stop", async () => {
    api.fetchPatientVoiceAnswer.mockResolvedValue(view({ answer: "yes", saving: true }));
    render(<PatientVoiceMark sessionId="sess-1" consultToken="consult-token-123" paused pollMs={60_000} />);
    await settle();
    expect(screen.getByTestId("patient-voice-mark")).toHaveAttribute("data-saving", "false");
    expect(screen.getByText("Voice saving is paused")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stop saving my voice" })).toBeInTheDocument();
  });

  it("offers no stop button after a no", async () => {
    api.fetchPatientVoiceAnswer.mockResolvedValue(view({ answer: "no", canAnswer: false }));
    render(<PatientVoiceMark sessionId="sess-1" consultToken="consult-token-123" pollMs={60_000} />);
    await settle();
    expect(screen.getByText("Voice is not being saved")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
