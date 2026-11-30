/**
 * Meta data-deletion callback helpers (public Next.js surface).
 *
 * Meta posts to `axolem.com/data-deletion-callback`. That route hands the
 * signed request to the Express backend (`backend/src/routes/data-deletion.ts`),
 * which verifies it, removes the doctor's Instagram connection, and records a
 * status. The status page reads that status back from the backend.
 *
 * If the backend cannot be reached, the route still answers Meta with a
 * `manual` code. The status page then tells the person to email us with it,
 * because nothing was recorded.
 *
 * Never log the signed payload or the Facebook user id.
 */

import { createHmac } from "crypto";
import { getApiBaseUrl } from "@/lib/api-base";

export const META_CONFIRMATION_CODE_RE =
  /^del-\d{10,}-([a-f0-9]{12}|invalid|manual)$/;

const MANUAL_CODE_RE = /^del-\d{10,}-manual$/;

const BACKEND_TIMEOUT_MS = 8000;

export type DeletionStatus =
  | "received"
  | "completed"
  | "no_match"
  | "failed"
  | "manual"
  | "unknown";

const BACKEND_STATUSES: ReadonlySet<string> = new Set([
  "received",
  "completed",
  "no_match",
  "failed",
  "unknown",
]);

export function generateInvalidConfirmationCode(): string {
  return `del-${Date.now()}-invalid`;
}

export function generateManualConfirmationCode(): string {
  return `del-${Date.now()}-manual`;
}

export function isIssuedConfirmationCode(code: string): boolean {
  return META_CONFIRMATION_CODE_RE.test(code);
}

export function isManualConfirmationCode(code: string): boolean {
  return MANUAL_CODE_RE.test(code);
}

function base64UrlDecode(input: string): Buffer {
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(base64, "base64");
}

/**
 * Verify Meta's `signed_request` and return the payload, or null if the
 * signature is missing/wrong or the body is not JSON.
 */
export function parseSignedRequest(
  signedRequest: string,
  appSecret: string,
): { user_id?: string } | null {
  if (!signedRequest || !appSecret) return null;
  const parts = signedRequest.split(".", 2);
  if (parts.length !== 2) return null;
  const [encodedSig, payload] = parts;
  try {
    const sig = base64UrlDecode(encodedSig);
    const data = JSON.parse(base64UrlDecode(payload).toString("utf8")) as {
      user_id?: string;
    };
    const expectedSig = createHmac("sha256", appSecret).update(payload).digest();
    if (!sig.equals(expectedSig)) return null;
    return data;
  } catch {
    return null;
  }
}

export function getMetaAppSecret(
  env: Record<string, string | undefined> = process.env,
): string {
  return (
    env.META_APP_SECRET?.trim() || env.INSTAGRAM_APP_SECRET?.trim() || ""
  );
}

function backendBase(): string {
  try {
    return getApiBaseUrl();
  } catch {
    return "";
  }
}

function timeoutSignal(): AbortSignal | undefined {
  return typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function"
    ? AbortSignal.timeout(BACKEND_TIMEOUT_MS)
    : undefined;
}

/**
 * Hand Meta's signed request to the backend, which does the real disconnect.
 * Returns the backend's confirmation code, or null when the backend is not
 * configured, cannot be reached, or answers with something unexpected.
 */
export async function forwardDeletionToBackend(
  signedRequest: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  const base = backendBase();
  if (!base) return null;
  try {
    const res = await fetchImpl(`${base}/data-deletion-callback`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ signed_request: signedRequest }).toString(),
      cache: "no-store",
      signal: timeoutSignal(),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { confirmation_code?: unknown };
    const code = body.confirmation_code;
    return typeof code === "string" && isIssuedConfirmationCode(code)
      ? code
      : null;
  } catch {
    return null;
  }
}

/**
 * The status the backend recorded for a confirmation code. A `manual` code was
 * never recorded, so it is answered here. Throws when the backend cannot answer.
 */
export async function lookupDeletionStatus(
  code: string,
  fetchImpl: typeof fetch = fetch,
): Promise<DeletionStatus> {
  if (isManualConfirmationCode(code)) return "manual";
  if (!isIssuedConfirmationCode(code)) return "unknown";

  const base = backendBase();
  if (!base) throw new Error("Backend address is not configured");

  const res = await fetchImpl(
    `${base}/data-deletion-callback/status?code=${encodeURIComponent(code)}`,
    { cache: "no-store", signal: timeoutSignal() },
  );
  if (!res.ok) throw new Error(`Status lookup failed with ${res.status}`);
  const body = (await res.json()) as { status?: unknown };
  return typeof body.status === "string" && BACKEND_STATUSES.has(body.status)
    ? (body.status as DeletionStatus)
    : "unknown";
}
