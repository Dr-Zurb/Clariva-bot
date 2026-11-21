import { describe, expect, it, jest } from '@jest/globals';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

jest.mock('../../../src/services/social-card-publish-service', () => ({
  sendSocialCardNow: jest.fn(),
}));

jest.mock('../../../src/services/social-card-service', () => {
  const actual = jest.requireActual<typeof import('../../../src/services/social-card-service')>(
    '../../../src/services/social-card-service'
  );
  return {
    ...actual,
    sendSocialCardRound: jest.fn(),
  };
});

import { sendSocialCardRoundHandler } from '../../../src/controllers/social-card-controller';
import { editorSettingsSchema } from '../../../src/controllers/editor-card-controller';
import { sendSocialCardRound } from '../../../src/services/social-card-service';

const send = sendSocialCardRound as jest.MockedFunction<typeof sendSocialCardRound>;

function invoke(body: unknown): Promise<unknown> {
  let captured: unknown;
  const req = {
    user: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
    params: { id: '11111111-1111-4111-8111-111111111111' },
    body,
    correlationId: 'corr',
  } as unknown as Request;
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
  const handler = sendSocialCardRoundHandler as (
    req: Request,
    res: Response,
    next: NextFunction
  ) => void;
  return new Promise((resolve) => {
    handler(req, res, (err?: unknown) => {
      captured = err;
      resolve(captured);
    });
  });
}

describe('send changes', () => {
  it('refuses an unknown key before the service', async () => {
    const error = await invoke({ round: 2 });
    expect(error).toBeInstanceOf(ZodError);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('editor rounds', () => {
  it('refuses 0, 11, and text, and lets empty clear the number', () => {
    expect(editorSettingsSchema.safeParse({ roundsIncluded: 0 }).success).toBe(false);
    expect(editorSettingsSchema.safeParse({ roundsIncluded: 11 }).success).toBe(false);
    expect(editorSettingsSchema.safeParse({ roundsIncluded: '3' }).success).toBe(false);
    expect(editorSettingsSchema.safeParse({ roundsIncluded: null }).success).toBe(true);
    expect(editorSettingsSchema.safeParse({ roundsIncluded: 3, name: 'Priya' }).success).toBe(false);
  });
});
