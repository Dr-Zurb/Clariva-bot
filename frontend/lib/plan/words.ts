/** Words and sums about plans that more than one screen shows. */

import { CREATOR_PLAN } from "@/components/marketing/plans";
import type { DoctorPlan } from "@/lib/api/plan";
import { formatCurrencyINR, formatDate } from "@/lib/format-date";

export const PLAN_NAMES: Record<string, string> = {
  clinic: "Clinic",
  creator: "Creator",
  custom: "Custom",
  standard: "Older plan",
};

export const CREATOR_PRICE = formatCurrencyINR(CREATOR_PLAN.monthly);

/** YYYY-MM-01 as "January 2027". */
export function monthName(period: string): string {
  const [year, month] = period.split("-").map(Number);
  if (!year || !month) return period;
  return formatDate(new Date(Date.UTC(year, month - 1, 1)), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** What Creator adds to this doctor's price each month. */
export function creatorAdds(plan: DoctorPlan): string {
  return formatCurrencyINR(CREATOR_PLAN.monthly - plan.monthlyMinor / 100);
}
