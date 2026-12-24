/** What a doctor agreed to: /api/v1/agreements. */

import type { ApiError, ApiSuccess } from "@/lib/api";
import { requireApiBaseUrl } from "@/lib/api-base";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal/versions";

export interface AgreementStatus {
  agreed: boolean;
  documents: Array<{ document: string; version: string; agreedAt: string | null }>;
  /** When "Later" stops working. Null until the doctor first chooses it. */
  laterUntil: string | null;
  canChooseLater: boolean;
}

async function call(
  token: string,
  method: "GET" | "POST",
  path = "",
  body?: unknown,
): Promise<AgreementStatus> {
  const res = await authorizedFetch(`${requireApiBaseUrl()}/api/v1/agreements${path}`, {
    method,
    token,
    cache: "no-store",
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const json = (await res.json().catch(() => null)) as
    | ApiSuccess<AgreementStatus>
    | ApiError
    | null;
  if (!res.ok || !json || json.success !== true) {
    const message = json && json.success === false ? json.error.message : "Something went wrong";
    throw Object.assign(new Error(message), { status: res.status });
  }
  return json.data;
}

export const fetchAgreementStatus = (token: string) => call(token, "GET");

/** Agrees to the versions this website is showing. The server refuses old ones. */
export const agreeToTerms = (token: string) =>
  call(token, "POST", "", {
    documents: [
      { document: "terms", version: TERMS_VERSION },
      { document: "privacy", version: PRIVACY_VERSION },
    ],
  });

export const agreeLater = (token: string) => call(token, "POST", "/later", {});
