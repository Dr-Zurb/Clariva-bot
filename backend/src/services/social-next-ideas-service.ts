/**
 * AxoAid's weekly ideas on the board. A week is claimed before anything is
 * written, so two servers, or a restart, cannot add the same week twice.
 * Never log a title, a topic, or a reason.
 */

import { env } from '../config/env';
import { getSupabaseAdminClient } from '../config/database';
import { logger } from '../config/logger';
import {
  IDEA_WAIT_DAYS,
  IDEAS_WAITING_MAX,
  type NextIdea,
  type NextIdeas,
  type NextIdeasState,
} from '../types/social-next-ideas';
import { InternalError } from '../utils/errors';
import { handleSupabaseError } from '../utils/db-helpers';
import { isSocialOpen } from './billing/plan-service';
import { getDoctorTimezone } from './doctor-settings-service';
import { practiceDay } from './liora/day';
import { hasAgreedToAxoAid, writeWeeklyIdeas } from './liora/weekly-ideas';
import { ideasPerWeek, pickIdeaSlots, weekOf, type PostedTitle } from './social-next-ideas-rules';
import { readInstagramPosts } from './social-check-up-service';
import { getPostingPlan } from './social-posting-plan-service';
import { getWhatWorked } from './social-what-worked-service';

const DAY_MS = 24 * 60 * 60 * 1000;
/** A claim older than this with nothing added did not finish. */
const WORKING_MS = 2 * 60 * 1000;
/** The hourly job tries an unfinished week once a day. */
const RETRY_MS = DAY_MS;
/**
 * A finished week cannot have ended yet, in any timezone, this long after its
 * Monday began in UTC. Lets the hourly job skip most doctors with one read.
 */
const SAME_WEEK_MS = 6.4 * DAY_MS;

type Admin = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
type WaitingRow = {
  id: string;
  title: string;
  topic: string | null;
  axoaid_reason: string;
  created_at: string;
  updated_at: string;
};

function adminClient(): Admin {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  return admin;
}

/** AxoAid's ideas nobody has edited or moved. Newest first. */
async function waitingIdeas(admin: Admin, doctorId: string, correlationId: string): Promise<WaitingRow[]> {
  const { data, error } = await admin
    .from('social_cards')
    .select('id, title, topic, axoaid_reason, created_at, updated_at')
    .eq('doctor_id', doctorId)
    .eq('stage', 'thoughts')
    .not('axoaid_reason', 'is', null)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) handleSupabaseError(error, correlationId);
  return ((data ?? []) as WaitingRow[]).filter((row) => row.updated_at === row.created_at);
}

type Standing = { state: NextIdeasState; perWeek: number; week: { start: string; next: string }; waiting: WaitingRow[] };

async function standing(admin: Admin, doctorId: string, correlationId: string, now: Date): Promise<Standing> {
  const [plan, zone, waiting] = await Promise.all([
    getPostingPlan(doctorId, correlationId),
    getDoctorTimezone(doctorId),
    waitingIdeas(admin, doctorId, correlationId),
  ]);
  const week = weekOf(practiceDay(now, zone));
  const base = { perWeek: plan ? ideasPerWeek(plan.postsPerWeek) : 0, week, waiting };
  if (!env.LIORA_ENABLED) return { ...base, state: 'unavailable' };
  if (!plan) return { ...base, state: 'no_plan' };
  if (!plan.weeklyIdeas) return { ...base, state: 'off' };
  if (!(await hasAgreedToAxoAid(doctorId))) return { ...base, state: 'not_agreed' };

  const { data, error } = await admin
    .from('social_idea_weeks')
    .select('added, claimed_at')
    .eq('doctor_id', doctorId)
    .eq('week_start', week.start)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const row = data as { added: number; claimed_at: string } | null;
  if (row && row.added > 0) return { ...base, state: 'done' };
  if (row && now.getTime() - Date.parse(row.claimed_at) < WORKING_MS) return { ...base, state: 'working' };
  return { ...base, state: waiting.length >= IDEAS_WAITING_MAX ? 'full' : 'ready' };
}

function answer(now: Standing): NextIdeas {
  return {
    state: now.state,
    perWeek: now.perWeek,
    nextOn: now.week.next,
    ideas: now.waiting.map(
      (row): NextIdea => ({
        id: row.id,
        title: row.title,
        topic: row.topic,
        reason: row.axoaid_reason,
        addedAt: row.created_at,
      })
    ),
  };
}

export async function getNextIdeas(
  doctorId: string,
  correlationId: string,
  now: Date = new Date()
): Promise<NextIdeas> {
  return answer(await standing(adminClient(), doctorId, correlationId, now));
}

/** True for the one caller that may write this week's ideas. */
async function claimWeek(
  admin: Admin,
  doctorId: string,
  weekStart: string,
  now: Date,
  retryMs: number,
  correlationId: string
): Promise<boolean> {
  const at = now.toISOString();
  const taken = await admin
    .from('social_idea_weeks')
    .insert({ doctor_id: doctorId, week_start: weekStart, claimed_at: at });
  if (!taken.error) return true;
  if (taken.error.code !== '23505') handleSupabaseError(taken.error, correlationId);
  const again = await admin
    .from('social_idea_weeks')
    .update({ claimed_at: at })
    .eq('doctor_id', doctorId)
    .eq('week_start', weekStart)
    .eq('added', 0)
    .lt('claimed_at', new Date(now.getTime() - retryMs).toISOString())
    .select('doctor_id');
  if (again.error) handleSupabaseError(again.error, correlationId);
  return (again.data ?? []).length > 0;
}

/** Nothing came back, so the doctor may ask again now. The job still waits a day. */
async function releaseWeek(admin: Admin, doctorId: string, weekStart: string, now: Date): Promise<void> {
  await admin
    .from('social_idea_weeks')
    .update({ claimed_at: new Date(now.getTime() - WORKING_MS - 1000).toISOString() })
    .eq('doctor_id', doctorId)
    .eq('week_start', weekStart)
    .eq('added', 0);
}

async function setAdded(admin: Admin, doctorId: string, weekStart: string, added: number, correlationId: string): Promise<void> {
  const { error } = await admin
    .from('social_idea_weeks')
    .update({ added })
    .eq('doctor_id', doctorId)
    .eq('week_start', weekStart);
  if (error) handleSupabaseError(error, correlationId);
}

/** Every title the doctor has, the bin included, so nothing comes back. */
async function knownTitles(
  admin: Admin,
  doctorId: string,
  correlationId: string
): Promise<{ avoid: string[]; posted: PostedTitle[] }> {
  const { data, error } = await admin
    .from('social_cards')
    .select('title, topic, stage, scheduled_at, updated_at, deleted_at')
    .eq('doctor_id', doctorId)
    .order('updated_at', { ascending: false })
    .limit(500);
  if (error) handleSupabaseError(error, correlationId);
  const rows = (data ?? []) as {
    title: string;
    topic: string | null;
    stage: string;
    scheduled_at: string | null;
    updated_at: string;
    deleted_at: string | null;
  }[];
  return {
    avoid: rows.map((row) => row.title),
    posted: rows
      .filter((row) => row.stage === 'posted' && !row.deleted_at)
      .map((row) => ({ title: row.title, topic: row.topic, postedAt: row.scheduled_at ?? row.updated_at })),
  };
}

/**
 * Adds this week's ideas when they are due. Returns how many it added.
 * Throws the line the doctor reads when AxoAid cannot answer.
 */
async function addWeek(
  doctorId: string,
  correlationId: string,
  now: Date,
  retryMs: number
): Promise<number> {
  const admin = adminClient();
  const at = await standing(admin, doctorId, correlationId, now);
  if (at.state !== 'ready') return 0;
  const plan = await getPostingPlan(doctorId, correlationId);
  if (!plan) return 0;
  const count = Math.min(at.perWeek, IDEAS_WAITING_MAX - at.waiting.length);
  if (!(await claimWeek(admin, doctorId, at.week.start, now, retryMs, correlationId))) return 0;

  const [worked, instagram, titles, zone] = await Promise.all([
    getWhatWorked(doctorId, correlationId, now),
    readInstagramPosts(doctorId, correlationId, now),
    knownTitles(admin, doctorId, correlationId),
    getDoctorTimezone(doctorId),
  ]);
  const month = new Intl.DateTimeFormat('en-IN', { month: 'long', timeZone: zone }).format(now);
  // Instagram's captions are looked at here to see which topics were left alone.
  // They are not saved, and they are not sent to the AI.
  const captions = instagram.posts.flatMap((post) =>
    post.caption === null ? [] : [{ title: post.caption, topic: null, postedAt: post.postedAt }]
  );
  const slots = pickIdeaSlots({
    plan,
    worked,
    posted: [...titles.posted, ...captions],
    sawInstagram: instagram.state === 'connected' && captions.length === instagram.posts.length,
    month,
    count,
    now,
  });
  const written = await writeWeeklyIdeas({
    doctorId,
    correlationId,
    asks: slots.map((slot) => slot.ask),
    avoid: titles.avoid,
    audience: plan.audience,
    language: plan.language,
  }).catch(async (error: unknown) => {
    await releaseWeek(admin, doctorId, at.week.start, now);
    throw error;
  });
  const cards = slots.flatMap((slot, place) => {
    const title = written[place];
    if (!title) return [];
    return [
      {
        doctor_id: doctorId,
        stage: 'thoughts',
        title,
        topic: slot.topic,
        format: slot.format,
        words: {},
        axoaid_reason: slot.reason,
      },
    ];
  });

  // Marked first: a stop between the two loses a week, and never doubles one.
  await setAdded(admin, doctorId, at.week.start, cards.length, correlationId);
  const { error } = await admin.from('social_cards').insert(cards);
  if (error) {
    await setAdded(admin, doctorId, at.week.start, 0, correlationId);
    handleSupabaseError(error, correlationId);
  }
  logger.info({ correlationId, added: cards.length }, 'weekly ideas: added');
  return cards.length;
}

/** The doctor asked for this week's ideas now. */
export async function addNextIdeasNow(
  doctorId: string,
  correlationId: string,
  now: Date = new Date()
): Promise<NextIdeas> {
  await addWeek(doctorId, correlationId, now, WORKING_MS);
  return getNextIdeas(doctorId, correlationId, now);
}

/** Ideas nobody touched for two weeks go to the bin, where they can be brought back. */
export async function binStaleIdeas(correlationId: string, now: Date = new Date()): Promise<number> {
  const admin = adminClient();
  const { data, error } = await admin
    .from('social_cards')
    .select('id, created_at, updated_at, social_card_scraps(id)')
    .eq('stage', 'thoughts')
    .not('axoaid_reason', 'is', null)
    .is('deleted_at', null)
    .lt('created_at', new Date(now.getTime() - IDEA_WAIT_DAYS * DAY_MS).toISOString())
    .limit(500);
  if (error) handleSupabaseError(error, correlationId);
  const rows = (data ?? []) as {
    id: string;
    created_at: string;
    updated_at: string;
    social_card_scraps: unknown[] | null;
  }[];
  let binned = 0;
  for (const row of rows) {
    if (row.updated_at !== row.created_at || (row.social_card_scraps ?? []).length > 0) continue;
    const moved = await admin
      .from('social_cards')
      .update({ deleted_at: now.toISOString() })
      .eq('id', row.id)
      // Not when the doctor touched it a moment ago.
      .eq('updated_at', row.updated_at)
      .is('deleted_at', null)
      .select('id');
    if (moved.error) handleSupabaseError(moved.error, correlationId);
    binned += (moved.data ?? []).length;
  }
  return binned;
}

/** The hourly job. One doctor's trouble does not stop the next. */
export async function runWeeklyIdeas(
  correlationId: string,
  now: Date = new Date()
): Promise<{ doctors: number; added: number; binned: number }> {
  const binned = await binStaleIdeas(correlationId, now);
  if (!env.LIORA_ENABLED) return { doctors: 0, added: 0, binned };
  const admin = adminClient();
  const [plans, finished] = await Promise.all([
    admin.from('social_posting_plans').select('doctor_id').eq('weekly_ideas', true).order('doctor_id'),
    admin
      .from('social_idea_weeks')
      .select('doctor_id')
      .gt('added', 0)
      .gt('week_start', new Date(now.getTime() - SAME_WEEK_MS).toISOString().slice(0, 10)),
  ]);
  if (plans.error) handleSupabaseError(plans.error, correlationId);
  if (finished.error) handleSupabaseError(finished.error, correlationId);
  const done = new Set(((finished.data ?? []) as { doctor_id: string }[]).map((row) => row.doctor_id));
  const doctors = ((plans.data ?? []) as { doctor_id: string }[])
    .map((row) => row.doctor_id)
    .filter((doctorId) => !done.has(doctorId));
  let added = 0;
  let failed = 0;
  for (const doctorId of doctors) {
    try {
      if (!(await isSocialOpen(doctorId, correlationId))) continue;
      added += await addWeek(doctorId, correlationId, now, RETRY_MS);
    } catch {
      failed += 1;
    }
  }
  logger.info({ correlationId, doctors: doctors.length, added, binned, failed }, 'weekly ideas: done');
  return { doctors: doctors.length, added, binned };
}
