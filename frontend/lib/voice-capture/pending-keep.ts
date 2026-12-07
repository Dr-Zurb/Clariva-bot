/**
 * The doctor's tick from the end-call box (browser-recording bvr-13 §2.6).
 *
 * The box sends the tick as the call ends, and the call room may unmount
 * before the answer comes back. The tick is held here, in memory for this
 * page only, keyed by the consult session, until the server accepts it.
 * The ended card sends it again if the first send failed and the server
 * still shows no choice. Never stored on disk.
 *
 * A refusal the server will repeat (nothing saved, the patient said no,
 * the 24 hours passed) clears it: sending again cannot help.
 */

import { setVoiceKeepChoice, VoiceCaptureApiError, type VoiceKeepChoiceView } from "./client";

const pending = new Set<string>();
const sending = new Map<string, Promise<VoiceKeepChoiceView | null>>();

const FINAL_CODES = new Set(["VOICE_KEEP_NOTHING_SAVED", "VOICE_KEEP_NO_CONSENT", "VOICE_KEEP_LOCKED"]);

export function hasPendingKeep(sessionId: string): boolean {
  return pending.has(sessionId);
}

/**
 * Holds the tick and sends it. Safe to call from every screen: one send per
 * session at a time. Resolves to the server's view, or null if it failed.
 */
export function sendKeepTick(sessionId: string, token: string): Promise<VoiceKeepChoiceView | null> {
  pending.add(sessionId);
  const inFlight = sending.get(sessionId);
  if (inFlight) return inFlight;
  const p = setVoiceKeepChoice(sessionId, token, true)
    .then((view) => {
      pending.delete(sessionId);
      return view;
    })
    .catch((err: unknown) => {
      if (err instanceof VoiceCaptureApiError && (err.status === 404 || (err.code && FINAL_CODES.has(err.code)))) {
        pending.delete(sessionId);
      }
      return null;
    })
    .finally(() => {
      sending.delete(sessionId);
    });
  sending.set(sessionId, p);
  return p;
}

/** The doctor changed the choice on another screen: the held tick no longer stands. */
export function dropPendingKeep(sessionId: string): void {
  pending.delete(sessionId);
}

/** Test seam. */
export function clearPendingKeeps(): void {
  pending.clear();
  sending.clear();
}
