/**
 * The asking doctor's patient names, for the Halo Sense mask only.
 * Read on the server, filtered by doctor. Never logged. Never shared across doctors.
 * A failed read returns an empty book and available: false. The ask still runs the pattern mask.
 * Each table contributes its newest 2000 names. Older rows past that stay on the pattern mask.
 */

import { getSupabaseAdminClient } from '../../config/database';

export const PATIENT_NAME_CAP = 2000;
export const PATIENT_NAME_CACHE_MS = 5 * 60 * 1000;

/**
 * Ordinary words that are also used as names.
 * These match only when capitalized or next to a name cue.
 * Asha, Sunny, and Rose are the examples. Very short names (under 3 letters) follow the same rule.
 */
const CUE_ONLY = new Set([
  'asha',
  'sunny',
  'rose',
  'ruby',
  'joy',
  'hope',
  'faith',
  'grace',
  'iris',
  'lily',
  'daisy',
  'amber',
  'sky',
  'rain',
  'star',
  'prince',
  'king',
  'queen',
  'baby',
  'angel',
  'happy',
  'lucky',
  'gold',
  'silver',
  'pearl',
  'coral',
  'ivy',
  'may',
  'june',
  'april',
  'august',
]);

export interface PatientNameBook {
  names: string[];
  cueNames: string[];
  available: boolean;
}

export interface PatientNameLoad {
  patients: readonly string[];
  appointments: readonly string[];
}

interface NameCache {
  at: number;
  book: PatientNameBook;
}

const cache = new Map<string, NameCache>();

export function clearPatientNameCache(): void {
  cache.clear();
}

export function classifyPatientNames(raw: readonly string[]): Pick<PatientNameBook, 'names' | 'cueNames'> {
  const names: string[] = [];
  const cueNames: string[] = [];
  const seen = new Set<string>();
  for (const value of raw) {
    for (const part of nameParts(value)) {
      if (seen.has(part)) continue;
      seen.add(part);
      if (part.length < 2) continue;
      if (part.length < 3 || CUE_ONLY.has(part)) cueNames.push(part);
      else names.push(part);
      if (names.length + cueNames.length >= PATIENT_NAME_CAP) {
        return { names, cueNames };
      }
    }
  }
  return { names, cueNames };
}

export async function readDoctorPatientNames(
  doctorId: string,
  _correlationId: string,
  deps?: { load?: (doctorId: string) => Promise<PatientNameLoad | null>; now?: () => number }
): Promise<PatientNameBook> {
  const now = deps?.now ?? Date.now;
  const hit = cache.get(doctorId);
  if (hit && now() - hit.at < PATIENT_NAME_CACHE_MS) return hit.book;
  try {
    const load = deps?.load ?? loadDoctorNames;
    const rows = await load(doctorId);
    if (!rows) return { names: [], cueNames: [], available: false };
    const book: PatientNameBook = {
      ...classifyPatientNames([...rows.patients, ...rows.appointments]),
      available: true,
    };
    cache.set(doctorId, { at: now(), book });
    return book;
  } catch {
    return { names: [], cueNames: [], available: false };
  }
}

async function loadDoctorNames(doctorId: string): Promise<PatientNameLoad | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const [patients, appointments] = await Promise.all([
    admin
      .from('patients')
      .select('name')
      .eq('doctor_id', doctorId)
      .order('created_at', { ascending: false })
      .limit(PATIENT_NAME_CAP),
    admin
      .from('appointments')
      .select('patient_name')
      .eq('doctor_id', doctorId)
      .order('created_at', { ascending: false })
      .limit(PATIENT_NAME_CAP),
  ]);
  if (patients.error || appointments.error) return null;
  const patientRows = (patients.data ?? []) as { name?: string | null }[];
  const appointmentRows = (appointments.data ?? []) as { patient_name?: string | null }[];
  return {
    patients: patientRows.map((row) => row.name ?? ''),
    appointments: appointmentRows.map((row) => row.patient_name ?? ''),
  };
}

function nameParts(value: string): string[] {
  const full = norm(value);
  if (!full) return [];
  const first = full.split(' ')[0] ?? '';
  if (!first || first === full) return [full];
  return [full, first];
}

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
