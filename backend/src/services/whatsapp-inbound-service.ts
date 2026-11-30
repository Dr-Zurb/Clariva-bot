/**
 * WhatsApp Cloud webhook work (wam-08, wam-12).
 * Never logs the payload, the sender's number, or the text.
 */

import { logger } from '../config/logger';
import { getSupabaseAdminClient } from '../config/database';
import { sendWhatsappSessionText } from './meta-whatsapp-template-service';
import { applyProviderStatus, findMessageByProviderId } from './patient-message-record-service';
import { startWhatsappByPhone, stopWhatsappByPhone } from './whatsapp-opt-in-service';
import { claimAutoReply } from './whatsapp-reply-window-service';

const STOP_WORDS = new Set(['stop', 'बंद', 'ਬੰਦ']);
const START_WORDS = new Set(['start', 'शुरू', 'ਸ਼ੁਰੂ']);
const CONFIRM_WORDS = new Set(['confirm', 'confirmed']);

const STOP_REPLY = 'WhatsApp updates are stopped. Reply START to turn them back on.';
const START_REPLY = 'WhatsApp updates are on again. Reply STOP to stop them.';
const AUTO_REPLY =
  'This number sends visit updates for clinics that use Halo Aid. Messages here are not read. To change a visit, use the button in your last message or contact your clinic. Reply STOP to stop these messages.';
const CONFIRM_CHANGED = 'This visit has changed. Use View visit for the latest.';

export type ConfirmTapResult =
  | { kind: 'confirmed'; reply: string }
  | { kind: 'changed'; reply: string }
  | { kind: 'ignored' };

export interface InboundDeps {
  stopByPhone: (phone: string, correlationId: string) => Promise<number>;
  startByPhone: (phone: string, correlationId: string) => Promise<number>;
  claimReply: (phone: string) => Promise<boolean>;
  sendText: (to: string, body: string, correlationId: string) => Promise<void>;
  applyStatus: (input: {
    providerMessageId: string;
    status: 'delivered' | 'read' | 'failed';
    errorCode?: string | null;
    correlationId: string;
  }) => Promise<boolean>;
  onFailed: (providerMessageId: string, correlationId: string) => Promise<void>;
  confirmTap: (providerMessageId: string, correlationId: string) => Promise<ConfirmTapResult>;
  clinicLine: (phone: string) => Promise<string | null>;
}

export function classifyInboundText(text: string): 'stop' | 'start' | 'confirm' | 'other' {
  const trimmed = text.trim();
  const token = trimmed.toLowerCase();
  if (STOP_WORDS.has(token) || STOP_WORDS.has(trimmed)) return 'stop';
  if (START_WORDS.has(token) || START_WORDS.has(trimmed)) return 'start';
  if (CONFIRM_WORDS.has(token)) return 'confirm';
  return 'other';
}

function textFromMessage(message: Record<string, unknown>): string {
  if (typeof message.text === 'object' && message.text && 'body' in message.text) {
    const body = (message.text as { body?: unknown }).body;
    return typeof body === 'string' ? body : '';
  }
  if (typeof message.button === 'object' && message.button) {
    const button = message.button as { text?: unknown; payload?: unknown };
    if (typeof button.payload === 'string' && button.payload.trim()) return button.payload;
    if (typeof button.text === 'string') return button.text;
  }
  const interactive = message.interactive as
    | { button_reply?: { id?: string; title?: string } }
    | undefined;
  if (interactive?.button_reply) {
    return interactive.button_reply.id || interactive.button_reply.title || '';
  }
  return '';
}

function contextMessageId(message: Record<string, unknown>): string | null {
  const context = message.context as { id?: unknown } | undefined;
  return typeof context?.id === 'string' ? context.id : null;
}

function whenLabel(iso: string | null): string {
  if (!iso) return 'your visit';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return 'your visit';
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export async function confirmAttendanceFromMessage(
  providerMessageId: string,
  correlationId: string,
): Promise<ConfirmTapResult> {
  const record = await findMessageByProviderId(providerMessageId);
  if (!record?.appointmentId) return { kind: 'ignored' };
  const admin = getSupabaseAdminClient();
  if (!admin) return { kind: 'ignored' };
  const { data } = await admin
    .from('appointments')
    .select('id, status, appointment_date, patient_confirmed_at, doctor_id')
    .eq('id', record.appointmentId)
    .maybeSingle();
  if (!data) return { kind: 'ignored' };
  const row = data as {
    id: string;
    status: string;
    appointment_date: string | null;
    patient_confirmed_at: string | null;
    doctor_id: string;
  };
  const past = row.appointment_date ? Date.parse(row.appointment_date) < Date.now() : false;
  if (row.status === 'cancelled' || past) {
    return { kind: 'changed', reply: CONFIRM_CHANGED };
  }
  if (!row.patient_confirmed_at) {
    await admin
      .from('appointments')
      .update({
        patient_confirmed_at: new Date().toISOString(),
        patient_confirmed_channel: 'whatsapp',
      })
      .eq('id', row.id)
      .is('patient_confirmed_at', null);
    logger.info({ correlationId, appointmentId: row.id }, 'Patient confirmed attendance');
  }
  const { data: settings } = await admin
    .from('doctor_settings')
    .select('practice_name')
    .eq('doctor_id', row.doctor_id)
    .maybeSingle();
  const clinic =
    settings && typeof (settings as { practice_name?: string }).practice_name === 'string'
      ? (settings as { practice_name: string }).practice_name.trim()
      : 'your clinic';
  return {
    kind: 'confirmed',
    reply: `Thanks, you're confirmed for ${whenLabel(row.appointment_date)} with ${clinic}.`,
  };
}

export async function clearPatientAttendanceConfirmation(appointmentId: string): Promise<void> {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  await admin
    .from('appointments')
    .update({ patient_confirmed_at: null, patient_confirmed_channel: null })
    .eq('id', appointmentId);
}

export function createWhatsappInboundProcessor(deps: InboundDeps) {
  return async function processWhatsappChange(
    change: Record<string, unknown>,
    correlationId: string,
  ): Promise<void> {
    const field = typeof change.field === 'string' ? change.field : '';
    const value = (change.value ?? {}) as Record<string, unknown>;

    if (field === 'message_template_status_update') {
      const name = typeof value.message_template_name === 'string' ? value.message_template_name : undefined;
      const event = typeof value.event === 'string' ? value.event : undefined;
      logger.warn({ correlationId, templateName: name, event }, 'WhatsApp template status changed');
      return;
    }

    if (field === 'phone_number_quality_update') {
      const rating =
        typeof value.current_limit === 'string'
          ? value.current_limit
          : typeof value.event === 'string'
            ? value.event
            : undefined;
      logger.warn({ correlationId, quality: rating }, 'WhatsApp phone quality changed');
      return;
    }

    const statuses = Array.isArray(value.statuses) ? value.statuses : [];
    for (const raw of statuses) {
      if (!raw || typeof raw !== 'object') continue;
      const status = raw as Record<string, unknown>;
      const id = typeof status.id === 'string' ? status.id : '';
      const state = typeof status.status === 'string' ? status.status : '';
      if (!id || (state !== 'delivered' && state !== 'read' && state !== 'failed')) continue;
      const errors = Array.isArray(status.errors) ? status.errors : [];
      const first = errors[0] as { code?: unknown } | undefined;
      const errorCode = typeof first?.code === 'number' ? String(first.code) : null;
      logger.info({ correlationId, status: state, errorCode }, 'WhatsApp status received');
      const applied = await deps.applyStatus({
        providerMessageId: id,
        status: state,
        errorCode,
        correlationId,
      });
      if (state === 'failed' && applied) await deps.onFailed(id, correlationId);
    }

    const messages = Array.isArray(value.messages) ? value.messages : [];
    for (const raw of messages) {
      if (!raw || typeof raw !== 'object') continue;
      const message = raw as Record<string, unknown>;
      const from = typeof message.from === 'string' ? message.from : '';
      const type = typeof message.type === 'string' ? message.type : '';
      logger.info({ correlationId, messageType: type }, 'WhatsApp inbound received');
      if (!from) continue;

      const media =
        type === 'image' ||
        type === 'audio' ||
        type === 'video' ||
        type === 'document' ||
        type === 'sticker';
      const text = media ? '' : textFromMessage(message);
      const kind = media ? 'other' : classifyInboundText(text);
      const tapped = type === 'button' || type === 'interactive';

      if (kind === 'stop') {
        await deps.stopByPhone(from, correlationId);
        await deps.sendText(from, STOP_REPLY, correlationId);
        continue;
      }
      if (kind === 'start') {
        await deps.startByPhone(from, correlationId);
        await deps.sendText(from, START_REPLY, correlationId);
        continue;
      }
      if (tapped && kind === 'confirm') {
        const sourceId = contextMessageId(message);
        if (!sourceId) continue;
        const result = await deps.confirmTap(sourceId, correlationId);
        if (result.kind !== 'ignored') await deps.sendText(from, result.reply, correlationId);
        continue;
      }
      if (tapped) continue;

      const allowed = await deps.claimReply(from);
      if (!allowed) continue;
      const clinic = await deps.clinicLine(from);
      await deps.sendText(from, clinic ?? AUTO_REPLY, correlationId);
    }
  };
}

export const processWhatsappChange = createWhatsappInboundProcessor({
  stopByPhone: stopWhatsappByPhone,
  startByPhone: startWhatsappByPhone,
  claimReply: (phone) => claimAutoReply(phone),
  sendText: async (to, body, correlationId) => {
    await sendWhatsappSessionText({ to, body, correlationId });
  },
  applyStatus: async (input) => {
    const row = await applyProviderStatus(input);
    return Boolean(row);
  },
  onFailed: async (providerMessageId, correlationId) => {
    const mod = await import('./notification-service');
    await mod.deliverWhatsappFailureSms(providerMessageId, correlationId);
  },
  confirmTap: confirmAttendanceFromMessage,
  clinicLine: async () => null,
});
