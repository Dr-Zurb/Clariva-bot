/**
 * Sends the pieces of one consult, oldest first, one at a time (bvr-10 §3).
 *
 * - A piece is deleted from the device only after the uploader answers
 *   "confirmed" or "refused".
 * - A thrown error keeps the piece and tries again after a growing delay.
 * - "refused" tells the owner, which stops the recorder (`server_refused`).
 * - It never throws. A storage error is reported through `onStorageError`.
 */

import { VOICE_CAPTURE_RETRY_DELAYS_MS } from "./config";
import type { VoicePieceStore } from "./piece-store";
import type { VoicePieceUploader } from "./types";

export interface PieceSenderOptions {
  sessionId: string;
  store: VoicePieceStore;
  uploader: VoicePieceUploader;
  onRefused: () => void;
  onStorageError: () => void;
  /** Called after each pass with the number of pieces still on the device. */
  onWaitingChange: (waiting: number) => void;
  retryDelaysMs?: readonly number[];
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export interface PieceSender {
  /** Starts a pass now if none is running. */
  kick(): void;
  /** Resolves when nothing is waiting, or after `timeoutMs`. Returns what is still waiting. */
  drain(timeoutMs: number): Promise<number>;
  dispose(): void;
}

export function createPieceSender(opts: PieceSenderOptions): PieceSender {
  const delays = opts.retryDelaysMs ?? VOICE_CAPTURE_RETRY_DELAYS_MS;
  const setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer =
    opts.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));

  let running: Promise<number> | null = null;
  let retryHandle: unknown = null;
  let failures = 0;
  let disposed = false;
  let waiting = 0;
  const drainWaiters = new Set<(n: number) => void>();

  function report(n: number): void {
    waiting = n;
    opts.onWaitingChange(n);
    if (n === 0) {
      Array.from(drainWaiters).forEach((done) => done(0));
      drainWaiters.clear();
    }
  }

  function scheduleRetry(): void {
    if (disposed || retryHandle !== null) return;
    const delay = delays[Math.min(failures - 1, delays.length - 1)] ?? 30_000;
    retryHandle = setTimer(() => {
      retryHandle = null;
      kick();
    }, delay);
  }

  async function pass(): Promise<number> {
    let pieces;
    try {
      pieces = await opts.store.listForSession(opts.sessionId);
    } catch {
      opts.onStorageError();
      return waiting;
    }
    let left = pieces.length;
    report(left);
    for (const piece of pieces) {
      if (disposed) return left;
      let result;
      try {
        result = await opts.uploader(piece);
      } catch {
        failures += 1;
        scheduleRetry();
        return left;
      }
      try {
        await opts.store.delete(piece.key);
      } catch {
        opts.onStorageError();
        return left;
      }
      failures = 0;
      left -= 1;
      report(left);
      if (result.outcome === "refused") {
        opts.onRefused();
      }
    }
    return left;
  }

  function kick(): void {
    if (disposed || running) return;
    running = pass().finally(() => {
      running = null;
    });
    void running.then(async () => {
      // A piece cut while the pass ran is picked up by a follow-up pass.
      if (disposed || retryHandle !== null) return;
      try {
        const still = await opts.store.listForSession(opts.sessionId);
        if (still.length > 0) kick();
        else report(0);
      } catch {
        opts.onStorageError();
      }
    });
  }

  return {
    kick,
    drain(timeoutMs) {
      kick();
      if (waiting === 0 && !running) return Promise.resolve(0);
      return new Promise((resolve) => {
        const done = (n: number) => {
          clearTimer(handle);
          drainWaiters.delete(done);
          resolve(n);
        };
        drainWaiters.add(done);
        const handle = setTimer(() => done(waiting), timeoutMs);
      });
    },
    dispose() {
      disposed = true;
      if (retryHandle !== null) clearTimer(retryHandle);
      retryHandle = null;
      Array.from(drainWaiters).forEach((done) => done(waiting));
      drainWaiters.clear();
    },
  };
}
