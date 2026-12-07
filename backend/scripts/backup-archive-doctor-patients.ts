/**
 * Save a doctor's current patients to a local JSON file, then archive them
 * (hide from desk search and the patients list; nothing is deleted).
 *
 * Archive = the same soft-hide the desk "Archive" button uses
 * (patients.archived_at / archived_by, migration 209). Restore any record
 * from the desk with "Show archived" → Restore.
 *
 * Run from backend (dry run by default, writes nothing):
 *   npx ts-node -r dotenv/config scripts/backup-archive-doctor-patients.ts \
 *     --email <doctor login email> --out ~/Documents/axolem-patients-backup.json
 *   ...same... --apply      # write the backup file, then archive
 *
 * The backup file holds patient data: keep it on this Mac (FileVault on),
 * never in the repo, never in chat. Prints counts only.
 */
import { randomUUID } from 'crypto';
import { existsSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { resolve } from 'path';
import { getSupabaseAdminClient } from '../src/config/database';
import { logAuditEvent } from '../src/utils/audit-logger';
import { argValue, chunk, findAuthUserIdByEmail } from './lib/find-auth-user-by-email';

const PAGE = 1000;
const UPDATE_CHUNK = 200;

function expandHome(p: string): string {
  return p.startsWith('~/') ? resolve(homedir(), p.slice(2)) : resolve(p);
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const email = argValue('--email');
  const outArg = argValue('--out');
  if (!email || !outArg) {
    console.error('Usage: --email <doctor email> --out <backup.json> [--apply]');
    process.exit(1);
  }
  const outPath = expandHome(outArg);
  if (outPath.includes('/code/axolem')) {
    console.error('Refusing to write patient data inside the repo. Pick another --out.');
    process.exit(1);
  }
  if (apply && existsSync(outPath)) {
    console.error('Backup file already exists. Pick a new --out so nothing is overwritten.');
    process.exit(1);
  }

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

  const rows: Array<Record<string, unknown>> = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from('patients')
      .select('*')
      .eq('doctor_id', doctorId)
      .is('archived_at', null)
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) {
      console.error('Listing patients failed:', error.message);
      process.exit(1);
    }
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) break;
  }

  const { count: alreadyArchived } = await admin
    .from('patients')
    .select('id', { count: 'exact', head: true })
    .eq('doctor_id', doctorId)
    .not('archived_at', 'is', null);

  console.log(`Active patients on this account: ${rows.length}`);
  console.log(`Already archived (left as is): ${alreadyArchived ?? 0}`);

  if (!apply) {
    console.log('Dry run: no file written, nothing archived. Add --apply to do it.');
    return;
  }
  if (rows.length === 0) {
    console.log('Nothing to back up or archive.');
    return;
  }

  writeFileSync(
    outPath,
    JSON.stringify({ exportedAt: new Date().toISOString(), patients: rows }, null, 2),
    { mode: 0o600 }
  );
  console.log(`Backup written (${rows.length} patients). Keep this file private.`);

  const archivedAt = new Date().toISOString();
  let archived = 0;
  for (const ids of chunk(
    rows.map((r) => String(r.id)),
    UPDATE_CHUNK
  )) {
    const { error } = await admin
      .from('patients')
      .update({ archived_at: archivedAt, archived_by: doctorId })
      .eq('doctor_id', doctorId)
      .in('id', ids)
      .is('archived_at', null);
    if (error) {
      console.error(`Archive failed after ${archived} patients:`, error.message);
      process.exit(1);
    }
    archived += ids.length;
  }

  await logAuditEvent({
    correlationId: `script-archive-${randomUUID()}`,
    userId: doctorId,
    action: 'bulk_archive_patients',
    resourceType: 'patient',
    status: 'success',
    metadata: { count: archived, source: 'backup-archive-doctor-patients', changedFields: ['archived_at', 'archived_by'] },
  });

  console.log(`Archived ${archived} patients. Restore from the desk with Show archived.`);
}

void main();
