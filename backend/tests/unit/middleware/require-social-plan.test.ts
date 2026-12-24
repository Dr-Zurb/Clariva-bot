import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextFunction, Request, Response } from 'express';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const isSocialOpen = jest.fn<(...args: unknown[]) => Promise<boolean>>();
const findStaffLinkForAuth = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('../../../src/services/billing/plan-service', () => ({
  isSocialOpen: (...args: unknown[]) => isSocialOpen(...args),
}));
jest.mock('../../../src/services/clinic-staff-service', () => ({
  findStaffLinkForAuth: (...args: unknown[]) => findStaffLinkForAuth(...args),
}));

import { requireSocialPlan, requireSocialPlanToChange } from '../../../src/middleware/require-social-plan';
import { SocialLockedError } from '../../../src/utils/errors';

type Guard = (req: Request, res: Response, next: NextFunction) => void;

async function run(guard: Guard, method: string, user: unknown): Promise<unknown> {
  const next = jest.fn();
  guard({ method, user, correlationId: 'c' } as unknown as Request, {} as Response, next as NextFunction);
  await new Promise((done) => setImmediate(done));
  expect(next).toHaveBeenCalledTimes(1);
  return next.mock.calls[0]?.[0];
}

const doctor = { id: 'doctor-1', app_metadata: {} };
const editor = { id: 'editor-1', app_metadata: { role: 'editor' } };

beforeEach(() => {
  jest.clearAllMocks();
  findStaffLinkForAuth.mockResolvedValue({ doctorId: 'doctor-1' });
});

describe('Social on a plan without it', () => {
  beforeEach(() => {
    isSocialOpen.mockResolvedValue(false);
  });

  it('lets a doctor read their own posts', async () => {
    expect(await run(requireSocialPlanToChange, 'GET', doctor)).toBeUndefined();
    expect(isSocialOpen).not.toHaveBeenCalled();
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('refuses %s', async (method) => {
    const error = await run(requireSocialPlanToChange, method, doctor);
    expect(error).toBeInstanceOf(SocialLockedError);
    expect(error).toMatchObject({ statusCode: 403 });
  });

  it('goes by the doctor’s plan for an editor', async () => {
    const error = await run(requireSocialPlanToChange, 'POST', editor);
    expect(isSocialOpen).toHaveBeenCalledWith('doctor-1', 'c');
    expect(error).toMatchObject({ message: expect.stringContaining('the doctor’s plan') });
  });

  it('refuses connecting Instagram, which is a GET', async () => {
    expect(await run(requireSocialPlan, 'GET', doctor)).toBeInstanceOf(SocialLockedError);
  });
});

it('lets changes through when Social is open', async () => {
  isSocialOpen.mockResolvedValue(true);
  expect(await run(requireSocialPlanToChange, 'POST', doctor)).toBeUndefined();
});

describe('where the lock sits', () => {
  const route = (name: string) =>
    readFileSync(resolve(__dirname, `../../../src/routes/api/v1/${name}.ts`), 'utf8');

  it.each(['social-cards', 'social-columns'])('covers every route in %s', (name) => {
    const text = route(name);
    const lock = text.indexOf('router.use(authenticateToken, requireSocialPlanToChange);');
    expect(lock).toBeGreaterThan(-1);
    expect(text.search(/router\.(get|post|put|patch|delete)\(/)).toBeGreaterThan(lock);
  });

  it('covers every editor route', () => {
    const text = route('editor-cards');
    const routes = text.match(/router\.(get|post|put|patch|delete)\(/g) ?? [];
    expect(text.match(/resolveEditorSeat,\n {2}requireSocialPlanToChange,/g)).toHaveLength(routes.length);
  });

  it('covers adding an editor, connecting Instagram, and post ideas', () => {
    expect(route('clinic-staff')).toMatch(/'\/editors',\n {2}authenticateToken,\n {2}requireSocialPlan,/);
    expect(route('settings/instagram')).toContain(
      "router.get('/connect', authenticateToken, requireSocialPlan, connectHandler)"
    );
    expect(route('liora')).toContain("'/idea-titles', authenticateToken, requireSocialPlan,");
  });
});
