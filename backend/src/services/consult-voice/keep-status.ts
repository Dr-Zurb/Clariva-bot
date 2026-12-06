/**
 * Consult voice — what the doctor's keep choice looks like now
 * (browser-recording bvr-13).
 *
 * One pure rule, used by the doctor's capture view, the keep endpoint and
 * the patient timeline, so every screen says the same thing.
 *
 *   open              the tick is offered: a file exists or is being
 *                     captured, the patient's yes stands, and the choice
 *                     has not locked
 *   kept              locked with the tick on
 *   not_kept          locked with the tick off (deleted, or about to be)
 *   nothing_captured  the patient said yes but no voice was saved
 *   patient_said_no   the patient said no before the consult
 *   patient_withdrew  the patient changed a yes to no; nothing is kept
 *   deleted_retention   a kept recording deleted at the end of retention (bvr-18)
 *   deleted_on_request  a kept recording erased on the patient's request (bvr-18)
 *
 * The choice locks 24 hours after the consult ends (BR-5, BC-8). Until the
 * clean-up job locks the record, a choice past its lock time already reads
 * as locked here, so no screen offers a tick the server would refuse.
 */

import type { ConsultVoiceCaptureRow } from '../../types/consult-voice-capture';
import { VOICE_CHOICE_WINDOW_MS } from './constants';

export type VoiceKeepStatus =
  | 'open'
  | 'kept'
  | 'not_kept'
  | 'nothing_captured'
  | 'patient_said_no'
  | 'patient_withdrew'
  | 'deleted_retention'
  | 'deleted_on_request';

export type KeepStatusRow = Pick<
  ConsultVoiceCaptureRow,
  'state' | 'patient_answer' | 'keep' | 'choice_locks_at'
> &
  Partial<Pick<ConsultVoiceCaptureRow, 'deleted_reason'>>;

/**
 * When the choice locks: the row's lock time once the file is joined;
 * before that, 24 hours after the consult ended; null while the consult
 * has not ended.
 */
export function effectiveLockAt(row: Pick<KeepStatusRow, 'choice_locks_at'>, consultEndedAt: string | null): string | null {
  if (row.choice_locks_at) return row.choice_locks_at;
  if (!consultEndedAt) return null;
  const ended = Date.parse(consultEndedAt);
  if (!Number.isFinite(ended)) return null;
  return new Date(ended + VOICE_CHOICE_WINDOW_MS).toISOString();
}

export function isChoiceLockedAt(lockAt: string | null, now: Date): boolean {
  if (!lockAt) return false;
  const at = Date.parse(lockAt);
  return Number.isFinite(at) && now.getTime() >= at;
}

export function voiceKeepStatus(row: KeepStatusRow | null, consultEndedAt: string | null, now: Date): VoiceKeepStatus {
  if (!row) return 'nothing_captured';
  if (row.patient_answer === 'no') return 'patient_said_no';
  if (row.patient_answer === 'withdrawn') return 'patient_withdrew';
  switch (row.state) {
    case 'kept':
      return 'kept';
    case 'deleted':
      // bvr-18: a kept recording that left at the end of retention, or on
      // the patient's request. Every other deletion was a not-kept file.
      if (row.deleted_reason === 'retention_expired') return 'deleted_retention';
      if (row.deleted_reason === 'patient_erasure') return 'deleted_on_request';
      return 'not_kept';
    case 'pending_deletion':
      return 'not_kept';
    case 'capturing':
    case 'awaiting_choice':
      if (isChoiceLockedAt(effectiveLockAt(row, consultEndedAt), now)) return row.keep ? 'kept' : 'not_kept';
      return 'open';
    case 'not_captured':
    case 'declined':
    default:
      return 'nothing_captured';
  }
}
