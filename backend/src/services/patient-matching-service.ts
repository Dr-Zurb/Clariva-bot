/**
 * Patient Matching Service (e-task-2)
 *
 * Fuzzy matching for "booking for someone else" to suggest "Same person?" and avoid duplicates.
 * Phone last-10 required; name similarity, age ±2, gender as optional boost.
 * No PHI in logs (COMPLIANCE.md).
 */

import { getSupabaseAdminClient } from '../config/database';
import { InternalError } from '../utils/errors';
import { handleSupabaseError } from '../utils/db-helpers';
import type { Patient } from '../types';

export interface PossiblePatientMatch {
  patientId: string;
  name: string;
  phone: string;
  age?: number | null;
  gender?: string | null;
  medicalRecordNumber?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  altPhone?: string | null;
  confidence: number;
}

const CONFIDENCE_THRESHOLD = 0.5;
const IDENTITY_CONFIDENCE_THRESHOLD = 0.7;
const IDENTITY_AGE_TOLERANCE = 3;
const MAX_MATCHES = 5;

type DoctorOwnedPatientRow = Pick<
  Patient,
  | 'id'
  | 'name'
  | 'phone'
  | 'age'
  | 'gender'
  | 'medical_record_number'
  | 'guardian_name'
  | 'guardian_relation'
  | 'alt_phone'
  | 'archived_at'
>;

/** PostgREST returns at most 1000 rows per request; page past it. */
const OWNED_PATIENTS_PAGE = 1000;

const OWNED_PATIENT_SELECTS = [
  'id, name, phone, age, gender, medical_record_number, guardian_name, guardian_relation, alt_phone, archived_at',
  'id, name, phone, age, gender, medical_record_number, guardian_name, guardian_relation, alt_phone',
  'id, name, phone, age, gender, medical_record_number',
] as const;

async function loadDoctorOwnedPatients(
  admin: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  doctorId: string,
  correlationId: string,
  opts: { activeOnly?: boolean } = {}
): Promise<DoctorOwnedPatientRow[]> {
  const page = (selectIdx: number, from: number, withCount: boolean) => {
    let q = admin
      .from('patients')
      .select(OWNED_PATIENT_SELECTS[selectIdx], withCount ? { count: 'exact' } : undefined)
      .eq('doctor_id', doctorId);
    // Only the first select has archived_at (older schemas fall back without it).
    if (opts.activeOnly && selectIdx === 0) q = q.is('archived_at', null);
    return q.order('id', { ascending: true }).range(from, from + OWNED_PATIENTS_PAGE - 1);
  };

  // First page also returns the total, so the rest can be fetched together
  // (a doctor with thousands of imported patients used to pay one round trip
  // per 1,000 rows, one after another).
  let selectIdx = 0;
  let first: Awaited<ReturnType<typeof page>>;
  for (;;) {
    first = await page(selectIdx, 0, true);
    if (!first.error) break;
    const msg = first.error.message ?? '';
    if (selectIdx === 0 && /archived_at/i.test(msg)) {
      selectIdx = 1;
      continue;
    }
    if (selectIdx < 2 && /guardian_name|alt_phone/i.test(msg)) {
      selectIdx = 2;
      continue;
    }
    handleSupabaseError(first.error, correlationId);
  }

  const out = [...((first.data ?? []) as unknown as DoctorOwnedPatientRow[])];
  if (out.length < OWNED_PATIENTS_PAGE) return out;

  // Without a total (count unavailable), the loop below reads on page by page.
  const total = first.count ?? 0;
  const starts: number[] = [];
  for (let from = OWNED_PATIENTS_PAGE; from < total; from += OWNED_PATIENTS_PAGE) {
    starts.push(from);
  }
  const rest = await Promise.all(starts.map((from) => page(selectIdx, from, false)));
  for (const res of rest) {
    if (res.error) handleSupabaseError(res.error, correlationId);
    out.push(...((res.data ?? []) as unknown as DoctorOwnedPatientRow[]));
  }

  // A patient registered between the count and the pages can push one row
  // past the counted range; read on until a short page, as before.
  let lastLen = rest.length ? (rest[rest.length - 1].data ?? []).length : out.length;
  let from = OWNED_PATIENTS_PAGE * (starts.length + 1);
  while (lastLen === OWNED_PATIENTS_PAGE) {
    const res = await page(selectIdx, from, false);
    if (res.error) handleSupabaseError(res.error, correlationId);
    const rows = (res.data ?? []) as unknown as DoctorOwnedPatientRow[];
    out.push(...rows);
    lastLen = rows.length;
    from += OWNED_PATIENTS_PAGE;
  }
  return out;
}

/**
 * Normalize phone to last 10 digits (strip country code, spaces).
 */
function normalizePhoneLast10(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

/**
 * Levenshtein distance between two strings.
 */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array(m + 1)
    .fill(null)
    .map(() => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

/**
 * Name similarity score 0–1. Uses Levenshtein; exact=1, high similarity=0.8+, partial=0.5+.
 */
function nameSimilarity(inputName: string, dbName: string): number {
  const a = inputName.trim().toLowerCase().replace(/\s+/g, ' ');
  const b = dbName.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  const dist = levenshtein(a, b);
  const ratio = 1 - dist / maxLen;
  if (ratio >= 0.9) return 0.95;
  if (ratio >= 0.8) return 0.85;
  if (ratio >= 0.6) return 0.7;
  if (ratio >= 0.4) return 0.55;
  if (a.includes(b) || b.includes(a)) return 0.6;
  return Math.max(0, ratio);
}

/**
 * Find possible patient matches for "booking for someone else".
 * Scoped to patients owned by this doctor (`patients.doctor_id`).
 *
 * @param doctorId - Doctor UUID
 * @param phone - Patient phone (required)
 * @param name - Patient name (required for name scoring)
 * @param age - Optional; ±2 years boosts confidence
 * @param gender - Optional; exact match boosts confidence
 * @param correlationId - For audit
 * @param guardianName - Optional; similar guardian name boosts confidence
 * @returns Top matches with confidence >= threshold, sorted by confidence desc
 */
export async function findPossiblePatientMatches(
  doctorId: string,
  phone: string,
  name: string,
  age?: number | null,
  gender?: string | null,
  correlationId?: string,
  guardianName?: string | null
): Promise<PossiblePatientMatch[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const phoneLast10 = normalizePhoneLast10(phone);
  const inputName = name.trim();
  if (!inputName) {
    return [];
  }

  const hasPhone = phoneLast10.length >= 10;
  const inputGuardian = (guardianName ?? '').trim();
  const hasIdentityHint = age != null || Boolean(inputGuardian);
  if (!hasPhone && !hasIdentityHint) {
    return [];
  }

  // Doctor-owned rows only. Do not `.in(id, appointmentIds)` — a few hundred
  // UUIDs overflow undici response headers and 500 the register form.
  // Archived rows are skipped below anyway; leaving them out of the read
  // keeps the pages few for doctors with archived imports.
  const patients = await loadDoctorOwnedPatients(admin, doctorId, correlationId ?? '', {
    activeOnly: true,
  });
  if (patients.length === 0) return [];

  const gNorm = (s: string) =>
    s.trim().toLowerCase().replace(/^(m|male)$/, 'male').replace(/^(f|female)$/, 'female');

  const matches: PossiblePatientMatch[] = [];
  for (const p of patients) {
    if (p.archived_at) continue;
    const pPhoneLast10 = normalizePhoneLast10(p.phone);
    const pAltLast10 = p.alt_phone ? normalizePhoneLast10(p.alt_phone) : '';
    const phoneHit = hasPhone && (pPhoneLast10 === phoneLast10 || pAltLast10 === phoneLast10);

    const nameScore = nameSimilarity(inputName, p.name);
    const ageOk = age != null && p.age != null && Math.abs(age - p.age) <= IDENTITY_AGE_TOLERANCE;
    const guardianScore =
      inputGuardian && p.guardian_name ? nameSimilarity(inputGuardian, p.guardian_name) : 0;
    const guardianOk = guardianScore >= 0.7;
    const genderMismatch = Boolean(
      gender && p.gender && gNorm(gender) !== gNorm(p.gender)
    );

    let confidence = nameScore;
    let threshold = CONFIDENCE_THRESHOLD;

    if (phoneHit) {
      if (age != null && p.age != null && Math.abs(age - p.age) <= 2) confidence += 0.1;
      if (gender && p.gender && !genderMismatch) confidence += 0.05;
      if (guardianOk) confidence += 0.15;
    } else if (hasIdentityHint) {
      if (nameScore < 0.7 || (!ageOk && !guardianOk) || genderMismatch) continue;
      threshold = IDENTITY_CONFIDENCE_THRESHOLD;
      if (ageOk) confidence += 0.1;
      if (guardianOk) confidence += 0.15;
    } else {
      continue;
    }

    confidence = Math.min(1, confidence);

    if (confidence >= threshold) {
      matches.push({
        patientId: p.id,
        name: p.name,
        phone: p.phone,
        age: p.age ?? undefined,
        gender: p.gender ?? undefined,
        medicalRecordNumber: p.medical_record_number,
        guardianName: p.guardian_name ?? undefined,
        guardianRelation: p.guardian_relation ?? undefined,
        altPhone: p.alt_phone ?? undefined,
        confidence,
      });
    }
  }

  matches.sort((a, b) => b.confidence - a.confidence);
  return matches.slice(0, MAX_MATCHES);
}

/** Patient summary for possible-duplicates list (e-task-6). */
export interface DuplicateGroupPatient {
  id: string;
  name: string;
  phone: string;
  age?: number | null;
  gender?: string | null;
  medicalRecordNumber?: string | null;
}

/**
 * List possible duplicate patient groups for a doctor (e-task-6).
 * Groups patients by same phone last-10 + similar name. Returns groups of 2+.
 *
 * @param doctorId - Doctor UUID
 * @param correlationId - For audit
 * @returns Groups of patients that might be duplicates
 */
export async function listPossibleDuplicates(
  doctorId: string,
  correlationId: string
): Promise<{ groups: DuplicateGroupPatient[][] }> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const patients = await loadDoctorOwnedPatients(admin, doctorId, correlationId);
  if (patients.length === 0) return { groups: [] };

  const patientList = (patients ?? []) as Pick<
    Patient,
    'id' | 'name' | 'phone' | 'age' | 'gender' | 'medical_record_number'
  >[];

  // Exclude merged patients
  const activePatients = patientList.filter(
    (p) => p.name !== '[Merged]' && !(p.phone ?? '').startsWith('merged-')
  );

  // Group by phone last-10; within each group, find name-similar pairs
  const byPhone = new Map<string, typeof activePatients>();
  for (const p of activePatients) {
    const last10 = normalizePhoneLast10(p.phone);
    if (last10.length < 10) continue;
    const list = byPhone.get(last10) ?? [];
    list.push(p);
    byPhone.set(last10, list);
  }

  const groups: DuplicateGroupPatient[][] = [];
  for (const [, list] of byPhone) {
    if (list.length < 2) continue;
    // Same phone + 2+ patients = possible duplicates
    const group: DuplicateGroupPatient[] = list.map((p) => ({
      id: p.id,
      name: p.name,
      phone: p.phone,
      age: p.age ?? undefined,
      gender: p.gender ?? undefined,
      medicalRecordNumber: p.medical_record_number,
    }));
    groups.push(group);
  }

  return { groups };
}
