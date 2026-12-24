/**
 * The name, qualification, and registration number a doctor's post must show
 * (NMC notice R-13014/01/2024-Ethics, 6 Oct 2026).
 *
 * The name, the council, and the number come only from a verified registration.
 * Never log any of them, and never log the line.
 */

import { getSupabaseAdminClient } from '../config/database';
import { stripDoctorPrefix } from '../utils/doctor-name';
import { InternalError } from '../utils/errors';
import { handleSupabaseError } from '../utils/db-helpers';

/** Instagram's limit for a caption. */
export const CAPTION_MAX = 2200;

export type RegistrationLineStatus = 'ready' | 'no_qualification' | 'in_review' | 'not_verified';

export type RegistrationLine = {
  /** Null until the registration is verified. */
  line: string | null;
  status: RegistrationLineStatus;
};

type VerificationRow = {
  status: string;
  full_name: string | null;
  registration_number: string | null;
  council_state: string | null;
};

function oneLine(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function doctorName(fullName: string): string {
  return `Dr ${stripDoctorPrefix(fullName)}`;
}

/** The council is typed by the doctor, so a bare state is not turned into a council's name. */
function registeredWith(council: string, number: string): string {
  if (/council|commission|\bNMC\b|\bMCI\b/i.test(council)) {
    return `Registered with ${council}, Reg. No. ${number}`;
  }
  const place = council ? ` (${council})` : '';
  return `Registered medical practitioner, Reg. No. ${number}${place}`;
}

export type RegistrationFacts = {
  status: 'verified' | 'in_review' | 'not_verified';
  /** "Dr Asha Verma". Empty until verified, like the number and the council. */
  name: string;
  number: string;
  council: string;
  qualification: string;
};

export async function readRegistrationFacts(
  doctorId: string,
  correlationId: string
): Promise<RegistrationFacts> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  const [verification, settings] = await Promise.all([
    admin
      .from('doctor_verification')
      .select('status, full_name, registration_number, council_state')
      .eq('doctor_id', doctorId)
      .maybeSingle(),
    admin.from('doctor_settings').select('qualifications').eq('doctor_id', doctorId).maybeSingle(),
  ]);
  if (verification.error) handleSupabaseError(verification.error, correlationId);
  if (settings.error) handleSupabaseError(settings.error, correlationId);

  const row = verification.data as VerificationRow | null;
  const name = oneLine(row?.full_name);
  const number = oneLine(row?.registration_number);
  const qualification = oneLine(
    (settings.data as { qualifications?: string | null } | null)?.qualifications
  );
  if (row?.status !== 'verified' || !name || !number) {
    const status = row?.status === 'pending_review' ? 'in_review' : 'not_verified';
    return { status, name: '', number: '', council: '', qualification };
  }
  return {
    status: 'verified',
    name: doctorName(name),
    number,
    council: oneLine(row.council_state),
    qualification,
  };
}

/** "Dr Asha Verma, MD Dermatology" */
export function nameWithQualification(facts: RegistrationFacts): string {
  return facts.qualification ? `${facts.name}, ${facts.qualification}` : facts.name;
}

export async function getRegistrationLine(
  doctorId: string,
  correlationId: string
): Promise<RegistrationLine> {
  const facts = await readRegistrationFacts(doctorId, correlationId);
  if (facts.status !== 'verified') return { line: null, status: facts.status };
  return {
    line: `${nameWithQualification(facts)}\n${registeredWith(facts.council, facts.number)}`,
    status: facts.qualification ? 'ready' : 'no_qualification',
  };
}

/**
 * The caption as it is posted. The doctor's own words are never cut to make
 * room, so a caption that leaves no space goes out as it was written.
 */
export function withRegistrationLine(
  caption: string | undefined,
  line: string | null | undefined
): string | undefined {
  if (!line) return caption;
  if (!caption) return line;
  if (caption.includes(line)) return caption;
  const joined = `${caption}\n\n${line}`;
  return joined.length > CAPTION_MAX ? caption : joined;
}
