/**
 * Compares this doctor's posts: the ones on the board, and the ones put up
 * straight from Instagram. Numbers come from our own tables. The words and
 * dates of a direct post are read from Instagram and not saved.
 * Never log a title, a caption, a link, or a number.
 */

import { getSupabaseAdminClient } from '../config/database';
import type { InstagramPost } from '../types/social-check-up';
import type { MeasuredPost, WhatWorked, WorkedFormat } from '../types/social-next-ideas';
import { InternalError } from '../utils/errors';
import { handleSupabaseError } from '../utils/db-helpers';
import { saysTopic } from './social-check-up-rules';
import { readInstagramPosts } from './social-check-up-service';
import { getPostingPlan } from './social-posting-plan-service';
import { SETTLED_DAYS, whatWorked } from './social-what-worked-rules';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Older posts say little about what works now. */
const LOOK_BACK_DAYS = 180;
const TITLE_MAX = 80;

type Numbers = Pick<MeasuredPost, 'watchMs' | 'kept' | 'views'>;
type Row = Record<string, unknown>;

function count(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

function numbersOf(row: Row): Numbers {
  const saves = count(row.saves);
  const shares = count(row.shares);
  return {
    watchMs: count(row.watch_ms),
    kept: saves === null && shares === null ? null : (saves ?? 0) + (shares ?? 0),
    views: count(row.views),
  };
}

/** The first line of the caption, for the doctor's own screen. */
function captionTitle(caption: string | null, format: WorkedFormat): string {
  const line = (caption ?? '').split('\n').find((part) => part.trim())?.trim();
  if (!line) return format === 'reel' ? 'Your reel' : 'Your post';
  const letters = [...line];
  return letters.length <= TITLE_MAX ? line : `${letters.slice(0, TITLE_MAX - 3).join('').trimEnd()}...`;
}

function directPost(post: InstagramPost, numbers: Numbers, topics: readonly string[]): MeasuredPost {
  const format = post.isReel ? 'reel' : 'post';
  return {
    id: post.id,
    title: captionTitle(post.caption, format),
    format,
    // Only a topic from the plan. A caption has no topic of its own.
    topic: topics.find((topic) => saysTopic(post.caption ?? '', topic)) ?? null,
    postedAt: post.postedAt,
    url: post.permalink,
    onBoard: false,
    ...numbers,
  };
}

export async function getWhatWorked(
  doctorId: string,
  correlationId: string,
  now: Date = new Date()
): Promise<WhatWorked> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  const nothing = { need: null, posts: [], pattern: null };

  const account = await admin
    .from('doctor_instagram')
    .select('insights_status')
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (account.error) handleSupabaseError(account.error, correlationId);
  const connected = account.data as { insights_status: string | null } | null;
  if (!connected) return { state: 'off', ...nothing };
  if (connected.insights_status === 'missing') return { state: 'reconnect', ...nothing };
  if (connected.insights_status !== 'ready') return { state: 'reading', ...nothing };

  const [cards, cardStats, directStats, instagram, plan] = await Promise.all([
    admin
      .from('social_cards')
      .select('id, title, format, topic, scheduled_at, updated_at, instagram_url, instagram_media_id')
      .eq('doctor_id', doctorId)
      .eq('stage', 'posted')
      .is('deleted_at', null),
    admin.from('social_card_stats').select('card_id, views, saves, shares, watch_ms').eq('doctor_id', doctorId),
    admin
      .from('social_instagram_post_stats')
      .select('media_id, views, saves, shares, watch_ms')
      .eq('doctor_id', doctorId),
    readInstagramPosts(doctorId, correlationId, now),
    getPostingPlan(doctorId, correlationId),
  ]);
  if (cards.error) handleSupabaseError(cards.error, correlationId);
  if (cardStats.error) handleSupabaseError(cardStats.error, correlationId);
  if (directStats.error) handleSupabaseError(directStats.error, correlationId);

  const days = (postedAt: string): number => (now.getTime() - Date.parse(postedAt)) / DAY_MS;
  const byCard = new Map(((cardStats.data ?? []) as Row[]).map((row) => [String(row.card_id), numbersOf(row)]));
  const byMedia = new Map(((directStats.data ?? []) as Row[]).map((row) => [String(row.media_id), numbersOf(row)]));

  const posts: MeasuredPost[] = [];
  const onBoard = new Set<string>();
  for (const row of (cards.data ?? []) as Row[]) {
    const numbers = byCard.get(String(row.id));
    const mediaId = typeof row.instagram_media_id === 'string' ? row.instagram_media_id : null;
    if (row.format !== 'post' && row.format !== 'reel') {
      // A card with no format is read as its post on Instagram, which has one.
      if (mediaId && numbers) byMedia.set(mediaId, numbers);
      continue;
    }
    if (mediaId) onBoard.add(mediaId);
    const postedAt = String(row.scheduled_at ?? row.updated_at ?? '');
    const age = days(postedAt);
    if (!numbers || !(age >= 0 && age <= LOOK_BACK_DAYS)) continue;
    posts.push({
      id: String(row.id),
      title: String(row.title ?? ''),
      format: row.format,
      topic: typeof row.topic === 'string' ? row.topic : null,
      postedAt,
      url: typeof row.instagram_url === 'string' ? row.instagram_url : null,
      onBoard: true,
      ...numbers,
    });
  }

  let waiting = 0;
  for (const post of instagram.posts) {
    const age = days(post.postedAt);
    if (onBoard.has(post.id) || !(age >= 0 && age <= LOOK_BACK_DAYS)) continue;
    const numbers = byMedia.get(post.id);
    if (numbers) posts.push(directPost(post, numbers, plan?.topics ?? []));
    else if (age >= SETTLED_DAYS) waiting += 1;
  }

  const result = whatWorked(posts, now);
  if (result.state !== 'early') return result;
  if (instagram.state === 'reconnect') return { state: 'reconnect', ...nothing };
  if (instagram.state === 'unavailable') return { state: 'unavailable', ...nothing };
  return waiting > 0 ? { state: 'reading', ...nothing } : result;
}
