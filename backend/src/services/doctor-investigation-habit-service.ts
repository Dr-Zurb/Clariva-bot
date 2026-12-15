/**
 * Doctor investigation-habit service.
 *
 * Counts how often the doctor orders each single test, panel, or scan on
 * attested prescriptions, for the Investigations search box. Same rules as
 * doctor-medicine-combo-service: six-month window, finalised visits only, and
 * Clear writes a reset timestamp into doctor_settings.opd_policies (no new table).
 *
 * A named set ("Routine test 2: CBC, ESR") counts as its tests, never as
 * itself. Sets belong to the doctor's templates.
 */

import { getSupabaseAdminClient } from '../config/database';
import { getDoctorSettings } from './doctor-settings-service';
import { handleSupabaseError } from '../utils/db-helpers';
import { logAuditEvent, logDataAccess } from '../utils/audit-logger';
import { InternalError, NotFoundError } from '../utils/errors';
import type { DoctorInvestigationHabit } from '../types/doctor-investigation-habit';
import type { InvestigationOrderKind } from '../types/prescription';

/** Look back this many months of attested Rx. */
export const INVESTIGATION_HABIT_WINDOW_MONTHS = 6;

/** Raw prescription cap before in-process aggregation. */
export const INVESTIGATION_HABIT_RAW_ROW_CAP = 4000;

/** Max habits returned to the client. */
export const INVESTIGATION_HABIT_LIST_CAP = 200;

/** Stored on doctor_settings.opd_policies — per-habit count reset. */
export const INVESTIGATION_HABIT_RESETS_KEY = 'investigation_habit_resets';

const CATALOG_KINDS: ReadonlySet<string> = new Set(['panel', 'analyte', 'imaging']);

export interface InvestigationHabitSourceRow {
  investigations_orders_json: unknown;
  created_at: string;
  attested_at: string | null;
}

interface SingleOrder {
  key: string;
  kind: InvestigationOrderKind;
  label: string;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function asRecords(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === 'object' && !Array.isArray(item)
  );
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** One catalog entry or typed name. Null for anything that is not a test. */
function singleOrder(row: Record<string, unknown>): SingleOrder | null {
  const id = text(row.id);
  const label = text(row.label);
  const kind = text(row.kind);
  if (!id || !label) return null;
  if (CATALOG_KINDS.has(kind)) {
    return { key: `${kind}:${id}`, kind: kind as InvestigationOrderKind, label };
  }
  // Typed names carry a `custom:` id. A bare id here is an X-ray view (PA, lateral).
  if (!id.startsWith('custom:')) return null;
  return { key: `custom:${normalizeName(label)}`, kind: 'custom', label };
}

function isNamedSet(row: Record<string, unknown>): boolean {
  return !CATALOG_KINDS.has(text(row.kind)) && asRecords(row.members).length > 0;
}

/** The tests on one prescription, each once. A named set is opened into its tests. */
function testsOnPrescription(orders: Record<string, unknown>[]): SingleOrder[] {
  const byKey = new Map<string, SingleOrder>();
  for (const order of orders) {
    const rows = isNamedSet(order) ? asRecords(order.members) : [order];
    for (const row of rows) {
      const single = singleOrder(row);
      if (single && !byKey.has(single.key)) byKey.set(single.key, single);
    }
  }
  return [...byKey.values()];
}

export function parseInvestigationHabitResets(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, iso] of Object.entries(value as Record<string, unknown>)) {
    if (!key || typeof iso !== 'string') continue;
    if (!Number.isFinite(Date.parse(iso))) continue;
    out[key] = iso;
  }
  return out;
}

function windowStartIso(now = new Date()): string {
  const start = new Date(now);
  start.setUTCMonth(start.getUTCMonth() - INVESTIGATION_HABIT_WINDOW_MONTHS);
  return start.toISOString();
}

function pruneResets(resets: Record<string, string>, now = new Date()): Record<string, string> {
  const floor = Date.parse(windowStartIso(now));
  const kept: Record<string, string> = {};
  for (const [key, iso] of Object.entries(resets)) {
    if (Date.parse(iso) >= floor) kept[key] = iso;
  }
  return kept;
}

/**
 * Rank single tests by use. Uses at or before `resets[key]` are ignored, so a
 * clear starts that test's count over.
 */
export function aggregateDoctorInvestigationHabits(
  rows: InvestigationHabitSourceRow[],
  resets: Record<string, string> = {}
): DoctorInvestigationHabit[] {
  const attested = rows
    .filter((row) => row.attested_at)
    .map((row) => ({ usedAt: row.created_at, orders: asRecords(row.investigations_orders_json) }));

  // A set saved with no tests prints only its name. That name is not a test,
  // so it is skipped when the same name was used as a set elsewhere.
  const setNames = new Set<string>();
  for (const { orders } of attested) {
    for (const order of orders) {
      if (isNamedSet(order)) setNames.add(`custom:${normalizeName(text(order.label))}`);
    }
  }

  const buckets = new Map<string, DoctorInvestigationHabit>();
  for (const { usedAt, orders } of attested) {
    for (const test of testsOnPrescription(orders)) {
      if (setNames.has(test.key)) continue;
      const resetAt = resets[test.key];
      if (resetAt && Date.parse(usedAt) <= Date.parse(resetAt)) continue;

      const existing = buckets.get(test.key);
      if (!existing) {
        buckets.set(test.key, { ...test, useCount: 1, lastUsedAt: usedAt });
        continue;
      }
      existing.useCount += 1;
      if (Date.parse(usedAt) >= Date.parse(existing.lastUsedAt)) {
        existing.lastUsedAt = usedAt;
        existing.label = test.label;
      }
    }
  }

  return [...buckets.values()]
    .sort((a, b) => {
      if (a.useCount !== b.useCount) return b.useCount - a.useCount;
      return Date.parse(b.lastUsedAt) - Date.parse(a.lastUsedAt);
    })
    .slice(0, INVESTIGATION_HABIT_LIST_CAP);
}

/** Ranked single-test habits for the calling doctor. */
export async function listMyInvestigationHabits(
  correlationId: string,
  doctorId: string
): Promise<DoctorInvestigationHabit[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data, error } = await admin
    .from('prescriptions')
    .select('investigations_orders_json, created_at, attested_at')
    .eq('doctor_id', doctorId)
    .not('attested_at', 'is', null)
    // A corrected prescription replaces the earlier one, so it counts once.
    .is('superseded_by_id', null)
    .gte('created_at', windowStartIso())
    .order('created_at', { ascending: false })
    .limit(INVESTIGATION_HABIT_RAW_ROW_CAP);

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  await logDataAccess(correlationId, doctorId, 'doctor_investigation_habits', undefined);

  const settings = await getDoctorSettings(doctorId);
  return aggregateDoctorInvestigationHabits(
    (data ?? []) as unknown as InvestigationHabitSourceRow[],
    parseInvestigationHabitResets(settings?.opd_policies?.[INVESTIGATION_HABIT_RESETS_KEY])
  );
}

/** Forget past uses of one test. Later attested uses start the count again. */
export async function clearMyInvestigationHabit(
  correlationId: string,
  doctorId: string,
  key: string
): Promise<{ cleared: true }> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const settings = await getDoctorSettings(doctorId);
  if (!settings) {
    throw new NotFoundError('Doctor settings not found');
  }

  const policies = { ...(settings.opd_policies ?? {}) };
  const resets = pruneResets(
    parseInvestigationHabitResets(policies[INVESTIGATION_HABIT_RESETS_KEY])
  );
  resets[key] = new Date().toISOString();
  policies[INVESTIGATION_HABIT_RESETS_KEY] = resets;

  const { error } = await admin
    .from('doctor_settings')
    .update({ opd_policies: policies })
    .eq('doctor_id', doctorId);

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  await logAuditEvent({
    correlationId,
    action: 'doctor_investigation_habit_clear',
    resourceType: 'doctor_settings',
    status: 'success',
    metadata: { cleared: true },
  });

  return { cleared: true };
}
