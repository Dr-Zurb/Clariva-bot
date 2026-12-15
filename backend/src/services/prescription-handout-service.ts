/**
 * Library guides given at a visit, and the QR page patients open (migration 302).
 *
 * The visit keeps the version the doctor gave that day. Patients always get the
 * newest one. The QR page carries the clinic name and the guides. It must never
 * carry the patient's name, the diagnosis, or a file added for one patient.
 *
 * Never log the share code, a title, a link or a file path.
 */

import { randomInt } from 'crypto';
import { env } from '../config/env';
import { logger } from '../config/logger';
import type {
  HandoutPrint,
  PatientHandout,
  PrescriptionHandout,
  SharedHandouts,
} from '../types/handout';
import { logDataAccess, logDataModification } from '../utils/audit-logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { AppError, ConflictError, InternalError, NotFoundError } from '../utils/errors';
import {
  currentVersion,
  HANDOUT_COLUMNS,
  openVersionUrl,
  versionMedia,
  type HandoutRow,
  type HandoutVersionRow,
} from './doctor-handout-service';
import { getDoctorSettings } from './doctor-settings-service';
import { handoutAdmin } from './handout-storage';
import { invalidatePrescriptionPdfCache } from './prescription-pdf-cache';
import { assertPrescriptionContentWritable } from './prescription-service';

/** Same limit as files added for one visit. */
export const PRESCRIPTION_HANDOUTS_MAX = 8;
export const HANDOUT_SHARE_MONTHS = 12;

const RESOURCE = 'prescription_handout';
const SHARE_CODE_LENGTH = 16;
const SHARE_CODE_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const UNIQUE_VIOLATION = '23505';

interface GivenRow {
  version_id: string;
  doctor_handouts: HandoutRow;
}

async function loadGiven(prescriptionId: string, correlationId: string): Promise<GivenRow[]> {
  const { data, error } = await handoutAdmin()
    .from('prescription_handouts')
    .select(`version_id, doctor_handouts(${HANDOUT_COLUMNS})`)
    .eq('prescription_id', prescriptionId)
    .order('created_at', { ascending: true })
    .order('handout_id');
  if (error) handleSupabaseError(error, correlationId);
  return (data ?? []) as unknown as GivenRow[];
}

function shownToPatients(rows: readonly GivenRow[]): HandoutRow[] {
  return rows.map((row) => row.doctor_handouts).filter((handout) => handout.withdrawn_at === null);
}

async function assertOwnPrescription(prescriptionId: string, doctorId: string): Promise<void> {
  const { data, error } = await handoutAdmin()
    .from('prescriptions')
    .select('id')
    .eq('id', prescriptionId)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error || !data) throw new NotFoundError('Prescription not found');
}

/** The guides of the doctor's own visit, without the ones hidden from patients. */
export async function loadGivenToPatient(
  prescriptionId: string,
  doctorId: string,
  correlationId: string
): Promise<HandoutRow[]> {
  await assertOwnPrescription(prescriptionId, doctorId);
  return shownToPatients(await loadGiven(prescriptionId, correlationId));
}

// ---------------------------------------------------------------------------
// Doctor, in the visit
// ---------------------------------------------------------------------------

function toPrescriptionHandout(row: GivenRow): PrescriptionHandout {
  const handout = row.doctor_handouts;
  const current = currentVersion(handout);
  return {
    handoutId: handout.id,
    title: handout.title,
    ...versionMedia(current),
    replacedSince: current.id !== row.version_id,
    hiddenFromPatients: handout.withdrawn_at !== null,
  };
}

export async function listPrescriptionHandouts(
  prescriptionId: string,
  doctorId: string,
  correlationId: string
): Promise<PrescriptionHandout[]> {
  await assertOwnPrescription(prescriptionId, doctorId);
  const rows = await loadGiven(prescriptionId, correlationId);
  await logDataAccess(correlationId, doctorId, RESOURCE, prescriptionId);
  return rows.map(toPrescriptionHandout);
}

/** Gives one or more guides. One that this visit already has is left as it is. */
export async function giveHandouts(
  prescriptionId: string,
  handoutIds: readonly string[],
  doctorId: string,
  correlationId: string
): Promise<PrescriptionHandout[]> {
  await assertOwnPrescription(prescriptionId, doctorId);
  await assertPrescriptionContentWritable(prescriptionId, doctorId, correlationId);

  const given = await loadGiven(prescriptionId, correlationId);
  const has = new Set(given.map((row) => row.doctor_handouts.id));
  const newIds = [...new Set(handoutIds)].filter((id) => !has.has(id));
  if (newIds.length === 0) return given.map(toPrescriptionHandout);
  if (given.length + newIds.length > PRESCRIPTION_HANDOUTS_MAX) {
    throw new ConflictError(`A visit can have up to ${PRESCRIPTION_HANDOUTS_MAX} handouts`);
  }

  const admin = handoutAdmin();
  const { data: found, error: findError } = await admin
    .from('doctor_handouts')
    .select(HANDOUT_COLUMNS)
    .eq('doctor_id', doctorId)
    .in('id', newIds);
  if (findError) handleSupabaseError(findError, correlationId);
  const byId = new Map(((found ?? []) as unknown as HandoutRow[]).map((row) => [row.id, row]));
  const now = Date.now();
  const rows = newIds.map((id, index) => {
    const handout = byId.get(id);
    if (!handout) throw new NotFoundError('Handout not found');
    if (handout.removed_at) throw new ConflictError('This handout was removed from your library');
    return {
      prescription_id: prescriptionId,
      handout_id: id,
      version_id: currentVersion(handout).id,
      // A moment apart, so they print in the order they were picked.
      created_at: new Date(now + index).toISOString(),
    };
  });

  // A double tap sends the same guides twice. Only the rows that are new come back.
  const { data: added, error } = await admin
    .from('prescription_handouts')
    .upsert(rows, { onConflict: 'prescription_id,handout_id', ignoreDuplicates: true })
    .select('handout_id');
  if (error) handleSupabaseError(error, correlationId);
  await Promise.all(
    ((added ?? []) as Array<{ handout_id: string }>).map(async ({ handout_id: id }) => {
      const { error: countError } = await admin
        .from('doctor_handouts')
        .update({
          use_count: byId.get(id)!.use_count + 1,
          last_used_at: new Date(now).toISOString(),
        })
        .eq('id', id)
        .eq('doctor_id', doctorId);
      if (countError) {
        logger.warn({ correlationId, handoutId: id }, 'Handout use count was not saved');
      }
    })
  );
  invalidatePrescriptionPdfCache(prescriptionId);
  await logDataModification(correlationId, doctorId, 'create', RESOURCE, prescriptionId);
  return (await loadGiven(prescriptionId, correlationId)).map(toPrescriptionHandout);
}

export async function takeBackHandout(
  prescriptionId: string,
  handoutId: string,
  doctorId: string,
  correlationId: string
): Promise<void> {
  await assertOwnPrescription(prescriptionId, doctorId);
  await assertPrescriptionContentWritable(prescriptionId, doctorId, correlationId);
  const { error } = await handoutAdmin()
    .from('prescription_handouts')
    .delete()
    .eq('prescription_id', prescriptionId)
    .eq('handout_id', handoutId);
  if (error) handleSupabaseError(error, correlationId);
  invalidatePrescriptionPdfCache(prescriptionId);
  await logDataModification(correlationId, doctorId, 'delete', RESOURCE, prescriptionId);
}

/** The doctor opens what they gave at this visit, even if it was replaced since. */
export async function openPrescriptionHandout(
  prescriptionId: string,
  handoutId: string,
  doctorId: string,
  correlationId: string
): Promise<{ url: string }> {
  await assertOwnPrescription(prescriptionId, doctorId);
  const row = (await loadGiven(prescriptionId, correlationId)).find(
    (item) => item.doctor_handouts.id === handoutId
  );
  const version = row?.doctor_handouts.doctor_handout_versions.find((v) => v.id === row.version_id);
  if (!version) throw new NotFoundError('Handout not found');
  const url = await openVersionUrl(version);
  await logDataAccess(correlationId, doctorId, RESOURCE, prescriptionId);
  return { url };
}

/**
 * A corrected prescription is a new row, so it needs its own copy of the list.
 * A correction to the medicines must go out even when this fails, so it never throws.
 */
export async function copyHandoutsToRevision(
  sourcePrescriptionId: string,
  newPrescriptionId: string,
  correlationId: string
): Promise<void> {
  try {
    const admin = handoutAdmin();
    const { data, error } = await admin
      .from('prescription_handouts')
      .select('handout_id, version_id, created_at')
      .eq('prescription_id', sourcePrescriptionId);
    if (error) handleSupabaseError(error, correlationId);
    if (!data?.length) return;
    const { error: insertError } = await admin
      .from('prescription_handouts')
      .insert(data.map((row) => ({ ...row, prescription_id: newPrescriptionId })));
    if (insertError) handleSupabaseError(insertError, correlationId);
  } catch (error) {
    logger.error(
      {
        correlationId,
        prescriptionId: newPrescriptionId,
        error: error instanceof Error ? error.message : String(error),
      },
      'Handouts were not copied to the corrected prescription'
    );
  }
}

// ---------------------------------------------------------------------------
// The QR on the prescription
// ---------------------------------------------------------------------------

function newShareCode(): string {
  return Array.from(
    { length: SHARE_CODE_LENGTH },
    () => SHARE_CODE_LETTERS[randomInt(SHARE_CODE_LETTERS.length)]
  ).join('');
}

function shareExpiry(): string {
  const date = new Date();
  date.setMonth(date.getMonth() + HANDOUT_SHARE_MONTHS);
  return date.toISOString();
}

/** One code per prescription. Printing again keeps the code and starts the 12 months over. */
async function ensureShareCode(prescriptionId: string, correlationId: string): Promise<string> {
  const admin = handoutAdmin();
  const extend = async (): Promise<string | null> => {
    const { data, error } = await admin
      .from('handout_share_links')
      .update({ expires_at: shareExpiry() })
      .eq('prescription_id', prescriptionId)
      .select('code')
      .maybeSingle();
    if (error) handleSupabaseError(error, correlationId);
    return (data as { code: string } | null)?.code ?? null;
  };

  const existing = await extend();
  if (existing) return existing;
  const code = newShareCode();
  const { error } = await admin
    .from('handout_share_links')
    .insert({ code, prescription_id: prescriptionId, expires_at: shareExpiry() });
  if (!error) return code;
  if (error.code !== UNIQUE_VIOLATION) handleSupabaseError(error, correlationId);
  const winner = await extend();
  if (!winner) throw new InternalError('Could not make the handout link');
  return winner;
}

/**
 * Titles and link for the printed QR. Null when there is nothing to show.
 * A prescription must print even when this fails, so it never throws.
 */
export async function getHandoutPrint(
  prescriptionId: string,
  correlationId: string
): Promise<HandoutPrint | null> {
  try {
    const handouts = shownToPatients(await loadGiven(prescriptionId, correlationId));
    if (handouts.length === 0) return null;
    if (!env.APP_BASE_URL) {
      logger.error({ correlationId }, 'APP_BASE_URL is not set; the handout QR was left off');
      return null;
    }
    const code = await ensureShareCode(prescriptionId, correlationId);
    return {
      titles: handouts.map((handout) => handout.title),
      url: `${env.APP_BASE_URL.replace(/\/$/, '')}/g/${code}`,
    };
  } catch (error) {
    logger.error(
      {
        correlationId,
        prescriptionId,
        error: error instanceof Error ? error.message : String(error),
      },
      'The handout QR was left off the prescription'
    );
    return null;
  }
}

// ---------------------------------------------------------------------------
// Patient, no sign-in
// ---------------------------------------------------------------------------

function toPatientHandout(handout: HandoutRow): PatientHandout {
  const version = currentVersion(handout);
  return {
    id: handout.id,
    title: handout.title,
    ...versionMedia(version),
    updatedAt: version.created_at,
    linkUrl: version.link_url,
  };
}

async function resolveShareCode(
  code: string,
  correlationId: string
): Promise<{ prescriptionId: string; doctorId: string; expiresAt: string }> {
  const { data, error } = await handoutAdmin()
    .from('handout_share_links')
    .select('prescription_id, expires_at, prescriptions(doctor_id)')
    .eq('code', code)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const link = data as unknown as {
    prescription_id: string;
    expires_at: string;
    prescriptions: { doctor_id: string } | null;
  } | null;
  if (!link?.prescriptions) throw new NotFoundError('Link not found');
  if (Date.parse(link.expires_at) <= Date.now()) throw new AppError('Link expired', 410);
  return {
    prescriptionId: link.prescription_id,
    doctorId: link.prescriptions.doctor_id,
    expiresAt: link.expires_at,
  };
}

export async function getSharedHandouts(
  code: string,
  correlationId: string
): Promise<SharedHandouts> {
  const { prescriptionId, doctorId, expiresAt } = await resolveShareCode(code, correlationId);
  const [given, settings] = await Promise.all([
    loadGiven(prescriptionId, correlationId),
    getDoctorSettings(doctorId),
  ]);
  await logDataAccess(correlationId, doctorId, 'handout_share', prescriptionId);
  return {
    clinicName: settings?.practice_name?.trim() || null,
    expiresAt,
    handouts: shownToPatients(given).map(toPatientHandout),
  };
}

/** Where to send a patient who taps a guide on the QR page. */
export async function openSharedHandout(
  code: string,
  handoutId: string,
  correlationId: string
): Promise<{ url: string }> {
  const { prescriptionId, doctorId } = await resolveShareCode(code, correlationId);
  const handout = shownToPatients(await loadGiven(prescriptionId, correlationId)).find(
    (item) => item.id === handoutId
  );
  if (!handout) throw new NotFoundError('Handout not found');
  const url = await openVersionUrl(currentVersion(handout));
  await logDataAccess(correlationId, doctorId, 'handout_share', prescriptionId);
  return { url };
}

/** Library guides for the private prescription link, beside the visit's own files. */
export async function listHandoutsForRxLink(
  prescriptionId: string,
  correlationId: string
): Promise<Array<{ id: string; file_type: string; label: string; download_url: string }>> {
  const handouts = shownToPatients(await loadGiven(prescriptionId, correlationId));
  return Promise.all(
    handouts.map(async (handout) => {
      const version: HandoutVersionRow = currentVersion(handout);
      return {
        id: handout.id,
        file_type: version.file_type ?? 'text/uri-list',
        label: handout.title,
        download_url: await openVersionUrl(version),
      };
    })
  );
}
