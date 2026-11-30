/**
 * One stored outcome per patient message per channel (wam-07, WS-4).
 * Metadata only. No text, phone, link, or token.
 */

import { getSupabaseAdminClient } from '../config/database';
import { logger } from '../config/logger';
import { InternalError, NotFoundError } from '../utils/errors';

export type PatientMessageChannel = 'whatsapp' | 'email' | 'sms';
export type PatientMessageKind = 'visit' | 'extra';
export type PatientMessageStatus = 'accepted' | 'delivered' | 'read' | 'failed' | 'skipped';

export interface PatientMessageRecord {
  id: string;
  doctorId: string;
  patientId: string | null;
  appointmentId: string | null;
  prescriptionId: string | null;
  moment: string;
  kind: PatientMessageKind;
  channel: PatientMessageChannel;
  templateName: string | null;
  templateLanguage: string | null;
  status: PatientMessageStatus;
  skipReason: string | null;
  providerErrorCode: string | null;
  providerMessageId: string | null;
  acceptedAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  failedAt: string | null;
  createdAt: string;
}

export interface RecordPatientMessageInput {
  doctorId: string;
  patientId?: string | null;
  appointmentId?: string | null;
  prescriptionId?: string | null;
  moment: string;
  kind: PatientMessageKind;
  channel: PatientMessageChannel;
  templateName?: string | null;
  templateLanguage?: string | null;
  status: PatientMessageStatus;
  skipReason?: string | null;
  providerErrorCode?: string | null;
  providerMessageId?: string | null;
  correlationId: string;
}

/**
 * Status only moves forward. Failed can follow accepted or delivered.
 * A late delivered after read is ignored. Returns null when the update is ignored.
 */
export function nextMessageStatus(
  current: PatientMessageStatus,
  incoming: PatientMessageStatus,
): PatientMessageStatus | null {
  if (current === incoming) return null;
  if (current === 'skipped' || current === 'failed' || current === 'read') return null;
  if (incoming === 'delivered' && current === 'accepted') return 'delivered';
  if (incoming === 'read' && (current === 'accepted' || current === 'delivered')) return 'read';
  if (incoming === 'failed' && (current === 'accepted' || current === 'delivered')) return 'failed';
  return null;
}

type Row = {
  id: string;
  doctor_id: string;
  patient_id: string | null;
  appointment_id: string | null;
  prescription_id: string | null;
  moment: string;
  kind: PatientMessageKind;
  channel: PatientMessageChannel;
  template_name: string | null;
  template_language: string | null;
  status: PatientMessageStatus;
  skip_reason: string | null;
  provider_error_code: string | null;
  provider_message_id: string | null;
  accepted_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at: string | null;
  created_at: string;
};

function fromRow(row: Row): PatientMessageRecord {
  return {
    id: row.id,
    doctorId: row.doctor_id,
    patientId: row.patient_id,
    appointmentId: row.appointment_id,
    prescriptionId: row.prescription_id,
    moment: row.moment,
    kind: row.kind,
    channel: row.channel,
    templateName: row.template_name,
    templateLanguage: row.template_language,
    status: row.status,
    skipReason: row.skip_reason,
    providerErrorCode: row.provider_error_code,
    providerMessageId: row.provider_message_id,
    acceptedAt: row.accepted_at,
    deliveredAt: row.delivered_at,
    readAt: row.read_at,
    failedAt: row.failed_at,
    createdAt: row.created_at,
  };
}

function stampFor(status: PatientMessageStatus, now: string): Record<string, string> {
  if (status === 'accepted') return { accepted_at: now };
  if (status === 'delivered') return { delivered_at: now };
  if (status === 'read') return { read_at: now };
  if (status === 'failed') return { failed_at: now };
  return {};
}

export async function recordPatientMessage(input: RecordPatientMessageInput): Promise<void> {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  const now = new Date().toISOString();
  const { error } = await admin.from('patient_message_records').insert({
    doctor_id: input.doctorId,
    patient_id: input.patientId ?? null,
    appointment_id: input.appointmentId ?? null,
    prescription_id: input.prescriptionId ?? null,
    moment: input.moment,
    kind: input.kind,
    channel: input.channel,
    template_name: input.templateName ?? null,
    template_language: input.templateLanguage ?? null,
    status: input.status,
    skip_reason: input.skipReason ?? null,
    provider_error_code: input.providerErrorCode ?? null,
    provider_message_id: input.providerMessageId ?? null,
    ...stampFor(input.status, now),
  });
  if (error) {
    logger.warn(
      { correlationId: input.correlationId, moment: input.moment, channel: input.channel },
      'Patient message record insert failed',
    );
  }
}

export async function applyProviderStatus(input: {
  providerMessageId: string;
  status: 'delivered' | 'read' | 'failed';
  errorCode?: string | null;
  correlationId: string;
}): Promise<PatientMessageRecord | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from('patient_message_records')
    .select('*')
    .eq('provider_message_id', input.providerMessageId)
    .maybeSingle();
  if (error || !data) return null;
  const current = fromRow(data as Row);
  const next = nextMessageStatus(current.status, input.status);
  if (!next) return current;
  const now = new Date().toISOString();
  const { error: updateError } = await admin
    .from('patient_message_records')
    .update({
      status: next,
      provider_error_code: input.errorCode ?? current.providerErrorCode,
      ...stampFor(next, now),
    })
    .eq('id', current.id)
    .eq('status', current.status);
  if (updateError) {
    logger.warn({ correlationId: input.correlationId }, 'Patient message status update failed');
    return current;
  }
  return { ...current, status: next, providerErrorCode: input.errorCode ?? current.providerErrorCode };
}

export async function listVisitMessages(
  doctorId: string,
  appointmentId: string,
): Promise<PatientMessageRecord[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from('patient_message_records')
    .select('*')
    .eq('doctor_id', doctorId)
    .eq('appointment_id', appointmentId)
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return (data as Row[]).map(fromRow);
}

export async function countWhatsappMessagesForMonth(input: {
  doctorId: string;
  monthStartIso: string;
  monthEndIso: string;
}): Promise<{ visit: number; extra: number }> {
  const admin = getSupabaseAdminClient();
  if (!admin) return { visit: 0, extra: 0 };
  const { data, error } = await admin
    .from('patient_message_records')
    .select('kind')
    .eq('doctor_id', input.doctorId)
    .eq('channel', 'whatsapp')
    .neq('status', 'skipped')
    .gte('created_at', input.monthStartIso)
    .lt('created_at', input.monthEndIso);
  if (error || !data) return { visit: 0, extra: 0 };
  let visit = 0;
  let extra = 0;
  for (const row of data as Array<{ kind: string }>) {
    if (row.kind === 'extra') extra += 1;
    else visit += 1;
  }
  return { visit, extra };
}

export async function deleteExpiredPatientMessageRecords(retentionDays: number): Promise<number> {
  const admin = getSupabaseAdminClient();
  if (!admin || !Number.isFinite(retentionDays) || retentionDays < 1) return 0;
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await admin
    .from('patient_message_records')
    .delete()
    .lt('created_at', cutoff)
    .select('id');
  if (error) {
    logger.warn({}, 'Patient message retention delete failed');
    return 0;
  }
  return Array.isArray(data) ? data.length : 0;
}

export async function findMessageByProviderId(
  providerMessageId: string,
): Promise<PatientMessageRecord | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from('patient_message_records')
    .select('*')
    .eq('provider_message_id', providerMessageId)
    .maybeSingle();
  if (error || !data) return null;
  return fromRow(data as Row);
}

export async function getVisitMessageView(
  appointmentId: string,
  doctorId: string,
): Promise<{
  whatsappOptInState: 'never_asked' | 'opted_in' | 'opted_out';
  messages: Array<{
    id: string;
    moment: string;
    channel: PatientMessageChannel;
    status: PatientMessageStatus;
    skipReason: string | null;
    createdAt: string;
  }>;
}> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  const { data, error } = await admin
    .from('appointments')
    .select('id, doctor_id, patient_id')
    .eq('id', appointmentId)
    .maybeSingle();
  if (error || !data || data.doctor_id !== doctorId) {
    throw new NotFoundError('Appointment not found');
  }
  let whatsappOptInState: 'never_asked' | 'opted_in' | 'opted_out' = 'never_asked';
  if (data.patient_id) {
    const patient = await admin
      .from('patients')
      .select('whatsapp_opt_in_state')
      .eq('id', data.patient_id)
      .maybeSingle();
    const state = (patient.data as { whatsapp_opt_in_state?: string } | null)?.whatsapp_opt_in_state;
    if (state === 'opted_in' || state === 'opted_out' || state === 'never_asked') {
      whatsappOptInState = state;
    }
  }
  const rows = await listVisitMessages(doctorId, appointmentId);
  return {
    whatsappOptInState,
    messages: rows.map((row) => ({
      id: row.id,
      moment: row.moment,
      channel: row.channel,
      status: row.status,
      skipReason: row.skipReason,
      createdAt: row.createdAt,
    })),
  };
}
