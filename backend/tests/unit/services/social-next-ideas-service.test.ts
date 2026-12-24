import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { getSupabaseAdminClient } from '../../../src/config/database';
import { env } from '../../../src/config/env';
import { isSocialOpen } from '../../../src/services/billing/plan-service';
import { getDoctorTimezone } from '../../../src/services/doctor-settings-service';
import { hasAgreedToAxoAid, writeWeeklyIdeas } from '../../../src/services/liora/weekly-ideas';
import { readInstagramPosts } from '../../../src/services/social-check-up-service';
import {
  addNextIdeasNow,
  binStaleIdeas,
  getNextIdeas,
  runWeeklyIdeas,
} from '../../../src/services/social-next-ideas-service';

jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../src/services/billing/plan-service', () => ({ isSocialOpen: jest.fn() }));
jest.mock('../../../src/services/doctor-settings-service', () => ({ getDoctorTimezone: jest.fn() }));
jest.mock('../../../src/services/liora/weekly-ideas', () => ({
  hasAgreedToAxoAid: jest.fn(),
  writeWeeklyIdeas: jest.fn(),
}));

jest.mock('../../../src/services/social-check-up-service', () => ({ readInstagramPosts: jest.fn() }));

const NOW = new Date('2026-12-24T06:00:00.000Z');
const HOUR = 60 * 60 * 1000;
const DOCTOR = 'doctor-a';

type Row = Record<string, unknown>;
let db: Record<string, Row[]>;

/** A small table store with the calls these services make. */
function from(table: string): unknown {
  const rows = (db[table] ??= []);
  const tests: ((row: Row) => boolean)[] = [];
  let change: Row | null = null;
  let failed: { code: string } | null = null;
  const run = (): { data: Row[]; error: { code: string } | null } => {
    const found = rows.filter((row) => tests.every((test) => test(row)));
    if (change) for (const row of found) Object.assign(row, change, { updated_at: 'touched' });
    return { data: found.map((row) => ({ ...row })), error: failed };
  };
  const chain: Record<string, unknown> = {
    select: () => chain,
    order: () => chain,
    limit: () => chain,
    eq: (key: string, value: unknown) => (tests.push((row) => row[key] === value), chain),
    in: (key: string, values: unknown[]) => (tests.push((row) => values.includes(row[key])), chain),
    is: (key: string, value: unknown) => (tests.push((row) => (row[key] ?? null) === value), chain),
    not: (key: string) => (tests.push((row) => (row[key] ?? null) !== null), chain),
    gt: (key: string, value: string | number) => (tests.push((row) => row[key]! > value), chain),
    lt: (key: string, value: string) => (tests.push((row) => String(row[key]) < value), chain),
    maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
    update: (patch: Row) => ((change = patch), chain),
    insert: (input: Row | Row[]) => {
      for (const row of Array.isArray(input) ? input : [input]) {
        if (
          table === 'social_idea_weeks' &&
          rows.some((known) => known.doctor_id === row.doctor_id && known.week_start === row.week_start)
        ) {
          failed = { code: '23505' };
          break;
        }
        const at = NOW.toISOString();
        rows.push({ id: `${table}-${rows.length}`, added: 0, created_at: at, updated_at: at, ...row });
      }
      const error = failed;
      return Promise.resolve({ data: null, error });
    },
    then: (done: (value: unknown) => unknown) => Promise.resolve(run()).then(done),
  };
  return chain;
}

function idea(id: string, over: Row = {}): Row {
  const at = new Date(NOW.getTime() - 24 * HOUR).toISOString();
  return {
    id,
    doctor_id: DOCTOR,
    stage: 'thoughts',
    title: `Idea ${id}`,
    topic: null,
    axoaid_reason: 'Picked for December.',
    created_at: at,
    updated_at: at,
    ...over,
  };
}

const waiting = (): Row[] => db.social_cards!.filter((row) => row.axoaid_reason && !row.deleted_at);

beforeEach(() => {
  jest.clearAllMocks();
  (env as { LIORA_ENABLED: boolean }).LIORA_ENABLED = true;
  db = {
    social_cards: [],
    social_idea_weeks: [],
    social_posting_plans: [
      {
        doctor_id: DOCTOR,
        topics: ['Acne', 'Hair fall'],
        audience: 'Young adults',
        language: 'English',
        posts_per_week: 2,
        series: '',
        weekly_ideas: true,
        pace_since: NOW.toISOString(),
      },
    ],
  };
  jest.mocked(getSupabaseAdminClient).mockReturnValue({ from } as never);
  jest.mocked(isSocialOpen).mockResolvedValue(true);
  jest.mocked(getDoctorTimezone).mockResolvedValue('Asia/Kolkata');
  jest.mocked(hasAgreedToAxoAid).mockResolvedValue(true);
  jest.mocked(readInstagramPosts).mockResolvedValue({ state: 'not_connected', posts: [] });
  jest.mocked(writeWeeklyIdeas).mockImplementation(async ({ asks }) => asks.map((ask) => `Title for ${ask}`));
});

describe('weekly ideas', () => {
  it('adds one more than the posts a week, each with its reason, and only once', async () => {
    const first = await addNextIdeasNow(DOCTOR, 'c', NOW);
    expect(first).toMatchObject({ state: 'done', perWeek: 3, nextOn: '2026-12-28' });
    expect(first.ideas).toHaveLength(3);
    expect(first.ideas.every((entry) => entry.reason.length > 0)).toBe(true);
    await addNextIdeasNow(DOCTOR, 'c', NOW);
    await runWeeklyIdeas('c', NOW);
    expect(writeWeeklyIdeas).toHaveBeenCalledTimes(1);
    expect(waiting()).toHaveLength(3);
  });

  it('adds one set when two servers look at the same moment', async () => {
    await Promise.all([runWeeklyIdeas('a', NOW), runWeeklyIdeas('b', NOW)]);
    expect(waiting()).toHaveLength(3);
  });

  it('looks at captions for topics, and neither saves nor sends them', async () => {
    const post = { id: 'm1', isReel: true, permalink: null, postedAt: '2026-12-22T06:00:00.000Z' };
    jest.mocked(readInstagramPosts).mockResolvedValue({
      state: 'connected',
      posts: [{ ...post, caption: 'Acne and the monsoon, a private joke' }],
    });
    const { ideas } = await addNextIdeasNow(DOCTOR, 'c', NOW);
    const reasons = ideas.map((entry) => entry.reason);
    expect(reasons).toContain('None of your recent posts are about Hair fall.');
    expect(reasons).toContain('Acne is one of the topics in your plan.');
    expect(JSON.stringify([db.social_cards, jest.mocked(writeWeeklyIdeas).mock.calls])).not.toContain('monsoon');
  });

  it('stops at six waiting, and fills only up to six', async () => {
    db.social_cards = ['1', '2', '3', '4', '5'].map((id) => idea(id));
    await addNextIdeasNow(DOCTOR, 'c', NOW);
    expect(waiting()).toHaveLength(6);
    db.social_idea_weeks = [];
    await expect(getNextIdeas(DOCTOR, 'c', NOW)).resolves.toMatchObject({ state: 'full' });
    await addNextIdeasNow(DOCTOR, 'c', NOW);
    expect(waiting()).toHaveLength(6);
  });

  it('leaves out an idea the doctor has edited', async () => {
    db.social_cards = [idea('1', { updated_at: NOW.toISOString() }), idea('2')];
    const result = await getNextIdeas(DOCTOR, 'c', NOW);
    expect(result.ideas.map((entry) => entry.id)).toEqual(['2']);
  });

  it('sends binned titles along, so an idea does not come back', async () => {
    db.social_cards = [idea('gone', { deleted_at: NOW.toISOString() })];
    await addNextIdeasNow(DOCTOR, 'c', NOW);
    expect(jest.mocked(writeWeeklyIdeas).mock.calls[0]![0].avoid).toEqual(['Idea gone']);
  });

  it.each([
    ['no plan', 'no_plan', () => (db.social_posting_plans = [])],
    ['the switch is off', 'off', () => (db.social_posting_plans![0]!.weekly_ideas = false)],
    ['AxoAid is not agreed to', 'not_agreed', () => jest.mocked(hasAgreedToAxoAid).mockResolvedValue(false)],
    ['AxoAid is off', 'unavailable', () => ((env as { LIORA_ENABLED: boolean }).LIORA_ENABLED = false)],
  ])('adds nothing when %s', async (_what, state, arrange) => {
    arrange();
    await expect(addNextIdeasNow(DOCTOR, 'c', NOW)).resolves.toMatchObject({ state, ideas: [] });
    await runWeeklyIdeas('c', NOW);
    expect(writeWeeklyIdeas).not.toHaveBeenCalled();
  });

  it('leaves a doctor alone when Social is locked', async () => {
    jest.mocked(isSocialOpen).mockResolvedValue(false);
    await runWeeklyIdeas('c', NOW);
    expect(writeWeeklyIdeas).not.toHaveBeenCalled();
  });

  it('adds the next week on Monday morning where the doctor is, not before', async () => {
    await runWeeklyIdeas('c', NOW);
    db.social_cards = [];
    // Sunday 11 pm, then Monday 1 am, in India.
    await runWeeklyIdeas('c', new Date('2026-12-27T17:30:00.000Z'));
    expect(waiting()).toHaveLength(0);
    await runWeeklyIdeas('c', new Date('2026-12-27T19:30:00.000Z'));
    expect(waiting()).toHaveLength(3);
  });

  it('tries a failed week again the next day, not every hour', async () => {
    jest.mocked(writeWeeklyIdeas).mockRejectedValueOnce(new Error('no answer'));
    await runWeeklyIdeas('c', NOW);
    await runWeeklyIdeas('c', new Date(NOW.getTime() + HOUR));
    expect(writeWeeklyIdeas).toHaveBeenCalledTimes(1);
    await runWeeklyIdeas('c', new Date(NOW.getTime() + 25 * HOUR));
    expect(writeWeeklyIdeas).toHaveBeenCalledTimes(2);
    expect(waiting()).toHaveLength(3);
  });

  it('lets the doctor try again at once after a failure', async () => {
    jest.mocked(writeWeeklyIdeas).mockRejectedValueOnce(new Error('no answer'));
    await expect(addNextIdeasNow(DOCTOR, 'c', NOW)).rejects.toThrow('no answer');
    const later = new Date(NOW.getTime() + 5 * 1000);
    await expect(addNextIdeasNow(DOCTOR, 'c', later)).resolves.toMatchObject({ state: 'done' });
  });
});

describe('binStaleIdeas', () => {
  it('bins an idea nobody touched for two weeks, and nothing else', async () => {
    const old = new Date(NOW.getTime() - 15 * 24 * HOUR).toISOString();
    db.social_cards = [
      idea('untouched', { created_at: old, updated_at: old }),
      idea('edited', { created_at: old, updated_at: NOW.toISOString() }),
      idea('with-a-link', { created_at: old, updated_at: old, social_card_scraps: [{ id: 's' }] }),
      idea('moved', { created_at: old, updated_at: old, stage: 'chosen' }),
      idea('mine', { created_at: old, updated_at: old, axoaid_reason: null }),
      idea('new'),
    ];
    await expect(binStaleIdeas('c', NOW)).resolves.toBe(1);
    expect(db.social_cards.filter((row) => row.deleted_at).map((row) => row.id)).toEqual(['untouched']);
  });
});
