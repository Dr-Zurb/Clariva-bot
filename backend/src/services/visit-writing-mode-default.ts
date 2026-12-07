/**
 * prescribe-pad PP-7 / PF-6 (pad-14): which way a doctor starts writing visits
 * before they have chosen.
 *
 * A new doctor starts in Prescribe; a doctor whose account existed when that
 * default was switched on stays in SOAP. "Switched on" is one moment in
 * validated config (`PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM`). While it is unset,
 * every account starts in SOAP, as before.
 *
 * Used only where a settings row does not exist yet: the settings read, and
 * the three places a row is first created. A row that exists keeps its mode.
 */

import { getSupabaseAdminClient } from '../config/database';
import { env } from '../config/env';
import { logger } from '../config/logger';
import {
  DEFAULT_VISIT_WRITING_MODE,
  type VisitWritingMode,
} from '../types/prescribe-section-order';

/**
 * Pure rule. `from` unset → SOAP. An account created at or after `from` →
 * Prescribe. A missing or unreadable creation time → SOAP (the old behaviour).
 */
export function visitWritingModeForAccount(
  accountCreatedAt: string | null | undefined,
  from: string | undefined
): VisitWritingMode {
  if (!from) return DEFAULT_VISIT_WRITING_MODE;
  const fromMs = Date.parse(from);
  const createdMs = accountCreatedAt ? Date.parse(accountCreatedAt) : Number.NaN;
  if (Number.isNaN(fromMs) || Number.isNaN(createdMs)) return DEFAULT_VISIT_WRITING_MODE;
  return createdMs >= fromMs ? 'prescribe' : DEFAULT_VISIT_WRITING_MODE;
}

/**
 * The mode a doctor with no settings row starts in. Reads the account's
 * creation time only when the default is switched on. Any failure falls back
 * to SOAP; nothing about the account is logged.
 */
export async function defaultVisitWritingModeForDoctor(
  doctorId: string
): Promise<VisitWritingMode> {
  const from = env.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM;
  if (!from) return DEFAULT_VISIT_WRITING_MODE;
  const admin = getSupabaseAdminClient();
  if (!admin) return DEFAULT_VISIT_WRITING_MODE;
  try {
    const { data, error } = await admin.auth.admin.getUserById(doctorId);
    if (error || !data?.user) {
      logger.warn('visit writing mode default: account read failed; using SOAP');
      return DEFAULT_VISIT_WRITING_MODE;
    }
    return visitWritingModeForAccount(data.user.created_at, from);
  } catch {
    logger.warn('visit writing mode default: account read threw; using SOAP');
    return DEFAULT_VISIT_WRITING_MODE;
  }
}

/**
 * For a write that may create the row through an upsert of other columns:
 * when a new account should start in Prescribe, create the row with that mode
 * first, and leave any row that exists untouched. Does nothing while the
 * default is off, so the column default (SOAP) applies as before.
 */
export async function ensureSettingsRowStartsInAccountMode(doctorId: string): Promise<void> {
  if (!env.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM) return;
  const mode = await defaultVisitWritingModeForDoctor(doctorId);
  if (mode === DEFAULT_VISIT_WRITING_MODE) return;
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  const { error } = await admin
    .from('doctor_settings')
    .upsert(
      { doctor_id: doctorId, visit_writing_mode: mode },
      { onConflict: 'doctor_id', ignoreDuplicates: true }
    );
  if (error) {
    // The write that follows still runs; the row then gets the column default.
    logger.warn('visit writing mode default: could not create the settings row first');
  }
}
