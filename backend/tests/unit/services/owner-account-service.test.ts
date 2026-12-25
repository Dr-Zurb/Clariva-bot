import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Request, Response } from 'express';

jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));
jest.mock('../../../src/utils/audit-logger', () => ({ logSecurityEvent: jest.fn(async () => undefined) }));

import { getSupabaseAdminClient } from '../../../src/config/database';
import { lioraAskLimiter } from '../../../src/middleware/rate-limiters';
import { NO_LIMIT, questionsLeft, requireQuestionLeft } from '../../../src/services/liora/allowance';
import {
  forgetOwnerAccounts,
  isOwnerAccount,
  isOwnerRequest,
} from '../../../src/services/owner-account-service';

const getUserById = jest.fn<(id: string) => Promise<unknown>>();
const user = (app: object, own: object = {}): unknown => ({
  data: { user: { app_metadata: app, user_metadata: own } },
  error: null,
});

beforeEach(() => {
  jest.clearAllMocks();
  forgetOwnerAccounts();
  jest.mocked(getSupabaseAdminClient).mockReturnValue({ auth: { admin: { getUserById } } } as never);
});

describe('the owner’s account', () => {
  it('is the one the server marked, and is looked up once', async () => {
    getUserById.mockResolvedValue(user({ role: 'admin' }));
    expect(await isOwnerAccount('a', 'c')).toBe(true);
    expect(await isOwnerAccount('a', 'c')).toBe(true);
    expect(getUserById).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a doctor', {}, {}],
    ['an editor', { role: 'editor' }, {}],
    ['a front desk login', { role: 'receptionist' }, {}],
    ['someone who wrote it in their own profile', {}, { role: 'admin' }],
  ])('is not %s', async (_who, app, own) => {
    getUserById.mockResolvedValue(user(app, own));
    expect(await isOwnerAccount('a', 'c')).toBe(false);
    expect(isOwnerRequest({ user: { app_metadata: app, user_metadata: own } } as unknown as Request)).toBe(false);
  });

  it('is nobody when the mark cannot be read, and asks again next time', async () => {
    getUserById.mockRejectedValueOnce(new Error('down'));
    expect(await isOwnerAccount('a', 'c')).toBe(false);
    getUserById.mockResolvedValue(user({ role: 'admin' }));
    expect(await isOwnerAccount('a', 'c')).toBe(true);
  });
});

describe('AxoAid questions', () => {
  const deps = (owner: boolean): Parameters<typeof questionsLeft>[0] => ({
    store: {
      getAsks: async () => 100,
      getVisitAsks: async () => 400,
      getAsksEver: async () => 9000,
    } as never,
    dailyLimit: 100,
    freeTotal: 300,
    isPaying: async () => !owner,
    isOwner: async () => owner,
  });

  it('never run out for the owner, and still do for a doctor who has used them', async () => {
    const left = await questionsLeft(deps(true), 'a', '2026-12-25', 'c');
    expect(left).toEqual({ asksLeft: NO_LIMIT });
    expect(() => requireQuestionLeft(left, { dailyLimit: 100, freeTotal: 300 })).not.toThrow();
    const doctor = await questionsLeft(deps(false), 'b', '2026-12-25', 'c');
    expect(() => requireQuestionLeft(doctor, { dailyLimit: 100, freeTotal: 300 })).toThrow(/today's 100/);
  });
});

describe('the ten questions a minute', () => {
  async function ask(role: string | undefined, id: string, times: number): Promise<number> {
    let passed = 0;
    for (let i = 0; i < times; i += 1) {
      const req = { user: { id, app_metadata: { role } }, ip: '127.0.0.1', headers: {}, app: { get: () => false } };
      const res = { setHeader: () => res, status: () => res, json: () => res, headersSent: false };
      await lioraAskLimiter(req as unknown as Request, res as unknown as Response, () => {
        passed += 1;
      });
    }
    return passed;
  }

  it('stop a doctor and not the owner', async () => {
    expect(await ask('admin', 'owner', 25)).toBe(25);
    expect(await ask(undefined, 'doctor', 25)).toBe(10);
  });
});
