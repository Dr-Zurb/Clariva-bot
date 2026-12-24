/**
 * Doctor subscription (P2-D6). One row per doctor.
 * Free months are never auto-set. The owner gives them on the Doctors page.
 */

import { getSupabaseAdminClient } from '../../config/database';
import {
  DEFAULT_PLAN,
  PLANS,
  computeMonthlyBill,
  isBaseWaived,
  isPlanKind,
  type MonthlyBill,
  type PlanKind,
} from '../../config/billing-levels';
import { logger } from '../../config/logger';
import { InternalError } from '../../utils/errors';

export interface DoctorSubscription {
  doctorId: string;
  status: string;
  planKind: string;
  baseMinor: number;
  includedConsults: number;
  perConsultMinor: number;
  capMinor: number;
  baseWaivedUntil: string | null;
  levelsLockedUntil: string | null;
  /** The plan from nextPlanFrom on. Read it through subscriptionInPeriod. */
  nextPlanKind: PlanKind | null;
  /** YYYY-MM-01 */
  nextPlanFrom: string | null;
  /** False on the free start. The owner marks a doctor as paying. */
  paying: boolean;
}

/** The row's plan columns for one of the two plans. */
export function planColumns(plan: PlanKind): Record<string, string | number> {
  const levels = PLANS[plan];
  return {
    plan_kind: plan,
    base_minor: levels.baseMinor,
    included_consults: levels.includedConsults,
    per_consult_minor: levels.perConsultMinor,
    cap_minor: levels.capMinor,
  };
}

/** The plan as it stands in one month, with a planned change counted in. */
export function subscriptionInPeriod(
  sub: DoctorSubscription,
  billingPeriod: string
): DoctorSubscription {
  if (!sub.nextPlanKind || !sub.nextPlanFrom || billingPeriod < sub.nextPlanFrom) return sub;
  return {
    ...sub,
    ...PLANS[sub.nextPlanKind],
    planKind: sub.nextPlanKind,
    nextPlanKind: null,
    nextPlanFrom: null,
  };
}

export function billForSubscription(
  billableCount: number,
  row: DoctorSubscription,
  billingPeriod: string
): MonthlyBill {
  const sub = subscriptionInPeriod(row, billingPeriod);
  const waived = isBaseWaived(billingPeriod, sub.baseWaivedUntil);
  return computeMonthlyBill({
    billableCount,
    baseMinor: waived ? 0 : sub.baseMinor,
    includedConsults: sub.includedConsults,
    perConsultMinor: sub.perConsultMinor,
    capMinor: sub.capMinor,
  });
}

/** Read only. A doctor with no row yet is missing from the map. */
export async function loadSubscriptions(
  doctorIds: string[],
  correlationId: string
): Promise<Map<string, DoctorSubscription>> {
  if (doctorIds.length === 0) return new Map();
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }
  const { data, error } = await admin
    .from('doctor_subscriptions')
    .select('*')
    .in('doctor_id', doctorIds);
  if (error) {
    logger.warn({ correlationId, error: error.message }, 'loadSubscriptions: read failed');
    throw new InternalError('Failed to load subscriptions');
  }
  return new Map(
    (data ?? []).map((row) => {
      const sub = toSubscription(row as Record<string, unknown>);
      return [sub.doctorId, sub] as const;
    })
  );
}

/** A doctor with no row yet starts on Clinic, on the free start. Sign-up does not ask for a plan. */
export async function ensureSubscription(
  doctorId: string,
  correlationId: string
): Promise<DoctorSubscription> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data: existing, error: readError } = await admin
    .from('doctor_subscriptions')
    .select('*')
    .eq('doctor_id', doctorId)
    .maybeSingle();

  if (readError) {
    logger.warn({ correlationId, error: readError.message }, 'ensureSubscription: read failed');
    throw new InternalError('Failed to load subscription');
  }
  if (existing) {
    return toSubscription(existing as Record<string, unknown>);
  }

  const { data: inserted, error: insertError } = await admin
    .from('doctor_subscriptions')
    .insert({ doctor_id: doctorId, status: 'active', paying: false, ...planColumns(DEFAULT_PLAN) })
    .select('*')
    .maybeSingle();

  if (insertError) {
    if (insertError.code === '23505') {
      const { data: raced } = await admin
        .from('doctor_subscriptions')
        .select('*')
        .eq('doctor_id', doctorId)
        .maybeSingle();
      if (raced) return toSubscription(raced as Record<string, unknown>);
    }
    logger.warn({ correlationId, error: insertError.message }, 'ensureSubscription: insert failed');
    throw new InternalError('Failed to create subscription');
  }
  if (!inserted) {
    throw new InternalError('Failed to create subscription');
  }
  return toSubscription(inserted as Record<string, unknown>);
}

export function toSubscription(row: Record<string, unknown>): DoctorSubscription {
  return {
    doctorId: row.doctor_id as string,
    status: row.status as string,
    planKind: row.plan_kind as string,
    baseMinor: row.base_minor as number,
    includedConsults: row.included_consults as number,
    perConsultMinor: row.per_consult_minor as number,
    capMinor: row.cap_minor as number,
    baseWaivedUntil: (row.base_waived_until as string | null) ?? null,
    levelsLockedUntil: (row.levels_locked_until as string | null) ?? null,
    nextPlanKind: isPlanKind(row.next_plan_kind) ? row.next_plan_kind : null,
    nextPlanFrom: (row.next_plan_from as string | null) ?? null,
    paying: row.paying !== false,
  };
}
