/**
 * Clinical switch, the doctor's agreement, and patient consent.
 * The global switch being off means the agreement is not in force. It does not rewrite rows.
 * The doctor turning it off sets withdrawn_at. A new wording version asks again.
 */

import { env } from '../../config/env';
import { NotFoundError, ValidationError } from '../../utils/errors';
import { CLINICAL_AI_AGREEMENT_POINTS, CLINICAL_AI_AGREEMENT_VERSION, CLINICAL_AI_AGREEMENT_APPROVAL } from './agreement';
import { CLINICAL_AI_CONSENT_MODE, consentStatus, type ClinicalConsentStatus } from './consent-gate';
import { CLINICAL_AI_NOTICE_APPROVAL, CLINICAL_AI_NOTICE_ITEMS, CLINICAL_AI_NOTICE_VERSION } from './notice';
import { CLINICAL_PROVIDER_TERMS } from './provider-terms';
import {
  createSupabaseClinicalAiStore,
  type ClinicalAiCapture,
  type ClinicalAiPurpose,
  type ClinicalAiStore,
  type ClinicalConsentRow,
} from './store';
import { verifyConsultationToken } from '../../utils/consultation-token';

export interface ClinicalAiDeps {
  store?: ClinicalAiStore;
  switchOn?: boolean;
  now?: () => Date;
}

export interface ClinicalAgentEntry {
  enabled: boolean;
  inForce: boolean;
  needsAgreement: boolean;
  agreementVersion: string;
  agreementApproval: typeof CLINICAL_AI_AGREEMENT_APPROVAL;
  agreementPoints: readonly string[];
  consentMode: typeof CLINICAL_AI_CONSENT_MODE;
  noticeVersion: string;
  noticeApproval: typeof CLINICAL_AI_NOTICE_APPROVAL;
  providers: typeof CLINICAL_PROVIDER_TERMS;
  entry: 'open' | 'switch_off' | 'agreement_required';
}

function storeOf(deps: ClinicalAiDeps): ClinicalAiStore {
  return deps.store ?? createSupabaseClinicalAiStore();
}

function nowIso(deps: ClinicalAiDeps): string {
  const now = deps.now ?? ((): Date => new Date());
  return now().toISOString();
}

function agreementInForce(version: string | undefined, withdrawnAt: string | null | undefined, switchOn: boolean): boolean {
  return switchOn && version === CLINICAL_AI_AGREEMENT_VERSION && !withdrawnAt;
}

export async function clinicalAgentEntry(doctorId: string, deps: ClinicalAiDeps = {}): Promise<ClinicalAgentEntry> {
  const switchOn = deps.switchOn ?? env.CLINICAL_AI_ENABLED;
  const row = await storeOf(deps).getAgreement(doctorId);
  const inForce = agreementInForce(row?.agreedVersion, row?.withdrawnAt, switchOn);
  let entry: ClinicalAgentEntry['entry'] = 'open';
  if (!switchOn) entry = 'switch_off';
  else if (!inForce) entry = 'agreement_required';
  return {
    enabled: switchOn,
    inForce,
    needsAgreement: switchOn && !inForce,
    agreementVersion: CLINICAL_AI_AGREEMENT_VERSION,
    agreementApproval: CLINICAL_AI_AGREEMENT_APPROVAL,
    agreementPoints: CLINICAL_AI_AGREEMENT_POINTS,
    consentMode: CLINICAL_AI_CONSENT_MODE,
    noticeVersion: CLINICAL_AI_NOTICE_VERSION,
    noticeApproval: CLINICAL_AI_NOTICE_APPROVAL,
    providers: CLINICAL_PROVIDER_TERMS,
    entry,
  };
}

export async function agreeClinicalAi(doctorId: string, deps: ClinicalAiDeps = {}): Promise<{ agreed: true; agreementVersion: string }> {
  const switchOn = deps.switchOn ?? env.CLINICAL_AI_ENABLED;
  if (!switchOn) throw new ValidationError('Clinical AI is off.');
  await storeOf(deps).saveAgreement(doctorId, CLINICAL_AI_AGREEMENT_VERSION, nowIso(deps));
  return { agreed: true, agreementVersion: CLINICAL_AI_AGREEMENT_VERSION };
}

export async function withdrawClinicalAi(doctorId: string, deps: ClinicalAiDeps = {}): Promise<{ withdrawn: true }> {
  await storeOf(deps).withdrawAgreement(doctorId, nowIso(deps));
  return { withdrawn: true };
}

export function clinicalAiNotice(switchOn?: boolean): {
  enabled: boolean;
  version: string;
  approval: typeof CLINICAL_AI_NOTICE_APPROVAL;
  items: typeof CLINICAL_AI_NOTICE_ITEMS;
} {
  return {
    enabled: switchOn ?? env.CLINICAL_AI_ENABLED,
    version: CLINICAL_AI_NOTICE_VERSION,
    approval: CLINICAL_AI_NOTICE_APPROVAL,
    items: CLINICAL_AI_NOTICE_ITEMS,
  };
}

function requireCurrentNotice(noticeVersion: string): void {
  if (noticeVersion !== CLINICAL_AI_NOTICE_VERSION) {
    throw new ValidationError('This notice is out of date. Reload it and try again.');
  }
}

async function writeConsent(
  doctorId: string,
  patientId: string,
  purpose: ClinicalAiPurpose,
  capture: ClinicalAiCapture,
  deps: ClinicalAiDeps,
): Promise<ClinicalConsentRow> {
  const row: ClinicalConsentRow = {
    patientId,
    purpose,
    noticeVersion: CLINICAL_AI_NOTICE_VERSION,
    capture,
    grantedAt: nowIso(deps),
    withdrawnAt: null,
  };
  await storeOf(deps).saveConsent(doctorId, row);
  return row;
}

export async function grantVerbalConsent(
  doctorId: string,
  input: { patientId: string; purpose: ClinicalAiPurpose; noticeVersion: string },
  deps: ClinicalAiDeps = {},
): Promise<ClinicalConsentRow> {
  requireCurrentNotice(input.noticeVersion);
  const store = storeOf(deps);
  const owns = await store.ownsPatient(doctorId, input.patientId);
  if (!owns) throw new NotFoundError('This patient was not found.');
  return writeConsent(doctorId, input.patientId, input.purpose, 'verbal', deps);
}

export async function grantVisitConsent(
  input: {
    appointmentId: string;
    purpose: ClinicalAiPurpose;
    capture: Exclude<ClinicalAiCapture, 'verbal'>;
    noticeVersion: string;
  },
  deps: ClinicalAiDeps = {},
): Promise<ClinicalConsentRow> {
  requireCurrentNotice(input.noticeVersion);
  const parties = await storeOf(deps).partiesForAppointment(input.appointmentId);
  if (!parties) throw new NotFoundError('This visit was not found.');
  return writeConsent(parties.doctorId, parties.patientId, input.purpose, input.capture, deps);
}

export async function grantConsentFromConsultationToken(
  token: string,
  input: {
    purpose: ClinicalAiPurpose;
    capture: Exclude<ClinicalAiCapture, 'verbal'>;
    noticeVersion: string;
  },
  deps: ClinicalAiDeps = {},
): Promise<ClinicalConsentRow> {
  const { appointmentId } = verifyConsultationToken(token);
  return grantVisitConsent({ appointmentId, ...input }, deps);
}

export async function withdrawPatientConsent(
  doctorId: string,
  input: { patientId: string; purpose: ClinicalAiPurpose },
  deps: ClinicalAiDeps = {},
): Promise<{ withdrawn: boolean }> {
  const store = storeOf(deps);
  const owns = await store.ownsPatient(doctorId, input.patientId);
  if (!owns) throw new NotFoundError('This patient was not found.');
  const withdrawn = await store.withdrawConsent(doctorId, input.patientId, input.purpose, nowIso(deps));
  return { withdrawn };
}

export async function withdrawVisitConsent(
  input: { appointmentId: string; purpose: ClinicalAiPurpose },
  deps: ClinicalAiDeps = {},
): Promise<{ withdrawn: boolean }> {
  const parties = await storeOf(deps).partiesForAppointment(input.appointmentId);
  if (!parties) throw new NotFoundError('This visit was not found.');
  const withdrawn = await storeOf(deps).withdrawConsent(
    parties.doctorId,
    parties.patientId,
    input.purpose,
    nowIso(deps),
  );
  return { withdrawn };
}

export async function withdrawConsentFromConsultationToken(
  token: string,
  purpose: ClinicalAiPurpose,
  deps: ClinicalAiDeps = {},
): Promise<{ withdrawn: boolean }> {
  const { appointmentId } = verifyConsultationToken(token);
  return withdrawVisitConsent({ appointmentId, purpose }, deps);
}

export async function visitConsentStatus(
  appointmentId: string,
  purpose: ClinicalAiPurpose,
  deps: ClinicalAiDeps = {},
): Promise<ClinicalConsentStatus> {
  const parties = await storeOf(deps).partiesForAppointment(appointmentId);
  if (!parties) throw new NotFoundError('This visit was not found.');
  const row = await storeOf(deps).getConsent(parties.doctorId, parties.patientId, purpose);
  return consentStatus(row, CLINICAL_AI_NOTICE_VERSION);
}

export async function visitConsentStatusFromToken(
  token: string,
  purpose: ClinicalAiPurpose,
  deps: ClinicalAiDeps = {},
): Promise<ClinicalConsentStatus> {
  const { appointmentId } = verifyConsultationToken(token);
  return visitConsentStatus(appointmentId, purpose, deps);
}

export async function listPatientConsents(
  doctorId: string,
  patientId: string,
  deps: ClinicalAiDeps = {},
): Promise<Array<{ purpose: ClinicalAiPurpose; status: ClinicalConsentStatus; capture: ClinicalAiCapture | null }>> {
  const store = storeOf(deps);
  const owns = await store.ownsPatient(doctorId, patientId);
  if (!owns) throw new NotFoundError('This patient was not found.');
  const rows = await store.listConsents(doctorId, patientId);
  return rows.map((row) => ({
    purpose: row.purpose,
    status: consentStatus(row, CLINICAL_AI_NOTICE_VERSION),
    capture: row.capture,
  }));
}

/** Parser gate. Withdrawn on chart or teleconsult stops the call. Never returns a name. */
export async function readChartConsent(
  doctorId: string,
  patientId: string,
  deps: ClinicalAiDeps = {},
): Promise<{ noticeVersion: string; withdrawnAt: string | null } | null> {
  const store = storeOf(deps);
  const chart = await store.getConsent(doctorId, patientId, 'chart');
  const teleconsult = await store.getConsent(doctorId, patientId, 'teleconsult');
  const withdrawnAt = chart?.withdrawnAt ?? teleconsult?.withdrawnAt ?? null;
  if (withdrawnAt) return { noticeVersion: CLINICAL_AI_NOTICE_VERSION, withdrawnAt };
  if (!chart) return null;
  return { noticeVersion: chart.noticeVersion, withdrawnAt: null };
}
