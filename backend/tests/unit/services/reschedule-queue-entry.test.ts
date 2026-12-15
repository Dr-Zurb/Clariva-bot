/**
 * A moved visit follows the new day's own mode (queue or clock times), not the
 * clinic's usual one, and leaves the queue of the day it was on. Same rules for
 * the patient's own move and for moves after a session overrun.
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
  supabase: {},
}));
jest.mock('../../../src/utils/audit-logger', () => ({
  logDataModification: jest.fn(async () => undefined),
  logDataAccess: jest.fn(async () => undefined),
}));
jest.mock('../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
// Not needed here, and they load a PDF library jest cannot read.
jest.mock('../../../src/services/notification-service', () => ({}));
jest.mock('../../../src/services/consultation-session-service', () => ({}));

const getDoctorSettings = jest.fn<(...args: unknown[]) => Promise<unknown>>();
jest.mock('../../../src/services/doctor-settings-service', () => ({
  getDoctorSettings: (...args: unknown[]) => getDoctorSettings(...args),
  getDoctorTimezone: jest.fn(async () => 'Asia/Kolkata'),
}));

const createQueueEntry = jest.fn<(...args: unknown[]) => Promise<number>>();
const deleteQueueEntry = jest.fn<(...args: unknown[]) => Promise<void>>();
jest.mock('../../../src/services/opd/opd-queue-service', () => ({
  ...(jest.requireActual('../../../src/services/opd/opd-queue-service') as object),
  createQueueEntryAfterBooking: (...args: unknown[]) => createQueueEntry(...args),
  deleteQueueEntryByAppointmentId: (...args: unknown[]) => deleteQueueEntry(...args),
}));

import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdminClient } from '../../../src/config/database';
import { updateAppointmentDateForPatient } from '../../../src/services/appointment-service';
import { rescheduleAppointmentToSpecificSlot } from '../../../src/services/reschedule-service';
import { ConflictError } from '../../../src/utils/errors';

const APT = '00000000-0000-0000-0000-0000000000ff';
const DOCTOR = '00000000-0000-0000-0000-0000000000aa';
const PATIENT = '00000000-0000-0000-0000-0000000000ee';
const OLD_TIME = '2099-09-01T04:30:00.000Z';
const SAME_DAY = '2099-09-01T05:30:00.000Z';
const NEXT_DAY = '2099-09-02T04:30:00.000Z';

const VISIT = {
  id: APT,
  doctor_id: DOCTOR,
  patient_id: PATIENT,
  status: 'confirmed',
  appointment_date: OLD_TIME,
  consultation_type: null,
};

let update: jest.Mock;

/** `days` are the modes saved for single days; other days use `usualMode`. */
function clinic(opts: {
  usualMode: 'queue' | 'slot';
  days?: Record<string, 'queue' | 'slot'>;
  takenBy?: string[];
}): SupabaseClient {
  getDoctorSettings.mockResolvedValue({ opd_mode: opts.usualMode, timezone: 'Asia/Kolkata' });
  update = jest.fn();
  const from = (table: string) => {
    const filters: Record<string, unknown> = {};
    const chain: Record<string, unknown> = {};
    const self = () => chain;
    Object.assign(chain, {
      select: self,
      in: self,
      neq: self,
      gt: self,
      eq: (column: string, value: unknown) => {
        filters[column] = value;
        return chain;
      },
      update: (patch: unknown) => {
        update(patch);
        return chain;
      },
      // The slot check ends with .lt(); .neq() may still follow it.
      lt: () => ({
        neq: async () => ({ data: (opts.takenBy ?? []).map((id) => ({ id })), error: null }),
      }),
      single: async () => ({ data: VISIT, error: null }),
      maybeSingle: async () => {
        const mode = opts.days?.[String(filters.session_date)];
        return { data: table === 'doctor_opd_session_modes' && mode ? { mode } : null, error: null };
      },
      // The overrun path awaits its update without .single().
      then: (done: (value: unknown) => unknown) => done({ data: null, error: null }),
    });
    return chain;
  };
  const client = { from } as unknown as SupabaseClient;
  (getSupabaseAdminClient as jest.Mock).mockReturnValue(client);
  return client;
}

const MOVES: Array<[string, (client: SupabaseClient, iso: string) => Promise<unknown>]> = [
  [
    "a patient's own move",
    (_client, iso) =>
      updateAppointmentDateForPatient(APT, new Date(iso), PATIENT, DOCTOR, 'cid'),
  ],
  [
    'a move after an overrun',
    (client, iso) =>
      rescheduleAppointmentToSpecificSlot(client, APT, iso, {
        triggeredBy: DOCTOR,
        reason: 'session_overrun',
        correlationId: 'cid',
      }),
  ],
];

describe.each(MOVES)('%s', (_name, move) => {
  beforeEach(() => {
    jest.clearAllMocks();
    createQueueEntry.mockResolvedValue(9);
    deleteQueueEntry.mockResolvedValue(undefined);
  });

  it('joins the queue when the new day is a queue day, whatever the usual mode', async () => {
    await move(clinic({ usualMode: 'slot', days: { '2099-09-02': 'queue' } }), NEXT_DAY);
    expect(deleteQueueEntry).toHaveBeenCalledWith(APT, 'cid');
    expect(createQueueEntry).toHaveBeenCalledWith(
      APT,
      DOCTOR,
      new Date(NEXT_DAY),
      'Asia/Kolkata',
      'cid'
    );
  });

  it('leaves the old queue when the new day uses clock times', async () => {
    await move(clinic({ usualMode: 'queue', days: { '2099-09-02': 'slot' } }), NEXT_DAY);
    expect(deleteQueueEntry).toHaveBeenCalledWith(APT, 'cid');
    expect(createQueueEntry).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('refuses a taken clock time and keeps the visit in its queue', async () => {
    const client = clinic({
      usualMode: 'queue',
      days: { '2099-09-02': 'slot' },
      takenBy: ['other'],
    });
    await expect(move(client, NEXT_DAY)).rejects.toBeInstanceOf(ConflictError);
    expect(deleteQueueEntry).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('touches no queue when a clock-time visit moves within its day', async () => {
    await move(clinic({ usualMode: 'slot' }), SAME_DAY);
    expect(deleteQueueEntry).not.toHaveBeenCalled();
    expect(createQueueEntry).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });
});
