/**
 * My notes service (migration 307), against a small in-memory table.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/config/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../src/utils/audit-logger', () => ({
  logDataAccess: jest.fn(async () => undefined),
  logDataModification: jest.fn(async () => undefined),
}));

import { getSupabaseAdminClient } from '../../../src/config/database';
import { logger } from '../../../src/config/logger';
import {
  appendNoteLines,
  createNotePage,
  deleteNotePage,
  getNotePage,
  NOTE_LINES_MAX,
  NOTE_PAGES_MAX,
  openOwnNotes,
  updateNotePage,
} from '../../../src/services/own-note-service';
import type { NoteLine } from '../../../src/types/own-note';
import { logDataAccess, logDataModification } from '../../../src/utils/audit-logger';

const DOCTOR = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const TODAY = '2026-12-21';
const SECRET = 'nephrotic syndrome, ask about Ramesh';

type Row = Record<string, unknown> & { lines: NoteLine[] };
type Answer = { data: unknown; count?: number; error: { code: string; details?: string } | null };
type Change =
  | { kind: 'insert'; value: Array<Partial<Row>> }
  | { kind: 'upsert'; value: Partial<Row>; onConflict: string }
  | { kind: 'update'; value: Partial<Row> }
  | { kind: 'delete' }
  | null;

let rows: Row[];
let made: number;
let nextError: Answer['error'];
/** Runs once, just before the next save, as another screen would. */
let justBeforeSave: (() => void) | null;

const line = (text: string, over: Partial<NoteLine> = {}): NoteLine => ({
  id: `line-${text}`,
  kind: 'plain',
  text,
  done: false,
  ...over,
});

function page(over: Partial<Row>): Row {
  made += 1;
  return {
    id: `page-${made}`,
    doctor_id: DOCTOR,
    day: null,
    title: null,
    lines: [],
    version: 1,
    updated_at: new Date(2026, 11, 1, 10, made).toISOString(),
    ...over,
  };
}

/** Only the calls the service makes. */
function query() {
  const filters: Array<(row: Row) => boolean> = [];
  const sorts: Array<(a: Row, b: Row) => number> = [];
  let change: Change = null;

  const run = (): Row[] => {
    if (change?.kind === 'upsert') {
      const { value, onConflict } = change;
      const same = (row: Row) => onConflict.split(',').every((key) => row[key] === value[key]);
      if (rows.some(same)) return [];
    }
    if (change?.kind === 'insert' || change?.kind === 'upsert') {
      const added = [change.value].flat().map(page);
      rows.push(...added);
      return added;
    }
    if (change?.kind === 'update') {
      justBeforeSave?.();
      justBeforeSave = null;
    }
    const found = rows.filter((row) => filters.every((matches) => matches(row)));
    if (change?.kind === 'update') {
      const { value } = change;
      found.forEach((row) => Object.assign(row, value));
    }
    if (change?.kind === 'delete') rows = rows.filter((row) => !found.includes(row));
    return found.sort((a, b) => sorts.reduce((order, by) => order || by(a, b), 0));
  };
  const answer = (pick: (found: Row[]) => unknown): Answer => {
    if (nextError) return { data: null, error: nextError };
    const found = run();
    // A copy, as the network would give.
    return { data: structuredClone(pick(found)), count: found.length, error: null };
  };

  const chain = {
    select: () => chain,
    insert: (value: Array<Partial<Row>>) => ((change = { kind: 'insert', value }), chain),
    upsert: (value: Partial<Row>, { onConflict }: { onConflict: string }) => (
      (change = { kind: 'upsert', value, onConflict }),
      chain
    ),
    update: (value: Partial<Row>) => ((change = { kind: 'update', value }), chain),
    delete: () => ((change = { kind: 'delete' }), chain),
    eq: (key: string, value: unknown) => (filters.push((row) => row[key] === value), chain),
    is: (key: string, value: unknown) => (filters.push((row) => row[key] === value), chain),
    or: (rule: string) => {
      expect(rule).toBe('day.is.null,is_empty.eq.false');
      filters.push((row) => row.day === null || row.lines.length > 0);
      return chain;
    },
    order: (key: string, { ascending }: { ascending: boolean; nullsFirst?: boolean }) => {
      sorts.push((a, b) => {
        if (a[key] === null || b[key] === null) {
          return Number(b[key] === null) - Number(a[key] === null);
        }
        return String(a[key]).localeCompare(String(b[key])) * (ascending ? 1 : -1);
      });
      return chain;
    },
    limit: () => chain,
    maybeSingle: async () => answer((found) => found[0] ?? null),
    then: (done: (value: Answer) => unknown) => Promise.resolve(answer((all) => all)).then(done),
  };
  return chain;
}

beforeEach(() => {
  jest.clearAllMocks();
  rows = [];
  made = 0;
  nextError = null;
  justBeforeSave = null;
  jest.mocked(getSupabaseAdminClient).mockReturnValue({ from: query } as never);
});

describe('openOwnNotes', () => {
  const open = (day = TODAY) => openOwnNotes(DOCTOR, day, 'corr');

  it('makes today’s page and the two starter pages the first time', async () => {
    const first = await open();
    expect(first.today).toMatchObject({ day: TODAY, lines: [], version: 1 });
    expect(first.pages.map(({ title }) => title)).toEqual(['Topics to study', 'Fix in clinic']);
    expect((await open()).pages).toHaveLength(2);
    expect(rows).toHaveLength(3);
  });

  it('does not bring back starter pages the doctor deleted', async () => {
    const { pages } = await open();
    for (const { id } of pages) await deleteNotePage(id, DOCTOR, 'corr');
    expect((await open()).pages).toEqual([]);
    expect((await open('2026-12-22')).pages).toEqual([]);
  });

  it('lists named pages, last changed first, then days with writing, and only the doctor’s own', async () => {
    rows = [
      page({ id: 'sat', day: '2026-12-19', lines: [line('a')] }),
      page({ id: 'blank', day: '2026-12-18' }),
      page({ id: 'sun', day: '2026-12-20', lines: [line('b')] }),
      page({ id: 'study', title: 'Topics to study' }),
      page({ id: 'buy', title: 'To buy' }),
      page({ id: 'theirs', doctor_id: OTHER, title: 'Theirs' }),
      page({ id: 'their-today', doctor_id: OTHER, day: TODAY, lines: [line('c')] }),
    ];
    const { pages, today } = await open();
    expect(pages.map(({ id }) => id)).toEqual(['buy', 'study', 'sun', 'sat']);
    expect(today.lines).toEqual([]);
    expect(logDataAccess).toHaveBeenCalledWith('corr', DOCTOR, 'doctor_note_page');
  });
});

describe('making a page', () => {
  it('keeps its name and its first lines, and makes it once however often it is asked', async () => {
    const wanted = { id: 'new', title: 'To buy', lines: [line('gloves')] };
    const made = await createNotePage(DOCTOR, wanted, 'corr');
    expect(made).toMatchObject({ ...wanted, day: null, version: 1 });
    await updateNotePage('new', DOCTOR, { version: 1, title: 'Shopping' }, 'corr');
    const again = await createNotePage(DOCTOR, wanted, 'corr');
    expect(again).toMatchObject({ title: 'Shopping', version: 2 });
    expect(rows).toHaveLength(1);
  });

  it('cannot take over or see another doctor’s page', async () => {
    rows = [page({ id: 'p', doctor_id: OTHER, title: 'Theirs' })];
    const before = structuredClone(rows);
    await expect(
      createNotePage(DOCTOR, { id: 'p', title: 'Mine', lines: [] }, 'corr')
    ).rejects.toMatchObject({ name: 'NotFoundError' });
    expect(rows).toEqual(before);
  });

  it('stops at the most pages a doctor can name, not counting days', async () => {
    rows = Array.from({ length: NOTE_PAGES_MAX - 1 }, () => page({ title: 'x' }));
    rows.push(page({ day: TODAY }));
    const make = (id: string) => createNotePage(DOCTOR, { id, title: 'x', lines: [] }, 'corr');
    await expect(make('last-one')).resolves.toMatchObject({ version: 1 });
    await expect(make('too-many')).rejects.toMatchObject({ name: 'ValidationError' });
  });
});

describe('saving a page', () => {
  it('changes only what was asked and moves the version on', async () => {
    rows = [page({ id: 'p', title: 'Topics to study', lines: [line('a')] })];
    const renamed = await updateNotePage('p', DOCTOR, { version: 1, title: 'Study' }, 'corr');
    expect(renamed).toMatchObject({ title: 'Study', lines: [line('a')], version: 2 });
  });

  it('refuses to write over a newer save', async () => {
    rows = [page({ id: 'p', title: 'Study', lines: [line('newer')], version: 5 })];
    await expect(
      updateNotePage('p', DOCTOR, { version: 4, lines: [] }, 'corr')
    ).rejects.toMatchObject({ name: 'ConflictError' });
    expect(rows[0]!.lines).toEqual([line('newer')]);
  });

  it('cannot read or touch another doctor’s page', async () => {
    rows = [page({ id: 'p', doctor_id: OTHER, title: 'Theirs', lines: [line('a')] })];
    const before = structuredClone(rows);
    const missing = { name: 'NotFoundError' };
    await expect(getNotePage('p', DOCTOR, 'corr')).rejects.toMatchObject(missing);
    await expect(
      updateNotePage('p', DOCTOR, { version: 1, lines: [] }, 'corr')
    ).rejects.toMatchObject(missing);
    await expect(appendNoteLines('p', DOCTOR, [line('b')], 'corr')).rejects.toMatchObject(missing);
    await expect(deleteNotePage('p', DOCTOR, 'corr')).rejects.toMatchObject(missing);
    expect(rows).toEqual(before);
  });
});

describe('moving lines to the end of a page', () => {
  it('adds it once, however often it is asked', async () => {
    rows = [page({ id: 'p', title: 'Study', lines: [line('a')] })];
    await appendNoteLines('p', DOCTOR, [line('b')], 'corr');
    const again = await appendNoteLines('p', DOCTOR, [line('b'), line('c')], 'corr');
    expect(again.lines).toEqual([line('a'), line('b'), line('c')]);
  });

  it('keeps what another screen saved at the same moment', async () => {
    rows = [page({ id: 'p', title: 'Study', lines: [] })];
    justBeforeSave = () => Object.assign(rows[0]!, { lines: [line('theirs')], version: 2 });
    const saved = await appendNoteLines('p', DOCTOR, [line('mine')], 'corr');
    expect(saved.lines).toEqual([line('theirs'), line('mine')]);
  });

  it('refuses a full page', async () => {
    const lines = Array.from({ length: NOTE_LINES_MAX }, (_, i) => line(String(i)));
    rows = [page({ id: 'p', title: 'Study', lines })];
    await expect(appendNoteLines('p', DOCTOR, [line('x')], 'corr')).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });
});

describe('the writing stays out of the logs', () => {
  it('in the audit trail', async () => {
    const lines = [line(SECRET)];
    await createNotePage(DOCTOR, { id: 'p', title: SECRET, lines }, 'corr');
    await updateNotePage('p', DOCTOR, { version: 1, title: 'x', lines }, 'corr');
    expect(logDataModification).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(jest.mocked(logDataModification).mock.calls)).not.toContain('Ramesh');
  });

  it('when the database repeats the row in its error', async () => {
    nextError = { code: '23514', details: `Failing row contains (${SECRET})` };
    await expect(getNotePage('p', DOCTOR, 'corr')).rejects.toMatchObject({
      name: 'InternalError',
    });
    expect(logger.error).toHaveBeenCalled();
    expect(JSON.stringify(jest.mocked(logger.error).mock.calls)).not.toContain('Ramesh');
  });
});
