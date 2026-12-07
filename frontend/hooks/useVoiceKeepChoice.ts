"use client";

/**
 * useVoiceKeepChoice — the keep tick on the ended consult (browser-recording
 * bvr-13 §2.2, §2.6, §3).
 *
 * Reads the doctor's capture view, sends a tick still held from the end-call
 * box if the server shows no choice yet, and sets the choice. It reads again
 * when the 24 hours pass, so the screen moves to the outcome without a
 * reload, and every 30 seconds while the file is still being joined, so a
 * gap note appears once the server knows. The server enforces the lock;
 * a refusal reloads the truth.
 *
 * `visible` is true when the consult has a capture record (in any recording
 * mode, so a rollback never hides an open choice), or when the first read
 * failed (so the doctor can try again).
 */

import { useCallback, useEffect, useRef, useState } from "react";

import {
  fetchDoctorVoiceCapture,
  setVoiceKeepChoice,
  VoiceCaptureApiError,
  type DoctorVoiceCaptureView,
  type VoiceKeepChoiceView,
} from "@/lib/voice-capture/client";
import { dropPendingKeep, hasPendingKeep, sendKeepTick } from "@/lib/voice-capture/pending-keep";

export const KEEP_JOIN_POLL_MS = 30_000;
const LOAD_ERROR = "Could not load the voice recording choice.";

const REFUSED_TEXT: Record<string, string> = {
  VOICE_KEEP_LOCKED: "The 24 hours to choose have passed. The choice can no longer change.",
  VOICE_KEEP_NO_CONSENT: "The patient said no, so the voice is not kept.",
  VOICE_KEEP_NOTHING_SAVED: "No voice was saved for this consult.",
  VOICE_KEEP_CHANGED: "Your choice was changed in another window. This shows the latest.",
};

export interface VoiceKeepChoiceState {
  visible: boolean;
  choice: VoiceKeepChoiceView | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  setKeep: (keep: boolean) => void;
  reload: () => void;
}

/** Shown whenever the consult has a capture record, in any recording mode. */
function isShown(view: DoctorVoiceCaptureView | null): boolean {
  return Boolean(view?.keepChoice);
}

export function useVoiceKeepChoice({
  sessionId,
  token,
  joinPollMs = KEEP_JOIN_POLL_MS,
}: {
  sessionId: string | null;
  token: string | null;
  joinPollMs?: number;
}): VoiceKeepChoiceState {
  const [view, setView] = useState<DoctorVoiceCaptureView | null>(null);
  const [loading, setLoading] = useState(Boolean(sessionId && token));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const load = useCallback(async (): Promise<void> => {
    const t = tokenRef.current;
    if (!sessionId || !t) return;
    try {
      let next = await fetchDoctorVoiceCapture(sessionId, t);
      const kc = next.keepChoice;
      // §2.6: a tick from the end box that did not reach the server yet.
      if (kc && kc.status === "open" && !kc.chosen && hasPendingKeep(sessionId)) {
        const sent = await sendKeepTick(sessionId, t);
        if (sent) next = { ...next, keepChoice: sent };
      }
      setView(next);
      // A good read clears a failed read; a refusal's reason stays on screen.
      setError((e) => (e === LOAD_ERROR ? null : e));
    } catch {
      setError(LOAD_ERROR);
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    setView(null);
    setLoading(Boolean(sessionId && token));
    void load();
    // Reload only when the consult changes; the token refreshes in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const choice = view?.keepChoice ?? null;

  // Move to the outcome when the lock passes.
  useEffect(() => {
    if (!choice || choice.status !== "open" || !choice.locksAt) return;
    const ms = Date.parse(choice.locksAt) - Date.now() + 1000;
    if (!Number.isFinite(ms)) return;
    const id = window.setTimeout(() => void load(), Math.max(1000, Math.min(ms, 2 ** 31 - 1)));
    return () => window.clearTimeout(id);
  }, [choice, load]);

  // While the file is still being joined, read again so gaps show up.
  useEffect(() => {
    if (!view || view.state !== "capturing" || choice?.status !== "open") return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, joinPollMs);
    return () => window.clearInterval(id);
  }, [view, choice?.status, joinPollMs, load]);

  const setKeep = useCallback(
    (keep: boolean) => {
      const t = tokenRef.current;
      if (!sessionId || !t || saving) return;
      if (!keep) dropPendingKeep(sessionId);
      setSaving(true);
      setError(null);
      setVoiceKeepChoice(sessionId, t, keep)
        .then((next) => {
          setView((v) => (v ? { ...v, keepChoice: next } : v));
        })
        .catch((err: unknown) => {
          const code = err instanceof VoiceCaptureApiError ? err.code : null;
          setError((code && REFUSED_TEXT[code]) || "Could not save your choice. Please try again.");
          if (code && REFUSED_TEXT[code]) void load();
        })
        .finally(() => setSaving(false));
    },
    [sessionId, saving, load],
  );

  return {
    // Nothing shows while the first read is in flight: most consults have
    // no voice, and a placeholder would flash on every ended card.
    visible: isShown(view) || (error !== null && view === null),
    choice: isShown(view) ? choice : null,
    loading,
    saving,
    error,
    setKeep,
    reload: () => {
      setError(null);
      setLoading(true);
      void load();
    },
  };
}
