import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { getSupabaseAdminClient } from '../../../src/config/database';
import { readInstagramPosts } from '../../../src/services/social-check-up-service';
import { getPostingPlan } from '../../../src/services/social-posting-plan-service';
import { getWhatWorked } from '../../../src/services/social-what-worked-service';
import type { InstagramPost } from '../../../src/types/social-check-up';

jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/services/social-check-up-service', () => ({ readInstagramPosts: jest.fn() }));
jest.mock('../../../src/services/social-posting-plan-service', () => ({ getPostingPlan: jest.fn() }));

const NOW = new Date('2026-12-24T06:00:00.000Z');
const DOCTOR = 'doctor-a';
const ago = (days: number): string => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

type Row = Record<string, unknown>;
let db: Record<string, Row[]>;
let owners: unknown[];

function from(table: string): unknown {
  const rows = db[table] ?? [];
  const chain: Record<string, unknown> = {
    select: () => chain,
    eq: (key: string, value: unknown) => (key === 'doctor_id' && owners.push(value), chain),
    is: () => chain,
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    then: (done: (value: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(done),
  };
  return chain;
}

function post(id: string, days: number, caption: string | null = 'Drink water', isReel = true): InstagramPost {
  return { id, postedAt: ago(days), isReel, permalink: `https://www.instagram.com/reel/${id}/`, caption };
}
const numbers = (views: number): Row => ({ views, saves: 2, shares: 2, watch_ms: 6000 });
const USUAL = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'];

function instagram(posts: InstagramPost[], state: 'connected' | 'reconnect' | 'unavailable' = 'connected'): void {
  jest.mocked(readInstagramPosts).mockResolvedValue({ state, posts });
}

beforeEach(() => {
  jest.clearAllMocks();
  owners = [];
  db = {
    doctor_instagram: [{ insights_status: 'ready' }],
    social_cards: [],
    social_card_stats: [],
    social_instagram_post_stats: USUAL.map((id) => ({ media_id: id, ...numbers(400) })),
  };
  jest.mocked(getSupabaseAdminClient).mockReturnValue({ from } as never);
  jest.mocked(getPostingPlan).mockResolvedValue({ topics: ['Acne', 'Hair fall'] } as never);
  instagram(USUAL.map((id, at) => post(id, 10 + at)));
});

describe('getWhatWorked', () => {
  it('compares posts put up straight from Instagram, for a doctor with an empty board', async () => {
    db.social_instagram_post_stats!.push({ media_id: 'best', ...numbers(2600) });
    instagram([post('best', 9, '\n  Why pimples come back  \nAcne is not dirt.'), ...USUAL.map((id, at) => post(id, 10 + at))]);
    const result = await getWhatWorked(DOCTOR, 'c', NOW);
    expect(result.state).toBe('ready');
    expect(result.posts).toEqual([
      {
        id: 'best',
        title: 'Why pimples come back',
        format: 'reel',
        topic: 'Acne',
        postedAt: ago(9),
        url: 'https://www.instagram.com/reel/best/',
        onBoard: false,
        facts: ['Seen 2,600 times. Your reels usually get 400.'],
      },
    ]);
    expect(new Set(owners)).toEqual(new Set([DOCTOR]));
  });

  it('counts a post that is on the board once, with the title of its card', async () => {
    db.social_cards = [
      { id: 'card', title: 'Pimples', format: 'reel', topic: 'Acne', scheduled_at: ago(9), instagram_url: null, instagram_media_id: 'm' },
    ];
    db.social_card_stats = [{ card_id: 'card', ...numbers(2600) }];
    db.social_instagram_post_stats!.push({ media_id: 'm', ...numbers(2600) });
    instagram([post('m', 9, 'Caption'), ...USUAL.map((id, at) => post(id, 10 + at))]);
    const result = await getWhatWorked(DOCTOR, 'c', NOW);
    expect(result.posts.map((entry) => [entry.id, entry.title, entry.onBoard])).toEqual([['card', 'Pimples', true]]);
  });

  it('uses the numbers of a card that has no format', async () => {
    db.social_cards = [{ id: 'card', title: 'Pimples', format: null, instagram_media_id: 'm' }];
    db.social_card_stats = [{ card_id: 'card', ...numbers(2600) }];
    instagram([post('m', 9, 'Caption'), ...USUAL.map((id, at) => post(id, 10 + at))]);
    await expect(getWhatWorked(DOCTOR, 'c', NOW)).resolves.toMatchObject({ posts: [{ id: 'm', title: 'Caption' }] });
  });

  it('has a plain name for a post with no caption', async () => {
    db.social_instagram_post_stats!.push({ media_id: 'best', ...numbers(2600) });
    instagram([post('best', 9, null), ...USUAL.map((id, at) => post(id, 10 + at, null))]);
    await expect(getWhatWorked(DOCTOR, 'c', NOW)).resolves.toMatchObject({ posts: [{ title: 'Your reel', topic: null }] });
  });

  it('says the numbers are being read, not that there are too few posts', async () => {
    db.social_instagram_post_stats = [];
    await expect(getWhatWorked(DOCTOR, 'c', NOW)).resolves.toMatchObject({ state: 'reading', posts: [] });
    db.doctor_instagram = [{ insights_status: null }];
    await expect(getWhatWorked(DOCTOR, 'c', NOW)).resolves.toMatchObject({ state: 'reading' });
  });

  it('says too early when every post was read and there are too few', async () => {
    db.social_instagram_post_stats = [{ media_id: 'u1', ...numbers(400) }, { media_id: 'u2', views: null }];
    instagram([post('new', 1), post('u1', 10), post('u2', 12)]);
    await expect(getWhatWorked(DOCTOR, 'c', NOW)).resolves.toMatchObject({
      state: 'early',
      need: { count: 6, format: 'reel' },
    });
  });

  it.each(['reconnect', 'unavailable'] as const)('says %s when Instagram did not let us look', async (state) => {
    instagram([], state);
    await expect(getWhatWorked(DOCTOR, 'c', NOW)).resolves.toMatchObject({ state, need: null });
  });

  it('is off without a connection, and never asks Instagram', async () => {
    db.doctor_instagram = [];
    await expect(getWhatWorked(DOCTOR, 'c', NOW)).resolves.toMatchObject({ state: 'off' });
    expect(readInstagramPosts).not.toHaveBeenCalled();
  });
});
