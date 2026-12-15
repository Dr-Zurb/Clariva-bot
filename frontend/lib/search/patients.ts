/**
 * Patients source for the Cmd-K global palette.
 *
 * Asks the server for up to 8 matches: `GET /api/v1/patients?q=…`, the same
 * search as the Patients page. It does not send `lean=true`: that desk lookup
 * leaves out patients who are linked to the doctor by a visit or a chat but
 * registered elsewhere.
 *
 * Honors the caller's `AbortSignal`, so the palette can cancel a search on the
 * next keystroke.
 *
 * @see frontend/components/layout/GlobalCommandPalette.tsx
 */

import { getPatientsList } from "@/lib/api/patients";
import type { PatientSummary } from "@/types/patient";

/** Result row rendered by the palette. */
export interface PatientSearchHit {
  id: string;
  name: string;
  /** Phone number; null if the row has no phone. */
  phone: string | null;
  /** IG handle — currently always null. Part of the contract so it can be
   *  surfaced without a palette refactor. */
  igHandle: string | null;
}

/** Max hits returned per query (keeps the palette list short + fast). */
const MAX_HITS = 8;
/** Wait for a pause in typing, so a name does not cost a request per letter. */
export const SEARCH_PAUSE_MS = 200;
/** The server rejects a longer `q`. */
const MAX_QUERY_LENGTH = 100;

/** A typed phone number is stored without spaces, dashes or brackets. */
function toServerQuery(query: string): string {
  const trimmed = query.trim();
  const looksLikePhone = /\d/.test(trimmed) && !/[^\d\s()+.-]/.test(trimmed);
  return (looksLikePhone ? trimmed.replace(/\D+/g, "") : trimmed).slice(
    0,
    MAX_QUERY_LENGTH,
  );
}

function pause(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}

function toHit(patient: PatientSummary): PatientSearchHit {
  return {
    id: patient.id,
    name: patient.name,
    phone: patient.phone || null,
    igHandle: null,
  };
}

/**
 * Search for patients matching `query`. Returns up to 8 hits. Throws
 * `AbortError` when cancelled, which the palette swallows.
 */
export async function searchPatients(
  token: string,
  query: string,
  signal?: AbortSignal,
): Promise<PatientSearchHit[]> {
  const q = toServerQuery(query);
  if (!q) return [];
  await pause(SEARCH_PAUSE_MS, signal);
  const { patients } = await getPatientsList(
    token,
    { q, page: 1, pageSize: MAX_HITS },
    signal,
  );
  return patients.map(toHit);
}
