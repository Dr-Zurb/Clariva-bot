import { describe, expect, it, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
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
    listSocialCardTurns: jest.fn(),
    listEditorCardTurns: jest.fn(),
    markSocialCardRead: jest.fn(),
    markEditorCardRead: jest.fn(),
  };
});

import { readAtSchema, listSocialCardTurnsHandler, markSocialCardReadHandler } from '../../../src/controllers/social-card-controller';
import { listEditorTurnsHandler, markEditorReadHandler } from '../../../src/controllers/editor-card-controller';
import {
  listEditorCardTurns,
  listSocialCardTurns,
  markEditorCardRead,
  markSocialCardRead,
} from '../../../src/services/social-card-service';

const listDoctor = listSocialCardTurns as jest.MockedFunction<typeof listSocialCardTurns>;
const listEditor = listEditorCardTurns as jest.MockedFunction<typeof listEditorCardTurns>;
const markDoctor = markSocialCardRead as jest.MockedFunction<typeof markSocialCardRead>;
const markEditor = markEditorCardRead as jest.MockedFunction<typeof markEditorCardRead>;

const CARD = '11111111-1111-4111-8111-111111111111';
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function makeRes(): Response {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
}

async function invoke(
  handler: (req: Request, res: Response, next: NextFunction) => void,
  query: Request['query'],
  body?: unknown
): Promise<unknown> {
  let captured: unknown;
  const req = {
    user: { id: USER },
    params: { id: CARD },
    query,
    body,
    correlationId: 'corr',
  } as unknown as Request;
  const res = makeRes();
  await new Promise<void>((resolve) => {
    (res.json as jest.Mock).mockImplementation(() => {
      resolve();
      return res;
    });
    handler(req, res, (err?: unknown) => {
      captured = err;
      resolve();
    });
  });
  return captured;
}

describe('turn lists', () => {
  it('refuses a bad after on both routes', async () => {
    const doctor = await invoke(listSocialCardTurnsHandler, { after: 'yesterday' });
    const editor = await invoke(listEditorTurnsHandler, { after: 'yesterday' });
    expect(doctor).toBeInstanceOf(ZodError);
    expect(editor).toBeInstanceOf(ZodError);
    expect(listDoctor).not.toHaveBeenCalled();
    expect(listEditor).not.toHaveBeenCalled();
  });

  it('passes a time through and still lists the whole thread without one', async () => {
    const empty = { turns: [], reads: { doctor: null, editor: null } };
    listDoctor.mockResolvedValue(empty);
    listEditor.mockResolvedValue(empty);
    const at = '2026-11-12T02:15:00.000Z';
    expect(await invoke(listSocialCardTurnsHandler, { after: at })).toBeUndefined();
    expect(listDoctor).toHaveBeenCalledWith(CARD, 'corr', USER, at);
    expect(await invoke(listEditorTurnsHandler, {})).toBeUndefined();
    expect(listEditor).toHaveBeenCalledWith(USER, CARD, 'corr', undefined);
  });
});

describe('read times', () => {
  const at = '2026-11-12T10:05:00.000Z';

  it('refuses a bad time and ignores a reader in the body', async () => {
    const doctor = await invoke(markSocialCardReadHandler, {}, { at: 'yesterday', reader: 'editor' });
    const editor = await invoke(markEditorReadHandler, {}, { at: 'yesterday', reader: 'doctor' });
    expect(doctor).toBeInstanceOf(ZodError);
    expect(editor).toBeInstanceOf(ZodError);
    expect(markDoctor).not.toHaveBeenCalled();
    expect(markEditor).not.toHaveBeenCalled();

    expect(readAtSchema.parse({ at, reader: 'editor' })).toEqual({ at });
    markDoctor.mockResolvedValue({ doctor: at, editor: null });
    expect(await invoke(markSocialCardReadHandler, {}, { at, reader: 'editor' })).toBeUndefined();
    expect(markDoctor).toHaveBeenCalledWith(CARD, at, 'corr', USER);
    markEditor.mockResolvedValue({ doctor: null, editor: at });
    expect(await invoke(markEditorReadHandler, {}, { at, reader: 'doctor' })).toBeUndefined();
    expect(markEditor).toHaveBeenCalledWith(USER, CARD, at, 'corr');
  });
});
