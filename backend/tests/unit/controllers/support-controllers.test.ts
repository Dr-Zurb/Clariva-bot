/** Help request routes: who may call them, and what they accept. */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Request, RequestHandler, Response } from 'express';

jest.mock('../../../src/services/support-request-service', () => ({
  addToSupportRequest: jest.fn(async () => ({ id: 'r1' })),
  listOwnSupportRequests: jest.fn(async () => ({ requests: [], urgentPhone: null })),
  markSupportRepliesRead: jest.fn(async () => ({ requests: [], urgentPhone: null })),
  recordAppCrash: jest.fn(async () => undefined),
  saveSupportPhoto: jest.fn(async () => undefined),
  sendSupportRequest: jest.fn(async () => ({ id: 'r1' })),
}));
jest.mock('../../../src/services/support-desk-service', () => ({
  answerSupportRequest: jest.fn(async () => ({ id: 'r1' })),
  listSupportDesk: jest.fn(async () => ({ requests: [], bugs: [] })),
  openSupportRequest: jest.fn(async () => ({ id: 'r1' })),
  setSupportBugFixed: jest.fn(async () => ({ told: 0 })),
  setSupportRequestBug: jest.fn(async () => ({ id: 'r1' })),
  setSupportRequestDone: jest.fn(async () => ({ id: 'r1' })),
}));

import * as team from '../../../src/controllers/admin-support-controller';
import * as clinic from '../../../src/controllers/support-controller';
import { setSupportRequestBug } from '../../../src/services/support-desk-service';
import {
  recordAppCrash,
  saveSupportPhoto,
  sendSupportRequest,
} from '../../../src/services/support-request-service';

const ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const STAFF = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const doctor = { user: { id: ID } };
const params = { id: ID };
const words = {
  id: ID,
  kind: 'problem',
  urgency: 'stuck',
  text: ' It will not save ',
  screen: "Today's list",
  device: 'Chrome on Mac, 1440 × 900',
  version: 'abc12345',
};
const crash = {
  screen: 'Front desk: Today',
  kind: 'TypeError',
  place: '_next/static/chunks/app/(dash)/[id]/page-1a.js:1:234',
  version: 'abc12345',
};

const clinicHandlers = Object.entries(clinic).filter(([name]) => name.endsWith('Handler')) as [
  string,
  RequestHandler,
][];
const teamHandlers = Object.entries(team) as [string, RequestHandler][];

async function call(handler: RequestHandler, request: object) {
  const out: { status?: number; headers: Record<string, string>; error?: Error } = { headers: {} };
  await new Promise<void>((done) => {
    const res = {
      status: (code: number) => ((out.status = code), res),
      set: (name: string, value: string) => ((out.headers[name] = value), res),
      json: () => (done(), res),
    };
    const req = { params: {}, body: {}, query: {}, correlationId: 'corr', ...request };
    handler(req as unknown as Request, res as unknown as Response, (error?: unknown) => {
      out.error = error as Error;
      done();
    });
  });
  return out;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('help request routes', () => {
  it.each([...clinicHandlers, ...teamHandlers])('%s needs a sign-in', async (_name, handler) => {
    expect((await call(handler, { params })).error?.name).toBe('UnauthorizedError');
  });

  it('is never kept by the browser or anything in between', async () => {
    for (const handler of [clinic.listSupportRequestsHandler, team.listSupportDeskHandler]) {
      expect((await call(handler, doctor)).headers['Cache-Control']).toBe('private, no-store');
    }
  });

  it('keeps who asked: the doctor, or the front desk for the doctor', async () => {
    await call(clinic.sendSupportRequestHandler, { ...doctor, body: words });
    expect(sendSupportRequest).toHaveBeenLastCalledWith(
      { ...words, text: 'It will not save' },
      { doctorId: ID, userId: ID, fromDesk: false },
      'corr'
    );
    await call(clinic.sendSupportRequestHandler, {
      user: { id: STAFF },
      actorKind: 'staff',
      actingDoctorId: ID,
      body: words,
    });
    expect(sendSupportRequest).toHaveBeenLastCalledWith(
      expect.anything(),
      { doctorId: ID, userId: STAFF, fromDesk: true },
      'corr'
    );
  });

  it.each([
    ['no words', { text: '  ' }],
    ['too many words', { text: 'a'.repeat(4001) }],
    ['a kind we do not have', { kind: 'refund' }],
    ['an urgent idea', { kind: 'idea' }],
    ['an address for a screen', { screen: 'https://x.test/?patient=1' }],
    ['an id that is not one', { id: '1' }],
  ])('refuses %s', async (_what, change) => {
    const { error } = await call(clinic.sendSupportRequestHandler, {
      ...doctor,
      body: { ...words, ...change },
    });
    expect(error?.name).toBe('ZodError');
    expect(sendSupportRequest).not.toHaveBeenCalled();
  });

  it.each([crash, { ...crash, place: null }, { ...crash, place: 'digest:123456' }])(
    'takes a crash %#',
    async (body) => {
      expect((await call(clinic.recordAppCrashHandler, { ...doctor, body })).status).toBe(201);
      expect(recordAppCrash).toHaveBeenCalledWith(body, 'corr');
    }
  );

  it.each([
    ['words in the kind', { kind: 'Asha Rao is undefined' }],
    ['words in the place', { place: 'Asha Rao 9876543210' }],
    ['a page address in the place', { place: 'https://x.test/visit/1:2:3' }],
    ['more than one line in the place', { place: '_next/a.js:1:2\nAsha' }],
    ['a sentence in the version', { version: 'Asha Rao' }],
  ])('refuses a crash with %s', async (_what, change) => {
    const { error } = await call(clinic.recordAppCrashHandler, {
      ...doctor,
      body: { ...crash, ...change },
    });
    expect(error?.name).toBe('ZodError');
    expect(recordAppCrash).not.toHaveBeenCalled();
  });

  it('takes a photo only as a file', async () => {
    const wrong = await call(clinic.saveSupportPhotoHandler, { ...doctor, params, body: {} });
    expect(wrong.error?.name).toBe('ValidationError');
    const body = Buffer.from([0xff, 0xd8, 0xff]);
    expect((await call(clinic.saveSupportPhotoHandler, { ...doctor, params, body })).status).toBe(
      200
    );
    expect(saveSupportPhoto).toHaveBeenCalledTimes(1);
  });

  it('puts a request under a bug, a new bug or none, and never two of these', async () => {
    const put = (body: object) =>
      call(team.setSupportRequestBugHandler, { ...doctor, params, body });
    expect((await put({ bugId: ID })).status).toBe(200);
    expect((await put({ bugId: null })).status).toBe(200);
    expect((await put({ title: ' Save fails ' })).status).toBe(200);
    expect(setSupportRequestBug).toHaveBeenLastCalledWith(
      ID,
      { title: 'Save fails', details: '' },
      ID,
      'corr'
    );
    expect((await put({ bugId: ID, title: 'x' })).error?.name).toBe('ZodError');
    expect((await put({})).error?.name).toBe('ZodError');
  });
});
