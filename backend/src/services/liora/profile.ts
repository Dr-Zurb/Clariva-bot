/**
 * Halo Sense profile. Specialty is read from doctor_settings and is not stored here.
 * City, languages, and claims are the only fields this service writes.
 * Values are not logged.
 */

import { SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseAdminClient } from '../../config/database';
import { env } from '../../config/env';
import { ForbiddenError, ServiceUnavailableError, ValidationError } from '../../utils/errors';
import type { LioraProfileFields, LioraStore } from './store';
import { createSupabaseLioraStore } from './store';

export const HALO_SENSE_CITY_LIMIT = 80;
export const HALO_SENSE_LANGUAGE_LIMIT = 40;
export const HALO_SENSE_LANGUAGE_COUNT = 8;
export const HALO_SENSE_CLAIM_LIMIT = 160;
export const HALO_SENSE_CLAIM_COUNT = 12;
export const HALO_SENSE_PROFILE_EMPTY = 'No profile yet.';

export interface HaloSenseProfile extends LioraProfileFields {
  specialty: string | null;
}

export interface HaloSenseProfilePatch {
  city?: string | null;
  languages?: string[];
  claims?: string[];
}

export interface HaloSenseProfileDeps {
  store: LioraStore;
  specialty: (doctorId: string) => Promise<string | null>;
  enabled: boolean;
}

function defaultDeps(): HaloSenseProfileDeps {
  return {
    store: createSupabaseLioraStore(),
    specialty: readSpecialty,
    enabled: env.LIORA_ENABLED,
  };
}

function requireOn(enabled: boolean): void {
  if (!enabled) throw new ForbiddenError('Halo Sense is off.');
}

function uniqueLines(lines: readonly string[]): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const line of lines) {
    const key = line.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(line.trim());
  }
  return next;
}

export function formatHaloSenseProfile(profile: HaloSenseProfile): string {
  const lines: string[] = [];
  if (profile.specialty) lines.push(`Specialty: ${profile.specialty}`);
  if (profile.city) lines.push(`City: ${profile.city}`);
  if (profile.languages.length > 0) lines.push(`Languages: ${profile.languages.join(', ')}`);
  if (profile.claims.length > 0) {
    lines.push(`Will not claim:\n${profile.claims.map((claim) => `- ${claim}`).join('\n')}`);
  }
  return lines.join('\n');
}

export async function profileTextForSkill(doctorId: string, deps?: Partial<HaloSenseProfileDeps>): Promise<string | null> {
  try {
    const profile = await getHaloSenseProfile(doctorId, { ...deps, enabled: true });
    const text = formatHaloSenseProfile(profile);
    return text.length > 0 ? text : HALO_SENSE_PROFILE_EMPTY;
  } catch {
    return null;
  }
}

async function readSpecialty(doctorId: string): Promise<string | null> {
  const client = getSupabaseAdminClient();
  if (!client) throw new ServiceUnavailableError('Halo Sense is not available right now.');
  return specialtyFrom(client, doctorId);
}

async function specialtyFrom(client: SupabaseClient, doctorId: string): Promise<string | null> {
  const { data, error } = await client
    .from('doctor_settings')
    .select('specialty')
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) throw new ServiceUnavailableError('Halo Sense is not available right now.');
  const specialty = (data as { specialty: string | null } | null)?.specialty?.trim() ?? '';
  return specialty.length > 0 ? specialty : null;
}

export async function getHaloSenseProfile(
  doctorId: string,
  deps?: Partial<HaloSenseProfileDeps>
): Promise<HaloSenseProfile> {
  const full = { ...defaultDeps(), ...deps };
  requireOn(full.enabled);
  const [fields, specialty] = await Promise.all([
    full.store.getProfile(doctorId),
    full.specialty(doctorId),
  ]);
  return { ...fields, specialty };
}

export async function patchHaloSenseProfile(
  doctorId: string,
  patch: HaloSenseProfilePatch,
  deps?: Partial<HaloSenseProfileDeps>
): Promise<HaloSenseProfile> {
  const full = { ...defaultDeps(), ...deps };
  requireOn(full.enabled);
  const current = await full.store.getProfile(doctorId);
  const city = patch.city === undefined ? current.city : patch.city?.trim() || null;
  const languages = patch.languages === undefined ? current.languages : uniqueLines(patch.languages);
  const claims = patch.claims === undefined ? current.claims : uniqueLines(patch.claims);
  if (languages.length > HALO_SENSE_LANGUAGE_COUNT || claims.length > HALO_SENSE_CLAIM_COUNT) {
    throw new ValidationError('That list is too long.');
  }
  await full.store.saveProfile(doctorId, { city, languages, claims });
  return { city, languages, claims, specialty: await full.specialty(doctorId) };
}

export async function clearHaloSenseProfile(
  doctorId: string,
  deps?: Partial<HaloSenseProfileDeps>
): Promise<HaloSenseProfile> {
  const full = { ...defaultDeps(), ...deps };
  requireOn(full.enabled);
  await full.store.clearProfile(doctorId);
  return {
    city: null,
    languages: [],
    claims: [],
    specialty: await full.specialty(doctorId),
  };
}
