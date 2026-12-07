/**
 * browser-recording bvr-04 / bvr-09 — the one place that answers "are
 * consults recorded, and how?". Reads the validated `RECORDING_MODE`
 * config (BO-1: `off` when unset). Every recording entry point asks here
 * instead of reading config itself.
 *
 *   off      nothing is recorded
 *   twilio   the old server-side Twilio recording (rollback only)
 *   browser  the doctor's browser captures voice (Phase 2); Twilio records nothing
 */

import { env } from '../config/env';
import { RecordingOffError } from '../utils/errors';

export type RecordingMode = 'off' | 'twilio' | 'browser';

export function getRecordingMode(): RecordingMode {
  return env.RECORDING_MODE;
}

/** True only when Twilio should record consults (rollback mode). */
export function isTwilioRecordingOn(): boolean {
  return getRecordingMode() === 'twilio';
}

/** Throws `RecordingOffError` (409) unless Twilio recording is on. */
export function assertTwilioRecordingOn(): void {
  if (!isTwilioRecordingOn()) {
    throw new RecordingOffError();
  }
}

/** True only when the doctor's browser captures consult voice. */
export function isBrowserRecordingOn(): boolean {
  return getRecordingMode() === 'browser';
}

/** Throws `RecordingOffError` (409) unless browser capture is on. */
export function assertBrowserRecordingOn(): void {
  if (!isBrowserRecordingOn()) {
    throw new RecordingOffError();
  }
}

/** True when consults are recorded either way (bvr-12: pause works in both). */
export function isAnyRecordingOn(): boolean {
  return getRecordingMode() !== 'off';
}

/** Throws `RecordingOffError` (409) when recording is off. */
export function assertAnyRecordingOn(): void {
  if (!isAnyRecordingOn()) {
    throw new RecordingOffError();
  }
}
