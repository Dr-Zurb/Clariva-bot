/**
 * Doctor investigation-habit API client.
 *
 * GET  /api/v1/doctors/me/investigation-habits       → { habits }
 * POST /api/v1/doctors/me/investigation-habits/clear → { cleared: true }
 */

import { requireApiBaseUrl } from "@/lib/api-base";
import type { ApiSuccess, ApiError } from "@/lib/api";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import type { InvestigationOrderKind } from "@/types/prescription";

export interface DoctorInvestigationHabit {
  /** `panel:cbc` | `analyte:hb` | `imaging:cxr` | `custom:<typed name>`. Catalog kinds match the order catalog's `value`. */
  key: string;
  kind: InvestigationOrderKind;
  label: string;
  useCount: number;
  lastUsedAt: string;
}

const PATH = "/api/v1/doctors/me/investigation-habits";

function isApiError(json: unknown): json is ApiError {
  return (
    typeof json === "object" &&
    json !== null &&
    "success" in (json as Record<string, unknown>) &&
    (json as { success?: unknown }).success === false
  );
}

async function parseJsonResponse<T>(res: Response): Promise<ApiSuccess<T>> {
  const json = (await res.json().catch(() => ({}))) as ApiSuccess<T> | ApiError;
  if (!res.ok || isApiError(json)) {
    const message = isApiError(json) ? json.error.message : "Request failed";
    const err = new Error(message) as Error & { status?: number };
    err.status = res.ok ? 500 : res.status;
    throw err;
  }
  return json;
}

export async function fetchDoctorInvestigationHabits(
  token: string,
): Promise<DoctorInvestigationHabit[]> {
  const res = await authorizedFetch(`${requireApiBaseUrl()}${PATH}`, {
    method: "GET",
    token,
    cache: "no-store",
  });
  const json = await parseJsonResponse<{ habits: DoctorInvestigationHabit[] }>(res);
  return json.data.habits ?? [];
}

export async function clearDoctorInvestigationHabit(
  token: string,
  key: string,
): Promise<void> {
  const res = await authorizedFetch(`${requireApiBaseUrl()}${PATH}/clear`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    token,
    body: JSON.stringify({ key }),
    cache: "no-store",
  });
  await parseJsonResponse<{ cleared: true }>(res);
}
