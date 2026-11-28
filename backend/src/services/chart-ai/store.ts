/**
 * Clinical AI records. Agreement version and times. Consent version, purpose, and capture.
 * No names, no note text, no model output.
 */

import { SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseAdminClient } from '../../config/database';
import { ServiceUnavailableError } from '../../utils/errors';

export type ClinicalAiPurpose = 'chart' | 'teleconsult';
export type ClinicalAiCapture = 'join' | 'link' | 'qr' | 'verbal';

export interface ClinicalAgreementRow {
  agreedVersion: string;
  agreedAt: string;
  withdrawnAt: string | null;
}

export interface ClinicalConsentRow {
  patientId: string;
  purpose: ClinicalAiPurpose;
  noticeVersion: string;
  capture: ClinicalAiCapture;
  grantedAt: string;
  withdrawnAt: string | null;
}

export interface VisitParties {
  doctorId: string;
  patientId: string;
}

export interface ClinicalAiStore {
  getAgreement(doctorId: string): Promise<ClinicalAgreementRow | null>;
  saveAgreement(doctorId: string, version: string, at: string): Promise<void>;
  withdrawAgreement(doctorId: string, at: string): Promise<void>;
  getConsent(doctorId: string, patientId: string, purpose: ClinicalAiPurpose): Promise<ClinicalConsentRow | null>;
  listConsents(doctorId: string, patientId: string): Promise<ClinicalConsentRow[]>;
  saveConsent(doctorId: string, row: ClinicalConsentRow): Promise<void>;
  withdrawConsent(doctorId: string, patientId: string, purpose: ClinicalAiPurpose, at: string): Promise<boolean>;
  ownsPatient(doctorId: string, patientId: string): Promise<boolean>;
  partiesForAppointment(appointmentId: string): Promise<VisitParties | null>;
}

type Admin = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;

function admin(): Admin {
  const client = getSupabaseAdminClient();
  if (!client) throw new ServiceUnavailableError('Clinical AI is not available right now.');
  return client as SupabaseClient;
}

function fail(): never {
  throw new ServiceUnavailableError('Clinical AI is not available right now.');
}

interface AgreementDb {
  agreed_version: string;
  agreed_at: string;
  withdrawn_at: string | null;
}

interface ConsentDb {
  patient_id: string;
  purpose: ClinicalAiPurpose;
  notice_version: string;
  capture: ClinicalAiCapture;
  granted_at: string;
  withdrawn_at: string | null;
}

function consentFromRow(row: ConsentDb): ClinicalConsentRow {
  return {
    patientId: row.patient_id,
    purpose: row.purpose,
    noticeVersion: row.notice_version,
    capture: row.capture,
    grantedAt: row.granted_at,
    withdrawnAt: row.withdrawn_at,
  };
}

export function createSupabaseClinicalAiStore(): ClinicalAiStore {
  return {
    async getAgreement(doctorId): Promise<ClinicalAgreementRow | null> {
      const { data, error } = await admin()
        .from('clinical_ai_agreements')
        .select('agreed_version, agreed_at, withdrawn_at')
        .eq('doctor_id', doctorId)
        .maybeSingle();
      if (error) fail();
      if (!data) return null;
      const row = data as AgreementDb;
      return {
        agreedVersion: row.agreed_version,
        agreedAt: row.agreed_at,
        withdrawnAt: row.withdrawn_at,
      };
    },
    async saveAgreement(doctorId, version, at): Promise<void> {
      const { error } = await admin().from('clinical_ai_agreements').upsert({
        doctor_id: doctorId,
        agreed_version: version,
        agreed_at: at,
        withdrawn_at: null,
      });
      if (error) fail();
    },
    async withdrawAgreement(doctorId, at): Promise<void> {
      const { error } = await admin()
        .from('clinical_ai_agreements')
        .update({ withdrawn_at: at })
        .eq('doctor_id', doctorId);
      if (error) fail();
    },
    async getConsent(doctorId, patientId, purpose): Promise<ClinicalConsentRow | null> {
      const { data, error } = await admin()
        .from('clinical_ai_consents')
        .select('patient_id, purpose, notice_version, capture, granted_at, withdrawn_at')
        .eq('doctor_id', doctorId)
        .eq('patient_id', patientId)
        .eq('purpose', purpose)
        .maybeSingle();
      if (error) fail();
      if (!data) return null;
      return consentFromRow(data as ConsentDb);
    },
    async listConsents(doctorId, patientId): Promise<ClinicalConsentRow[]> {
      const { data, error } = await admin()
        .from('clinical_ai_consents')
        .select('patient_id, purpose, notice_version, capture, granted_at, withdrawn_at')
        .eq('doctor_id', doctorId)
        .eq('patient_id', patientId);
      if (error) fail();
      return ((data ?? []) as ConsentDb[]).map(consentFromRow);
    },
    async saveConsent(doctorId, row): Promise<void> {
      const { error } = await admin().from('clinical_ai_consents').upsert(
        {
          doctor_id: doctorId,
          patient_id: row.patientId,
          purpose: row.purpose,
          notice_version: row.noticeVersion,
          capture: row.capture,
          granted_at: row.grantedAt,
          withdrawn_at: null,
        },
        { onConflict: 'doctor_id,patient_id,purpose' },
      );
      if (error) fail();
    },
    async withdrawConsent(doctorId, patientId, purpose, at): Promise<boolean> {
      const { data, error } = await admin()
        .from('clinical_ai_consents')
        .update({ withdrawn_at: at })
        .eq('doctor_id', doctorId)
        .eq('patient_id', patientId)
        .eq('purpose', purpose)
        .select('patient_id');
      if (error) fail();
      return Array.isArray(data) && data.length > 0;
    },
    async ownsPatient(doctorId, patientId): Promise<boolean> {
      const patient = await admin()
        .from('patients')
        .select('id')
        .eq('id', patientId)
        .eq('doctor_id', doctorId)
        .maybeSingle();
      if (patient.error) fail();
      if (patient.data) return true;
      const visit = await admin()
        .from('appointments')
        .select('id')
        .eq('doctor_id', doctorId)
        .eq('patient_id', patientId)
        .limit(1)
        .maybeSingle();
      if (visit.error) fail();
      return Boolean(visit.data);
    },
    async partiesForAppointment(appointmentId): Promise<VisitParties | null> {
      const { data, error } = await admin()
        .from('appointments')
        .select('doctor_id, patient_id')
        .eq('id', appointmentId)
        .maybeSingle();
      if (error) fail();
      if (!data) return null;
      const row = data as { doctor_id: string | null; patient_id: string | null };
      if (!row.doctor_id || !row.patient_id) return null;
      return { doctorId: row.doctor_id, patientId: row.patient_id };
    },
  };
}
