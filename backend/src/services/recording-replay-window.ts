/**
 * The patient's replay window — one source of truth (browser-recording
 * bvr-16 §1.2, bvr-18 §4.1).
 *
 * A patient may replay a consult recording for a set number of days after
 * the consult ended (BR-8, BP-3). The number comes from the retention
 * policy row for the doctor's country and specialty
 * (`regulatory_retention_policy.patient_self_serve_days`); 90 when the
 * row gives none. Doctors have no window.
 *
 * Replay (`recording-access-service.runReplayPolicyChecks`) reads the
 * window here. The archival worker's hide phase should read it here too,
 * so the day a patient loses replay and the day the artifact is hidden
 * from them are the same day. Wiring the hide phase is left to the
 * program owner (bvr-18 does not touch it).
 *
 * The window is measured from `consultation_sessions.actual_ended_at`.
 * It is open up to and including its last instant.
 */

import {
  resolveRetentionPolicy,
  type ResolveRetentionPolicyResult,
} from './regulatory-retention-service';

/** Days a patient may replay when the policy row gives none (BR-8). */
export const DEFAULT_PATIENT_REPLAY_DAYS = 90;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface PatientReplayWindow {
  /** The retention policy row the days came from. */
  policyId: string;
  days: number;
  /** Last instant the patient may replay. */
  endsAt: Date;
}

/** The days a policy row grants, with the default when it grants none. */
export function patientReplayDays(
  policy: Pick<ResolveRetentionPolicyResult, 'patientSelfServeDays'>,
): number {
  return policy.patientSelfServeDays || DEFAULT_PATIENT_REPLAY_DAYS;
}

export function patientReplayWindowEndsAt(consultEndedAt: Date, days: number): Date {
  return new Date(consultEndedAt.getTime() + days * MS_PER_DAY);
}

/** True while the patient may still replay. */
export function isPatientReplayWindowOpen(
  window: Pick<PatientReplayWindow, 'endsAt'>,
  now: Date = new Date(),
): boolean {
  return now.getTime() <= window.endsAt.getTime();
}

/** The window for one consult, from the policy in force when it ended. */
export async function resolvePatientReplayWindow(input: {
  consultEndedAt: Date;
  doctorCountry: string | null;
  doctorSpecialty: string | null;
}): Promise<PatientReplayWindow> {
  const policy = await resolveRetentionPolicy({
    countryCode: input.doctorCountry,
    specialty: input.doctorSpecialty,
    asOf: input.consultEndedAt,
  });
  const days = patientReplayDays(policy);
  return {
    policyId: policy.policyId,
    days,
    endsAt: patientReplayWindowEndsAt(input.consultEndedAt, days),
  };
}
