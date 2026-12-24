import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import axios from 'axios';
import { getSupabaseAdminClient } from '../../../src/config/database';
import { logger } from '../../../src/config/logger';
import { forgetInstagramAccount, getSocialCheckUp } from '../../../src/services/social-check-up-service';
import { savePostingPlan } from '../../../src/services/social-posting-plan-service';
import { checkPublicLink } from '../../../src/utils/public-link-check';

jest.mock('axios');
jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/utils/public-link-check', () => ({ checkPublicLink: jest.fn() }));
jest.mock('../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const NOW = new Date('2026-12-24T06:00:00.000Z');
const DOCTOR = 'doctor-a';
const TOKEN = 'secret-token';

type Tables = Record<string, unknown>;
let tables: Tables;
let saved: Record<string, unknown>[];
let filters: unknown[][];

function client(): unknown {
  return {
    from: (table: string) => ({
      select: () => ({
        eq: (...filter: unknown[]) => {
          filters.push([table, ...filter]);
          return { maybeSingle: async () => ({ data: tables[table] ?? null, error: null }) };
        },
      }),
      upsert: (row: Record<string, unknown>) => {
        saved.push(row);
        return { select: () => ({ single: async () => ({ data: row, error: null }) }) };
      },
    }),
  };
}

type Call = [string, { params: { fields: string } }];
const get = jest.mocked(axios.get);
const PROFILE = {
  user_id: '1',
  username: 'dr.asha.demo',
  name: 'Dr Asha Verma',
  biography: 'MD Skin. Reg. No. 00123',
  website: 'https://example.com',
  media_count: 2,
};
const MEDIA = {
  data: [
    { id: 'old', timestamp: '2026-12-10T05:00:00+0000', media_type: 'IMAGE', permalink: 'https://www.instagram.com/p/old/' },
    {
      id: 'new',
      timestamp: '2026-12-22T05:00:00+0000',
      media_type: 'VIDEO',
      permalink: 'https://www.instagram.com/reel/new/',
      caption: 'Guaranteed glow',
    },
  ],
};

function graphError(status: number, code: number): Error {
  return Object.assign(new Error('Request failed'), {
    isAxiosError: true,
    config: { params: { access_token: TOKEN } },
    response: { status, data: { error: { code, message: 'no' } } },
  });
}

/** Answers by path. A refusal is thrown. */
function answer(reply: (path: string, fields: string) => unknown): void {
  get.mockImplementation((async (url: string, config: Call[1]) => {
    const out = reply(url.replace(/^https:\/\/graph\.instagram\.com\/v[\d.]+\//, ''), config.params.fields);
    if (out instanceof Error) throw out;
    return { data: out };
  }) as never);
}

describe('getSocialCheckUp', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    forgetInstagramAccount(DOCTOR);
    saved = [];
    filters = [];
    tables = {
      doctor_instagram: { instagram_page_id: '1', instagram_access_token: TOKEN },
      doctor_verification: {
        status: 'verified',
        full_name: 'Asha Verma',
        registration_number: '00123',
        council_state: 'Punjab Medical Council',
      },
      doctor_settings: { qualifications: 'MD' },
    };
    jest.mocked(getSupabaseAdminClient).mockReturnValue(client() as never);
    jest.mocked(axios.isAxiosError).mockImplementation(((err: { isAxiosError?: boolean }) => err.isAxiosError === true) as never);
    jest.mocked(checkPublicLink).mockResolvedValue('opens');
    answer((path) => (path === 'me' ? PROFILE : MEDIA));
  });

  it('reads the account and checks it, newest post first', async () => {
    const result = await getSocialCheckUp(DOCTOR, { again: false }, 'c', NOW);
    expect(result).toMatchObject({ instagram: 'connected', username: 'dr.asha.demo', postsRead: 2 });
    expect(result.lines.find((line) => line.id === 'recent')?.state).toBe('done');
    expect(result.fixes.map((fix) => fix.id)).toEqual(['captions']);
    expect(result.fixes[0]?.links[0]?.href).toBe('https://www.instagram.com/reel/new/');
    expect(filters).toHaveLength(4);
    for (const [, column, value] of filters) expect([column, value]).toEqual(['doctor_id', DOCTOR]);
  });

  it('never asks Instagram for a photo or a video', async () => {
    await getSocialCheckUp(DOCTOR, { again: false }, 'c', NOW);
    for (const [, config] of get.mock.calls as unknown as Call[]) {
      expect(config.params.fields).not.toMatch(/media_url|thumbnail_url/);
    }
  });

  it('keeps what it read for ten minutes, and reads again when asked', async () => {
    const at = (seconds: number): Date => new Date(NOW.getTime() + seconds * 1000);
    await getSocialCheckUp(DOCTOR, { again: false }, 'c', NOW);
    await getSocialCheckUp(DOCTOR, { again: false }, 'c', at(599));
    await getSocialCheckUp(DOCTOR, { again: true }, 'c', at(20));
    expect(get).toHaveBeenCalledTimes(2);
    await getSocialCheckUp(DOCTOR, { again: true }, 'c', at(31));
    expect(get).toHaveBeenCalledTimes(4);
    await getSocialCheckUp(DOCTOR, { again: false }, 'c', at(700));
    expect(get).toHaveBeenCalledTimes(6);
  });

  it('forgets the account when it is disconnected, and when another is connected', async () => {
    await getSocialCheckUp(DOCTOR, { again: false }, 'c', NOW);
    tables.doctor_instagram = { instagram_page_id: '2', instagram_access_token: TOKEN };
    await getSocialCheckUp(DOCTOR, { again: false }, 'c', NOW);
    expect(get).toHaveBeenCalledTimes(4);
    tables.doctor_instagram = null;
    await expect(getSocialCheckUp(DOCTOR, { again: false }, 'c', NOW)).resolves.toMatchObject({
      instagram: 'not_connected',
      username: null,
      lines: [],
      fixes: [],
    });
    expect(get).toHaveBeenCalledTimes(4);
  });

  it('asks again with fewer fields when Instagram does not know one', async () => {
    answer((path, fields) => {
      if (/biography|caption/.test(fields)) return graphError(400, 100);
      return path === 'me' ? { username: 'dr.asha.demo' } : { data: [{ ...MEDIA.data[1], caption: undefined }] };
    });
    const result = await getSocialCheckUp(DOCTOR, { again: false }, 'c', NOW);
    expect(result.instagram).toBe('connected');
    expect(result.lines.filter((line) => line.state !== 'unknown').map((line) => line.id)).toEqual(['recent']);
    expect(result.fixes).toEqual([]);
  });

  it.each([
    [400, 190, 'reconnect'],
    [403, 10, 'reconnect'],
    [500, 2, 'unavailable'],
  ])('answers %i with code %i as %s, and logs no token', async (status, code, state) => {
    answer(() => graphError(status, code));
    await expect(getSocialCheckUp(DOCTOR, { again: false }, 'c', NOW)).resolves.toMatchObject({ instagram: state });
    expect(JSON.stringify(jest.mocked(logger.warn).mock.calls)).not.toContain(TOKEN);
  });
});

describe('savePostingPlan', () => {
  const FIELDS = { topics: ['Acne'], audience: '', language: '', postsPerWeek: 2, series: '' };

  beforeEach(() => {
    saved = [];
    filters = [];
    tables = {};
    jest.mocked(getSupabaseAdminClient).mockReturnValue(client() as never);
  });

  it('starts the four weeks when the pace is first set or changed, and not for other changes', async () => {
    await savePostingPlan(DOCTOR, FIELDS, 'c', NOW);
    expect(saved[0]).toMatchObject({ doctor_id: DOCTOR, posts_per_week: 2, pace_since: NOW.toISOString() });

    const old = '2026-11-01T00:00:00.000Z';
    tables.social_posting_plans = { topics: ['Acne'], posts_per_week: 2, pace_since: old };
    await savePostingPlan(DOCTOR, { ...FIELDS, topics: ['Hair fall'] }, 'c', NOW);
    expect(saved[1]).toMatchObject({ topics: ['Hair fall'], pace_since: old });
    await savePostingPlan(DOCTOR, { ...FIELDS, postsPerWeek: 3 }, 'c', NOW);
    expect(saved[2]).toMatchObject({ pace_since: NOW.toISOString() });
  });
});
