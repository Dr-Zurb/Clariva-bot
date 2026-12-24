/**
 * The date on the live Terms of Service and Privacy Policy, and the version a
 * doctor agrees to. The server holds the same two dates
 * (`backend/src/constants/legal-documents.ts`) and refuses any other.
 *
 * Move a date only when its page changes in a way that matters. Every doctor is
 * then asked to agree again (`docs/Legal/README.md`).
 */
export const TERMS_VERSION = "2026-12-23";
export const PRIVACY_VERSION = "2026-12-24";

/** "2026-12-23" as "23 December 2026". */
export function legalDate(version: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${version}T00:00:00Z`));
}
