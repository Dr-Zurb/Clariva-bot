/**
 * Axolem plans and the monthly bill.
 * Product constants — not env. The public site shows the same prices from
 * frontend/components/marketing/plans.ts. Change both.
 *
 * Both plans are flat: no charge per consult, so the maximum is the price.
 * includedConsults is a guide, never a limit. On Clinic it is the number in
 * the plan. On Creator it is fair use, above which we call the doctor.
 *
 * A doctor keeps the levels copied onto their own row. An older or custom row
 * can still carry a per-consult rate and a maximum, so the maths below stays.
 *
 * @see docs/Reference/business/NOTE-2026-12-14-price-sheet.md
 */

export interface PlanLevels {
  baseMinor: number;
  includedConsults: number;
  perConsultMinor: number;
  capMinor: number;
}

export type PlanKind = 'clinic' | 'creator';

export const PLANS: Record<PlanKind, PlanLevels> = {
  clinic: {
    baseMinor: 199_900,
    includedConsults: 20,
    perConsultMinor: 0,
    capMinor: 199_900,
  },
  creator: {
    baseMinor: 349_900,
    includedConsults: 150,
    perConsultMinor: 0,
    capMinor: 349_900,
  },
};

/** Every new doctor starts here. */
export const DEFAULT_PLAN: PlanKind = 'clinic';

export function isPlanKind(value: unknown): value is PlanKind {
  return value === 'clinic' || value === 'creator';
}

export const GST_PERCENT = 18;

/** P1.6 — previous same-day consult shorter than this voids the continuation. */
export const SAME_ENCOUNTER_MAX_SECONDS = 120;

export const BILLING_TZ = 'Asia/Kolkata';

export const CAP_REACHED_COPY =
  'You have hit the monthly maximum. Every further consult this month is free.';

/** Levels are required, so no doctor is billed on somebody else's plan. */
export interface MonthlyBillInput extends PlanLevels {
  billableCount: number;
}

export interface MonthlyBill {
  baseMinor: number;
  meteredMinor: number;
  subtotalMinor: number;
  cappedMinor: number;
  gstMinor: number;
  totalMinor: number;
  capReached: boolean;
}

export function computeMonthlyBill(input: MonthlyBillInput): MonthlyBill {
  const billableCount = Math.max(0, Math.floor(input.billableCount));
  const { baseMinor, includedConsults, perConsultMinor, capMinor } = input;
  const meteredCount = Math.max(0, billableCount - includedConsults);
  const meteredMinor = meteredCount * perConsultMinor;
  const subtotalMinor = baseMinor + meteredMinor;
  const capReached = subtotalMinor > capMinor;
  const cappedMinor = Math.min(subtotalMinor, capMinor);
  const gstMinor = Math.round((cappedMinor * GST_PERCENT) / 100);
  const totalMinor = cappedMinor + gstMinor;
  return {
    baseMinor,
    meteredMinor,
    subtotalMinor,
    cappedMinor,
    gstMinor,
    totalMinor,
    capReached,
  };
}

export function isBaseWaived(billingPeriod: string, waivedUntil: string | null | undefined): boolean {
  if (!waivedUntil) return false;
  return billingPeriod <= waivedUntil;
}

/** Whole rupees with GST added. */
export function gstInclusiveRupees(exGstMinor: number): number {
  return Math.round((exGstMinor / 100) * (1 + GST_PERCENT / 100));
}

/** 0 on a flat plan: nothing counts towards a maximum. */
export function consultsUntilCap(billableCount: number, levels: PlanLevels): number {
  if (levels.perConsultMinor === 0) return 0;
  const start = Math.max(0, Math.floor(billableCount));
  if (computeMonthlyBill({ billableCount: start, ...levels }).capReached) return 0;
  let n = start;
  const guard = start + 5000;
  while (!computeMonthlyBill({ billableCount: n + 1, ...levels }).capReached) {
    n += 1;
    if (n >= guard) return 0;
  }
  return n + 1 - start;
}
