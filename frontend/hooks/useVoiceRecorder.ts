"use client";

/**
 * useVoiceRecorder — React wrapper around the consult voice recorder
 * (browser-recording bvr-10).
 *
 * Creates one recorder per consult session and exposes its state. The
 * call rooms (bvr-11) decide when to start, which voices to add, and when
 * to stop; this hook only owns the lifetime.
 *
 * On unmount (bvr-11): the recorder stops at once (the last piece is cut,
 * the tab lock released), keeps sending in the background for up to
 * `drainMs` so the end of the consult reaches the server even though the
 * room is gone, and only then stops sending. The voice room unmounts as
 * soon as the call ends, and the cockpit's Done unmounts either room, so
 * this is what saves the last seconds. Pieces still unconfirmed after that
 * stay on the device and are sent when the consult page opens again (BC-5).
 */

import { useEffect, useRef, useState } from "react";
import { createVoiceRecorder, type VoiceRecorder, type VoiceRecorderOptions } from "@/lib/voice-capture/recorder";
import type { VoicePieceUploader, VoiceRecorderState } from "@/lib/voice-capture/types";

const IDLE: VoiceRecorderState = { status: "idle", reason: null, recordedMs: 0, piecesWaiting: 0 };

/** Inside the server's 2-minute late-piece grace (bvr-09). */
export const VOICE_RECORDER_DRAIN_MS = 110_000;

/** Stop now, keep sending for a while, then let go. Never throws. */
export function drainAndDispose(rec: VoiceRecorder, drainMs: number): Promise<void> {
  return rec
    .stop()
    .then(() => rec.flush(drainMs))
    .catch(() => undefined)
    .then(() => rec.dispose())
    .catch(() => undefined);
}

export interface UseVoiceRecorderArgs {
  /** Null until the consult is known; no recorder is created. */
  sessionId: string | null;
  uploader: VoicePieceUploader;
  maxDurationMs?: number;
  /** How long sending continues after unmount. */
  drainMs?: number;
  /** Test seam: extra options for the recorder. */
  overrides?: Partial<Omit<VoiceRecorderOptions, "sessionId" | "uploader">>;
}

export function useVoiceRecorder({
  sessionId,
  uploader,
  maxDurationMs,
  drainMs = VOICE_RECORDER_DRAIN_MS,
  overrides,
}: UseVoiceRecorderArgs): { state: VoiceRecorderState; recorder: VoiceRecorder | null } {
  const [state, setState] = useState<VoiceRecorderState>(IDLE);
  const [recorder, setRecorder] = useState<VoiceRecorder | null>(null);
  // The uploader may be a new function each render; the recorder keeps the latest.
  const uploaderRef = useRef(uploader);
  uploaderRef.current = uploader;
  const overridesRef = useRef(overrides);
  overridesRef.current = overrides;
  const drainRef = useRef(drainMs);
  drainRef.current = drainMs;

  useEffect(() => {
    if (!sessionId) {
      setRecorder(null);
      setState(IDLE);
      return;
    }
    const rec = createVoiceRecorder({
      ...overridesRef.current,
      sessionId,
      maxDurationMs,
      uploader: (piece) => uploaderRef.current(piece),
    });
    setRecorder(rec);
    setState(rec.getState());
    const unsubscribe = rec.subscribe(setState);
    return () => {
      unsubscribe();
      void drainAndDispose(rec, drainRef.current);
    };
  }, [sessionId, maxDurationMs]);

  return { state, recorder };
}
