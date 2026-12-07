import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextFunction, Request, Response } from 'express';

const findStaffLink = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('../../../src/services/clinic-staff-service', () => ({
  findStaffLink: (...args: unknown[]) => findStaffLink(...args),
  findStaffLinkForAuth: (...args: unknown[]) => findStaffLink(...args),
}));

import { resolveEditorSeat } from '../../../src/middleware/resolve-editor';
import { ForbiddenError } from '../../../src/utils/errors';

const DOCTOR_ID = '00000000-0000-0000-0000-0000000000aa';
const EDITOR_ID = '00000000-0000-0000-0000-0000000000ee';

async function run(req: Request): Promise<{ error: unknown }> {
  let error: unknown;
  const next: NextFunction = ((err?: unknown) => {
    error = err;
  }) as NextFunction;
  await resolveEditorSeat(req, {} as Response, next);
  await new Promise((resolve) => setImmediate(resolve));
  return { error };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('resolveEditorSeat', () => {
  it('allows an active editor', async () => {
    findStaffLink.mockResolvedValue({
      id: 'link-1',
      doctorId: DOCTOR_ID,
      staffUserId: EDITOR_ID,
      role: 'editor',
      status: 'active',
      capabilities: [],
    });
    const { error } = await run({
      user: { id: EDITOR_ID, app_metadata: { role: 'editor' } },
      correlationId: 'cid',
    } as unknown as Request);
    expect(error).toBeUndefined();
  });

  it('refuses a suspended editor', async () => {
    findStaffLink.mockResolvedValue({
      id: 'link-1',
      doctorId: DOCTOR_ID,
      staffUserId: EDITOR_ID,
      role: 'editor',
      status: 'suspended',
      capabilities: [],
    });
    const { error } = await run({
      user: { id: EDITOR_ID, app_metadata: { role: 'editor' } },
      correlationId: 'cid',
    } as unknown as Request);
    expect(error).toBeInstanceOf(ForbiddenError);
    expect((error as ForbiddenError).message).toBe('Staff access has been suspended');
  });

  it('refuses a deleted editor', async () => {
    findStaffLink.mockResolvedValue(null);
    const { error } = await run({
      user: { id: EDITOR_ID, app_metadata: { role: 'editor' } },
      correlationId: 'cid',
    } as unknown as Request);
    expect(error).toBeInstanceOf(ForbiddenError);
    expect((error as ForbiddenError).message).toBe(
      'Staff account is not linked to a practice'
    );
  });

  it('refuses a doctor', async () => {
    const { error } = await run({
      user: { id: DOCTOR_ID, app_metadata: {} },
      correlationId: 'cid',
    } as unknown as Request);
    expect(error).toBeInstanceOf(ForbiddenError);
    expect(findStaffLink).not.toHaveBeenCalled();
  });
});
