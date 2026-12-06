/**
 * Admin consult voice routes and controller (browser-recording bvr-18).
 *
 * The guard itself (admin JWT or CRON_SECRET) is covered by
 * require-admin.test.ts; here: the router mounts it in front of every
 * route, the bodies are validated, and the operator's identity reaches
 * the service. Dummy ids only.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Request, Response } from 'express';

jest.mock('../../../src/services/consult-voice/kept-voice', () => ({
  clearErasureHold: jest.fn(),
  eraseKeptVoiceOnRequest: jest.fn(),
  listOpenErasureRequests: jest.fn(),
  setErasureHold: jest.fn(),
}));

import {
  clearErasureHoldHandler,
  eraseKeptVoiceHandler,
  listErasureRequestsHandler,
  setErasureHoldHandler,
} from '../../../src/controllers/admin-consult-voice-controller';
import router from '../../../src/routes/api/v1/admin-consult-voice';
import { requireAdminJwtOrSecret } from '../../../src/middleware/require-admin';
import * as keptVoice from '../../../src/services/consult-voice/kept-voice';
import { ConflictError } from '../../../src/utils/errors';

const mocked = keptVoice as jest.Mocked<typeof keptVoice>;

const SESSION = '550e8400-e29b-41d4-a716-446655440000';
const ADMIN = '99999999-9999-4999-8999-999999999999';

type Handler = typeof eraseKeptVoiceHandler;

async function invoke(handler: Handler, req: Request, res: Response): Promise<unknown> {
  let captured: unknown;
  await new Promise<void>((resolve) => {
    const next = (err?: unknown) => {
      if (err) captured = err;
      resolve();
    };
    void Promise.resolve(handler(req, res, next)).then(
      () => resolve(),
      (err: unknown) => {
        captured = err;
        resolve();
      },
    );
  });
  return captured;
}

function makeRes(): Response & { status: jest.Mock; json: jest.Mock } {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response & { status: jest.Mock; json: jest.Mock };
}

function req(over: Partial<Request> & { adminActor?: string }): Request {
  return { correlationId: 'c', params: { sessionId: SESSION }, body: {}, query: {}, ...over } as unknown as Request;
}

beforeEach(() => {
  jest.resetAllMocks();
  mocked.eraseKeptVoiceOnRequest.mockResolvedValue({ outcome: 'deleted', files: 1, pieces: 0 });
  mocked.setErasureHold.mockResolvedValue({ sessionId: SESSION, held: true, holdReason: 'complaint' });
  mocked.clearErasureHold.mockResolvedValue({ sessionId: SESSION, held: false, holdReason: null });
  mocked.listOpenErasureRequests.mockResolvedValue([]);
});

describe('the router', () => {
  it('puts the admin guard in front of every route (no doctor or patient path, BP-8)', () => {
    const stack = (router as unknown as { stack: Array<{ handle: unknown; route?: { path: string; methods: Record<string, boolean> } }> }).stack;
    expect(stack[0]!.route).toBeUndefined();
    expect(stack[0]!.handle).toBe(requireAdminJwtOrSecret);
    const routes = stack.filter((l) => l.route).map((l) => `${Object.keys(l.route!.methods)[0]} ${l.route!.path}`);
    expect(routes).toEqual([
      'get /erasure-requests',
      'post /:sessionId/erase',
      'post /:sessionId/hold',
      'post /:sessionId/hold/clear',
    ]);
  });
});

describe('POST /:sessionId/erase', () => {
  it('passes the admin id and the ticket to the service and answers deleted', async () => {
    const res = makeRes();
    const err = await invoke(
      eraseKeptVoiceHandler,
      req({ adminActor: ADMIN, body: { requestRef: 'GRV-2026-0001', doctorAsked: true } }),
      res,
    );
    expect(err).toBeUndefined();
    expect(mocked.eraseKeptVoiceOnRequest).toHaveBeenCalledWith({
      sessionId: SESSION,
      actor: { kind: 'operator', userId: ADMIN },
      requestRef: 'GRV-2026-0001',
      correlationId: 'c',
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, data: { sessionId: SESSION, deleted: true, files: 1, pieces: 0 } }),
    );
  });

  it('the shared-secret path names no person', async () => {
    await invoke(eraseKeptVoiceHandler, req({ adminActor: 'ops', body: { requestRef: 'GRV-1', doctorAsked: true } }), makeRes());
    expect(mocked.eraseKeptVoiceOnRequest).toHaveBeenCalledWith(expect.objectContaining({ actor: { kind: 'operator', userId: null } }));
  });

  it.each([
    ['without confirming the doctor was asked', { requestRef: 'GRV-1' }],
    ['with doctorAsked false', { requestRef: 'GRV-1', doctorAsked: false }],
    ['without a ticket reference', { doctorAsked: true }],
    ['with free text as the reference', { requestRef: 'patient Asha Rao asked', doctorAsked: true }],
    ['with an unknown field', { requestRef: 'GRV-1', doctorAsked: true, note: 'x' }],
  ])('refuses %s', async (_label, body) => {
    const err = await invoke(eraseKeptVoiceHandler, req({ adminActor: ADMIN, body }), makeRes());
    expect(err).toBeDefined();
    expect(mocked.eraseKeptVoiceOnRequest).not.toHaveBeenCalled();
  });

  it('refuses a session id that is not a UUID', async () => {
    const err = await invoke(
      eraseKeptVoiceHandler,
      req({ adminActor: ADMIN, params: { sessionId: 'abc' } as never, body: { requestRef: 'GRV-1', doctorAsked: true } }),
      makeRes(),
    );
    expect(err).toBeDefined();
    expect(mocked.eraseKeptVoiceOnRequest).not.toHaveBeenCalled();
  });

  it('a held recording comes back as the service\'s 409', async () => {
    mocked.eraseKeptVoiceOnRequest.mockRejectedValueOnce(new ConflictError('held', { code: 'VOICE_ERASURE_HELD' }));
    const err = await invoke(eraseKeptVoiceHandler, req({ adminActor: ADMIN, body: { requestRef: 'GRV-1', doctorAsked: true } }), makeRes());
    expect(err).toBeInstanceOf(ConflictError);
    expect((err as ConflictError).details).toEqual({ code: 'VOICE_ERASURE_HELD' });
  });
});

describe('the hold', () => {
  it('sets a complaint or claim hold', async () => {
    const res = makeRes();
    await invoke(setErasureHoldHandler, req({ adminActor: ADMIN, body: { requestRef: 'CMP-1', reason: 'complaint' } }), res);
    expect(mocked.setErasureHold).toHaveBeenCalledWith({
      sessionId: SESSION,
      reason: 'complaint',
      actor: { kind: 'operator', userId: ADMIN },
      requestRef: 'CMP-1',
      correlationId: 'c',
    });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ data: { sessionId: SESSION, held: true, holdReason: 'complaint' } }));
  });

  it('refuses any other reason', async () => {
    const err = await invoke(setErasureHoldHandler, req({ adminActor: ADMIN, body: { requestRef: 'CMP-1', reason: 'other' } }), makeRes());
    expect(err).toBeDefined();
    expect(mocked.setErasureHold).not.toHaveBeenCalled();
  });

  it('clears the hold', async () => {
    await invoke(clearErasureHoldHandler, req({ adminActor: 'ops', body: { requestRef: 'CMP-1' } }), makeRes());
    expect(mocked.clearErasureHold).toHaveBeenCalledWith({
      sessionId: SESSION,
      actor: { kind: 'operator', userId: null },
      requestRef: 'CMP-1',
      correlationId: 'c',
    });
  });
});

describe('GET /erasure-requests', () => {
  it('lists with a default and a capped limit', async () => {
    await invoke(listErasureRequestsHandler, req({ adminActor: ADMIN }), makeRes());
    expect(mocked.listOpenErasureRequests).toHaveBeenCalledWith(50);
    const err = await invoke(listErasureRequestsHandler, req({ adminActor: ADMIN, query: { limit: '500' } as never }), makeRes());
    expect(err).toBeDefined();
  });
});
