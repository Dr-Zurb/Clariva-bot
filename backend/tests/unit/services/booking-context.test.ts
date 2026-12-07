/**
 * loadBookingContext: policy, same-day lock and session-day mode read in
 * parallel on the usual timezone, re-read only when the doctor's differs.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

jest.mock('../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const getSupabaseAdminClient = jest.fn();
jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: () => getSupabaseAdminClient(),
}));

// The booking module pulls in PDF rendering (ESM-only); stub it as the
// main booking test does. None of it runs here.
jest.mock('../../../src/services/prescription-pdf-service', () => ({
  generatePrescriptionPdf: jest.fn(async () => Buffer.from([])),
  buildPrescriptionPdfContext: jest.fn(async () => ({})),
}));

const resolveSessionDayMode = jest.fn<(...args: unknown[]) => Promise<unknown>>();
jest.mock('../../../src/services/opd/opd-mode-service', () => ({
  ...(jest.requireActual('../../../src/services/opd/opd-mode-service') as object),
  resolveSessionDayMode: (...args: unknown[]) => resolveSessionDayMode(...args),
}));

import { loadBookingContext } from '../../../src/services/appointment-service';

const DOCTOR_ID = '550e8400-e29b-41d4-a716-446655440000';
// 20:00 UTC = next day in India, same day in New York.
const WHEN = new Date('2099-01-01T20:00:00.000Z');

function mockAdmin(settings: Record<string, unknown> | null) {
  const from = jest.fn((table: string) => {
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.eq = () => chain;
    chain.maybeSingle = async () =>
      table === 'doctor_settings' ? { data: settings, error: null } : { data: null, error: null };
    return chain;
  });
  return { from };
}

describe('loadBookingContext', () => {
  beforeEach(() => {
    resolveSessionDayMode.mockReset();
    resolveSessionDayMode.mockResolvedValue({ mode: 'queue' });
  });

  it('reads the day once for an India-time practice', async () => {
    getSupabaseAdminClient.mockReturnValue(
      mockAdmin({ timezone: 'Asia/Kolkata', max_appointments_per_day: 40 })
    );

    const ctx = await loadBookingContext({
      doctorId: DOCTOR_ID,
      appointmentDate: WHEN,
      correlationId: 'cid',
    });

    expect(ctx).toMatchObject({
      timezone: 'Asia/Kolkata',
      maxAppointmentsPerDay: 40,
      sessionDateYmd: '2099-01-02',
      blocking: null,
      sessionDayMode: { mode: 'queue' },
    });
    expect(resolveSessionDayMode).toHaveBeenCalledTimes(1);
  });

  it('uses India time when the doctor has no settings row', async () => {
    getSupabaseAdminClient.mockReturnValue(mockAdmin(null));

    const ctx = await loadBookingContext({
      doctorId: DOCTOR_ID,
      appointmentDate: WHEN,
      correlationId: 'cid',
    });

    expect(ctx.timezone).toBe('Asia/Kolkata');
    expect(ctx.maxAppointmentsPerDay).toBeNull();
    expect(resolveSessionDayMode).toHaveBeenCalledTimes(1);
  });

  it("re-reads the day in the doctor's own timezone when it differs", async () => {
    getSupabaseAdminClient.mockReturnValue(
      mockAdmin({ timezone: 'America/New_York', max_appointments_per_day: null })
    );

    const ctx = await loadBookingContext({
      doctorId: DOCTOR_ID,
      appointmentDate: WHEN,
      correlationId: 'cid',
    });

    expect(ctx.timezone).toBe('America/New_York');
    expect(ctx.sessionDateYmd).toBe('2099-01-01');
    expect(resolveSessionDayMode).toHaveBeenCalledTimes(2);
    expect(resolveSessionDayMode).toHaveBeenLastCalledWith(
      expect.anything(),
      DOCTOR_ID,
      '2099-01-01'
    );
  });
});
