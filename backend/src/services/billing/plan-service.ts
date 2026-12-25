/**
 * Which plan a doctor is on, what it opens, and changing it.
 *
 * Social is the only part of the app a plan opens or locks. Clinic to Creator
 * works at once. Creator to Clinic starts on the first of the next month.
 * Nothing the doctor made is deleted by a change.
 */

import { DateTime } from 'luxon';
import { getSupabaseAdminClient } from '../../config/database';
import {
  BILLING_TZ,
  PLANS,
  isPlanKind,
  type PlanKind,
} from '../../config/billing-levels';
import { logger } from '../../config/logger';
import { ConflictError, InternalError, NotFoundError } from '../../utils/errors';
import { logAuditEvent } from '../../utils/audit-logger';
import { isOwnerAccount } from '../owner-account-service';
import {
  ensureSubscription,
  loadSubscriptions,
  planColumns,
  subscriptionInPeriod,
  toSubscription,
  type DoctorSubscription,
} from './subscription-service';
import { billingPeriodFor } from './usage-ledger-service';

export interface DoctorPlan {
  /** clinic, creator, or an older plan: standard, custom. */
  plan: string;
  /** The monthly price before GST, in paise. */
  monthlyMinor: number;
  /** False means Social can be looked at and not used. */
  socialOpen: boolean;
  /** A change waiting for the first of a month. */
  next: { plan: PlanKind; from: string } | null;
  /** The last free month, YYYY-MM-01. Null when the plan is paid for now. */
  freeUntil: string | null;
  /** False on an older plan or an agreed price. Those are changed by the owner. */
  canChange: boolean;
  /** False on the free start, where AxoAid has a total. The owner changes it. */
  paying: boolean;
  /** The owner's own account. Everything is open and nothing is charged. */
  owner: boolean;
}

/** An agreed price must not be lost to a button, so only list prices can change. */
function onListPrice(sub: DoctorSubscription): boolean {
  return isPlanKind(sub.planKind) && sub.baseMinor === PLANS[sub.planKind].baseMinor;
}

export function describePlan(row: DoctorSubscription, now: Date = new Date()): DoctorPlan {
  const period = billingPeriodFor(now);
  const sub = subscriptionInPeriod(row, period);
  return {
    plan: sub.planKind,
    monthlyMinor: sub.baseMinor,
    socialOpen: sub.planKind !== 'clinic',
    next:
      sub.nextPlanKind && sub.nextPlanFrom
        ? { plan: sub.nextPlanKind, from: sub.nextPlanFrom }
        : null,
    freeUntil:
      sub.baseWaivedUntil != null && period <= sub.baseWaivedUntil ? sub.baseWaivedUntil : null,
    canChange: onListPrice(sub),
    paying: sub.paying,
    owner: false,
  };
}

/** The plan on the owner's account. The row stays, so its history is kept. */
export function withEverythingOpen(plan: DoctorPlan): DoctorPlan {
  return {
    ...plan,
    monthlyMinor: 0,
    socialOpen: true,
    next: null,
    freeUntil: null,
    canChange: false,
    paying: true,
    owner: true,
  };
}

export async function getDoctorPlan(doctorId: string, correlationId: string): Promise<DoctorPlan> {
  const [row, owner] = await Promise.all([
    ensureSubscription(doctorId, correlationId),
    isOwnerAccount(doctorId, correlationId),
  ]);
  const plan = describePlan(row);
  return owner ? withEverythingOpen(plan) : plan;
}

export async function isSocialOpen(doctorId: string, correlationId: string): Promise<boolean> {
  return (await getDoctorPlan(doctorId, correlationId)).socialOpen;
}

export async function isPayingDoctor(doctorId: string, correlationId: string): Promise<boolean> {
  return (await getDoctorPlan(doctorId, correlationId)).paying;
}

/**
 * Read only, for lists. A doctor with no row yet is missing from the map.
 * The rows as saved: the owner's account is not looked up here.
 */
export async function loadDoctorPlans(
  doctorIds: string[],
  correlationId: string
): Promise<Map<string, DoctorPlan>> {
  const rows = await loadSubscriptions(doctorIds, correlationId);
  const now = new Date();
  return new Map([...rows].map(([id, row]) => [id, describePlan(row, now)] as const));
}

async function savePlanRow(
  doctorId: string,
  patch: Record<string, unknown>,
  audit: { correlationId: string; actorId?: string; action: string; metadata: Record<string, unknown> }
): Promise<DoctorSubscription | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }
  const { data, error } = await admin
    .from('doctor_subscriptions')
    .update(patch)
    .eq('doctor_id', doctorId)
    .select('*')
    .maybeSingle();
  if (error) {
    logger.warn(
      { correlationId: audit.correlationId, errorCode: error.code },
      'savePlanRow: update failed'
    );
    throw new InternalError('Failed to save the plan');
  }
  if (!data) return null;
  await logAuditEvent({
    correlationId: audit.correlationId,
    userId: audit.actorId,
    action: audit.action,
    resourceType: 'doctor_subscription',
    resourceId: doctorId,
    status: 'success',
    metadata: audit.metadata,
  });
  return toSubscription(data as Record<string, unknown>);
}

/** The doctor's own change. */
export async function changeOwnPlan(
  doctorId: string,
  plan: PlanKind,
  correlationId: string
): Promise<DoctorPlan> {
  const current = await getDoctorPlan(doctorId, correlationId);
  if (current.owner) {
    throw new ConflictError('Everything is open on this account, so there is no plan to change.');
  }
  if (!current.canChange) {
    throw new ConflictError(
      'Your price was agreed with us. Write to founder@axolem.com to change your plan.'
    );
  }
  const nothingToDo =
    plan === current.plan ? current.next == null : plan === current.next?.plan;
  if (nothingToDo) return current;

  const goesDown = plan === 'clinic' && current.plan === 'creator';
  const patch = goesDown
    ? {
        next_plan_kind: plan,
        next_plan_from: DateTime.now()
          .setZone(BILLING_TZ)
          .plus({ months: 1 })
          .startOf('month')
          .toISODate(),
      }
    : { ...planColumns(plan), next_plan_kind: null, next_plan_from: null };
  const saved = await savePlanRow(doctorId, patch, {
    correlationId,
    actorId: doctorId,
    action: 'change_own_plan',
    metadata: { from: current.plan, to: plan, startsOn: patch.next_plan_from ?? 'now' },
  });
  if (!saved) throw new InternalError('Failed to save the plan');
  return describePlan(saved);
}

export interface OwnerPlanChange {
  plan?: PlanKind;
  /** The last free month, YYYY-MM-01. Null takes free months away. */
  freeUntil?: string | null;
  /** True once the doctor has paid. False puts them back on the free start. */
  paying?: boolean;
}

/** The owner's change, from the Doctors page. The plan starts at once. */
export async function changePlanAsOwner(
  doctorId: string,
  change: OwnerPlanChange,
  actorId: string | undefined,
  correlationId: string
): Promise<DoctorPlan> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }
  const { data, error } = await admin.auth.admin.getUserById(doctorId);
  const role = data?.user?.app_metadata?.role;
  if (error || !data?.user || role === 'receptionist' || role === 'editor') {
    throw new NotFoundError('Doctor not found');
  }

  const current = await getDoctorPlan(doctorId, correlationId);
  const patch: Record<string, unknown> = {};
  if (change.plan) {
    Object.assign(patch, planColumns(change.plan), { next_plan_kind: null, next_plan_from: null });
  }
  if (change.freeUntil !== undefined) patch.base_waived_until = change.freeUntil;
  if (change.paying !== undefined) patch.paying = change.paying;
  if (Object.keys(patch).length === 0) return current;

  const saved = await savePlanRow(doctorId, patch, {
    correlationId,
    actorId,
    action: 'change_doctor_plan',
    metadata: {
      from: current.plan,
      to: change.plan ?? current.plan,
      ...(change.freeUntil !== undefined ? { freeUntil: change.freeUntil ?? 'none' } : {}),
      ...(change.paying !== undefined ? { paying: change.paying } : {}),
    },
  });
  if (!saved) throw new InternalError('Failed to save the plan');
  const plan = describePlan(saved);
  return current.owner ? withEverythingOpen(plan) : plan;
}
