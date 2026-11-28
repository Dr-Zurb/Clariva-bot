/**
 * One check for clinical AI.
 * Mode `agreement`: missing patient consent does not stop the agent or the chart parsers.
 * A withdrawal does. The agent also needs the switch and the current agreement.
 * Chart parsers keep running when consent is missing, so describe-visit does not stop.
 */

import { ForbiddenError, ServiceUnavailableError } from '../../utils/errors';
import { CLINICAL_AI_NOTICE_VERSION } from './notice';

export const CLINICAL_AI_CONSENT_MODE = 'agreement' as const;

export type ClinicalAiSurface = 'agent' | 'parser';

export type ClinicalConsentStatus = 'missing' | 'current' | 'withdrawn' | 'stale';

export type ClinicalAiDenyReason = 'switch_off' | 'agreement_required' | 'consent_withdrawn';

export type ClinicalAiDecision =
  | { allowed: true; reason: 'agreement_mode' | 'consent_current' }
  | { allowed: false; reason: ClinicalAiDenyReason };

export function decideClinicalAi(input: {
  surface: ClinicalAiSurface;
  switchOn: boolean;
  agreementCurrent: boolean;
  consent: ClinicalConsentStatus;
}): ClinicalAiDecision {
  if (input.consent === 'withdrawn') {
    return { allowed: false, reason: 'consent_withdrawn' };
  }
  if (input.surface === 'parser') {
    return { allowed: true, reason: 'agreement_mode' };
  }
  if (!input.switchOn) return { allowed: false, reason: 'switch_off' };
  if (!input.agreementCurrent) return { allowed: false, reason: 'agreement_required' };
  if (input.consent === 'current') return { allowed: true, reason: 'consent_current' };
  return { allowed: true, reason: 'agreement_mode' };
}

export interface ChartConsentRow {
  noticeVersion: string;
  withdrawnAt: string | null;
}

export function consentStatus(row: ChartConsentRow | null, noticeVersion: string): ClinicalConsentStatus {
  if (!row) return 'missing';
  if (row.withdrawnAt) return 'withdrawn';
  if (row.noticeVersion !== noticeVersion) return 'stale';
  return 'current';
}

export type ReadChartConsent = (
  doctorId: string,
  patientId: string,
) => Promise<ChartConsentRow | null>;

async function defaultReadChartConsent(doctorId: string, patientId: string): Promise<ChartConsentRow | null> {
  const { readChartConsent } = await import('./clinical-ai-service');
  return readChartConsent(doctorId, patientId);
}

/**
 * Chart parsers call this before the model.
 * No patient id: allow (today’s describe-visit calls).
 * Withdrawn: stop. A store failure stops the call too, so a withdrawal cannot be skipped.
 */
export async function assertChartParserAllowed(
  doctorId: string | undefined,
  patientId: string | undefined,
  deps: { readConsent?: ReadChartConsent } = {},
): Promise<void> {
  if (!patientId) return;
  if (!doctorId) throw new ForbiddenError('Clinical AI is paused for this patient.');
  let row: ChartConsentRow | null;
  try {
    const read = deps.readConsent ?? defaultReadChartConsent;
    row = await read(doctorId, patientId);
  } catch {
    throw new ServiceUnavailableError('Clinical AI is not available right now.');
  }
  const decision = decideClinicalAi({
    surface: 'parser',
    switchOn: true,
    agreementCurrent: true,
    consent: consentStatus(row, CLINICAL_AI_NOTICE_VERSION),
  });
  if (!decision.allowed) {
    throw new ForbiddenError('Clinical AI is paused for this patient.');
  }
}
