import { describe, expect, it } from '@jest/globals';

import { CLINICAL_AI_AGREEMENT_VERSION } from '../../../src/services/chart-ai/agreement';
import {
  agreeClinicalAi,
  clinicalAgentEntry,
  grantVerbalConsent,
  grantVisitConsent,
  listPatientConsents,
  readChartConsent,
  withdrawClinicalAi,
  withdrawPatientConsent,
} from '../../../src/services/chart-ai/clinical-ai-service';
import { assertChartParserAllowed, decideClinicalAi } from '../../../src/services/chart-ai/consent-gate';
import { CLINICAL_AI_NOTICE_VERSION } from '../../../src/services/chart-ai/notice';
import { CLINICAL_PROVIDER_TERMS } from '../../../src/services/chart-ai/provider-terms';
import type {
  ClinicalAgreementRow,
  ClinicalAiStore,
  ClinicalConsentRow,
  VisitParties,
} from '../../../src/services/chart-ai/store';
import { ForbiddenError, NotFoundError, ServiceUnavailableError } from '../../../src/utils/errors';

const NOW = new Date('2026-11-26T08:00:00.000Z');
const DOCTOR_A = '11111111-1111-4111-8111-111111111111';
const DOCTOR_B = '22222222-2222-4222-8222-222222222222';
const PATIENT = '33333333-3333-4333-8333-333333333333';

function memory(): ClinicalAiStore & { own(doctorId: string, patientId: string): void; visit(id: string, parties: VisitParties): void } {
  const agreements = new Map<string, ClinicalAgreementRow>();
  const consents: Array<ClinicalConsentRow & { doctorId: string }> = [];
  const owned = new Set<string>();
  const visits = new Map<string, VisitParties>();
  return {
    own(doctorId, patientId) {
      owned.add(`${doctorId}:${patientId}`);
    },
    visit(id, parties) {
      visits.set(id, parties);
    },
    async getAgreement(doctorId) {
      return agreements.get(doctorId) ?? null;
    },
    async saveAgreement(doctorId, version, at) {
      agreements.set(doctorId, { agreedVersion: version, agreedAt: at, withdrawnAt: null });
    },
    async withdrawAgreement(doctorId, at) {
      const row = agreements.get(doctorId);
      if (row) agreements.set(doctorId, { ...row, withdrawnAt: at });
    },
    async getConsent(doctorId, patientId, purpose) {
      return consents.find((row) => row.doctorId === doctorId && row.patientId === patientId && row.purpose === purpose) ?? null;
    },
    async listConsents(doctorId, patientId) {
      return consents.filter((row) => row.doctorId === doctorId && row.patientId === patientId);
    },
    async saveConsent(doctorId, row) {
      const index = consents.findIndex((item) => item.doctorId === doctorId && item.patientId === row.patientId && item.purpose === row.purpose);
      const next = { ...row, doctorId };
      if (index >= 0) consents[index] = next;
      else consents.push(next);
    },
    async withdrawConsent(doctorId, patientId, purpose, at) {
      const row = consents.find((item) => item.doctorId === doctorId && item.patientId === patientId && item.purpose === purpose);
      if (!row) return false;
      row.withdrawnAt = at;
      return true;
    },
    async ownsPatient(doctorId, patientId) {
      return owned.has(`${doctorId}:${patientId}`);
    },
    async partiesForAppointment(appointmentId) {
      return visits.get(appointmentId) ?? null;
    },
  };
}

describe('clinical AI switch and agreement', () => {
  it('stays closed when the switch is off, even after an earlier agreement', async () => {
    const store = memory();
    await agreeClinicalAi(DOCTOR_A, { store, switchOn: true, now: () => NOW });
    const off = await clinicalAgentEntry(DOCTOR_A, { store, switchOn: false, now: () => NOW });
    expect(off.entry).toBe('switch_off');
    expect(off.inForce).toBe(false);
    expect(off.needsAgreement).toBe(false);
  });

  it('asks for the agreement when the switch is on and the doctor has not agreed', async () => {
    const store = memory();
    const status = await clinicalAgentEntry(DOCTOR_A, { store, switchOn: true, now: () => NOW });
    expect(status.entry).toBe('agreement_required');
    expect(status.needsAgreement).toBe(true);
  });

  it('asks again when the stored version is not the current wording', async () => {
    const store = memory();
    await store.saveAgreement(DOCTOR_A, '2020-01-01', NOW.toISOString());
    const status = await clinicalAgentEntry(DOCTOR_A, { store, switchOn: true, now: () => NOW });
    expect(status.needsAgreement).toBe(true);
    expect(status.agreementVersion).toBe(CLINICAL_AI_AGREEMENT_VERSION);
  });

  it('opens after the current agreement, and turning it off withdraws that agreement', async () => {
    const store = memory();
    await agreeClinicalAi(DOCTOR_A, { store, switchOn: true, now: () => NOW });
    const on = await clinicalAgentEntry(DOCTOR_A, { store, switchOn: true, now: () => NOW });
    expect(on.entry).toBe('open');
    expect(on.inForce).toBe(true);
    await withdrawClinicalAi(DOCTOR_A, { store, switchOn: true, now: () => NOW });
    const again = await clinicalAgentEntry(DOCTOR_A, { store, switchOn: true, now: () => NOW });
    expect(again.entry).toBe('agreement_required');
  });

  it('records provider terms as not confirmed, with no grant date', () => {
    expect(CLINICAL_PROVIDER_TERMS.map((term) => term.provider)).toEqual(['openai', 'groq', 'browser_speech']);
    for (const term of CLINICAL_PROVIDER_TERMS) {
      expect(term.zeroRetention).toBe('not_confirmed');
      expect(term.confirmedOn).toBeNull();
    }
  });
});

describe('clinical AI consent mode agreement', () => {
  it('lets a chart parser run when consent is missing, and stops it after withdrawal', async () => {
    await expect(assertChartParserAllowed(DOCTOR_A, undefined)).resolves.toBeUndefined();
    await expect(
      assertChartParserAllowed(DOCTOR_A, PATIENT, { readConsent: async () => null }),
    ).resolves.toBeUndefined();
    await expect(
      assertChartParserAllowed(DOCTOR_A, PATIENT, {
        readConsent: async () => ({ noticeVersion: '2020-01-01', withdrawnAt: null }),
      }),
    ).resolves.toBeUndefined();
    await expect(
      assertChartParserAllowed(DOCTOR_A, PATIENT, {
        readConsent: async () => ({ noticeVersion: CLINICAL_AI_NOTICE_VERSION, withdrawnAt: NOW.toISOString() }),
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('stops the parser when the consent read fails', async () => {
    await expect(
      assertChartParserAllowed(DOCTOR_A, PATIENT, {
        readConsent: async () => {
          throw new Error('down');
        },
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  it('stops the agent when the patient has withdrawn', () => {
    expect(decideClinicalAi({
      surface: 'agent',
      switchOn: true,
      agreementCurrent: true,
      consent: 'withdrawn',
    })).toEqual({ allowed: false, reason: 'consent_withdrawn' });
    expect(decideClinicalAi({
      surface: 'agent',
      switchOn: true,
      agreementCurrent: true,
      consent: 'missing',
    }).allowed).toBe(true);
  });

  it('hides one doctor’s consent from another doctor', async () => {
    const store = memory();
    store.own(DOCTOR_A, PATIENT);
    store.own(DOCTOR_B, PATIENT);
    await grantVerbalConsent(DOCTOR_A, {
      patientId: PATIENT,
      purpose: 'chart',
      noticeVersion: CLINICAL_AI_NOTICE_VERSION,
    }, { store, now: () => NOW });

    const other = await listPatientConsents(DOCTOR_B, PATIENT, { store, now: () => NOW });
    expect(other).toEqual([]);
    expect(await readChartConsent(DOCTOR_B, PATIENT, { store })).toBeNull();

    const withdrawn = await withdrawPatientConsent(DOCTOR_B, { patientId: PATIENT, purpose: 'chart' }, { store, now: () => NOW });
    expect(withdrawn.withdrawn).toBe(false);
    const still = await readChartConsent(DOCTOR_A, PATIENT, { store });
    expect(still?.withdrawnAt).toBeNull();
  });

  it('refuses a doctor who does not have that patient', async () => {
    const store = memory();
    await expect(grantVerbalConsent(DOCTOR_B, {
      patientId: PATIENT,
      purpose: 'chart',
      noticeVersion: CLINICAL_AI_NOTICE_VERSION,
    }, { store, now: () => NOW })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('records join consent from the visit and a withdrawal stops the parser', async () => {
    const store = memory();
    store.visit('appt-1', { doctorId: DOCTOR_A, patientId: PATIENT });
    store.own(DOCTOR_A, PATIENT);
    await grantVisitConsent({
      appointmentId: 'appt-1',
      purpose: 'chart',
      capture: 'join',
      noticeVersion: CLINICAL_AI_NOTICE_VERSION,
    }, { store, now: () => NOW });
    await withdrawPatientConsent(DOCTOR_A, { patientId: PATIENT, purpose: 'chart' }, { store, now: () => NOW });
    const row = await readChartConsent(DOCTOR_A, PATIENT, { store });
    expect(row?.withdrawnAt).toBe(NOW.toISOString());
    await expect(
      assertChartParserAllowed(DOCTOR_A, PATIENT, { readConsent: async () => row }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
