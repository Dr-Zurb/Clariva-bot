/** A doctor's plan: /api/v1/billing/plan, and the owner's changes to it. */

import type { ApiError, ApiSuccess } from "@/lib/api";
import { requireApiBaseUrl } from "@/lib/api-base";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import type { PlanChoice } from "@/lib/plan/choice";

export interface DoctorPlan {
  /** clinic, creator, or an older plan: standard, custom. */
  plan: string;
  /** The monthly price before GST, in paise. */
  monthlyMinor: number;
  /** False means Social can be looked at and not used. */
  socialOpen: boolean;
  /** A change waiting for the first of a month, YYYY-MM-01. */
  next: { plan: PlanChoice; from: string } | null;
  /** The last free month, YYYY-MM-01. */
  freeUntil: string | null;
  /** False on an agreed price. The owner changes those. */
  canChange: boolean;
  /** False on the free start, where AxoAid has a total number of questions. */
  paying: boolean;
  /** The owner's own account. Everything is open and nothing is charged. */
  owner?: boolean;
}

async function call(
  token: string,
  method: "GET" | "POST" | "PATCH",
  path: string,
  body?: unknown,
): Promise<DoctorPlan> {
  const res = await authorizedFetch(`${requireApiBaseUrl()}/api/v1${path}`, {
    method,
    token,
    cache: "no-store",
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const json = (await res.json().catch(() => null)) as ApiSuccess<DoctorPlan> | ApiError | null;
  if (!res.ok || !json || json.success !== true) {
    const message = json && json.success === false ? json.error.message : "Something went wrong";
    throw Object.assign(new Error(message), { status: res.status });
  }
  return json.data;
}

export const fetchMyPlan = (token: string) => call(token, "GET", "/billing/plan");

/** Up works at once. Down starts on the first of the next month. */
export const changeMyPlan = (token: string, plan: PlanChoice) =>
  call(token, "POST", "/billing/plan", { plan });

/** The owner's change, from the Doctors page. It starts at once. */
export const changeDoctorPlan = (
  token: string,
  doctorId: string,
  change: { plan?: PlanChoice; freeUntil?: string | null; paying?: boolean },
) => call(token, "PATCH", `/admin/doctors/${doctorId}/plan`, change);
