/**
 * The patient's answer given in the waiting room, before the consult
 * session exists (browser-recording bvr-11 §3.2, §3.4).
 *
 * The session is created, already live, when the doctor opens the call, so
 * the server cannot take an answer before then. The waiting room holds it
 * here, in memory for this page only, keyed by the consultation token, and
 * the first screen that knows the session sends it. Until it is sent the
 * patient can change it freely. Never stored on disk.
 */

import { sendPatientVoiceAnswer } from "./client";
import { VOICE_NOTICE_VERSION, type VoiceNoticeLang } from "./copy";

export interface PendingVoiceAnswer {
  answer: "yes" | "no";
  answeredBy: "patient" | "guardian";
  noticeLanguage: VoiceNoticeLang;
}

const pending = new Map<string, PendingVoiceAnswer>();
const sending = new Map<string, Promise<void>>();

export function setPendingVoiceAnswer(consultToken: string, value: PendingVoiceAnswer): void {
  pending.set(consultToken, value);
}

export function getPendingVoiceAnswer(consultToken: string): PendingVoiceAnswer | null {
  return pending.get(consultToken) ?? null;
}

/**
 * Sends the held answer once the session is known. Safe to call from every
 * screen: one send per token. Cleared on success; kept on failure so the
 * next screen tries again.
 */
export function sendPendingVoiceAnswer(sessionId: string, consultToken: string): Promise<void> {
  const value = pending.get(consultToken);
  if (!value) return Promise.resolve();
  const inFlight = sending.get(consultToken);
  if (inFlight) return inFlight;
  const p = sendPatientVoiceAnswer(sessionId, consultToken, { ...value, noticeVersion: VOICE_NOTICE_VERSION })
    .then(() => {
      pending.delete(consultToken);
    })
    .catch(() => undefined)
    .finally(() => {
      sending.delete(consultToken);
    });
  sending.set(consultToken, p);
  return p;
}

/** Test seam. */
export function clearPendingVoiceAnswers(): void {
  pending.clear();
  sending.clear();
}
