"use client";

/**
 * The patient's in-call mark (browser-recording bvr-11 §2.2, §3.5).
 *
 * Reads the server every few seconds: "being saved" comes from the server's
 * capture state (pieces arriving), never from a guess in this browser. A
 * patient who said yes can change to no here; the doctor's recorder is then
 * refused by the server, and nothing from this consult is kept.
 *
 * While the consult's recording is paused (bvr-12) the mark says so, even if
 * the server's "being saved" flag has not caught up yet: nothing said during
 * a pause is kept.
 */

import { useCallback, useEffect, useState } from "react";

import {
  fetchPatientVoiceAnswer,
  sendPatientVoiceAnswer,
  type PatientVoiceAnswerView,
} from "@/lib/voice-capture/client";
import { VOICE_NOTICE_VERSION, VOICE_STATUS_COPY } from "@/lib/voice-capture/copy";
import { sendPendingVoiceAnswer } from "@/lib/voice-capture/pending-answer";

/** Within "a few seconds" of a change (§2.2); the server allows 30 reads a minute. */
export const PATIENT_MARK_POLL_MS = 5_000;

export interface PatientVoiceMarkProps {
  sessionId: string | null;
  consultToken: string | null;
  /** The consult's recording is paused (bvr-12), from the room's recording state. */
  paused?: boolean;
  /** Test seam. */
  pollMs?: number;
}

export function PatientVoiceMark({
  sessionId,
  consultToken,
  paused = false,
  pollMs = PATIENT_MARK_POLL_MS,
}: PatientVoiceMarkProps): JSX.Element | null {
  const [view, setView] = useState<PatientVoiceAnswerView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const refresh = useCallback(async (): Promise<void> => {
    if (!sessionId || !consultToken) return;
    try {
      setView(await fetchPatientVoiceAnswer(sessionId, consultToken));
    } catch {
      // Keep the last known view; a missed read is retried on the next tick.
    }
  }, [sessionId, consultToken]);

  useEffect(() => {
    if (!sessionId || !consultToken) return;
    // A patient who answered in the waiting room and went straight into the
    // call: the held answer is sent here.
    void sendPendingVoiceAnswer(sessionId, consultToken).then(refresh);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, pollMs);
    return () => window.clearInterval(id);
  }, [sessionId, consultToken, pollMs, refresh]);

  if (!sessionId || !consultToken || !view || view.recordingMode !== "browser") return null;

  const showPaused = paused && view.answer === "yes";
  const saving = view.saving === true && !showPaused;
  const canStop = view.answer === "yes" && view.canAnswer;

  async function stopSaving(): Promise<void> {
    if (!sessionId || !consultToken) return;
    setBusy(true);
    setError(false);
    try {
      await sendPatientVoiceAnswer(sessionId, consultToken, {
        answer: "no",
        answeredBy: "patient",
        noticeVersion: VOICE_NOTICE_VERSION,
        noticeLanguage: "en",
      });
      await refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white"
      role="status"
      aria-live="polite"
      data-testid="patient-voice-mark"
      data-saving={saving ? "true" : "false"}
      data-paused={showPaused ? "true" : "false"}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-2 w-2 rounded-full ${saving ? "bg-red-500" : showPaused ? "bg-amber-400" : "bg-gray-400"}`}
      />
      <span>
        {showPaused ? VOICE_STATUS_COPY.paused : saving ? VOICE_STATUS_COPY.saving : VOICE_STATUS_COPY.notSaving}
      </span>
      {/* One tap, like the yes it takes back (BR-3). */}
      {canStop ? (
        <button
          type="button"
          className="rounded-full border border-white/60 px-2 py-0.5 text-xs text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
          disabled={busy}
          onClick={() => void stopSaving()}
        >
          {VOICE_STATUS_COPY.changeToNo}
        </button>
      ) : null}
      {error ? <span role="alert">{VOICE_STATUS_COPY.error}</span> : null}
    </div>
  );
}
