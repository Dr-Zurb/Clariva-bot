/**
 * prescribe-pad · pad-14 — a new doctor starts in Prescribe once the default
 * is switched on; an account that existed before then keeps SOAP (PP-7).
 * Off (unset) changes nothing (PF-6). Dummy ids only.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as database from '../../../src/config/database';
import { env } from '../../../src/config/env';
import {
  defaultVisitWritingModeForDoctor,
  ensureSettingsRowStartsInAccountMode,
  visitWritingModeForAccount,
} from '../../../src/services/visit-writing-mode-default';
import {
  getDoctorSettingsForUser,
  putCockpitPresetsForUser,
  updateDoctorSettings,
} from '../../../src/services/doctor-settings-service';
import { validatePatchDoctorSettings } from '../../../src/utils/validation';

jest.mock('../../../src/config/env', () => {
  const actual = jest.requireActual('../../../src/config/env') as { env: Record<string, unknown> };
  return { env: { ...actual.env, PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM: undefined } };
});

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
}));

jest.mock('../../../src/utils/audit-logger', () => ({
  logDataAccess: jest.fn(async () => undefined),
  logDataModification: jest.fn(async () => undefined),
  logAuditEvent: jest.fn(async () => undefined),
}));

const mockedDb = database as jest.Mocked<typeof database>;
const mutableEnv = env as unknown as { PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM?: string };

const DOCTOR = '550e8400-e29b-41d4-a716-446655440014';
const SWITCHED_ON = '2026-12-10T00:00:00Z';
const NEW_ACCOUNT = '2026-12-11T09:00:00Z';
const OLD_ACCOUNT = '2025-03-01T09:00:00Z';

function fakeAdmin(options: {
  createdAt?: string;
  authError?: boolean;
  row?: Record<string, unknown> | null;
}) {
  const getUserById = jest.fn(async () =>
    options.authError
      ? { data: { user: null }, error: { message: 'no' } }
      : { data: { user: { id: DOCTOR, created_at: options.createdAt } }, error: null },
  );
  const upsertChain = {
    select: jest.fn().mockReturnThis(),
    single: jest.fn(async () => ({ data: { cockpit_layout_presets: [] }, error: null })),
    then: (resolve: (v: unknown) => unknown) => resolve({ data: null, error: null }),
  };
  const upsert = jest.fn().mockReturnValue(upsertChain);
  const insertChain = {
    select: jest.fn().mockReturnThis(),
    single: jest.fn(async () => ({
      data: { doctor_id: DOCTOR, visit_writing_mode: 'prescribe', public_slug: 'dummy-slug' },
      error: null,
    })),
  };
  const insert = jest.fn().mockReturnValue(insertChain);
  const readChain = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    is: jest.fn().mockReturnThis(),
    neq: jest.fn().mockReturnThis(),
    or: jest.fn(async () => ({ data: [], error: null })),
    maybeSingle: jest.fn(async () => ({ data: options.row ?? null, error: null })),
  };
  const from = jest.fn().mockReturnValue({ ...readChain, upsert, insert });
  const admin = { from, auth: { admin: { getUserById } } };
  mockedDb.getSupabaseAdminClient.mockReturnValue(admin as never);
  return { admin, from, getUserById, upsert, insert };
}

beforeEach(() => {
  jest.clearAllMocks();
  mutableEnv.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM = undefined;
});

describe('visitWritingModeForAccount (pad-14)', () => {
  it('is SOAP for every account while the default is off', () => {
    expect(visitWritingModeForAccount(NEW_ACCOUNT, undefined)).toBe('soap');
  });

  it('is Prescribe for an account created at or after the switch-on moment', () => {
    expect(visitWritingModeForAccount(NEW_ACCOUNT, SWITCHED_ON)).toBe('prescribe');
    expect(visitWritingModeForAccount(SWITCHED_ON, SWITCHED_ON)).toBe('prescribe');
  });

  it('is SOAP for an account that existed before, or whose creation time is unknown', () => {
    expect(visitWritingModeForAccount(OLD_ACCOUNT, SWITCHED_ON)).toBe('soap');
    expect(visitWritingModeForAccount(null, SWITCHED_ON)).toBe('soap');
    expect(visitWritingModeForAccount('not a date', SWITCHED_ON)).toBe('soap');
  });
});

describe('defaultVisitWritingModeForDoctor (pad-14)', () => {
  it('does not read the account while the default is off', async () => {
    const { getUserById } = fakeAdmin({ createdAt: NEW_ACCOUNT });
    await expect(defaultVisitWritingModeForDoctor(DOCTOR)).resolves.toBe('soap');
    expect(getUserById).not.toHaveBeenCalled();
  });

  it('is Prescribe for a new account and SOAP for an older one when on', async () => {
    mutableEnv.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM = SWITCHED_ON;
    fakeAdmin({ createdAt: NEW_ACCOUNT });
    await expect(defaultVisitWritingModeForDoctor(DOCTOR)).resolves.toBe('prescribe');
    fakeAdmin({ createdAt: OLD_ACCOUNT });
    await expect(defaultVisitWritingModeForDoctor(DOCTOR)).resolves.toBe('soap');
  });

  it('falls back to SOAP when the account cannot be read', async () => {
    mutableEnv.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM = SWITCHED_ON;
    fakeAdmin({ authError: true });
    await expect(defaultVisitWritingModeForDoctor(DOCTOR)).resolves.toBe('soap');
  });
});

describe('where a settings row does not exist yet (pad-14)', () => {
  it('the settings read shows a new account Prescribe when on, and SOAP when off', async () => {
    fakeAdmin({ createdAt: NEW_ACCOUNT, row: null });
    expect((await getDoctorSettingsForUser(DOCTOR, DOCTOR, 'corr-1')).visit_writing_mode).toBe(
      'soap',
    );
    mutableEnv.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM = SWITCHED_ON;
    expect((await getDoctorSettingsForUser(DOCTOR, DOCTOR, 'corr-2')).visit_writing_mode).toBe(
      'prescribe',
    );
  });

  it('the settings read keeps an existing row as it is, even for a new account', async () => {
    mutableEnv.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM = SWITCHED_ON;
    const { getUserById } = fakeAdmin({
      createdAt: NEW_ACCOUNT,
      row: { doctor_id: DOCTOR, visit_writing_mode: 'soap', public_slug: 'dummy-slug' },
    });
    const settings = await getDoctorSettingsForUser(DOCTOR, DOCTOR, 'corr-3');
    expect(settings.visit_writing_mode).toBe('soap');
    expect(getUserById).not.toHaveBeenCalled();
  });

  it('the first save of another setting creates the row in the mode the doctor was shown', async () => {
    mutableEnv.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM = SWITCHED_ON;
    const { insert } = fakeAdmin({ createdAt: NEW_ACCOUNT, row: null });
    const payload = validatePatchDoctorSettings({ prescribe_section_hidden: [] });
    await updateDoctorSettings(DOCTOR, DOCTOR, payload as never, 'corr-4');
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ doctor_id: DOCTOR, visit_writing_mode: 'prescribe' }),
    );
  });

  it("a first save that sets the mode keeps the doctor's choice", async () => {
    mutableEnv.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM = SWITCHED_ON;
    const { insert } = fakeAdmin({ createdAt: NEW_ACCOUNT, row: null });
    const payload = validatePatchDoctorSettings({ visit_writing_mode: 'soap' });
    await updateDoctorSettings(DOCTOR, DOCTOR, payload as never, 'corr-5');
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ doctor_id: DOCTOR, visit_writing_mode: 'soap' }),
    );
  });

  it('the first save while off creates the row in SOAP, without reading the account', async () => {
    const { insert, getUserById } = fakeAdmin({ createdAt: NEW_ACCOUNT, row: null });
    const payload = validatePatchDoctorSettings({ prescribe_section_hidden: [] });
    await updateDoctorSettings(DOCTOR, DOCTOR, payload as never, 'corr-6');
    const inserted = insert.mock.calls[0][0] as Record<string, unknown>;
    expect(inserted.visit_writing_mode).toBe('soap');
    expect(getUserById).not.toHaveBeenCalled();
  });

  it('saving layout presets first creates the row in Prescribe, never overwriting a row', async () => {
    mutableEnv.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM = SWITCHED_ON;
    const { upsert } = fakeAdmin({ createdAt: NEW_ACCOUNT });
    await putCockpitPresetsForUser(DOCTOR, []);
    expect(upsert).toHaveBeenNthCalledWith(
      1,
      { doctor_id: DOCTOR, visit_writing_mode: 'prescribe' },
      { onConflict: 'doctor_id', ignoreDuplicates: true },
    );
    expect(upsert).toHaveBeenNthCalledWith(
      2,
      { doctor_id: DOCTOR, cockpit_layout_presets: [] },
      { onConflict: 'doctor_id' },
    );
  });

  it('ensureSettingsRowStartsInAccountMode does nothing while off, or for an older account', async () => {
    const off = fakeAdmin({ createdAt: NEW_ACCOUNT });
    await ensureSettingsRowStartsInAccountMode(DOCTOR);
    expect(off.upsert).not.toHaveBeenCalled();
    mutableEnv.PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM = SWITCHED_ON;
    const old = fakeAdmin({ createdAt: OLD_ACCOUNT });
    await ensureSettingsRowStartsInAccountMode(DOCTOR);
    expect(old.upsert).not.toHaveBeenCalled();
  });
});
