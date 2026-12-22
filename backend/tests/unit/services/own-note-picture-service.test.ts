/** My notes pictures (migration 308), against a small table and bucket in memory. */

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
import {
  deleteUnusedNotePictures,
  linkToNotePicture,
  NOTE_PICTURES_MAX,
  saveNotePicture,
} from '../../../src/services/own-note-picture-service';

const DOCTOR = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const WEBP = Buffer.from('RIFF1234WEBPVP8 ', 'latin1');

type Row = { id: string; doctor_id: string };

let rows: Row[];
let files: Map<string, string>;
let unused: string[];
let storageFails: boolean;

/** Only the calls the service makes. */
function table() {
  let found = () => rows;
  let run = (): Row[] => found();
  const narrow = (matches: (row: Row) => boolean) => {
    const before = found;
    found = () => before().filter(matches);
    return chain;
  };
  const chain = {
    select: () => chain,
    eq: (key: keyof Row, value: string) => narrow((row) => row[key] === value),
    in: (key: keyof Row, values: string[]) => narrow((row) => values.includes(row[key])),
    upsert: (row: Row) => {
      run = () => {
        if (rows.some(({ id }) => id === row.id)) return [];
        rows.push(row);
        return [row];
      };
      return chain;
    },
    delete: () => {
      run = () => {
        const gone = found();
        rows = rows.filter((row) => !gone.includes(row));
        return gone;
      };
      return chain;
    },
    maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
    then: (done: (value: unknown) => unknown) => {
      const data = run();
      return Promise.resolve({ data, count: data.length, error: null }).then(done);
    },
  };
  return chain;
}

const failed = { data: null, error: { message: 'down' } };
const bucket = {
  upload: async (id: string, _bytes: Buffer, { contentType }: { contentType: string }) => {
    if (storageFails) return failed;
    files.set(id, contentType);
    return { data: {}, error: null };
  },
  createSignedUrl: async (id: string) =>
    files.has(id) ? { data: { signedUrl: `https://files.example.test/${id}` } } : failed,
  remove: async (ids: string[]) => {
    if (storageFails) return failed;
    ids.forEach((id) => files.delete(id));
    return { data: [], error: null };
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  rows = [];
  files = new Map();
  unused = [];
  storageFails = false;
  jest.mocked(getSupabaseAdminClient).mockReturnValue({
    from: table,
    rpc: async () => ({ data: unused, error: null }),
    storage: { from: () => bucket },
  } as never);
});

describe('keeping a picture', () => {
  it('goes by what the file is, and refuses anything that is not a picture', async () => {
    await saveNotePicture('jpeg', DOCTOR, JPEG, 'corr');
    await saveNotePicture('png', DOCTOR, PNG, 'corr');
    await saveNotePicture('webp', DOCTOR, WEBP, 'corr');
    expect([...files.values()]).toEqual(['image/jpeg', 'image/png', 'image/webp']);
    await expect(
      saveNotePicture('page', DOCTOR, Buffer.from('<html><script>'), 'corr')
    ).rejects.toMatchObject({ name: 'ValidationError' });
    await expect(saveNotePicture('nothing', DOCTOR, Buffer.alloc(0), 'corr')).rejects.toThrow();
    expect(rows).toHaveLength(3);
  });

  it('can be sent again after it failed half way, and is kept once', async () => {
    storageFails = true;
    await expect(saveNotePicture('p', DOCTOR, JPEG, 'corr')).rejects.toMatchObject({
      name: 'InternalError',
    });
    storageFails = false;
    await saveNotePicture('p', DOCTOR, JPEG, 'corr');
    expect(rows).toHaveLength(1);
    expect(files.has('p')).toBe(true);
  });

  it('stops at the most pictures a doctor can keep', async () => {
    rows = Array.from({ length: NOTE_PICTURES_MAX }, (_, i) => ({
      id: String(i),
      doctor_id: DOCTOR,
    }));
    await expect(saveNotePicture('more', DOCTOR, JPEG, 'corr')).rejects.toMatchObject({
      name: 'ValidationError',
    });
    await expect(saveNotePicture('more', OTHER, JPEG, 'corr')).resolves.toBeUndefined();
  });
});

describe('another doctor’s picture', () => {
  it('cannot be seen or written over', async () => {
    await saveNotePicture('p', OTHER, PNG, 'corr');
    const missing = { name: 'NotFoundError' };
    await expect(linkToNotePicture('p', DOCTOR, 'corr')).rejects.toMatchObject(missing);
    await expect(saveNotePicture('p', DOCTOR, JPEG, 'corr')).rejects.toMatchObject(missing);
    expect(files.get('p')).toBe('image/png');
    await expect(linkToNotePicture('p', OTHER, 'corr')).resolves.toContain('/p');
  });
});

describe('cleaning up', () => {
  beforeEach(async () => {
    for (const id of ['used', 'old']) await saveNotePicture(id, DOCTOR, JPEG, 'corr');
    unused = ['old'];
  });

  it('deletes the file and its row, and nothing else', async () => {
    await expect(deleteUnusedNotePictures('corr')).resolves.toBe(1);
    expect([...files.keys()]).toEqual(['used']);
    expect(rows.map(({ id }) => id)).toEqual(['used']);
  });

  it('keeps the row when the file could not be deleted, to try again', async () => {
    storageFails = true;
    await expect(deleteUnusedNotePictures('corr')).rejects.toThrow();
    expect(rows).toHaveLength(2);
  });
});
