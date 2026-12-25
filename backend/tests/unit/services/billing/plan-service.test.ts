import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));
jest.mock('../../../../src/utils/audit-logger', () => ({ logAuditEvent: jest.fn() }));

import { getSupabaseAdminClient } from '../../../../src/config/database';
import {
  changeOwnPlan,
  changePlanAsOwner,
  getDoctorPlan,
  isPayingDoctor,
  isSocialOpen,
} from '../../../../src/services/billing/plan-service';
import { billForSubscription, toSubscription } from '../../../../src/services/billing/subscription-service';
import { logAuditEvent } from '../../../../src/utils/audit-logger';
import { ConflictError, NotFoundError } from '../../../../src/utils/errors';
import { forgetOwnerAccounts } from '../../../../src/services/owner-account-service';

const doctorId = '550e8400-e29b-41d4-a716-446655440000';
const ownerId = '660e8400-e29b-41d4-a716-446655440000';

type Row = Record<string, unknown>;

const CLINIC: Row = {
  doctor_id: doctorId,
  status: 'active',
  plan_kind: 'clinic',
  base_minor: 199_900,
  included_consults: 20,
  per_consult_minor: 0,
  cap_minor: 199_900,
  base_waived_until: null,
  levels_locked_until: null,
  next_plan_kind: null,
  next_plan_from: null,
};
const CREATOR: Row = {
  ...CLINIC,
  plan_kind: 'creator',
  base_minor: 349_900,
  included_consults: 150,
  cap_minor: 349_900,
};

/** One doctor_subscriptions row, kept in memory. */
function database(start: Row | null, user: Row | null = { user_metadata: {}, app_metadata: {} }) {
  const state = { row: start ? { ...start } : null };
  const from = jest.fn(() => {
    let patch: Row | null = null;
    let insert: Row | null = null;
    const chain = {
      select: () => chain,
      eq: () => chain,
      update: (value: Row) => {
        patch = value;
        return chain;
      },
      insert: (value: Row) => {
        insert = value;
        return chain;
      },
      maybeSingle: async () => {
        if (insert) state.row = { ...CLINIC, ...insert };
        if (patch) state.row = { ...state.row, ...patch };
        return { data: state.row, error: null };
      },
    };
    return chain;
  });
  const getUserById = jest.fn(async () => ({ data: { user }, error: null }));
  (getSupabaseAdminClient as jest.Mock).mockReturnValue({ from, auth: { admin: { getUserById } } });
  return { state, getUserById };
}

beforeEach(() => {
  jest.clearAllMocks();
  forgetOwnerAccounts();
  jest.useFakeTimers({ now: new Date('2026-12-23T06:00:00Z') });
});
afterEach(() => {
  jest.useRealTimers();
});

describe('the first plan', () => {
  it('is Clinic, whatever is in the sign-in details', async () => {
    database(null, { user_metadata: { plan_choice: 'creator', role: 'admin' } });
    expect(await getDoctorPlan(doctorId, 'c')).toMatchObject({ plan: 'clinic', socialOpen: false, paying: false, owner: false });
  });
});

describe('what a plan opens', () => {
  it('locks Social on Clinic only', async () => {
    database(CLINIC);
    expect(await isSocialOpen(doctorId, 'c')).toBe(false);
    expect(await getDoctorPlan(doctorId, 'c')).not.toHaveProperty('trial');
    database(CREATOR);
    expect(await isSocialOpen(doctorId, 'c')).toBe(true);
    database({ ...CLINIC, plan_kind: 'standard', base_minor: 99_900 });
    expect(await isSocialOpen(doctorId, 'c')).toBe(true);
    database({ ...CLINIC, plan_kind: 'custom', base_minor: 150_000 });
    expect(await isSocialOpen(doctorId, 'c')).toBe(true);
  });
});

describe('the owner’s own account', () => {
  const OWNER: Row = { user_metadata: {}, app_metadata: { role: 'admin' } };

  it('has everything open and no price, whatever its row says', async () => {
    const { state } = database({ ...CLINIC, paying: false, next_plan_kind: 'clinic', next_plan_from: '2026-01-01' }, OWNER);
    expect(await getDoctorPlan(doctorId, 'c')).toMatchObject({
      owner: true,
      socialOpen: true,
      paying: true,
      monthlyMinor: 0,
      next: null,
    });
    expect(await isSocialOpen(doctorId, 'c')).toBe(true);
    expect(await isPayingDoctor(doctorId, 'c')).toBe(true);
    await expect(changeOwnPlan(doctorId, 'clinic', 'c')).rejects.toThrow('Everything is open on this account');
    expect(state.row).toMatchObject({ plan_kind: 'clinic', paying: false });
    expect(await changePlanAsOwner(doctorId, { plan: 'clinic' }, ownerId, 'c')).toMatchObject({ socialOpen: true });
  });
});

describe('a doctor changing their plan', () => {
  it('moves up at once', async () => {
    const { state } = database(CLINIC);
    expect(await changeOwnPlan(doctorId, 'creator', 'c')).toMatchObject({
      plan: 'creator',
      monthlyMinor: 349_900,
      socialOpen: true,
      next: null,
    });
    expect(state.row).toMatchObject({ base_minor: 349_900, cap_minor: 349_900, included_consults: 150 });
    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ userId: doctorId, metadata: { from: 'clinic', to: 'creator', startsOn: 'now' } })
    );
  });

  it('moves down from the first of the next month, by the Indian date', async () => {
    // 1 January in India, still 31 December in UTC.
    jest.setSystemTime(new Date('2026-12-31T19:00:00Z'));
    const { state } = database(CREATOR);
    expect(await changeOwnPlan(doctorId, 'clinic', 'c')).toMatchObject({
      plan: 'creator',
      socialOpen: true,
      next: { plan: 'clinic', from: '2027-02-01' },
    });
    const sub = toSubscription(state.row as Row);
    expect(billForSubscription(0, sub, '2027-01-01').baseMinor).toBe(349_900);
    expect(billForSubscription(0, sub, '2027-02-01').baseMinor).toBe(199_900);

    jest.setSystemTime(new Date('2027-01-31T18:31:00Z'));
    expect(await getDoctorPlan(doctorId, 'c')).toMatchObject({
      plan: 'clinic',
      monthlyMinor: 199_900,
      socialOpen: false,
      next: null,
    });
  });

  it('can stay on Creator after asking to move down', async () => {
    database({ ...CREATOR, next_plan_kind: 'clinic', next_plan_from: '2027-01-01' });
    expect(await changeOwnPlan(doctorId, 'creator', 'c')).toMatchObject({ plan: 'creator', next: null });
  });

  it('saves nothing when there is nothing to change', async () => {
    database(CLINIC);
    await changeOwnPlan(doctorId, 'clinic', 'c');
    expect(logAuditEvent).not.toHaveBeenCalled();
  });

  it('leaves an agreed price to the owner', async () => {
    database({ ...CLINIC, base_minor: 99_900 });
    await expect(changeOwnPlan(doctorId, 'creator', 'c')).rejects.toBeInstanceOf(ConflictError);
    database({ ...CLINIC, plan_kind: 'custom' });
    await expect(changeOwnPlan(doctorId, 'creator', 'c')).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('the owner changing a plan', () => {
  it('moves down at once and gives free months', async () => {
    database(CREATOR);
    const plan = await changePlanAsOwner(
      doctorId,
      { plan: 'clinic', freeUntil: '2027-02-01' },
      ownerId,
      'c'
    );
    expect(plan).toMatchObject({ plan: 'clinic', socialOpen: false, freeUntil: '2027-02-01' });
    expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({ userId: ownerId }));
  });

  it('takes free months away', async () => {
    const { state } = database({ ...CREATOR, base_waived_until: '2027-02-01' });
    expect((await changePlanAsOwner(doctorId, { freeUntil: null }, ownerId, 'c')).freeUntil).toBeNull();
    expect(state.row?.plan_kind).toBe('creator');
  });

  it('marks a doctor as paying without touching the plan', async () => {
    const { state } = database({ ...CLINIC, paying: false });
    expect(await isPayingDoctor(doctorId, 'c')).toBe(false);
    const plan = await changePlanAsOwner(doctorId, { paying: true }, ownerId, 'c');
    expect(plan).toMatchObject({ plan: 'clinic', paying: true });
    expect(state.row?.base_minor).toBe(CLINIC.base_minor);
    expect(await isPayingDoctor(doctorId, 'c')).toBe(true);
    expect(logAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ userId: ownerId, metadata: expect.objectContaining({ paying: true }) })
    );
  });

  it('keeps a free doctor on the free start when they change their own plan', async () => {
    database({ ...CLINIC, paying: false });
    expect(await changeOwnPlan(doctorId, 'creator', 'c')).toMatchObject({ plan: 'creator', paying: false });
  });

  it('refuses a front desk login', async () => {
    database(null, { user_metadata: {}, app_metadata: { role: 'receptionist' } });
    await expect(
      changePlanAsOwner(doctorId, { plan: 'creator' }, ownerId, 'c')
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
