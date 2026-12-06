/**
 * prescribe-pad · pad-01 — the visit-writing mode and the Prescribe page
 * order and hidden list on doctor_settings.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { validatePatchDoctorSettings } from '../../../src/utils/validation';
import { ForbiddenError, ValidationError } from '../../../src/utils/errors';
import {
  PRESCRIBE_SECTION_ORDER_MAX,
  isPrescribeSectionName,
  sanitizePrescribeSectionNames,
} from '../../../src/types/prescribe-section-order';
import * as database from '../../../src/config/database';
import {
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

const DOCTOR_A = '550e8400-e29b-41d4-a716-446655440001';
const DOCTOR_B = '550e8400-e29b-41d4-a716-446655440002';
const CUSTOM = 'custom_block:aaaaaaaa-aaaa-4aaa-8aaa-000000000001';

describe('visit_writing_mode (pad-01)', () => {
  it.each(['soap', 'prescribe'] as const)('accepts %s', (mode) => {
    expect(validatePatchDoctorSettings({ visit_writing_mode: mode }).visit_writing_mode).toBe(
      mode,
    );
  });

  it.each(['SOAP', 'tabs', '', null, 1])('refuses %p', (mode) => {
    expect(() => validatePatchDoctorSettings({ visit_writing_mode: mode })).toThrow(
      ValidationError,
    );
  });

  it('is optional: a PATCH without it leaves it out', () => {
    const result = validatePatchDoctorSettings({ plan_section_order: [] });
    expect(result).not.toHaveProperty('visit_writing_mode');
  });
});

describe.each(['prescribe_section_order', 'prescribe_section_hidden'] as const)(
  '%s (pad-01)',
  (field) => {
    it('accepts tab-qualified names from all four tabs, custom sections included', () => {
      const names = [
        'objective:vitals',
        'subjective:patient_background',
        'subjective:allergies',
        'subjective:chief_complaints',
        'objective:exam',
        'objective:test_results',
        'assessment:diagnoses',
        'plan:investigations',
        'plan:medications',
        'plan:advice',
        'plan:follow_up',
        `assessment:${CUSTOM}`,
      ];
      expect(validatePatchDoctorSettings({ [field]: names })[field]).toEqual(names);
    });

    it('accepts an empty list', () => {
      expect(validatePatchDoctorSettings({ [field]: [] })[field]).toEqual([]);
    });

    it('keeps the same custom section under two tabs apart', () => {
      const names = [`subjective:${CUSTOM}`, `plan:${CUSTOM}`];
      expect(validatePatchDoctorSettings({ [field]: names })[field]).toEqual(names);
    });

    it('removes duplicates, keeping the first', () => {
      expect(
        validatePatchDoctorSettings({
          [field]: ['plan:medications', 'objective:vitals', 'plan:medications'],
        })[field],
      ).toEqual(['plan:medications', 'objective:vitals']);
    });

    it.each([
      ['a bare section id with no tab', 'medications'],
      ['an unknown tab', 'history:medications'],
      ['a section from another tab', 'plan:vitals'],
      ['an unknown section', 'objective:not_a_section'],
      ['a custom section without a uuid', 'plan:custom_block:abc'],
      ['an empty name', ''],
    ])('refuses %s', (_label, name) => {
      expect(() =>
        validatePatchDoctorSettings({ [field]: ['plan:medications', name] }),
      ).toThrow(ValidationError);
    });

    it('refuses a list longer than the cap', () => {
      const tooLong = Array.from(
        { length: PRESCRIBE_SECTION_ORDER_MAX + 1 },
        () => 'plan:medications',
      );
      expect(() => validatePatchDoctorSettings({ [field]: tooLong })).toThrow(ValidationError);
    });

    it('refuses a non-array', () => {
      expect(() => validatePatchDoctorSettings({ [field]: 'plan:medications' })).toThrow(
        ValidationError,
      );
    });
  },
);

describe('reading stored Prescribe lists', () => {
  it('drops names that are no longer sections instead of failing the read', () => {
    expect(
      sanitizePrescribeSectionNames(['plan:medications', 'plan:retired', 42, 'objective:vitals']),
    ).toEqual(['plan:medications', 'objective:vitals']);
  });

  it('isPrescribeSectionName needs both a known tab and a section of that tab', () => {
    expect(isPrescribeSectionName('assessment:diagnoses')).toBe(true);
    expect(isPrescribeSectionName('assessment:medications')).toBe(false);
    expect(isPrescribeSectionName(':diagnoses')).toBe(false);
  });
});

describe('doctor settings service (pad-01)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('a doctor with no settings row reads SOAP and empty Prescribe lists', async () => {
    const chain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn(async () => ({ data: null, error: null })),
    };
    const from = jest.fn().mockReturnValue(chain);
    mockedDb.getSupabaseAdminClient.mockReturnValue({ from } as never);

    const settings = await getDoctorSettingsForUser(DOCTOR_A, DOCTOR_A, 'corr-1');

    expect(settings.visit_writing_mode).toBe('soap');
    expect(settings.prescribe_section_order).toEqual([]);
    expect(settings.prescribe_section_hidden).toEqual([]);
    expect(chain.select).toHaveBeenCalledWith(
      expect.stringContaining('visit_writing_mode, prescribe_section_order, prescribe_section_hidden'),
    );
    expect(chain.eq).toHaveBeenCalledWith('doctor_id', DOCTOR_A);
  });

  it("refuses to read or change another doctor's settings, and touches no row", async () => {
    const from = jest.fn();
    mockedDb.getSupabaseAdminClient.mockReturnValue({ from } as never);

    await expect(getDoctorSettingsForUser(DOCTOR_B, DOCTOR_A, 'corr-2')).rejects.toThrow(
      ForbiddenError,
    );
    await expect(
      updateDoctorSettings(DOCTOR_B, DOCTOR_A, { visit_writing_mode: 'prescribe' }, 'corr-3'),
    ).rejects.toThrow(ForbiddenError);
    expect(from).not.toHaveBeenCalled();
  });

  it("saves the mode and the Prescribe lists to the doctor's own row only", async () => {
    const readChain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn(async () => ({
        data: {
          doctor_id: DOCTOR_A,
          catalog_mode: null,
          practice_name: 'Dummy Test Clinic',
          public_slug: 'dummy-test-clinic',
        },
        error: null,
      })),
    };
    const writeChain = {
      eq: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn(async () => ({
        data: {
          doctor_id: DOCTOR_A,
          visit_writing_mode: 'prescribe',
          prescribe_section_order: ['plan:medications', 'plan:retired'],
          prescribe_section_hidden: ['subjective:family_history'],
        },
        error: null,
      })),
    };
    const update = jest.fn().mockReturnValue(writeChain);
    const from = jest.fn().mockReturnValue({ ...readChain, update });
    mockedDb.getSupabaseAdminClient.mockReturnValue({ from } as never);

    const payload = validatePatchDoctorSettings({
      visit_writing_mode: 'prescribe',
      prescribe_section_order: ['plan:medications', 'objective:vitals'],
      prescribe_section_hidden: ['subjective:family_history'],
    });
    const saved = await updateDoctorSettings(DOCTOR_A, DOCTOR_A, payload as never, 'corr-4');

    expect(update).toHaveBeenCalledWith({
      visit_writing_mode: 'prescribe',
      prescribe_section_order: ['plan:medications', 'objective:vitals'],
      prescribe_section_hidden: ['subjective:family_history'],
    });
    expect(writeChain.eq).toHaveBeenCalledWith('doctor_id', DOCTOR_A);
    expect(saved.visit_writing_mode).toBe('prescribe');
    // A stored name that is no longer a section is dropped on the way out.
    expect(saved.prescribe_section_order).toEqual(['plan:medications']);
    expect(saved.prescribe_section_hidden).toEqual(['subjective:family_history']);
  });
});
