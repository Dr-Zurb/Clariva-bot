/**
 * The documents a doctor agrees to, and the version in force.
 *
 * A version is the "Last updated" date on the page. The website holds the same
 * dates in `frontend/lib/legal/versions.ts`; `legal-documents.test.ts` fails if
 * the two differ. Moving a date asks every doctor again.
 *
 * The Patient Data Agreement joins this list after a lawyer has read it
 * (`docs/Legal/drafts/2-clinic-data-agreement.md`).
 */

export const LEGAL_DOCUMENTS = [
  { document: 'terms', version: '2026-12-23' },
  { document: 'privacy', version: '2026-12-24' },
] as const;

export type LegalDocument = (typeof LEGAL_DOCUMENTS)[number]['document'];

/** How long "Later" works, counted from the first time a doctor chooses it. */
export const AGREEMENT_LATER_DAYS = 14;

/** Names the exact set of versions, so a new version starts a new "Later". */
export const LEGAL_DOCUMENT_SET = LEGAL_DOCUMENTS.map(
  ({ document, version }) => `${document}:${version}`
).join(',');
