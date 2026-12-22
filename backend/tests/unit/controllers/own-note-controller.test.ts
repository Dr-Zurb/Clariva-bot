/**
 * My notes routes: who may call them, and what they accept.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Request, RequestHandler, Response } from 'express';

jest.mock('../../../src/services/own-note-service', () => ({
  NOTE_LINES_MAX: 500,
  NOTE_MARKS_MAX: 200,
  NOTE_TEXT_MAX: 5000,
  NOTE_TITLE_MAX: 80,
  appendNoteLines: jest.fn(async () => ({ id: 'p1' })),
  createNotePage: jest.fn(async () => ({ id: 'p1' })),
  deleteNotePage: jest.fn(async () => undefined),
  getNotePage: jest.fn(async () => ({ id: 'p1' })),
  openOwnNotes: jest.fn(async () => ({ pages: [], today: { id: 'p1' } })),
  updateNotePage: jest.fn(async () => ({ id: 'p1' })),
}));

jest.mock('../../../src/services/own-note-picture-service', () => ({
  linkToNotePicture: jest.fn(async () => 'https://files.example.test/p1'),
  saveNotePicture: jest.fn(async () => undefined),
}));

import * as controller from '../../../src/controllers/own-note-controller';
import {
  createNotePage,
  openOwnNotes,
  updateNotePage,
} from '../../../src/services/own-note-service';
import { saveNotePicture } from '../../../src/services/own-note-picture-service';

const ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const user = { id: ID };
const params = { id: ID };
const line = { id: ID, kind: 'tick', text: 'steroid taper', done: false };

/** A save of one line with this style on it. */
const styled = (mark: object) => ({ version: 1, lines: [{ ...line, marks: [mark] }] });

async function call(
  handler: RequestHandler,
  request: { user?: { id: string }; params?: object; body?: unknown }
): Promise<{ status?: number; headers: Record<string, string>; error?: Error }> {
  const out: Awaited<ReturnType<typeof call>> = { headers: {} };
  await new Promise<void>((done) => {
    const res = {
      status: (code: number) => ((out.status = code), res),
      set: (name: string, value: string) => ((out.headers[name] = value), res),
      json: () => (done(), res),
    };
    const req = { params: {}, body: {}, correlationId: 'corr', ...request };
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

describe('My notes routes', () => {
  it.each(Object.entries(controller))('%s needs a signed-in doctor', async (_name, handler) => {
    const result = await call(handler, { params });
    expect(result.error?.name).toBe('UnauthorizedError');
  });

  it('is never kept by the browser or anything in between', async () => {
    const result = await call(controller.getNotePageHandler, { user, params });
    expect(result.headers['Cache-Control']).toBe('private, no-store');
  });

  it.each(['2026-02-30', '21-12-2026', '2026-13-01', ''])('refuses the day "%s"', async (today) => {
    const result = await call(controller.openOwnNotesHandler, { user, body: { today } });
    expect(result.error?.name).toBe('ZodError');
    expect(openOwnNotes).not.toHaveBeenCalled();
  });

  it('opens a real day', async () => {
    const body = { today: '2028-02-29' };
    expect((await call(controller.openOwnNotesHandler, { user, body })).status).toBe(200);
  });

  it('makes a page with a tidied name, or only writing', async () => {
    const named = { id: ID, title: ' Study ', lines: [] };
    const written = { id: ID, title: '', lines: [line] };
    const made = await call(controller.createNotePageHandler, { user, body: named });
    expect(made.status).toBe(201);
    await call(controller.createNotePageHandler, { user, body: written });
    expect(jest.mocked(createNotePage).mock.calls.map(([, page]) => page)).toEqual([
      { ...named, title: 'Study' },
      written,
    ]);
  });

  it('does not make a page with nothing on it', async () => {
    const body = { id: ID, title: '  ', lines: [] };
    const result = await call(controller.createNotePageHandler, { user, body });
    expect(result.error?.name).toBe('ZodError');
    expect(createNotePage).not.toHaveBeenCalled();
  });

  it.each([
    ['no version', { lines: [line] }],
    ['nothing to change', { version: 1 }],
    ['an unknown kind of line', { version: 1, lines: [{ ...line, kind: 'table' }] }],
    ['a very long line', { version: 1, lines: [{ ...line, text: 'a'.repeat(5001) }] }],
    ['too many lines', { version: 1, lines: Array.from({ length: 501 }, () => line) }],
    ['a very long name', { version: 1, title: 'a'.repeat(81) }],
    ['a link that could run code', styled({ kind: 'link', from: 0, to: 3, href: 'javascript:x' })],
    ['a link to nowhere', styled({ kind: 'link', from: 0, to: 3 })],
    ['a style past the end of the line', styled({ kind: 'bold', from: 0, to: 14 })],
    ['a style on no text', styled({ kind: 'bold', from: 3, to: 3 })],
    ['a picture line with no picture', { version: 1, lines: [{ ...line, kind: 'picture' }] }],
  ])('refuses a save with %s', async (_name, body) => {
    const result = await call(controller.updateNotePageHandler, { user, params, body });
    expect(result.error?.name).toBe('ZodError');
    expect(updateNotePage).not.toHaveBeenCalled();
  });

  it('keeps styles, links, indents and pictures', async () => {
    const lines = [
      {
        ...line,
        indent: 2,
        marks: [
          { kind: 'bold', from: 0, to: 7 },
          { kind: 'link', from: 8, to: 13, href: 'https://example.test/a?b=1&c=2' },
        ],
      },
      { ...line, kind: 'picture', text: '', picture: { id: ID, width: 800, height: 600 } },
    ];
    await call(controller.updateNotePageHandler, { user, params, body: { version: 1, lines } });
    expect(jest.mocked(updateNotePage).mock.calls[0]![2]).toEqual({ version: 1, lines });
  });

  it('takes a picture only as a file', async () => {
    const body = Buffer.from('picture');
    const sent = await call(controller.saveNotePictureHandler, { user, params, body });
    expect(sent.status).toBe(200);
    expect(saveNotePicture).toHaveBeenCalledWith(ID, ID, body, 'corr');
    const other = await call(controller.saveNotePictureHandler, { user, params, body: {} });
    expect(other.error?.name).toBe('ValidationError');
  });

  it('keeps a line exactly as typed, blank ones too', async () => {
    const body = {
      version: 3,
      lines: [
        { ...line, text: '  steroid taper ' },
        { ...line, text: '' },
      ],
    };
    await call(controller.updateNotePageHandler, { user, params, body });
    expect(jest.mocked(updateNotePage).mock.calls[0]![2]).toEqual(body);
  });
});
