/**
 * WhatsApp opt-in for a doctor's patient (wam-05, WS-3).
 * never_asked is not a yes. STOP opts the phone out for every doctor.
 * Logs the patient id and the new state only.
 */

import { getSupabaseAdminClient } from '../config/database';
import { logger } from '../config/logger';
import { logAuditEvent } from '../utils/audit-logger';
import { InternalError } from '../utils/errors';

export type WhatsappOptInState = 'never_asked' | 'opted_in' | 'opted_out';

export type WhatsappOptInMethod =
  | 'booking_page'
  | 'desk'
  | 'stop_reply'
  | 'start_reply'
  | 'visit_page';

export interface WhatsappOptInRow {
  patientId: string;
  state: WhatsappOptInState;
}

export interface WhatsappOptInStore {
  get(patientId: string): Promise<WhatsappOptInRow | null>;
  set(patientId: string, state: WhatsappOptInState, method: WhatsappOptInMethod, actor: string): Promise<void>;
  listByPhoneLast10(last10: string): Promise<WhatsappOptInRow[]>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function phoneLast10(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

export function mayWhatsappState(state: WhatsappOptInState | null | undefined): boolean {
  return state === 'opted_in';
}

function actorKind(actor: string): 'patient' | 'staff' {
  return actor === 'patient' || !UUID_RE.test(actor) ? 'patient' : 'staff';
}

export function createWhatsappOptInService(store: WhatsappOptInStore) {
  return {
    async mayWhatsapp(patientId: string): Promise<boolean> {
      const row = await store.get(patientId);
      return mayWhatsappState(row?.state);
    },

    async setChoice(input: {
      patientId: string;
      optedIn: boolean;
      method: WhatsappOptInMethod;
      actor: string;
      correlationId: string;
    }): Promise<WhatsappOptInState> {
      const state: WhatsappOptInState = input.optedIn ? 'opted_in' : 'opted_out';
      await store.set(input.patientId, state, input.method, input.actor);
      logger.info(
        { correlationId: input.correlationId, patientId: input.patientId, state },
        'WhatsApp opt-in changed',
      );
      await logAuditEvent({
        correlationId: input.correlationId,
        userId: actorKind(input.actor) === 'staff' ? input.actor : undefined,
        action: 'whatsapp_opt_in_changed',
        resourceType: 'patient',
        resourceId: input.patientId,
        status: 'success',
        metadata: { state, method: input.method, actor: actorKind(input.actor) },
      });
      return state;
    },

    async stopByPhone(phone: string, correlationId: string): Promise<number> {
      const last10 = phoneLast10(phone);
      if (last10.length !== 10) return 0;
      const rows = await store.listByPhoneLast10(last10);
      let changed = 0;
      for (const row of rows) {
        if (row.state === 'opted_out') continue;
        await store.set(row.patientId, 'opted_out', 'stop_reply', 'patient');
        changed += 1;
        logger.info(
          { correlationId, patientId: row.patientId, state: 'opted_out' },
          'WhatsApp opt-in changed',
        );
        await logAuditEvent({
          correlationId,
          action: 'whatsapp_opt_in_changed',
          resourceType: 'patient',
          resourceId: row.patientId,
          status: 'success',
          metadata: { state: 'opted_out', method: 'stop_reply', actor: 'patient' },
        });
      }
      return changed;
    },

    async startByPhone(phone: string, correlationId: string): Promise<number> {
      const last10 = phoneLast10(phone);
      if (last10.length !== 10) return 0;
      const rows = await store.listByPhoneLast10(last10);
      let changed = 0;
      for (const row of rows) {
        if (row.state === 'opted_in') continue;
        await store.set(row.patientId, 'opted_in', 'start_reply', 'patient');
        changed += 1;
        logger.info(
          { correlationId, patientId: row.patientId, state: 'opted_in' },
          'WhatsApp opt-in changed',
        );
        await logAuditEvent({
          correlationId,
          action: 'whatsapp_opt_in_changed',
          resourceType: 'patient',
          resourceId: row.patientId,
          status: 'success',
          metadata: { state: 'opted_in', method: 'start_reply', actor: 'patient' },
        });
      }
      return changed;
    },
  };
}

function mapRow(row: { id: string; whatsapp_opt_in_state?: string | null }): WhatsappOptInRow {
  const state = row.whatsapp_opt_in_state;
  const safe: WhatsappOptInState =
    state === 'opted_in' || state === 'opted_out' ? state : 'never_asked';
  return { patientId: row.id, state: safe };
}

function supabaseStore(): WhatsappOptInStore {
  return {
    async get(patientId) {
      const admin = getSupabaseAdminClient();
      if (!admin) throw new InternalError('Service role client not available');
      const { data, error } = await admin
        .from('patients')
        .select('id, whatsapp_opt_in_state')
        .eq('id', patientId)
        .maybeSingle();
      if (error) throw new InternalError('WhatsApp opt-in read failed');
      if (!data) return null;
      return mapRow(data as { id: string; whatsapp_opt_in_state?: string | null });
    },
    async set(patientId, state, method, actor) {
      const admin = getSupabaseAdminClient();
      if (!admin) throw new InternalError('Service role client not available');
      const { error } = await admin
        .from('patients')
        .update({
          whatsapp_opt_in_state: state,
          whatsapp_opt_in_method: method,
          whatsapp_opt_in_actor: actor === 'patient' || UUID_RE.test(actor) ? actor : 'patient',
          whatsapp_opt_in_changed_at: new Date().toISOString(),
        })
        .eq('id', patientId);
      if (error) throw new InternalError('WhatsApp opt-in write failed');
    },
    async listByPhoneLast10(last10) {
      const admin = getSupabaseAdminClient();
      if (!admin) throw new InternalError('Service role client not available');
      const { data, error } = await admin
        .from('patients')
        .select('id, whatsapp_opt_in_state')
        .or(`phone_last10.eq.${last10},alt_phone_last10.eq.${last10}`);
      if (error) throw new InternalError('WhatsApp opt-in lookup failed');
      return (data ?? []).map((row) => mapRow(row as { id: string; whatsapp_opt_in_state?: string | null }));
    },
  };
}

const defaultService = createWhatsappOptInService(supabaseStore());

export const mayWhatsappPatient = defaultService.mayWhatsapp;
export const setWhatsappOptIn = defaultService.setChoice;
export const stopWhatsappByPhone = defaultService.stopByPhone;
export const startWhatsappByPhone = defaultService.startByPhone;

/** Missing choice does nothing. A boolean is yes or no, never implied. */
export async function applyWhatsappChoiceIfPresent(input: {
  patientId: string | null | undefined;
  choice: boolean | undefined;
  method: WhatsappOptInMethod;
  actor: string;
  correlationId: string;
}): Promise<void> {
  if (!input.patientId || input.choice === undefined) return;
  await setWhatsappOptIn({
    patientId: input.patientId,
    optedIn: input.choice,
    method: input.method,
    actor: input.actor,
    correlationId: input.correlationId,
  });
}
