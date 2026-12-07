/**
 * Import unique patients from a gov OPD "Patient Listing Report" .xlsx onto
 * one doctor account. One patient per 15-digit CR No. (latest visit wins).
 *
 * - Patient ID (MRN) = the CR No., so the desk finds them by the number on
 *   their gov card. New desk patients keep the normal P-00001 flow.
 * - Mobile is left empty: the export masks it. The desk asks for the mobile
 *   at the first visit; booking and check-in are blocked until it is saved.
 * - Age is brought forward to today from the age at the last visit.
 * - No visits, no messages, no consent claimed (consent_status = pending).
 * - Re-running is safe: rows already imported are left untouched, so a mobile
 *   added at the desk is never overwritten.
 *
 * Run from backend (dry run by default, writes nothing):
 *   npx ts-node -r dotenv/config scripts/import-gov-opd-xlsx.ts \
 *     --email <doctor login email> --xlsx "~/Desktop/Patient Listing Report.xlsx"
 *   ...same... --apply
 *
 * Prints counts only. Never logs names, CR numbers or mobiles.
 */
import { createHash, randomUUID } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { homedir } from 'os';
import { resolve } from 'path';
import { getSupabaseAdminClient } from '../src/config/database';
import { logAuditEvent } from '../src/utils/audit-logger';
import { argValue, chunk, findAuthUserIdByEmail } from './lib/find-auth-user-by-email';
import { uniquePatientsFromVisits, type GovOpdPatient } from './lib/parse-gov-patient-listing';
import { ageNowFromVisit, parseGovPatientListingXlsx } from './lib/parse-gov-patient-listing-xlsx';

export const IMPORT_CONSENT_METHOD = 'gov_opd_xlsx_import';
const UUID_NAMESPACE = 'c2700001-2026-4c07-a000-000000001207';
const INSERT_CHUNK = 200;
const LOOKUP_CHUNK = 100;

function expandHome(p: string): string {
  return p.startsWith('~/') ? resolve(homedir(), p.slice(2)) : resolve(p);
}

/** Stable per-doctor id so a re-run maps to the same rows. */
function patientIdFor(doctorId: string, cr: string): string {
  const ns = Buffer.from(UUID_NAMESPACE.replace(/-/g, ''), 'hex');
  const hash = createHash('sha1').update(ns).update(`${doctorId}:${cr}`, 'utf8').digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function toPatientRow(p: GovOpdPatient, doctorId: string, now: Date) {
  return {
    id: patientIdFor(doctorId, p.cr),
    name: p.name,
    phone: '',
    age: ageNowFromVisit(p.ageYears, p.lastVisitDate, now),
    gender: p.gender,
    guardian_name: p.fatherName,
    guardian_relation: p.fatherName ? 'father' : null,
    medical_record_number: p.cr,
    doctor_id: doctorId,
    platform: null,
    platform_external_id: null,
    consent_status: 'pending',
    consent_method: IMPORT_CONSENT_METHOD,
    registered_via: 'import',
    created_by: doctorId,
  };
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const email = argValue('--email');
  const xlsxArg = argValue('--xlsx');
  if (!email || !xlsxArg) {
    console.error('Usage: --email <doctor email> --xlsx <report.xlsx> [--apply]');
    process.exit(1);
  }
  const xlsxPath = expandHome(xlsxArg);
  if (!existsSync(xlsxPath)) {
    console.error('xlsx file not found');
    process.exit(1);
  }

  const { visits, skipped } = parseGovPatientListingXlsx(readFileSync(xlsxPath));
  const patients = uniquePatientsFromVisits(visits);
  const withFather = patients.filter((p) => p.fatherName).length;
  const genders = patients.reduce<Record<string, number>>((acc, p) => {
    acc[p.gender] = (acc[p.gender] ?? 0) + 1;
    return acc;
  }, {});
  console.log(`Visit rows read: ${visits.length}`);
  console.log(`Rows skipped: ${JSON.stringify(skipped)}`);
  console.log(`Unique patients (by CR No.): ${patients.length}`);
  console.log(`  with father name: ${withFather}, without: ${patients.length - withFather}`);
  console.log(`  by sex: ${JSON.stringify(genders)}`);

  const admin = getSupabaseAdminClient();
  if (!admin) {
    console.error('Admin client unavailable (check SUPABASE_SERVICE_ROLE_KEY)');
    process.exit(1);
  }
  const doctorId = await findAuthUserIdByEmail(admin, email);
  if (!doctorId) {
    console.error('No account found for that email');
    process.exit(1);
  }

  const now = new Date();
  const rows = patients.map((p) => toPatientRow(p, doctorId, now));

  // Already imported (same id) → leave untouched. MRN used by any other row → skip.
  const existingIds = new Set<string>();
  const mrnTaken = new Set<string>();
  for (const group of chunk(rows, LOOKUP_CHUNK)) {
    const { data: byId, error: idErr } = await admin
      .from('patients')
      .select('id')
      .in(
        'id',
        group.map((r) => r.id)
      );
    if (idErr) {
      console.error('Lookup failed:', idErr.message);
      process.exit(1);
    }
    for (const r of byId ?? []) existingIds.add(String(r.id));

    const { data: byMrn, error: mrnErr } = await admin
      .from('patients')
      .select('id, medical_record_number')
      .in(
        'medical_record_number',
        group.map((r) => r.medical_record_number)
      );
    if (mrnErr) {
      console.error('Lookup failed:', mrnErr.message);
      process.exit(1);
    }
    for (const r of byMrn ?? []) {
      const mrn = String(r.medical_record_number);
      const ownRow = group.find((g) => g.medical_record_number === mrn);
      if (!ownRow || ownRow.id !== r.id) mrnTaken.add(mrn);
    }
  }

  const toInsert = rows.filter(
    (r) => !existingIds.has(r.id) && !mrnTaken.has(r.medical_record_number)
  );
  console.log(`Already imported earlier (left untouched): ${existingIds.size}`);
  console.log(`CR No. already used as an ID by another record (skipped): ${mrnTaken.size}`);
  console.log(`New patients to add: ${toInsert.length}`);

  if (!apply) {
    console.log('Dry run: nothing written. Add --apply to import.');
    return;
  }

  let inserted = 0;
  for (const group of chunk(toInsert, INSERT_CHUNK)) {
    const { error } = await admin
      .from('patients')
      .upsert(group, { onConflict: 'id', ignoreDuplicates: true });
    if (error) {
      console.error(`Insert failed after ${inserted} patients:`, error.message);
      console.error('Safe to re-run: rows already added are skipped.');
      process.exit(1);
    }
    inserted += group.length;
    console.log(`Added ${inserted}/${toInsert.length}`);
  }

  await logAuditEvent({
    correlationId: `script-import-${randomUUID()}`,
    userId: doctorId,
    action: 'bulk_import_patients',
    resourceType: 'patient',
    status: 'success',
    metadata: {
      count: inserted,
      source: IMPORT_CONSENT_METHOD,
      changedFields: ['name', 'age', 'gender', 'guardian_name', 'guardian_relation', 'medical_record_number'],
    },
  });

  const { count } = await admin
    .from('patients')
    .select('id', { count: 'exact', head: true })
    .eq('doctor_id', doctorId)
    .eq('consent_method', IMPORT_CONSENT_METHOD);
  console.log(`Imported patients now on this account: ${count ?? '?'}`);
}

if (require.main === module) {
  void main();
}
