/**
 * Signup/signin email preflight (auth-password · AP-D17 + signup-orphan harden).
 * Calls the public backend endpoint — no Bearer token.
 *
 * `finished` tells a full account from one left halfway: Supabase creates the
 * user, and marks the address confirmed, as soon as a code is asked for.
 */

import { requireApiBaseUrl } from "@/lib/api-base";

export type EmailStatusResult =
  | { ok: true; exists: boolean; confirmed: boolean; finished: boolean }
  | { ok: false; message: string; unavailable?: boolean };

/**
 * Returns whether an account already exists for this email, and whether it was
 * finished. On network/API failure, returns ok:false so the caller can
 * surface a generic error (do not proceed to OTP — better fail closed than
 * send a code to a finished account as if it were a new signup).
 */
export async function checkEmailStatus(
  email: string
): Promise<EmailStatusResult> {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) {
    return { ok: false, message: "Please enter your email." };
  }

  try {
    const res = await fetch(
      `${requireApiBaseUrl()}/api/v1/auth/email-status`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
        cache: "no-store",
      }
    );
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      data?: { exists?: boolean; confirmed?: boolean; finished?: boolean };
      error?: { message?: string };
    };

    if (!res.ok || json.success === false) {
      if (res.status === 429) {
        return {
          ok: false,
          message: "Too many requests. Wait a moment and try again.",
        };
      }
      // Older production backends do not mount this route yet. Callers that
      // can continue without preflight (password sign-in / signup OTP) should
      // check `unavailable` instead of blocking the doctor.
      if (res.status === 404) {
        return {
          ok: false,
          unavailable: true,
          message: "Could not verify email. Please try again.",
        };
      }
      return {
        ok: false,
        message: "Could not verify email. Please try again.",
      };
    }

    const exists = json.data?.exists === true;
    // Fail closed: missing `confirmed` from an older backend → treat as confirmed
    // when exists, so we never silently re-OTP a real account.
    const confirmed = exists
      ? json.data?.confirmed !== false
      : json.data?.confirmed === true;
    return {
      ok: true,
      exists,
      confirmed,
      // An older backend does not send it: go by `confirmed`, as before.
      finished: json.data?.finished ?? confirmed,
    };
  } catch {
    return {
      ok: false,
      message: "Could not verify email. Please try again.",
    };
  }
}
