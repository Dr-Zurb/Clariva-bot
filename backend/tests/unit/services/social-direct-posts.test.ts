/**
 * The hourly job, for posts put up straight from Instagram. A pretend
 * Instagram and a pretend database. No real account.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import axios from 'axios';
import { getSupabaseAdminClient } from '../../../src/config/database';
import { isSocialOpen } from '../../../src/services/billing/plan-service';
import {
  directPostDue,
  forgetDirectPostNumbers,
  runSocialInsightsJob,
} from '../../../src/services/social-insights-service';

jest.mock('axios');
jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/services/billing/plan-service', () => ({ isSocialOpen: jest.fn() }));
jest.mock('../../../src/services/doctor-settings-service', () => ({ getDoctorTimezone: async () => 'Asia/Kolkata' }));
jest.mock('../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const STATS = 'social_instagram_post_stats';
const ago = (days: number): string =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().replace(/\.\d+Z$/, '+0000');

type Row = Record<string, unknown>;
let db: Record<string, Row[]>;
let saved: Row[];
let status: unknown[];
let moved: unknown[];
let touched: Row[];
let removed: unknown[][];
let asked: { path: string; fields: string }[];

function from(table: string): unknown {
  let removing = false;
  const chain: Record<string, unknown> = {
    select: () => chain,
    eq: (...test: unknown[]) => (removing && removed.push([table, ...test]), chain),
    is: () => chain,
    lt: () => chain,
    delete: () => ((removing = true), chain),
    in: (_key: string, ids: unknown[]) => (moved.push(...ids), chain),
    update: (row: Row) => (table === 'doctor_instagram' ? status.push(row.insights_status) : touched.push(row), chain),
    upsert: (row: Row | Row[]) => (table === STATS && saved.push(...(row as Row[])), chain),
    then: (done: (value: unknown) => unknown) =>
      Promise.resolve({ data: db[table] ?? [], error: null }).then(done),
  };
  return chain;
}

function graphError(code: number, message = 'no'): Error {
  return Object.assign(new Error('failed'), { isAxiosError: true, response: { status: 400, data: { error: { code, message } } } });
}

let media: Row[];
let insights: (id: string) => unknown;

beforeEach(() => {
  jest.clearAllMocks();
  saved = [];
  status = [];
  moved = [];
  touched = [];
  removed = [];
  asked = [];
  db = { doctor_instagram: [{ doctor_id: 'doctor-a', instagram_page_id: 'ig', instagram_access_token: 't', insights_status: 'ready' }] };
  media = [{ id: 'r1', timestamp: ago(10), media_type: 'VIDEO', media_product_type: 'REELS' }];
  insights = () => ({ data: [{ name: 'views', values: [{ value: 900 }] }, { name: 'saved', values: [{ value: 7 }] }, { name: 'ig_reels_avg_watch_time', values: [{ value: 8200 }] }] });
  jest.mocked(getSupabaseAdminClient).mockReturnValue({ from } as never);
  jest.mocked(isSocialOpen).mockResolvedValue(true);
  jest.mocked(axios.isAxiosError).mockImplementation(((err: { isAxiosError?: boolean }) => err.isAxiosError === true) as never);
  jest.mocked(axios.get).mockImplementation((async (url: string, config: { params: { fields?: string } }) => {
    const path = url.replace(/^https:\/\/graph\.instagram\.com\/v[\d.]+\//, '');
    asked.push({ path, fields: config.params.fields ?? '' });
    const out = path === 'ig/media' ? { data: media } : /^ig(\/|$)/.test(path) ? {} : insights(path.split('/')[0]!);
    if (out instanceof Error) throw out;
    return { data: out };
  }) as never);
});

describe('posts put up straight from Instagram', () => {
  it('saves their numbers under the id, and no date, link or caption', async () => {
    await runSocialInsightsJob('c');
    expect(saved).toEqual([
      { doctor_id: 'doctor-a', media_id: 'r1', views: 900, saves: 7, shares: null, watch_ms: 8200, measured_at: expect.any(String) },
    ]);
    expect(asked.find((call) => call.path === 'ig/media')!.fields).not.toMatch(/caption|permalink|media_url/);
  });

  it('leaves a post that is on the board to its card', async () => {
    db.social_cards = [{ id: 'card', format: 'reel', instagram_media_id: 'r1', scheduled_at: ago(200) }];
    await runSocialInsightsJob('c');
    expect(saved).toEqual([]);
  });

  it('reads at most 10 posts in one run', async () => {
    media = Array.from({ length: 40 }, (_, at) => ({ id: `r${at}`, timestamp: ago(at + 1), media_type: 'IMAGE' }));
    await runSocialInsightsJob('c');
    expect(saved).toHaveLength(10);
  });

  it('still reads them when no card can be read, and asks for those cards once a day', async () => {
    db.social_cards = Array.from({ length: 20 }, (_, at) => ({
      id: `old${at}`,
      format: 'post',
      instagram_media_id: `gone${at}`,
      scheduled_at: ago(30),
    }));
    const numbers = insights('r1');
    insights = (id) => (id.startsWith('gone') ? graphError(100) : numbers);
    const cardsAsked = (): number => asked.filter((call) => call.path.startsWith('gone')).length;
    await runSocialInsightsJob('c');
    expect(saved.map((row) => row.media_id)).toEqual(['r1']);
    expect(cardsAsked()).toBe(15);
    await runSocialInsightsJob('c');
    expect(cardsAsked()).toBe(20);
    await runSocialInsightsJob('c');
    expect(cardsAsked()).toBe(20);
  });

  it('asks nothing when Social is locked', async () => {
    jest.mocked(isSocialOpen).mockResolvedValue(false);
    await runSocialInsightsJob('c');
    expect(asked.some((call) => call.path === 'ig/media')).toBe(false);
  });

  it('keeps an empty row for a post that cannot be measured, and not for a busy Instagram', async () => {
    insights = () => graphError(100);
    await runSocialInsightsJob('c');
    expect(saved).toMatchObject([{ media_id: 'r1', views: null, saves: null }]);
    saved = [];
    insights = () => graphError(4);
    await runSocialInsightsJob('c');
    insights = () => new Error('timeout');
    await runSocialInsightsJob('c');
    expect(saved).toEqual([]);
  });

  it('never replaces numbers with a failure, and does not ask again the next hour', async () => {
    db[STATS] = [{ media_id: 'r1', measured_at: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString() }];
    insights = () => graphError(100);
    await runSocialInsightsJob('c');
    expect(saved).toEqual([]);
    expect(moved).toEqual(['r1']);
    expect(touched).toEqual([{ measured_at: expect.any(String) }]);
  });

  it('marks the account when Instagram refuses the numbers', async () => {
    insights = () => graphError(10, 'Application does not have permission for this action');
    await runSocialInsightsJob('c');
    expect(status).toEqual(['missing']);
    expect(saved).toEqual([]);
  });

  it('removes the numbers of one doctor on disconnect', async () => {
    await forgetDirectPostNumbers('doctor-a', 'c');
    expect(removed).toEqual([[STATS, 'doctor_id', 'doctor-a']]);
  });
});

it('reads an old post once, and leaves one older than 180 days', () => {
  const now = '2026-12-24T06:00:00.000Z';
  const old = { format: 'post' as const, postedAt: '2026-08-20T06:00:00.000Z', now };
  expect(directPostDue({ ...old, measuredAt: undefined })).toBe(true);
  expect(directPostDue({ ...old, measuredAt: '2026-12-20T06:00:00.000Z' })).toBe(false);
  expect(directPostDue({ ...old, postedAt: '2026-05-01T06:00:00.000Z', measuredAt: undefined })).toBe(false);
});
