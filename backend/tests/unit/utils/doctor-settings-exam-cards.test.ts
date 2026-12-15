/** The exam cards a doctor keeps on the Examination section (migration 305). */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { validatePatchDoctorSettings } from '../../../src/utils/validation';
import { ValidationError } from '../../../src/utils/errors';
import { EXAM_CARDS_MAX, sanitizeExamCards } from '../../../src/types/exam-cards';
import * as database from '../../../src/config/database';
import {
  getDoctorSettings,
  getDoctorSettingsForUser,
  updateDoctorSettings,
} from '../../../src/services/doctor-settings-service';

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
}));

jest.mock('../../../src/utils/audit-logger', () => ({
  logDataAccess: jest.fn(async () => undefined),
  logDataModification: jest.fn(async () => undefined),
  logAuditEvent: jest.fn(async () => undefined),
}));

const mockedDb = database as jest.Mocked<typeof database>;
const DOCTOR = '550e8400-e29b-41d4-a716-446655440001';
const ROW = {
  doctor_id: DOCTOR,
  catalog_mode: null,
  practice_name: 'Dummy Test Clinic',
  public_slug: 'dummy-test-clinic',
};
const MISSING_COLUMN = {
  code: '42703',
  message: 'column doctor_settings.exam_cards does not exist',
};

describe('exam_cards in a settings PATCH', () => {
  it('keeps the order, and the first of two', () => {
    expect(
      validatePatchDoctorSettings({ exam_cards: ['skin', 'general', 'skin'] }).exam_cards,
    ).toEqual(['skin', 'general']);
  });

  it('accepts an empty list, which is the starting cards', () => {
    expect(validatePatchDoctorSettings({ exam_cards: [] }).exam_cards).toEqual([]);
  });

  it('accepts a card this server does not know, because the app has the list', () => {
    expect(validatePatchDoctorSettings({ exam_cards: ['breast'] }).exam_cards).toEqual(['breast']);
  });

  it.each([
    ['words', ['Patient has a rash']],
    ['an empty name', ['']],
    ['a number', [1]],
    ['a list that is not a list', 'skin'],
    ['too many', Array.from({ length: EXAM_CARDS_MAX + 1 }, (_, i) => `card_${i}`)],
  ])('refuses %s', (_label, value) => {
    expect(() => validatePatchDoctorSettings({ exam_cards: value })).toThrow(ValidationError);
  });
});

describe('reading the stored list', () => {
  it('drops what is not a card id', () => {
    expect(sanitizeExamCards(['skin', 'Two words', 4, null, 'skin', 'general'])).toEqual([
      'skin',
      'general',
    ]);
    expect(sanitizeExamCards(null)).toEqual([]);
  });
});

describe('doctor settings service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function settingsTable(result: (columns: string) => { data: unknown; error: unknown }) {
    const columnsRead: string[] = [];
    const update = jest.fn();
    const from = jest.fn(() => {
      let columns = '';
      const chain = {
        select: jest.fn((asked: string) => {
          columns = asked;
          columnsRead.push(asked);
          return chain;
        }),
        update: (patch: unknown) => {
          update(patch);
          return chain;
        },
        eq: jest.fn(() => chain),
        maybeSingle: jest.fn(async () => result(columns)),
        single: jest.fn(async () => result(columns)),
      };
      return chain;
    });
    mockedDb.getSupabaseAdminClient.mockReturnValue({ from } as never);
    return { columnsRead, update };
  }

  it('reads the list, and an empty one for a doctor with no settings yet', async () => {
    settingsTable(() => ({ data: { ...ROW, exam_cards: ['skin', 'general'] }, error: null }));
    expect((await getDoctorSettingsForUser(DOCTOR, DOCTOR, 'c-1')).exam_cards).toEqual([
      'skin',
      'general',
    ]);
    settingsTable(() => ({ data: null, error: null }));
    expect((await getDoctorSettingsForUser(DOCTOR, DOCTOR, 'c-2')).exam_cards).toEqual([]);
  });

  it('saves the list', async () => {
    const table = settingsTable(() => ({ data: { ...ROW, exam_cards: ['ent'] }, error: null }));
    const payload = validatePatchDoctorSettings({ exam_cards: ['ent'] });
    const saved = await updateDoctorSettings(DOCTOR, DOCTOR, payload as never, 'c-3');
    expect(table.update).toHaveBeenCalledWith({ exam_cards: ['ent'] });
    expect(saved.exam_cards).toEqual(['ent']);
  });

  it('still reads and saves the other settings before migration 305 has run', async () => {
    const table = settingsTable((columns) =>
      columns.includes('exam_cards')
        ? { data: null, error: MISSING_COLUMN }
        : { data: { ...ROW, vitals_hidden: [] }, error: null },
    );
    const settings = await getDoctorSettingsForUser(DOCTOR, DOCTOR, 'c-4');
    expect(settings.practice_name).toBe('Dummy Test Clinic');
    expect(settings.exam_cards).toEqual([]);
    expect((await getDoctorSettings(DOCTOR))?.practice_name).toBe('Dummy Test Clinic');

    const payload = validatePatchDoctorSettings({ vitals_hidden: [] });
    const saved = await updateDoctorSettings(DOCTOR, DOCTOR, payload as never, 'c-5');
    expect(saved.practice_name).toBe('Dummy Test Clinic');
    expect(table.columnsRead[table.columnsRead.length - 1]).not.toContain('exam_cards');
  });

  it('does not hide any other read error', async () => {
    settingsTable(() => ({ data: null, error: { code: 'XX000', message: 'boom' } }));
    await expect(getDoctorSettingsForUser(DOCTOR, DOCTOR, 'c-6')).rejects.toThrow();
  });
});
