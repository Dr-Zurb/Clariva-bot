/**
 * What a doctor agreed to: the Terms of Service and the Privacy Policy.
 *
 * An agreement is added and never rewritten. The server decides the version;
 * a browser that shows an older page is refused, so the record always names
 * the words the doctor saw. Nothing here blocks a visit: the ask is made on
 * screen, and no other route checks it.
 *
 * @see backend/migrations/311_doctor_agreements.sql
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdminClient } from '../config/database';
import {
  AGREEMENT_LATER_DAYS,
  LEGAL_DOCUMENTS,
  LEGAL_DOCUMENT_SET,
} from '../constants/legal-documents';
import type { AgreedVersion, DoctorAgreementStatus } from '../types/doctor-agreement';
import { logDataModification } from '../utils/audit-logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { ConflictError, InternalError } from '../utils/errors';

const DAY_MS = 24 * 60 * 60 * 1000;

function requireAdmin(): SupabaseClient {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  return admin;
}

export async function getDoctorAgreementStatus(
  doctorId: string,
  correlationId: string,
  now: Date = new Date()
): Promise<DoctorAgreementStatus> {
  const admin = requireAdmin();
  const [agreements, later] = await Promise.all([
    admin
      .from('doctor_agreements')
      .select('document, version, agreed_at')
      .eq('doctor_id', doctorId),
    admin
      .from('doctor_agreement_later')
      .select('first_at')
      .eq('doctor_id', doctorId)
      .eq('document_set', LEGAL_DOCUMENT_SET)
      .maybeSingle(),
  ]);
  if (agreements.error) handleSupabaseError(agreements.error, correlationId);
  if (later.error) handleSupabaseError(later.error, correlationId);

  const rows = (agreements.data ?? []) as Array<{
    document: string;
    version: string;
    agreed_at: string;
  }>;
  const documents = LEGAL_DOCUMENTS.map(({ document, version }) => ({
    document,
    version,
    agreedAt:
      rows.find((row) => row.document === document && row.version === version)?.agreed_at ?? null,
  }));

  const firstLater = (later.data as { first_at: string } | null)?.first_at;
  const laterUntil = firstLater
    ? new Date(new Date(firstLater).getTime() + AGREEMENT_LATER_DAYS * DAY_MS)
    : null;

  return {
    agreed: documents.every((row) => row.agreedAt !== null),
    documents,
    laterUntil: laterUntil?.toISOString() ?? null,
    canChooseLater: laterUntil === null || laterUntil > now,
  };
}

/** Records an agreement to every document in force. Doing it twice changes nothing. */
export async function agreeToLegalDocuments(
  doctorId: string,
  shown: readonly AgreedVersion[],
  correlationId: string
): Promise<DoctorAgreementStatus> {
  const sawAll =
    shown.length === LEGAL_DOCUMENTS.length &&
    LEGAL_DOCUMENTS.every(({ document, version }) =>
      shown.some((row) => row.document === document && row.version === version)
    );
  if (!sawAll) {
    throw new ConflictError('These documents have changed. Please reload the page and read them again.');
  }

  const { error } = await requireAdmin()
    .from('doctor_agreements')
    .upsert(
      LEGAL_DOCUMENTS.map(({ document, version }) => ({ doctor_id: doctorId, document, version })),
      { onConflict: 'doctor_id,document,version', ignoreDuplicates: true }
    );
  if (error) handleSupabaseError(error, correlationId);

  await logDataModification(correlationId, doctorId, 'create', 'doctor_agreement', doctorId);
  return getDoctorAgreementStatus(doctorId, correlationId);
}

/** "Later". Only the first time counts, so choosing it again does not add days. */
export async function chooseAgreementLater(
  doctorId: string,
  correlationId: string
): Promise<DoctorAgreementStatus> {
  const { error } = await requireAdmin()
    .from('doctor_agreement_later')
    .upsert(
      { doctor_id: doctorId, document_set: LEGAL_DOCUMENT_SET },
      { onConflict: 'doctor_id,document_set', ignoreDuplicates: true }
    );
  if (error) handleSupabaseError(error, correlationId);
  return getDoctorAgreementStatus(doctorId, correlationId);
}
