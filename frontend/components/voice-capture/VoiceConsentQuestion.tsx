"use client";

/**
 * The patient's Yes or No before a consult (browser-recording bvr-11 §3.2–3.4).
 *
 * Shown in the waiting room and on the pre-call screen, only when the server
 * says recording is in browser mode. Never blocks joining: no answer is a
 * no, and No is as easy as Yes. During the call, the in-call mark offers
 * the change to no.
 *
 * Two modes:
 *  - Waiting room, no session yet: the answer is held on this page
 *    (`pending-answer.ts`) and can be changed freely until the session
 *    exists, i.e. until the consult starts (§3.4).
 *  - Session known: any held answer is sent first, then the server's answer
 *    is shown. The server's rules apply from here (a no stays a no; a yes
 *    can only become a withdrawal).
 */

import { useEffect, useState } from "react";

import {
  fetchPatientVoiceAnswer,
  sendPatientVoiceAnswer,
  type PatientVoiceAnswerView,
} from "@/lib/voice-capture/client";
import type { RecordingMode } from "@/lib/api";
import {
  getPendingVoiceAnswer,
  sendPendingVoiceAnswer,
  setPendingVoiceAnswer,
} from "@/lib/voice-capture/pending-answer";
import {
  VOICE_NOTICE_VERSION,
  VOICE_QUESTION,
  VOICE_STATUS_COPY,
  type VoiceNoticeLang,
} from "@/lib/voice-capture/copy";

export interface VoiceConsentQuestionProps {
  sessionId: string | null;
  /** The consultation token from the join link. */
  consultToken: string | null;
  /** Waiting room only (no session yet): the mode from the lobby reply. */
  lobbyRecordingMode?: RecordingMode | null;
}

export function VoiceConsentQuestion({
  sessionId,
  consultToken,
  lobbyRecordingMode = null,
}: VoiceConsentQuestionProps): JSX.Element | null {
  const [view, setView] = useState<PatientVoiceAnswerView | null>(null);
  const [lang, setLang] = useState<VoiceNoticeLang>("en");
  const [guardian, setGuardian] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [changing, setChanging] = useState(false);

  // Waiting room: no session yet, the answer is held on this page.
  useEffect(() => {
    if (sessionId || !consultToken) return;
    const held = getPendingVoiceAnswer(consultToken);
    setView({
      recordingMode: lobbyRecordingMode ?? "off",
      answer: held?.answer ?? null,
      canAnswer: true,
      noticeVersion: VOICE_NOTICE_VERSION,
    });
    if (held) {
      setLang(held.noticeLanguage);
      setGuardian(held.answeredBy === "guardian");
    }
  }, [sessionId, consultToken, lobbyRecordingMode]);

  useEffect(() => {
    if (!sessionId || !consultToken) return;
    let cancelled = false;
    sendPendingVoiceAnswer(sessionId, consultToken)
      .then(() => fetchPatientVoiceAnswer(sessionId, consultToken))
      .then((v) => {
        if (!cancelled) setView(v);
      })
      .catch(() => {
        // Recording is not offered, or the server cannot say: show nothing.
        if (!cancelled) setView(null);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, consultToken]);

  if (!consultToken || !view || view.recordingMode !== "browser") return null;

  const copy = VOICE_QUESTION[lang];
  const askNow = view.canAnswer && (view.answer === null || changing);

  async function answer(next: "yes" | "no"): Promise<void> {
    if (!consultToken) return;
    if (!sessionId) {
      setPendingVoiceAnswer(consultToken, {
        answer: next,
        answeredBy: guardian ? "guardian" : "patient",
        noticeLanguage: lang,
      });
      setView((v) => (v ? { ...v, answer: next } : v));
      setChanging(false);
      return;
    }
    setBusy(true);
    setError(false);
    try {
      const saved = await sendPatientVoiceAnswer(sessionId, consultToken, {
        answer: next,
        answeredBy: guardian ? "guardian" : "patient",
        noticeVersion: VOICE_NOTICE_VERSION,
        noticeLanguage: lang,
      });
      setView((v) => (v ? { ...v, answer: saved, canAnswer: saved !== "withdrawn" } : v));
      setChanging(false);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-lg rounded-lg border border-gray-200 bg-white p-4 text-left shadow-sm"
      aria-labelledby="voice-consent-title"
      data-testid="voice-consent-question"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="voice-consent-title" className="text-sm font-semibold text-gray-900">
          {copy.title}
        </h2>
        <label className="shrink-0 text-xs text-gray-600">
          Language
          <select
            className="ml-2 rounded border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900"
            value={lang}
            onChange={(event) => setLang(event.target.value as VoiceNoticeLang)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>
        </label>
      </div>

      {askNow ? (
        <>
          <p className="mt-2 text-sm text-gray-700" lang={lang}>
            {copy.body}
          </p>
          <p className="mt-2 text-sm text-gray-700" lang={lang}>
            {copy.guardian}
          </p>
          <label className="mt-2 flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={guardian} onChange={(event) => setGuardian(event.target.checked)} />
            {VOICE_STATUS_COPY.guardianLabel}
          </label>
          {/* Two equal buttons: same size, same weight, so neither answer is pushed. */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              className="rounded border border-gray-400 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 disabled:opacity-60"
              disabled={busy}
              onClick={() => void answer("yes")}
            >
              {copy.yes}
            </button>
            <button
              type="button"
              className="rounded border border-gray-400 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 disabled:opacity-60"
              disabled={busy}
              onClick={() => void answer("no")}
            >
              {copy.no}
            </button>
          </div>
        </>
      ) : (
        <div className="mt-2 text-sm text-gray-800" role="status">
          <p>
            {view.answer === "yes"
              ? VOICE_STATUS_COPY.answeredYes
              : view.answer === "withdrawn"
                ? VOICE_STATUS_COPY.withdrawn
                : VOICE_STATUS_COPY.answeredNo}
          </p>
          {view.canAnswer ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-gray-600">{VOICE_STATUS_COPY.changeBeforeStart}</span>
              <button
                type="button"
                className="rounded border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-500"
                onClick={() => setChanging(true)}
              >
                Change answer
              </button>
            </div>
          ) : null}
        </div>
      )}

      {error ? (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {VOICE_STATUS_COPY.error}
        </p>
      ) : null}
    </section>
  );
}
