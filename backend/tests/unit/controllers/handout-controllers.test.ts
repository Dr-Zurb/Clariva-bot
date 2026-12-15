/**
 * Handout routes: who may call them, and what they accept.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Request, RequestHandler, Response } from 'express';

jest.mock('../../../src/services/doctor-handout-folder-service', () => ({
  HANDOUT_NAME_MAX: 120,
  addHandoutToFolder: jest.fn(async () => ({ id: 'h1' })),
  createHandoutFolder: jest.fn(),
  getHandoutLibrary: jest.fn(async () => ({ folders: [], handouts: [] })),
  moveHandouts: jest.fn(),
  removeHandouts: jest.fn(),
  renameHandoutFolder: jest.fn(),
  restoreHandouts: jest.fn(),
}));
jest.mock('../../../src/services/prescription-handout-service', () => ({
  PRESCRIPTION_HANDOUTS_MAX: 8,
  giveHandouts: jest.fn(async () => []),
  listPrescriptionHandouts: jest.fn(async () => []),
  openPrescriptionHandout: jest.fn(),
  takeBackHandout: jest.fn(),
  getSharedHandouts: jest.fn(async () => ({ clinicName: null, expiresAt: '', handouts: [] })),
  openSharedHandout: jest.fn(async () => ({ url: 'https://files.test/a.pdf' })),
}));

jest.mock('../../../src/services/handout-print-service', () => ({
  listPrintableHandouts: jest.fn(async () => []),
  printHandouts: jest.fn(async () => Buffer.from('%PDF')),
}));

import { createLogContext } from '../../../src/config/logger';
import * as doctor from '../../../src/controllers/doctor-handout-controller';
import * as visit from '../../../src/controllers/prescription-handout-controller';
import * as patient from '../../../src/controllers/public-handout-controller';
import {
  addHandoutToFolder,
  createHandoutFolder,
  moveHandouts,
  removeHandouts,
} from '../../../src/services/doctor-handout-folder-service';
import { printHandouts } from '../../../src/services/handout-print-service';
import {
  getSharedHandouts,
  giveHandouts,
} from '../../../src/services/prescription-handout-service';

const ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CODE = 'Abcdefgh12345678';

async function call(
  handler: RequestHandler,
  request: { user?: { id: string }; params?: object; body?: unknown; query?: object }
): Promise<{
  status?: number;
  body?: unknown;
  location?: string;
  headers: Record<string, string>;
  error?: Error;
}> {
  const out: Awaited<ReturnType<typeof call>> = { headers: {} };
  const res = {
    status: (code: number) => {
      out.status = code;
      return res;
    },
    json: (body: unknown) => {
      out.body = body;
      return res;
    },
    set: (name: string, value: string) => {
      out.headers[name] = value;
      return res;
    },
    send: (body: unknown) => {
      out.body = body;
      return res;
    },
    redirect: (code: number, url: string) => {
      out.status = code;
      out.location = url;
    },
  };
  const req = { params: {}, body: {}, correlationId: 'corr', ...request };
  await new Promise<void>((done) => {
    handler(req as unknown as Request, res as unknown as Response, (error?: unknown) => {
      out.error = error as Error;
      done();
    });
    setTimeout(done, 20);
  });
  return out;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('doctor and visit routes', () => {
  it.each([...Object.entries(doctor), ...Object.entries(visit)])(
    '%s needs a signed-in doctor',
    async (_name, handler) => {
      const result = await call(handler as RequestHandler, {
        params: { id: ID, handoutId: ID },
        body: {},
      });
      expect(result.error?.name).toBe('UnauthorizedError');
    }
  );

  it('tidies the names of guides and folders', async () => {
    const user = { id: ID };
    const source = { type: 'link', url: 'https://youtu.be/a' };
    const guide = await call(doctor.createHandoutHandler, {
      user,
      body: { title: '  BP at home ', folderId: ID, source },
    });
    expect(guide.status).toBe(201);
    expect(jest.mocked(addHandoutToFolder).mock.calls[0]![1]).toEqual({
      title: 'BP at home',
      folderId: ID,
      source,
    });
    await call(doctor.createHandoutFolderHandler, {
      user,
      body: { name: ' Diet ', parentId: null },
    });
    expect(jest.mocked(createHandoutFolder).mock.calls[0]![1]).toEqual({
      name: 'Diet',
      parentId: null,
    });
  });

  it.each([
    ['no title', { title: '  ', folderId: null, source: { type: 'link', url: 'https://a.com' } }],
    [
      'a file of another kind',
      {
        title: 'x',
        folderId: null,
        source: { type: 'file', filePath: 'a', fileType: 'video/webm' },
      },
    ],
    ['no file or link', { title: 'x', folderId: null }],
  ])('refuses a guide with %s', async (_name, body) => {
    const result = await call(doctor.createHandoutHandler, { user: { id: ID }, body });
    expect(result.error?.name).toBe('ZodError');
    expect(addHandoutToFolder).not.toHaveBeenCalled();
  });

  it.each([
    ['moving nothing', doctor.moveHandoutsHandler, { toFolderId: null }],
    ['moving to no place', doctor.moveHandoutsHandler, { handoutIds: [ID] }],
    [
      'removing without saying who still sees it',
      doctor.removeHandoutsHandler,
      { folderIds: [ID] },
    ],
    ['giving nothing', visit.giveHandoutsHandler, { handoutIds: [] }],
    [
      'giving more than a visit holds',
      visit.giveHandoutsHandler,
      { handoutIds: Array(9).fill(ID) },
    ],
  ])('refuses %s', async (_name, handler, body) => {
    const result = await call(handler, { user: { id: ID }, params: { id: ID }, body });
    expect(result.error?.name).toBe('ZodError');
    for (const action of [moveHandouts, removeHandouts, giveHandouts]) {
      expect(action).not.toHaveBeenCalled();
    }
  });

  it('prints the guides named in the address, and only ids', async () => {
    const other = ID.replace('a', 'b');
    const ask = (ids?: string) =>
      call(visit.getHandoutsPdfHandler, { user: { id: ID }, params: { id: ID }, query: { ids } });
    expect(await ask(`${ID},${other}`)).toMatchObject({
      status: 200,
      headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store' },
    });
    expect(jest.mocked(printHandouts).mock.calls[0]!.slice(0, 3)).toEqual([ID, [ID, other], ID]);
    for (const bad of [undefined, '', 'x', Array(9).fill(ID).join(',')]) {
      expect((await ask(bad)).error?.name).toBe('ZodError');
    }
    expect(printHandouts).toHaveBeenCalledTimes(1);
  });

  it('refuses an id that is not an id', async () => {
    const result = await call(visit.giveHandoutsHandler, {
      user: { id: ID },
      params: { id: 'x' },
      body: { handoutIds: [ID] },
    });
    expect(result.error?.name).toBe('ZodError');
    expect(giveHandouts).not.toHaveBeenCalled();
  });
});

describe('patient routes', () => {
  it('opens without a sign-in and is not stored by browsers', async () => {
    const page = await call(patient.getSharedHandoutsHandler, { params: { code: CODE } });
    expect(page.status).toBe(200);
    expect(page.headers['Cache-Control']).toBe('private, no-store');

    const file = await call(patient.openSharedHandoutHandler, {
      params: { code: CODE, handoutId: ID },
    });
    expect(file).toMatchObject({ status: 302, location: 'https://files.test/a.pdf' });
    expect(file.headers['Referrer-Policy']).toBe('no-referrer');
  });

  it('refuses a code of the wrong shape before looking it up', async () => {
    const result = await call(patient.getSharedHandoutsHandler, { params: { code: '../etc' } });
    expect(result.error?.name).toBe('ZodError');
    expect(getSharedHandouts).not.toHaveBeenCalled();
  });

  it('keeps the code out of the request log', () => {
    const path = `/api/v1/public/handouts/${CODE}/${ID}/open`;
    expect(JSON.stringify(createLogContext({ path }))).not.toContain(CODE);
    expect(createLogContext({ path: '/api/v1/prescriptions/1' }).path).toBe(
      '/api/v1/prescriptions/1'
    );
  });
});
