/**
 * bvr-10 — consult voice recorder, with faked browser audio.
 */

import { createVoiceRecorder, type MediaRecorderLike } from "../recorder";
import { createMemoryPieceStore, pieceKey } from "../piece-store";
import { createMemoryTabLock } from "../tab-lock";
import type { VoiceMixer } from "../mixer";
import type { VoiceCaptureSupport } from "../support";
import type { VoicePiece, VoicePieceUploadResult, VoiceTrackInput } from "../types";

const SUPPORTED: VoiceCaptureSupport = {
  supported: true,
  reason: null,
  requestMimeType: "audio/webm;codecs=opus",
  bareMimeType: "audio/webm",
};

class FakeMediaRecorder implements MediaRecorderLike {
  state: "inactive" | "recording" | "paused" = "inactive";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onstop: (() => void) | null = null;
  timeslice: number | undefined;
  start(timeslice?: number) {
    this.timeslice = timeslice;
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
    // Real recorders deliver the last piece, then "stop".
    queueMicrotask(() => {
      this.ondataavailable?.({ data: new Blob(["last"]) });
      this.onstop?.();
    });
  }
  /** A piece is cut only while recording, as in the browser. */
  cut(text = "piece") {
    if (this.state !== "recording") return;
    this.ondataavailable?.({ data: new Blob([text]) });
  }
}

function fakeMixer() {
  const tracks = new Map<string, MediaStreamTrack>();
  const muted = new Set<string>();
  let closed = false;
  const mixer: VoiceMixer = {
    stream: {} as MediaStream,
    addTrack: ({ id, track }) => void tracks.set(id, track),
    removeTrack: (id) => void tracks.delete(id),
    setMuted: (id, m) => void (m ? muted.add(id) : muted.delete(id)),
    get size() {
      return tracks.size;
    },
    resume: async () => {},
    close: async () => {
      closed = true;
    },
  };
  return { mixer, tracks, muted, isClosed: () => closed };
}

const track = (id: string): VoiceTrackInput => ({
  id,
  track: { kind: "audio" } as MediaStreamTrack,
});

function setup(
  options: {
    uploader?: (p: VoicePiece) => Promise<VoicePieceUploadResult>;
    store?: ReturnType<typeof createMemoryPieceStore>;
    lock?: ReturnType<typeof createMemoryTabLock>;
    maxDurationMs?: number;
    support?: VoiceCaptureSupport;
    sessionId?: string;
    mediaRecorderFactory?: () => MediaRecorderLike;
  } = {},
) {
  const store = options.store ?? createMemoryPieceStore();
  const sent: VoicePiece[] = [];
  const uploader =
    options.uploader ??
    (async (p: VoicePiece) => {
      sent.push(p);
      return { outcome: "confirmed" } as const;
    });
  const mix = fakeMixer();
  const mr = new FakeMediaRecorder();
  const rec = createVoiceRecorder({
    sessionId: options.sessionId ?? "sess-1",
    uploader,
    store,
    acquireLock: options.lock ?? createMemoryTabLock(),
    support: options.support ?? SUPPORTED,
    mixerFactory: () => mix.mixer,
    mediaRecorderFactory: options.mediaRecorderFactory ?? (() => mr),
    maxDurationMs: options.maxDurationMs,
    retryDelaysMs: [1000],
  });
  return { rec, store, sent, mix, mr };
}

async function settle() {
  for (let i = 0; i < 10; i += 1) await vi.advanceTimersByTimeAsync(0);
}

describe("voice recorder (bvr-10)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T10:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reports not supported before trying to record (BR-13)", async () => {
    const lockCalls: string[] = [];
    const store = createMemoryPieceStore();
    const rec = createVoiceRecorder({
      sessionId: "s",
      uploader: async () => ({ outcome: "confirmed" }),
      store,
      support: { supported: false, reason: "browser_not_supported", requestMimeType: null, bareMimeType: null },
      acquireLock: async (n) => {
        lockCalls.push(n);
        return { release() {} };
      },
    });
    expect(rec.getState()).toMatchObject({ status: "not_supported", reason: "browser_not_supported" });
    await rec.start([track("mic")]);
    expect(rec.getState().status).toBe("not_supported");
    expect(lockCalls).toHaveLength(0);
  });

  it("records the voices given, cuts pieces, and clears the device once confirmed", async () => {
    const { rec, store, sent, mix, mr } = setup();
    await rec.start([track("mic"), track("patient")]);
    expect(rec.getState().status).toBe("recording");
    expect(mix.tracks.size).toBe(2);
    expect(mr.timeslice).toBe(5000);

    mr.cut("a");
    mr.cut("b");
    await settle();
    expect(sent.map((p) => p.seq)).toEqual([0, 1]);
    expect(sent[0].mimeType).toBe("audio/webm");
    expect(sent[0].key).toBe(pieceKey("sess-1", sent[0].stretch, 0));

    await rec.stop();
    expect(await rec.flush(1000)).toBe(0);
    expect(store.size).toBe(0);
    expect(rec.getState()).toMatchObject({ status: "stopped", reason: "stopped_by_caller", piecesWaiting: 0 });
    expect(mix.isClosed()).toBe(true);
  });

  it("adds, removes, and mutes voices while recording (§1.2, BC-12)", async () => {
    const { rec, mix } = setup();
    await rec.start([track("mic")]);
    rec.addTrack(track("guest"));
    rec.addTrack(track("patient"));
    expect([...mix.tracks.keys()].sort()).toEqual(["guest", "mic", "patient"]);
    rec.removeTrack("guest");
    expect([...mix.tracks.keys()].sort()).toEqual(["mic", "patient"]);
    rec.setMuted("mic", true);
    expect(mix.muted.has("mic")).toBe(true);
    rec.setMuted("mic", false);
    expect(mix.muted.has("mic")).toBe(false);
  });

  it("captures nothing while paused and leaves paused time out of the length", async () => {
    const { rec, sent, mr } = setup();
    await rec.start([track("mic")]);
    await vi.advanceTimersByTimeAsync(10_000);
    rec.pause();
    expect(rec.getState().status).toBe("paused");
    mr.cut("while paused");
    await vi.advanceTimersByTimeAsync(60_000);
    rec.resume();
    await vi.advanceTimersByTimeAsync(5_000);
    await rec.stop();
    await settle();
    expect(sent.map((p) => p.blob.size)).toEqual([4]); // only "last"
    expect(rec.getState().recordedMs).toBe(15_000);
  });

  it("stores the last piece before stop returns (§2.4)", async () => {
    const store = createMemoryPieceStore();
    const { rec } = setup({
      store,
      uploader: () => new Promise(() => void 0), // the server never answers
    });
    await rec.start([track("mic")]);
    await rec.stop();
    const left = await store.listForSession("sess-1");
    expect(left).toHaveLength(1);
    expect(left[0].blob.size).toBe(4); // "last"
  });

  it("keeps a piece on the device until the server confirms it, retrying failures (§3.2)", async () => {
    let attempts = 0;
    const store = createMemoryPieceStore();
    const { rec, mr } = setup({
      store,
      uploader: async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("offline");
        return { outcome: "confirmed" };
      },
    });
    await rec.start([track("mic")]);
    mr.cut("a");
    await settle();
    expect(attempts).toBe(1);
    expect(store.size).toBe(1);
    expect(rec.getState().piecesWaiting).toBe(1);

    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    expect(attempts).toBe(2);
    expect(store.size).toBe(1);

    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    expect(attempts).toBe(3);
    expect(store.size).toBe(0);
    expect(rec.getState().piecesWaiting).toBe(0);
  });

  it("stops when the server refuses a piece, and drops it", async () => {
    const store = createMemoryPieceStore();
    const { rec, mr } = setup({ store, uploader: async () => ({ outcome: "refused" }) });
    await rec.start([track("mic")]);
    mr.cut("a");
    await settle();
    expect(rec.getState()).toMatchObject({ status: "stopped", reason: "server_refused" });
    expect(store.size).toBe(0);
  });

  it("after a reload, sends what was left first and records a new stretch (BC-5)", async () => {
    const store = createMemoryPieceStore();
    const oldStretch = Date.now() - 60_000;
    for (const seq of [0, 1]) {
      await store.put({
        key: pieceKey("sess-1", oldStretch, seq),
        sessionId: "sess-1",
        stretch: oldStretch,
        seq,
        mimeType: "audio/webm",
        blob: new Blob(["old"]),
        cutAt: Date.now() - 30_000,
      });
    }
    // Another consult's piece is not touched by this consult's recorder.
    await store.put({
      key: pieceKey("other", oldStretch, 0),
      sessionId: "other",
      stretch: oldStretch,
      seq: 0,
      mimeType: "audio/webm",
      blob: new Blob(["x"]),
      cutAt: Date.now() - 30_000,
    });

    const { rec, sent, mr } = setup({ store });
    await settle();
    expect(sent.map((p) => [p.stretch, p.seq])).toEqual([
      [oldStretch, 0],
      [oldStretch, 1],
    ]);

    await rec.start([track("mic")]);
    mr.cut("new");
    await settle();
    expect(sent).toHaveLength(3);
    expect(sent[2].stretch).toBeGreaterThan(oldStretch);
    expect(sent[2].seq).toBe(0);
    expect(await store.listForSession("other")).toHaveLength(1);
  });

  it("drops very old leftovers instead of sending them (§3.5)", async () => {
    const store = createMemoryPieceStore();
    await store.put({
      key: pieceKey("sess-1", 1, 0),
      sessionId: "sess-1",
      stretch: 1,
      seq: 0,
      mimeType: "audio/webm",
      blob: new Blob(["stale"]),
      cutAt: Date.now() - 25 * 60 * 60 * 1000,
    });
    const { sent } = setup({ store });
    await settle();
    expect(sent).toHaveLength(0);
    expect(store.size).toBe(0);
  });

  it("stops at the maximum length and says why (BC-11)", async () => {
    const { rec } = setup({ maxDurationMs: 10_000 });
    await rec.start([track("mic")]);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(rec.getState().status).toBe("recording");
    await vi.advanceTimersByTimeAsync(1);
    await settle();
    expect(rec.getState()).toMatchObject({ status: "stopped", reason: "max_length" });
  });

  it("lets only one tab record a consult (BC-6)", async () => {
    const lock = createMemoryTabLock();
    const first = setup({ lock });
    const second = setup({ lock });
    await first.rec.start([track("mic")]);
    await second.rec.start([track("mic")]);
    expect(first.rec.getState().status).toBe("recording");
    expect(second.rec.getState()).toMatchObject({ status: "failed", reason: "another_tab" });

    await first.rec.stop();
    const third = setup({ lock });
    await third.rec.start([track("mic")]);
    expect(third.rec.getState().status).toBe("recording");
  });

  it("a different consult is not blocked by the lock", async () => {
    const lock = createMemoryTabLock();
    const a = setup({ lock, sessionId: "a" });
    const b = setup({ lock, sessionId: "b" });
    await a.rec.start([track("mic")]);
    await b.rec.start([track("mic")]);
    expect(b.rec.getState().status).toBe("recording");
  });

  it("ends in failed, never a throw, when the browser recorder breaks", async () => {
    const lock = createMemoryTabLock();
    const { rec } = setup({
      lock,
      mediaRecorderFactory: () => {
        throw new Error("boom");
      },
    });
    await expect(rec.start([track("mic")])).resolves.toBeUndefined();
    expect(rec.getState()).toMatchObject({ status: "failed", reason: "recorder_error" });
    await settle();
    // The lock was released, so a retry in this tab can take it.
    const again = setup({ lock });
    await again.rec.start([track("mic")]);
    expect(again.rec.getState().status).toBe("recording");
  });

  it("a recorder error mid-call ends in failed", async () => {
    const { rec, mr } = setup();
    await rec.start([track("mic")]);
    mr.onerror?.({});
    expect(rec.getState()).toMatchObject({ status: "failed", reason: "recorder_error" });
  });

  it("writes nothing to the console", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    const { rec, mr } = setup({ uploader: async () => Promise.reject(new Error("offline")) });
    await rec.start([track("mic")]);
    mr.cut("a");
    await settle();
    await rec.stop();
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });
});
