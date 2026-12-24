/** Plan endpoints: only known plans and first-of-month dates reach the service. */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';

jest.mock('../../../src/services/billing/plan-service', () => ({
  changeOwnPlan: jest.fn(async () => ({ plan: 'creator' })),
  changePlanAsOwner: jest.fn(async () => ({ plan: 'clinic' })),
  getDoctorPlan: jest.fn(async () => ({ plan: 'clinic' })),
}));

import {
  changeDoctorPlanHandler,
  changeMyPlanHandler,
} from '../../../src/controllers/plan-controller';
import {
  changeOwnPlan,
  changePlanAsOwner,
} from '../../../src/services/billing/plan-service';
import { UnauthorizedError } from '../../../src/utils/errors';

const DOCTOR = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

async function run(handler: RequestHandler, req: Record<string, unknown>) {
  const json = jest.fn();
  const res = { status: jest.fn().mockReturnThis(), json } as unknown as Response;
  let error: unknown;
  await new Promise<void>((resolve) => {
    json.mockImplementation(() => resolve());
    void handler({ correlationId: 'c', ...req } as unknown as Request, res, (err?: unknown) => {
      error = err;
      resolve();
    });
  });
  return { error, json };
}

describe('plan controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('changes the signed-in doctor’s own plan, whatever id the body carries', async () => {
    const good = await run(changeMyPlanHandler, { user: { id: DOCTOR }, body: { plan: 'creator' } });
    expect(good.error).toBeUndefined();
    expect(changeOwnPlan).toHaveBeenCalledWith(DOCTOR, 'creator', 'c');
    const extra = await run(changeMyPlanHandler, {
      user: { id: DOCTOR },
      body: { plan: 'creator', doctorId: 'someone-else' },
    });
    expect(extra.error).toBeInstanceOf(ZodError);
    expect(changeOwnPlan).toHaveBeenCalledTimes(1);
  });

  it('refuses a plan we do not sell, and a caller with no sign-in', async () => {
    const bad = await run(changeMyPlanHandler, { user: { id: DOCTOR }, body: { plan: 'custom' } });
    expect(bad.error).toBeInstanceOf(ZodError);
    const nobody = await run(changeMyPlanHandler, { body: { plan: 'creator' } });
    expect(nobody.error).toBeInstanceOf(UnauthorizedError);
    expect(changeOwnPlan).not.toHaveBeenCalled();
  });

  it.each([
    [{}],
    [{ freeUntil: '2027-01-15' }],
    [{ freeUntil: '2027-13-01' }],
    [{ plan: 'clinic', price: 1 }],
    [{ paying: 'yes' }],
  ])('refuses an owner change of %j', async (body) => {
    const { error } = await run(changeDoctorPlanHandler, { params: { doctorId: DOCTOR }, body });
    expect(error).toBeInstanceOf(ZodError);
    expect(changePlanAsOwner).not.toHaveBeenCalled();
  });

  it('passes the paying mark on its own, and never from the doctor', async () => {
    const { error } = await run(changeDoctorPlanHandler, {
      params: { doctorId: DOCTOR },
      body: { paying: false },
      adminActor: 'owner-id',
    });
    expect(error).toBeUndefined();
    expect(changePlanAsOwner).toHaveBeenLastCalledWith(DOCTOR, { paying: false }, 'owner-id', 'c');
    const own = await run(changeMyPlanHandler, { user: { id: DOCTOR }, body: { plan: 'clinic', paying: true } });
    expect(own.error).toBeInstanceOf(ZodError);
  });

  it('passes free months, and clearing them, to the service with who did it', async () => {
    for (const freeUntil of ['2027-03-01', null]) {
      const { error } = await run(changeDoctorPlanHandler, {
        params: { doctorId: DOCTOR },
        body: { freeUntil },
        adminActor: 'owner-id',
      });
      expect(error).toBeUndefined();
      expect(changePlanAsOwner).toHaveBeenLastCalledWith(DOCTOR, { freeUntil }, 'owner-id', 'c');
    }
  });
});
