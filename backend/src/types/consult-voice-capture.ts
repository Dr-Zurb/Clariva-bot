/**
 * Consult voice capture record (browser-recording bvr-08, migration 296).
 *
 * One row per consult session in `consult_voice_captures`: the patient's
 * answer for that consult, the capture, the doctor's keep choice and when
 * it locks, and what happened to the file. No row means nothing was
 * captured. The row holds no path and no patient details; the file is
 * listed in `recording_artifact_index` with kind `consult_voice`.
 *
 * Service-role writes only. A doctor may read the state of their own
 * consults.
 *
 * @see backend/migrations/296_consult_voice_capture.sql
 */

/** Private bucket for consult voice. No client policy (BC-2). */
export const CONSULT_VOICE_BUCKET = 'consult-voice';

/** `recording_artifact_index.artifact_kind` for the voice file (BC-7). */
export const CONSULT_VOICE_ARTIFACT_KIND = 'consult_voice';

/** Hours after the consult ends that the keep choice locks (BR-5, BC-8). */
export const CONSULT_VOICE_CHOICE_WINDOW_HOURS = 24;

/** Mirrors the `state` CHECK. */
export const CONSULT_VOICE_CAPTURE_STATES = [
  'declined',
  'not_captured',
  'capturing',
  'awaiting_choice',
  'kept',
  'pending_deletion',
  'deleted',
] as const;

export type ConsultVoiceCaptureState = (typeof CONSULT_VOICE_CAPTURE_STATES)[number];

/** The patient's answer for this consult. `withdrawn` is a yes changed to no (BC-14). */
export type ConsultVoicePatientAnswer = 'yes' | 'no' | 'withdrawn';

/** Who answered: the patient, or a parent or guardian for a child (BR-3). */
export type ConsultVoiceAnsweredBy = 'patient' | 'guardian';

/**
 * Why the file is gone. `not_kept` and `patient_withdrew` come from the
 * 24-hour clean-up job (bvr-14). `retention_expired` and `patient_erasure`
 * apply to kept records only (bvr-18, migration 298).
 */
export type ConsultVoiceDeletedReason = 'not_kept' | 'patient_withdrew' | 'retention_expired' | 'patient_erasure';

/** Where an erasure request came from (298). */
export type ConsultVoiceErasureSource = 'patient_request' | 'account_deletion';

/** Why a kept recording is held from deletion (298). */
export const CONSULT_VOICE_HOLD_REASONS = ['complaint', 'claim'] as const;
export type ConsultVoiceHoldReason = (typeof CONSULT_VOICE_HOLD_REASONS)[number];

/**
 * The erasure columns of a capture record (298). Read apart from the 296
 * row, so the capture paths keep working before 298 is applied.
 */
export interface ConsultVoiceErasureState {
  session_id: string;
  state: ConsultVoiceCaptureState;
  patient_answer: ConsultVoicePatientAnswer;
  keep: boolean;
  erasure_requested_at: string | null;
  erasure_request_source: ConsultVoiceErasureSource | null;
  erasure_hold_at: string | null;
  erasure_hold_reason: ConsultVoiceHoldReason | null;
}

/** Full row shape (service-role reads; snake_case as stored). */
export interface ConsultVoiceCaptureRow {
  id: string;
  session_id: string;
  state: ConsultVoiceCaptureState;
  patient_answer: ConsultVoicePatientAnswer;
  answered_at: string;
  answered_by: ConsultVoiceAnsweredBy;
  /** Date stamp, YYYY-MM-DD. */
  notice_version: string;
  /** Language code, for example `en` or `hi`. */
  notice_language: string;
  attestation_version: string | null;
  withdrawn_at: string | null;
  capture_started_at: string | null;
  capture_ended_at: string | null;
  duration_seconds: number | null;
  bytes: number | null;
  has_gaps: boolean;
  gap_seconds: number | null;
  keep: boolean;
  /** Doctor's auth.users id. No foreign key, like the audit ledger. */
  choice_by: string | null;
  choice_at: string | null;
  choice_locks_at: string | null;
  deleted_at: string | null;
  deleted_reason: ConsultVoiceDeletedReason | null;
  created_at: string;
  updated_at: string;
}

/** True when the database allows this state for this answer (mirrors the CHECK). */
export function isConsultVoiceStateAllowed(
  state: ConsultVoiceCaptureState,
  answer: ConsultVoicePatientAnswer,
  keep: boolean,
): boolean {
  switch (state) {
    case 'declined':
      return answer === 'no';
    case 'not_captured':
      return answer === 'yes' || answer === 'withdrawn';
    case 'capturing':
    case 'awaiting_choice':
      return answer === 'yes';
    case 'kept':
      return answer === 'yes' && keep;
    case 'pending_deletion':
      return (answer === 'yes' && !keep) || answer === 'withdrawn';
    case 'deleted':
      return answer === 'yes' || answer === 'withdrawn';
  }
}
