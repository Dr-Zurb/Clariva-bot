/**
 * Consult voice recorder (browser-recording bvr-10).
 *
 * Mixes the doctor's microphone with every remote voice, records about
 * 32 kbps audio, cuts a piece every few seconds, stores each piece on the
 * device, and hands it to the uploader passed in. A piece leaves the device
 * only when the server confirms it.
 *
 * Rules:
 *  - It never stops, slows, or errors the call. Every failure ends in the
 *    "failed" state; no public method throws.
 *  - It never touches the remote audio element or what anyone hears.
 *  - Only one tab records a consult (BC-6).
 *  - Nothing is captured while paused.
 *  - It stops itself at the maximum length (BC-11).
 *  - After a reload, pieces left for the consult are sent first and the new
 *    run is a new stretch (BC-5).
 *  - No audio and no identifiers go to the console.
 */

import {
  VOICE_CAPTURE_BITS_PER_SECOND,
  VOICE_CAPTURE_DEFAULT_MAX_MS,
  VOICE_CAPTURE_PIECE_MS,
  VOICE_CAPTURE_STALE_PIECE_MS,
} from "./config";
import { createVoiceMixer, type VoiceMixer } from "./mixer";
import { createPieceSender, type PieceSender } from "./piece-sender";
import { createIndexedDbPieceStore, pieceKey, type VoicePieceStore } from "./piece-store";
import { detectVoiceCaptureSupport, readSupportEnv, type VoiceCaptureSupport } from "./support";
import { acquireWebLock, lockNameFor, type TabLockAcquirer, type TabLockHandle } from "./tab-lock";
import type {
  VoicePieceUploader,
  VoiceRecorderReason,
  VoiceRecorderState,
  VoiceTrackInput,
} from "./types";

/** The parts of MediaRecorder the recorder uses. */
export interface MediaRecorderLike {
  readonly state: "inactive" | "recording" | "paused";
  ondataavailable: ((event: { data: Blob }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onstop: (() => void) | null;
  start(timesliceMs?: number): void;
  pause(): void;
  resume(): void;
  stop(): void;
}

export type MediaRecorderFactory = (
  stream: MediaStream,
  options: { mimeType: string; audioBitsPerSecond: number },
) => MediaRecorderLike;

const defaultMediaRecorderFactory: MediaRecorderFactory = (stream, options) => {
  try {
    return new MediaRecorder(stream, options) as unknown as MediaRecorderLike;
  } catch {
    // Some builds reject the bitrate hint; the format is what matters.
    return new MediaRecorder(stream, { mimeType: options.mimeType }) as unknown as MediaRecorderLike;
  }
};

export interface VoiceRecorderOptions {
  sessionId: string;
  uploader: VoicePieceUploader;
  /** Server's validated maximum (BC-11). Falls back to two hours. */
  maxDurationMs?: number;
  pieceMs?: number;
  bitsPerSecond?: number;
  /** Test seams. Defaults are the real browser. */
  store?: VoicePieceStore;
  acquireLock?: TabLockAcquirer;
  support?: VoiceCaptureSupport;
  mixerFactory?: () => VoiceMixer;
  mediaRecorderFactory?: MediaRecorderFactory;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  retryDelaysMs?: readonly number[];
}

export interface VoiceRecorder {
  getState(): VoiceRecorderState;
  subscribe(listener: (state: VoiceRecorderState) => void): () => void;
  /** Starts recording with the voices given. Resolves once recording or failed. */
  start(tracks: readonly VoiceTrackInput[]): Promise<void>;
  addTrack(input: VoiceTrackInput): void;
  removeTrack(id: string): void;
  /** Silences one voice in the recording only. The call is unchanged. */
  setMuted(id: string, muted: boolean): void;
  pause(): void;
  resume(): void;
  /** Cuts the last piece and stores it before resolving. Releases the tab lock. */
  stop(): Promise<void>;
  /** Waits up to `timeoutMs` for the server to confirm every piece. Returns how many are left. */
  flush(timeoutMs: number): Promise<number>;
  /** Stops if needed and stops sending. Pieces not yet confirmed stay on the device. */
  dispose(): Promise<void>;
}

export function createVoiceRecorder(opts: VoiceRecorderOptions): VoiceRecorder {
  const now = opts.now ?? (() => Date.now());
  const setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer =
    opts.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  const maxMs = opts.maxDurationMs && opts.maxDurationMs > 0 ? opts.maxDurationMs : VOICE_CAPTURE_DEFAULT_MAX_MS;
  const pieceMs = opts.pieceMs ?? VOICE_CAPTURE_PIECE_MS;
  const bits = opts.bitsPerSecond ?? VOICE_CAPTURE_BITS_PER_SECOND;
  const support = opts.support ?? detectVoiceCaptureSupport(readSupportEnv());

  const listeners = new Set<(s: VoiceRecorderState) => void>();
  let state: VoiceRecorderState = support.supported
    ? { status: "idle", reason: null, recordedMs: 0, piecesWaiting: 0 }
    : { status: "not_supported", reason: support.reason ?? "browser_not_supported", recordedMs: 0, piecesWaiting: 0 };

  function setState(patch: Partial<VoiceRecorderState>): void {
    state = { ...state, ...patch };
    listeners.forEach((l) => {
      try {
        l(state);
      } catch {
        /* a listener must not break the recorder */
      }
    });
  }

  // Nothing below runs on an unsupported browser.
  let store: VoicePieceStore | null = null;
  let sender: PieceSender | null = null;
  if (support.supported) {
    try {
      store = opts.store ?? createIndexedDbPieceStore();
    } catch {
      store = null;
    }
  }

  function getSender(): PieceSender | null {
    if (sender || !store) return sender;
    sender = createPieceSender({
      sessionId: opts.sessionId,
      store,
      uploader: opts.uploader,
      retryDelaysMs: opts.retryDelaysMs,
      setTimer,
      clearTimer,
      onWaitingChange: (n) => setState({ piecesWaiting: n }),
      onRefused: () => {
        if (state.status === "recording" || state.status === "paused") {
          void stopInternal("server_refused");
        }
      },
      onStorageError: () => fail("storage_error"),
    });
    return sender;
  }

  // On creation: drop very old leftovers, then send what this consult left
  // behind before a reload (BC-5, §3.5).
  if (store) {
    const s = store;
    void s
      .purgeOlderThan(now() - VOICE_CAPTURE_STALE_PIECE_MS)
      .catch(() => 0)
      .then(() => getSender()?.kick());
  }

  let mixer: VoiceMixer | null = null;
  let recorder: MediaRecorderLike | null = null;
  let lock: TabLockHandle | null = null;
  let stretch = 0;
  let seq = 0;
  let activeSince: number | null = null;
  let recordedBefore = 0;
  let capTimer: unknown = null;
  let writes: Promise<void> = Promise.resolve();
  let stopping: Promise<void> | null = null;

  function recordedNow(): number {
    return recordedBefore + (activeSince === null ? 0 : now() - activeSince);
  }

  function armCap(): void {
    disarmCap();
    const left = Math.max(0, maxMs - recordedNow());
    capTimer = setTimer(() => {
      capTimer = null;
      void stopInternal("max_length");
    }, left);
  }

  function disarmCap(): void {
    if (capTimer !== null) clearTimer(capTimer);
    capTimer = null;
  }

  async function teardown(): Promise<void> {
    disarmCap();
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onerror = null;
      recorder.onstop = null;
    }
    recorder = null;
    if (mixer) {
      const m = mixer;
      mixer = null;
      await m.close();
    }
    if (lock) {
      lock.release();
      lock = null;
    }
  }

  function fail(reason: VoiceRecorderReason): void {
    if (state.status === "failed" || state.status === "not_supported") return;
    const r = recorder;
    if (activeSince !== null) {
      recordedBefore = recordedNow();
      activeSince = null;
    }
    setState({ status: "failed", reason, recordedMs: recordedBefore });
    try {
      if (r && r.state !== "inactive") r.stop();
    } catch {
      /* ignore */
    }
    void teardown();
    getSender()?.kick();
  }

  function onPiece(blob: Blob): void {
    if (!store || !blob || blob.size === 0) return;
    const piece = {
      key: pieceKey(opts.sessionId, stretch, seq),
      sessionId: opts.sessionId,
      stretch,
      seq,
      mimeType: support.bareMimeType ?? "audio/webm",
      blob,
      cutAt: now(),
    };
    seq += 1;
    const s = store;
    writes = writes
      .then(() => s.put(piece))
      .then(() => {
        getSender()?.kick();
      })
      .catch(() => fail("storage_error"));
  }

  async function stopInternal(reason: VoiceRecorderReason): Promise<void> {
    if (stopping) return stopping;
    if (state.status !== "recording" && state.status !== "paused") return;
    stopping = (async () => {
      disarmCap();
      if (activeSince !== null) {
        recordedBefore = recordedNow();
        activeSince = null;
      }
      const r = recorder;
      if (r && r.state !== "inactive") {
        await new Promise<void>((resolve) => {
          const prev = r.onstop;
          r.onstop = () => {
            prev?.();
            resolve();
          };
          try {
            r.stop();
          } catch {
            resolve();
          }
        });
      }
      // The final piece arrives before "stop"; wait until it is stored.
      await writes;
      setState({ status: "stopped", reason, recordedMs: recordedBefore });
      await teardown();
      getSender()?.kick();
    })().finally(() => {
      stopping = null;
    });
    return stopping;
  }

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async start(tracks) {
      if (state.status !== "idle" && state.status !== "stopped") return;
      if (!support.supported || !store || !support.requestMimeType) {
        setState({ status: "not_supported", reason: support.reason ?? "browser_not_supported" });
        return;
      }
      if (state.status === "stopped" && state.reason !== "stopped_by_caller") return;

      try {
        lock = await (opts.acquireLock ?? acquireWebLock)(lockNameFor(opts.sessionId));
      } catch {
        lock = null;
      }
      if (!lock) {
        setState({ status: "failed", reason: "another_tab" });
        return;
      }

      try {
        mixer = (opts.mixerFactory ?? (() => createVoiceMixer()))();
        for (const t of tracks) mixer.addTrack(t);
        await mixer.resume();
      } catch {
        fail("audio_error");
        return;
      }

      try {
        recorder = (opts.mediaRecorderFactory ?? defaultMediaRecorderFactory)(mixer.stream, {
          mimeType: support.requestMimeType,
          audioBitsPerSecond: bits,
        });
      } catch {
        fail("recorder_error");
        return;
      }

      // A new run is a new stretch: epoch ms keeps stretches ordered across reloads.
      stretch = now();
      seq = 0;
      recorder.ondataavailable = (e) => onPiece(e.data);
      recorder.onerror = () => fail("recorder_error");
      recorder.onstop = null;

      try {
        recorder.start(pieceMs);
      } catch {
        fail("recorder_error");
        return;
      }
      activeSince = now();
      setState({ status: "recording", reason: null, recordedMs: recordedBefore });
      armCap();
    },

    addTrack(input) {
      try {
        mixer?.addTrack(input);
      } catch {
        /* a voice that cannot be mixed is skipped; the call goes on */
      }
    },

    removeTrack(id) {
      try {
        mixer?.removeTrack(id);
      } catch {
        /* ignore */
      }
    },

    setMuted(id, muted) {
      try {
        mixer?.setMuted(id, muted);
      } catch {
        /* ignore */
      }
    },

    pause() {
      if (state.status !== "recording" || !recorder) return;
      try {
        recorder.pause();
      } catch {
        fail("recorder_error");
        return;
      }
      recordedBefore = recordedNow();
      activeSince = null;
      disarmCap();
      setState({ status: "paused", recordedMs: recordedBefore });
    },

    resume() {
      if (state.status !== "paused" || !recorder) return;
      try {
        recorder.resume();
      } catch {
        fail("recorder_error");
        return;
      }
      activeSince = now();
      setState({ status: "recording" });
      armCap();
    },

    stop() {
      return stopInternal("stopped_by_caller");
    },

    async flush(timeoutMs) {
      await writes;
      const s = getSender();
      if (!s) return 0;
      return s.drain(timeoutMs);
    },

    async dispose() {
      await stopInternal("stopped_by_caller");
      sender?.dispose();
      sender = null;
      listeners.clear();
    },
  };
}
