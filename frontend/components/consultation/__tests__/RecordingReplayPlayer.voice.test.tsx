import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import RecordingReplayPlayer from "../RecordingReplayPlayer";
import {
  getRecordingGaps,
  getReplayStatus,
  mintReplayAudioUrl,
  type ReplayStatusData,
} from "@/lib/api";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    getReplayStatus: vi.fn(),
    getRecordingGaps: vi.fn(),
    mintReplayAudioUrl: vi.fn(),
  };
});
vi.mock("@/lib/api/video-replay-otp", () => ({ getVideoReplayOtpState: vi.fn() }));

const mockedStatus = vi.mocked(getReplayStatus);
const mockedGaps = vi.mocked(getRecordingGaps);
const mockedMint = vi.mocked(mintReplayAudioUrl);
const META = { timestamp: "2026-12-06T00:00:00.000Z", requestId: "bvr17" };
const SESSION = "11111111-2222-3333-4444-555555555555";

function status(data: Partial<ReplayStatusData>) {
  mockedStatus.mockResolvedValue({
    success: true,
    data: { available: false, ...data } as ReplayStatusData,
    meta: META,
  });
}
const playable: Partial<ReplayStatusData> = {
  available: true,
  source: "consult_voice",
  voice: { durationSeconds: 120, hasGaps: false, gapSeconds: 0 },
  hasVideo: false,
  audioCompositions: [],
  videoCompositions: [],
};
function mintOk(url = "https://signed.example/one") {
  mockedMint.mockResolvedValue({
    success: true,
    data: { signedUrl: url, expiresAt: "2026-12-06T10:15:00.000Z", artifactRef: "idx-1" },
    meta: META,
  });
}
function mintFails(code: string, statusCode: number) {
  mockedMint.mockRejectedValue(
    Object.assign(new Error("refused"), { code, status: statusCode }),
  );
}

beforeEach(() => {
  mockedStatus.mockReset();
  mockedGaps.mockReset();
  mockedMint.mockReset();
  mockedGaps.mockResolvedValue({
    success: true,
    data: { schemaVersion: 1, gaps: [] },
    meta: META,
  });
  Object.defineProperty(window.HTMLMediaElement.prototype, "play", {
    configurable: true,
    writable: true,
    value: vi.fn().mockResolvedValue(undefined),
  });
});

describe("RecordingReplayPlayer · browser voice states (bvr-17)", () => {
  it("patient before the lock: plain line, no promise, no alert", async () => {
    status({ available: false, reason: "voice_choice_open", source: "consult_voice" });
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="patient" />);
    expect(await screen.findByText("Not available yet")).toBeInTheDocument();
    expect(screen.getByText(/within 24 hours/i)).toBeInTheDocument();
    expect(screen.getByText(/not guaranteed/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(/processing|being prepared/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /play/i })).not.toBeInTheDocument();
  });

  it("not kept: plain line for the patient and for the doctor", async () => {
    status({ available: false, reason: "voice_not_kept", source: "consult_voice" });
    const { unmount } = render(
      <RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="patient" />,
    );
    expect(await screen.findByText("No recording was kept")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    unmount();
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="doctor" />);
    expect(await screen.findByText("This recording was not kept")).toBeInTheDocument();
  });

  // bvr-16 fix 2: the doctor unticked keep before the lock.
  it("doctor, tick off before the lock: a plain line with the lock time, not 'not kept'", async () => {
    status({
      available: false,
      reason: "voice_keep_open",
      source: "consult_voice",
      keepLocksAt: "2026-12-07T09:30:00.000Z",
    });
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="doctor" />);
    expect(await screen.findByText(/^Not kept yet\. You can tick keep until .*7 Dec 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/was not kept/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /play/i })).not.toBeInTheDocument();
  });

  it("doctor, tick turned off after the status check: the play-time refusal shows the same line", async () => {
    status(playable);
    mockedMint.mockRejectedValue(
      Object.assign(new Error("refused"), {
        code: "voice_keep_open",
        status: 409,
        details: { locksAt: "2026-12-07T09:30:00.000Z" },
      }),
    );
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="doctor" />);
    fireEvent.click(await screen.findByRole("button", { name: "Play recording" }));
    expect(await screen.findByText(/^Not kept yet\. You can tick keep until/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("deleted: its own words", async () => {
    status({ available: false, reason: "voice_deleted", source: "consult_voice" });
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="patient" />);
    expect(await screen.findByText("This recording has been deleted")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("patient after 90 days: says access ended, with the date, and to ask the clinic", async () => {
    status({
      available: false,
      reason: "beyond_self_serve_window",
      source: "consult_voice",
      selfServeExpiresAt: "2026-09-01T00:00:00.000Z",
    });
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="patient" />);
    expect(await screen.findByText("Your access has ended")).toBeInTheDocument();
    expect(screen.getByText(/ended on/i)).toBeInTheDocument();
    expect(screen.getByText(/ask the clinic/i)).toBeInTheDocument();
  });

  it("does not list gaps when nothing can be played", async () => {
    status({ available: false, reason: "voice_choice_open", source: "consult_voice" });
    mockedGaps.mockResolvedValue({
      success: true,
      data: {
        schemaVersion: 1,
        gaps: [
          {
            wallStartedAt: "2026-12-06T10:00:00.000Z",
            wallEndedAt: "2026-12-06T10:01:00.000Z",
            durationMs: 60000,
            actorRole: "doctor",
            reasonCode: "patient_request",
            closedAs: "manual_resume",
            mediaOffsetMs: { audio: 30000, video: null },
          },
        ],
      },
      meta: META,
    });
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="patient" />);
    await screen.findByText("Not available yet");
    await waitFor(() => expect(mockedGaps).toHaveBeenCalled());
    expect(screen.queryByTestId("recording-replay-gaps")).not.toBeInTheDocument();
  });

  it("doctor plays a kept recording; sees the notice; no download anywhere", async () => {
    status(playable);
    mintOk();
    const { container } = render(
      <RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="doctor" />,
    );
    expect(await screen.findByTestId("replay-doctor-notice")).toHaveTextContent(
      "The patient is told when you play this recording.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Play recording" }));
    const audio = await waitFor(() => {
      const el = container.querySelector("audio");
      expect(el).not.toBeNull();
      return el as HTMLAudioElement;
    });
    expect(audio.getAttribute("controlslist")).toContain("nodownload");
    expect(audio).toHaveAttribute("aria-label");
    expect(screen.queryByRole("button", { name: /download/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /download/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/processing|being prepared/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/show video/i)).not.toBeInTheDocument();
  });

  it("patient sees the date their access ends, and no doctor notice", async () => {
    status({ ...playable, selfServeExpiresAt: "2027-03-01T00:00:00.000Z" });
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="patient" />);
    expect(await screen.findByText(/Available to you until/)).toBeInTheDocument();
    expect(screen.queryByTestId("replay-doctor-notice")).not.toBeInTheDocument();
  });

  it("lists paused stretches next to a playing recording", async () => {
    status(playable);
    mintOk();
    mockedGaps.mockResolvedValue({
      success: true,
      data: {
        schemaVersion: 1,
        gaps: [
          {
            wallStartedAt: "2026-12-06T10:00:00.000Z",
            wallEndedAt: "2026-12-06T10:01:00.000Z",
            durationMs: 60000,
            actorRole: "doctor",
            reasonCode: "patient_request",
            closedAs: "manual_resume",
            mediaOffsetMs: { audio: 30000, video: null },
          },
        ],
      },
      meta: META,
    });
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="doctor" />);
    fireEvent.click(await screen.findByRole("button", { name: "Play recording" }));
    expect(await screen.findByTestId("recording-replay-gaps")).toHaveTextContent("At 0:30");
  });

  it("a refusal at play time shows the same plain words, not an error", async () => {
    status(playable);
    mintFails("voice_deleted", 410);
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="patient" />);
    fireEvent.click(await screen.findByRole("button", { name: "Play recording" }));
    expect(await screen.findByText("This recording has been deleted")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("an old consult whose Twilio recording is gone shows a plain line, no error", async () => {
    status({ available: false, reason: "artifact_not_found", source: "twilio" });
    render(<RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="doctor" />);
    expect(await screen.findByText("No recording was made")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renews an expired link and carries on from the same place", async () => {
    status(playable);
    mintOk("https://signed.example/one");
    const { container } = render(
      <RecordingReplayPlayer sessionId={SESSION} token="t" callerRole="doctor" />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Play recording" }));
    const first = await waitFor(() => {
      const el = container.querySelector("audio");
      expect(el).not.toBeNull();
      return el as HTMLAudioElement;
    });
    Object.defineProperty(first, "currentTime", { configurable: true, writable: true, value: 95 });
    mintOk("https://signed.example/two");
    await act(async () => {
      fireEvent.error(first);
    });
    const second = await waitFor(() => {
      const el = container.querySelector("audio") as HTMLAudioElement | null;
      expect(el?.getAttribute("src")).toBe("https://signed.example/two");
      return el as HTMLAudioElement;
    });
    let seeked = 0;
    Object.defineProperty(second, "currentTime", {
      configurable: true,
      get: () => seeked,
      set: (v: number) => {
        seeked = v;
      },
    });
    fireEvent.loadedMetadata(second);
    expect(seeked).toBe(95);
    expect(mockedMint).toHaveBeenCalledTimes(2);
  });

  it("a new token while listening does not reset the player", async () => {
    status(playable);
    mintOk();
    const { container, rerender } = render(
      <RecordingReplayPlayer sessionId={SESSION} token="t1" callerRole="patient" />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Play recording" }));
    await waitFor(() => expect(container.querySelector("audio")).not.toBeNull());
    rerender(<RecordingReplayPlayer sessionId={SESSION} token="t2" callerRole="patient" />);
    expect(container.querySelector("audio")).not.toBeNull();
    expect(mockedStatus).toHaveBeenCalledTimes(1);
  });
});
