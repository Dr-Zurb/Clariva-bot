/**
 * Doctor investigation habits: single tests counted from attested prescriptions.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
}));
jest.mock('../../../src/utils/audit-logger', () => ({
  logDataAccess: jest.fn().mockResolvedValue(undefined as never),
  logAuditEvent: jest.fn().mockResolvedValue(undefined as never),
}));
jest.mock('../../../src/services/doctor-settings-service', () => ({
  getDoctorSettings: jest.fn().mockResolvedValue(null as never),
}));

import * as database from '../../../src/config/database';
import * as doctorSettings from '../../../src/services/doctor-settings-service';
import {
  aggregateDoctorInvestigationHabits,
  clearMyInvestigationHabit,
  listMyInvestigationHabits,
  type InvestigationHabitSourceRow,
} from '../../../src/services/doctor-investigation-habit-service';

const mockedDb = database as jest.Mocked<typeof database>;

const correlationId = 'corr-inv-habit';
const doctorA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

const CBC = { id: 'cbc', label: 'CBC', kind: 'panel' };
const ESR = { id: 'esr', label: 'ESR', kind: 'analyte' };
const CXR = {
  id: 'cxr',
  label: 'Chest X-ray',
  kind: 'imaging',
  members: [{ id: 'pa', label: 'PA', kind: 'custom' }],
};

function rx(
  day: string,
  orders: unknown,
  attested = true
): InvestigationHabitSourceRow {
  const at = `2026-${day}T00:00:00Z`;
  return { investigations_orders_json: orders, created_at: at, attested_at: attested ? at : null };
}

function typed(label: string, members?: unknown[]): Record<string, unknown> {
  return {
    id: `custom:${label.toLowerCase()}`,
    label,
    kind: 'custom',
    ...(members ? { members } : {}),
  };
}

describe('aggregateDoctorInvestigationHabits', () => {
  it('ranks tests, panels, and scans by use count', () => {
    const habits = aggregateDoctorInvestigationHabits([
      rx('09-01', [CBC, CXR]),
      rx('09-02', [CBC]),
      rx('09-03', [CBC, ESR]),
    ]);
    expect(habits.map((h) => [h.key, h.useCount])).toEqual([
      ['panel:cbc', 3],
      ['analyte:esr', 1],
      ['imaging:cxr', 1],
    ]);
  });

  it('skips drafts and malformed rows', () => {
    expect(
      aggregateDoctorInvestigationHabits([
        rx('09-01', [CBC], false),
        rx('09-02', null),
        rx('09-03', ['CBC', null, { label: 'No id' }]),
      ])
    ).toEqual([]);
  });

  it('counts a named set as its tests, never as itself', () => {
    const habits = aggregateDoctorInvestigationHabits([
      rx('09-01', [typed('Routine test 2', [CBC, ESR])]),
      rx('09-02', [typed('Routine test 2', [CBC])]),
    ]);
    expect(habits.map((h) => [h.key, h.useCount])).toEqual([
      ['panel:cbc', 2],
      ['analyte:esr', 1],
    ]);
  });

  it('skips a set name that was sent with no tests inside', () => {
    const habits = aggregateDoctorInvestigationHabits([
      rx('09-01', [typed('Routine test 2', [CBC])]),
      rx('09-02', [typed('routine  test 2')]),
    ]);
    expect(habits.map((h) => h.key)).toEqual(['panel:cbc']);
  });

  it('counts a test once per prescription when it is listed alone and in a set', () => {
    const habits = aggregateDoctorInvestigationHabits([
      rx('09-01', [CBC, typed('Fever set', [CBC, ESR])]),
    ]);
    expect(habits.find((h) => h.key === 'panel:cbc')?.useCount).toBe(1);
  });

  it('counts a panel or scan inside a set, not the tests or views picked in it', () => {
    const trimmedCbc = { ...CBC, members: [{ id: 'hb', label: 'Haemoglobin', kind: 'analyte' }] };
    const habits = aggregateDoctorInvestigationHabits([
      rx('09-01', [typed('Chest set', [trimmedCbc, CXR])]),
    ]);
    expect(habits.map((h) => h.key).sort()).toEqual(['imaging:cxr', 'panel:cbc']);
  });

  it('does not turn X-ray views into tests', () => {
    const habits = aggregateDoctorInvestigationHabits([
      rx('09-01', [typed('My film', [{ id: 'pa', label: 'PA', kind: 'custom' }])]),
    ]);
    expect(habits).toEqual([]);
  });

  it('merges typed names by case and spacing, and keeps the latest wording', () => {
    const habits = aggregateDoctorInvestigationHabits([
      rx('09-02', [typed('Stool  occult blood')]),
      rx('09-01', [typed('STOOL OCCULT BLOOD')]),
    ]);
    expect(habits).toHaveLength(1);
    expect(habits[0]).toMatchObject({
      key: 'custom:stool occult blood',
      label: 'Stool  occult blood',
      useCount: 2,
    });
  });

  it('starts a cleared test over from later uses', () => {
    const rows = [rx('08-01', [CBC, ESR]), rx('08-02', [CBC]), rx('09-10', [CBC])];
    const resets = { 'panel:cbc': '2026-09-01T00:00:00Z', 'analyte:esr': '2026-09-01T00:00:00Z' };
    expect(aggregateDoctorInvestigationHabits(rows, resets)).toEqual([
      expect.objectContaining({ key: 'panel:cbc', useCount: 1 }),
    ]);
  });
});

describe('listMyInvestigationHabits', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reads only the calling doctor, finalised and not replaced by a correction', async () => {
    const chain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      not: jest.fn().mockReturnThis(),
      is: jest.fn().mockReturnThis(),
      gte: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue({ data: [rx('09-01', [CBC])], error: null } as never),
    };
    const from = jest.fn().mockReturnValue(chain);
    mockedDb.getSupabaseAdminClient.mockReturnValue({ from } as never);

    const habits = await listMyInvestigationHabits(correlationId, doctorA);

    expect(from).toHaveBeenCalledWith('prescriptions');
    expect(chain.eq).toHaveBeenCalledWith('doctor_id', doctorA);
    expect(chain.not).toHaveBeenCalledWith('attested_at', 'is', null);
    expect(chain.is).toHaveBeenCalledWith('superseded_by_id', null);
    expect(habits.map((h) => h.key)).toEqual(['panel:cbc']);
  });
});

describe('clearMyInvestigationHabit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('adds a reset and keeps the other opd_policies keys', async () => {
    jest.mocked(doctorSettings.getDoctorSettings).mockResolvedValue({
      doctor_id: doctorA,
      opd_policies: {
        slot_join_grace_minutes: 10,
        medicine_combo_resets: { pcm: '2026-09-01T00:00:00Z' },
      },
    } as never);
    const eq = jest.fn().mockResolvedValue({ error: null } as never);
    const update = jest.fn().mockReturnValue({ eq });
    const from = jest.fn().mockReturnValue({ update });
    mockedDb.getSupabaseAdminClient.mockReturnValue({ from } as never);

    await expect(
      clearMyInvestigationHabit(correlationId, doctorA, 'panel:cbc')
    ).resolves.toEqual({ cleared: true });

    expect(from).toHaveBeenCalledWith('doctor_settings');
    expect(eq).toHaveBeenCalledWith('doctor_id', doctorA);
    expect(update).toHaveBeenCalledWith({
      opd_policies: {
        slot_join_grace_minutes: 10,
        medicine_combo_resets: { pcm: '2026-09-01T00:00:00Z' },
        investigation_habit_resets: { 'panel:cbc': expect.any(String) },
      },
    });
  });
});
