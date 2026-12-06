/**
 * browser-recording bvr-16 — the patient's replay window, one source of truth.
 */

import { describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../src/services/regulatory-retention-service', () => ({
  resolveRetentionPolicy: jest.fn(),
}));

import * as retentionSvc from '../../../src/services/regulatory-retention-service';
import {
  DEFAULT_PATIENT_REPLAY_DAYS,
  isPatientReplayWindowOpen,
  patientReplayDays,
  patientReplayWindowEndsAt,
  resolvePatientReplayWindow,
} from '../../../src/services/recording-replay-window';

const mockedRetention = retentionSvc as jest.Mocked<typeof retentionSvc>;
const ENDED = new Date('2026-12-01T10:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;

describe('recording-replay-window', () => {
  it('defaults to 90 days when the policy gives none', () => {
    expect(DEFAULT_PATIENT_REPLAY_DAYS).toBe(90);
    expect(patientReplayDays({ patientSelfServeDays: 0 })).toBe(90);
    expect(patientReplayDays({ patientSelfServeDays: 30 })).toBe(30);
  });

  it('is open on day 89 and at its last instant, closed on day 91 and one ms after', () => {
    const endsAt = patientReplayWindowEndsAt(ENDED, 90);
    expect(endsAt.toISOString()).toBe('2027-03-01T10:00:00.000Z');
    expect(isPatientReplayWindowOpen({ endsAt }, new Date(ENDED.getTime() + 89 * DAY_MS))).toBe(true);
    expect(isPatientReplayWindowOpen({ endsAt }, endsAt)).toBe(true);
    expect(isPatientReplayWindowOpen({ endsAt }, new Date(endsAt.getTime() + 1))).toBe(false);
    expect(isPatientReplayWindowOpen({ endsAt }, new Date(ENDED.getTime() + 91 * DAY_MS))).toBe(false);
  });

  it('reads the policy in force when the consult ended', async () => {
    mockedRetention.resolveRetentionPolicy.mockResolvedValue({
      retentionYears: 3,
      retentionUntilAge: 21,
      patientSelfServeDays: 90,
      source: 'test seed',
      policyId: 'pol-dummy',
      matchedTier: 'country',
      matchedCountry: 'IN',
      matchedSpecialty: '*',
    } as never);
    const window = await resolvePatientReplayWindow({ consultEndedAt: ENDED, doctorCountry: 'IN', doctorSpecialty: null });
    expect(mockedRetention.resolveRetentionPolicy).toHaveBeenCalledWith({ countryCode: 'IN', specialty: null, asOf: ENDED });
    expect(window).toEqual({ policyId: 'pol-dummy', days: 90, endsAt: new Date(ENDED.getTime() + 90 * DAY_MS) });
  });
});
