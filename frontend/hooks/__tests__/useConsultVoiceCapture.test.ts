/**
 * bvr-11 §1, §2.1 — the recorder beside the call room, doctor side only.
 * Faked Twilio room, faked browser audio, faked server.
 */

import { act, renderHook } from "@testing-library/react";
import type { Room } from "twilio-video";

import {
  deriveDoctorVoiceMark,
  useConsultVoiceCapture,
  type UseConsultVoiceCaptureArgs,
} from "../useConsultVoiceCapture";
import type { DoctorVoiceCaptureView } from "@/lib/voice-capture/client";
import { createMemoryPieceStore } from "@/lib/voice-capture/piece-store";
import type { MediaRecorderLike } from "@/lib/voice-capture/recorder";
import type { VoiceMixer } from "@/lib/voice-capture/mixer";
import { createMemoryTabLock } from "@/lib/voice-capture/tab-lock";
import type { VoiceRecorderState } from "@/lib/voice-capture/types";

const api = vi.hoisted(() => ({ fetchDoctorVoiceCapture: vi.fn() }));
vi.mock("@/lib/voice-capture/client", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/voice-capture/client")>();
  return { ...real, ...api };
});

// ── fakes ────────────────────────────────────────────────────────────────

class Emitter {
  private handlers = new Map<string, Set<(...a: unknown[]) => void>>();
  on(e: string, h: (...a: unknown[]) => void) {
    if (!this.handlers.has(e)) this.handlers.set(e, new Set());
    this.handlers.get(e)!.add(h);
    return this;
  }
  off(e: string, h: (...a: unknown[]) => void) {
    this.handlers.get(e)?.delete(h);
    return this;
  }
  emit(e: string, ...a: unknown[]) {
    this.handlers.get(e)?.forEach((h) => h(...a));
  }
  count(e: string) {
    return this.handlers.get(e)?.size ?? 0;
  }
}

const mst = (id: string) => ({ id, kind: "audio", readyState: "live" }) as unknown as MediaStreamTrack;

function fakeRoom() {
  const room = new Emitter() as Emitter & {
    localParticipant: Emitter & { audioTracks: Map<string, unknown> };
    participants: Map<string, { audioTracks: Map<string, unknown> }>;
  };
  room.localParticipant = Object.assign(new Emitter(), {
    audioTracks: new Map<string, unknown>([["mic", { track: { mediaStreamTrack: mst("doctor-mic") } }]]),
  });
  room.participants = new Map();
  const addRemote = (who: string, trackId: string) => {
    room.participants.set(who, {
      audioTracks: new Map([[trackId, { isSubscribed: true, track: { mediaStreamTrack: mst(trackId) } }]]),
    });
    room.emit("trackSubscribed");
  };
  return { room, addRemote, asRoom: room as unknown as Room };
}

class FakeMediaRecorder implements MediaRecorderLike {
  state: "inactive" | "recording" | "paused" = "inactive";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {
    this.state = "recording";
  }
  pause() {
    this.state = "paused";
  }
  resume() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    queueMicrotask(() => {
      this.ondataavailable?.({ data: new Blob(["last"]) });
      this.onstop?.();
    });
  }
}

function fakeMixer() {
  const tracks = new Map<string, MediaStreamTrack>();
  const mixer: VoiceMixer = {
    stream: {} as MediaStream,
    addTrack: ({ id, track }) => void tracks.set(id, track),
    removeTrack: (id) => void tracks.delete(id),
    setMuted: () => undefined,
    get size() {
      return tracks.size;
    },
    resume: async () => {},
    close: async () => {},
  };
  return { mixer, tracks };
}

const view = (patch: Partial<DoctorVoiceCaptureView> = {}): DoctorVoiceCaptureView => ({
  recordingMode: "browser",
  answer: "yes",
  state: "not_captured",
  recordedSeconds: 0,
  maxSeconds: 7200,
  saving: false,
  ...patch,
});

async function settle() {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
  });
}

function setup(initial: Partial<UseConsultVoiceCaptureArgs> = {}) {
  const { room, addRemote, asRoom } = fakeRoom();
  const mix = fakeMixer();
  const mr = new FakeMediaRecorder();
  const uploader = vi.fn(async () => ({ outcome: "confirmed" as const }));
  const overrides = {
    support: { supported: true, reason: null, requestMimeType: "audio/webm;codecs=opus", bareMimeType: "audio/webm" },
    store: createMemoryPieceStore(),
    acquireLock: createMemoryTabLock(),
    mixerFactory: () => mix.mixer,
    mediaRecorderFactory: () => mr,
  } as const;
  const props: UseConsultVoiceCaptureArgs = {
    enabled: true,
    sessionId: "sess-1",
    token: "doctor-jwt",
    room: asRoom,
    connected: true,
    pollMs: 60_000,
    resyncMs: 60_000,
    recorderOverrides: overrides,
    uploader,
    ...initial,
  };
  const hook = renderHook((p: UseConsultVoiceCaptureArgs) => useConsultVoiceCapture(p), { initialProps: props });
  return { hook, props, room, addRemote, mix, mr };
}

beforeEach(() => {
  api.fetchDoctorVoiceCapture.mockReset().mockResolvedValue(view());
});

// ── tests ────────────────────────────────────────────────────────────────

describe("useConsultVoiceCapture", () => {
  it("never records on the patient's side, and asks the server nothing (§1.2)", async () => {
    const t = setup({ enabled: false });
    await settle();
    expect(api.fetchDoctorVoiceCapture).not.toHaveBeenCalled();
    expect(t.hook.result.current.mark.kind).toBe("hidden");
    expect(t.mr.state).toBe("inactive");
  });

  it("records the doctor's mic and the patient when all four hold (§1.1, §1.3), with the API token (§1.7)", async () => {
    const t = setup();
    t.addRemote("patient", "patient-voice");
    await settle();
    expect(api.fetchDoctorVoiceCapture).toHaveBeenCalledWith("sess-1", "doctor-jwt");
    expect(t.hook.result.current.state.status).toBe("recording");
    expect(t.hook.result.current.mark.kind).toBe("saving");
    expect(Array.from(t.mix.tracks.keys()).sort()).toEqual(["doctor-mic", "patient-voice"]);
  });

  it("adds a voice that joins later and drops one that leaves (§1.3)", async () => {
    const t = setup();
    await settle();
    expect(Array.from(t.mix.tracks.keys())).toEqual(["doctor-mic"]);
    act(() => t.addRemote("guest", "guest-voice"));
    expect(t.mix.tracks.has("guest-voice")).toBe(true);
    act(() => {
      t.room.participants.delete("guest");
      t.room.emit("participantDisconnected");
    });
    expect(t.mix.tracks.has("guest-voice")).toBe(false);
  });

  it.each([
    ["no answer", null, "no_answer"],
    ["a no", "no", "declined"],
    ["a withdrawal", "withdrawn", "withdrawn"],
  ] as const)("does not record after %s, and says why (§2.1)", async (_l, answer, kind) => {
    api.fetchDoctorVoiceCapture.mockResolvedValue(view({ answer }));
    const t = setup();
    await settle();
    expect(t.mr.state).toBe("inactive");
    expect(t.hook.result.current.mark.kind).toBe(kind);
  });

  it("does nothing when the server is not in browser mode", async () => {
    api.fetchDoctorVoiceCapture.mockResolvedValue(view({ recordingMode: "off", answer: null }));
    const t = setup();
    await settle();
    expect(t.mr.state).toBe("inactive");
    expect(t.hook.result.current.mark.kind).toBe("hidden");
  });

  it("waits until the call is connected", async () => {
    const t = setup({ connected: false });
    await settle();
    expect(t.mr.state).toBe("inactive");
    t.hook.rerender({ ...t.props, connected: true });
    await settle();
    expect(t.hook.result.current.state.status).toBe("recording");
  });

  it("stops when the call ends, however it ends (§1.4)", async () => {
    const t = setup();
    await settle();
    t.hook.rerender({ ...t.props, connected: false, room: null });
    await settle();
    expect(t.hook.result.current.state.status).toBe("stopped");
    expect(t.hook.result.current.mark).toMatchObject({ kind: "not_saving", reason: "call_ended" });
    expect(t.room.count("trackSubscribed")).toBe(0);
  });

  it("stops when the patient changes to no mid-call (§3.5) and does not start again", async () => {
    const t = setup({ pollMs: 20 });
    await settle();
    expect(t.hook.result.current.state.status).toBe("recording");
    api.fetchDoctorVoiceCapture.mockResolvedValue(view({ answer: "withdrawn" }));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 40));
    });
    await settle();
    expect(t.hook.result.current.state.status).toBe("stopped");
    expect(t.hook.result.current.mark.kind).toBe("withdrawn");
  });

  it("a pause ends the run, and the resume starts a new run (bvr-12)", async () => {
    const t = setup();
    await settle();
    expect(t.hook.result.current.state.status).toBe("recording");
    t.hook.rerender({ ...t.props, paused: true });
    await settle();
    expect(t.hook.result.current.state.status).toBe("stopped");
    expect(t.hook.result.current.mark.kind).toBe("paused");
    t.hook.rerender({ ...t.props, paused: false });
    await settle();
    expect(t.hook.result.current.state.status).toBe("recording");
    expect(t.hook.result.current.mark.kind).toBe("saving");
  });

  it("does not start while paused, and starts on resume", async () => {
    const t = setup({ paused: true });
    await settle();
    expect(t.mr.state).toBe("inactive");
    expect(t.hook.result.current.mark.kind).toBe("paused");
    t.hook.rerender({ ...t.props, paused: false });
    await settle();
    expect(t.hook.result.current.state.status).toBe("recording");
  });

  it("a resume after the call ended does not start again", async () => {
    const t = setup();
    await settle();
    t.hook.rerender({ ...t.props, paused: true });
    await settle();
    t.hook.rerender({ ...t.props, paused: true, connected: false, room: null });
    await settle();
    t.hook.rerender({ ...t.props, paused: false, connected: false, room: null });
    await settle();
    expect(t.hook.result.current.state.status).toBe("stopped");
    expect(t.hook.result.current.mark).toMatchObject({ kind: "not_saving", reason: "call_ended" });
  });

  it("keeps the call going if the server cannot be reached (BR-13)", async () => {
    api.fetchDoctorVoiceCapture.mockRejectedValue(new Error("offline"));
    const t = setup();
    await settle();
    expect(t.mr.state).toBe("inactive");
    expect(t.hook.result.current.mark.kind).toBe("hidden");
  });
});

describe("deriveDoctorVoiceMark", () => {
  const state = (patch: Partial<VoiceRecorderState>): VoiceRecorderState => ({
    status: "recording",
    reason: null,
    recordedMs: 0,
    piecesWaiting: 0,
    ...patch,
  });
  const mark = (s: Partial<VoiceRecorderState>, refusedCode: string | null = null) =>
    deriveDoctorVoiceMark({ view: view(), viewLoaded: true, state: state(s), connected: true, refusedCode });

  it("tells the doctor every way voice is not being saved", () => {
    expect(mark({ status: "not_supported", reason: "browser_not_supported" }).kind).toBe("not_supported");
    expect(mark({ status: "failed", reason: "another_tab" })).toMatchObject({ kind: "not_saving", reason: "another_tab" });
    expect(mark({ status: "failed", reason: "audio_error" })).toMatchObject({ kind: "not_saving", reason: "failed" });
    expect(mark({ status: "stopped", reason: "max_length" })).toMatchObject({ kind: "not_saving", reason: "max_length" });
    expect(mark({ status: "stopped", reason: "server_refused" })).toMatchObject({ kind: "not_saving", reason: "server_refused" });
    expect(mark({ piecesWaiting: 3 })).toMatchObject({ kind: "not_saving", reason: "not_reaching_server" });
    expect(mark({ status: "paused" }).kind).toBe("paused");
    expect(mark({}, "VOICE_CAPTURE_WITHDRAWN").kind).toBe("withdrawn");
    expect(
      deriveDoctorVoiceMark({
        view: view(),
        viewLoaded: true,
        state: state({ status: "stopped", reason: "stopped_by_caller" }),
        connected: true,
        refusedCode: null,
        paused: true,
      }).kind,
    ).toBe("paused");
  });

  it("says nothing until the server has answered", () => {
    expect(
      deriveDoctorVoiceMark({ view: null, viewLoaded: false, state: state({}), connected: true, refusedCode: null }).kind,
    ).toBe("checking");
  });
});
