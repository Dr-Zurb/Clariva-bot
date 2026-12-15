/**
 * Follow-up overdue — one rule for the Patients tile, its filter, and the row
 * badge.
 *
 * A prescription asked the patient back by a date, that date has passed, and
 * the patient has no appointment with the doctor on or after it. A cancelled or
 * missed appointment does not count, so the patient stays overdue.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const DID_NOT_COME = new Set(['cancelled', 'no_show']);

export interface FollowUpPlanRow {
  patient_id: string | null;
  created_at: string;
  follow_up_value: number | null;
  follow_up_unit: string | null;
}

export interface FollowUpVisitRow {
  patient_id: string | null;
  appointment_date: string;
  status: string | null;
}

/** Days for a structured follow-up; null for "as needed" or no follow-up. */
export function followUpUnitToDays(unit: string | null, value: number | null): number | null {
  if (value == null || value < 0) return null;
  switch (unit) {
    case 'days':
      return value;
    case 'weeks':
      return value * 7;
    case 'months':
      return value * 30;
    case 'as_needed':
    default:
      return null;
  }
}

/** Overdue patients, each with the latest missed follow-up date (ms). */
export function overdueFollowUps(
  plans: FollowUpPlanRow[],
  visits: FollowUpVisitRow[],
  nowMs: number
): Map<string, number> {
  const latestVisit = new Map<string, number>();
  for (const visit of visits) {
    const ts = new Date(visit.appointment_date).getTime();
    if (!visit.patient_id || Number.isNaN(ts)) continue;
    if (visit.status && DID_NOT_COME.has(visit.status)) continue;
    latestVisit.set(visit.patient_id, Math.max(latestVisit.get(visit.patient_id) ?? ts, ts));
  }

  const overdue = new Map<string, number>();
  for (const plan of plans) {
    const days = followUpUnitToDays(plan.follow_up_unit, plan.follow_up_value);
    if (!plan.patient_id || days == null || days <= 0) continue;
    const dueMs = new Date(plan.created_at).getTime() + days * DAY_MS;
    if (Number.isNaN(dueMs) || dueMs >= nowMs) continue;
    if ((latestVisit.get(plan.patient_id) ?? -Infinity) >= dueMs) continue;
    overdue.set(plan.patient_id, Math.max(overdue.get(plan.patient_id) ?? dueMs, dueMs));
  }
  return overdue;
}
