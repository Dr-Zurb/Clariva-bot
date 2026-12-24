/**
 * Which posts did better than this doctor's own usual, and by how much.
 * No network, no database, no AI. Watch time, saves and shares count before
 * views. Bookings are never a reason. When there is too little to go on, it
 * says so instead of guessing.
 */

import type { MeasuredPost, WhatWorked, WorkedFormat, WorkedPost } from '../types/social-next-ideas';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Instagram's numbers are running totals, so a younger post is not compared. */
export const SETTLED_DAYS = 7;
/** Other posts of the same format needed for a usual. */
export const OTHERS_NEEDED = 6;
const SHOWN_MAX = 3;

type Measure = {
  read: (post: MeasuredPost) => number | null;
  /** Clearly better: this many times the usual, and at least this much more. */
  times: number;
  more: number;
  /** Counts before views. */
  first: boolean;
  say: (value: number, usual: number, format: WorkedFormat) => string;
};

const PLURAL: Record<WorkedFormat, string> = { post: 'posts', reel: 'reels' };

function amount(value: number): string {
  return Math.round(value).toLocaleString('en-IN');
}

function seconds(ms: number): string {
  const value = Math.round(ms / 1000);
  return `${value} ${value === 1 ? 'second' : 'seconds'}`;
}

const MEASURES: readonly Measure[] = [
  {
    read: (post) => (post.format === 'reel' ? post.watchMs : null),
    times: 1.25,
    more: 1000,
    first: true,
    say: (value, usual, format) =>
      `People watched ${seconds(value)} on average. Your ${PLURAL[format]} usually get ${amount(usual / 1000)}.`,
  },
  {
    read: (post) => post.kept,
    times: 1.5,
    more: 3,
    first: true,
    say: (value, usual, format) =>
      `Saved or shared ${amount(value)} times. Your ${PLURAL[format]} usually get ${amount(usual)}.`,
  },
  {
    read: (post) => post.views,
    times: 1.5,
    more: 50,
    first: false,
    say: (value, usual, format) => `Seen ${amount(value)} times. Your ${PLURAL[format]} usually get ${amount(usual)}.`,
  },
];

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

type Judged = { post: MeasuredPost; facts: string[]; first: number; times: number };

function judge(post: MeasuredPost, others: readonly MeasuredPost[]): Judged {
  const judged: Judged = { post, facts: [], first: 0, times: 0 };
  for (const measure of MEASURES) {
    const value = measure.read(post);
    const known = others.map(measure.read).filter((other): other is number => other !== null);
    if (value === null || known.length < OTHERS_NEEDED) continue;
    const usual = median(known);
    if (value < usual * measure.times || value - usual < measure.more) continue;
    judged.facts.push(measure.say(value, usual, post.format));
    if (measure.first) judged.first += 1;
    judged.times = Math.max(judged.times, value / Math.max(usual, 1));
  }
  return judged;
}

/** The same topic on two or more of the best posts. */
function sharedTopic(posts: readonly WorkedPost[]): string | null {
  if (posts.length < 2) return null;
  const counts = new Map<string, { topic: string; count: number }>();
  for (const post of posts) {
    const topic = post.topic?.trim();
    if (!topic) continue;
    const key = topic.toLowerCase();
    const known = counts.get(key);
    if (known) known.count += 1;
    else counts.set(key, { topic, count: 1 });
  }
  const top = [...counts.values()].find((entry) => entry.count >= 2);
  if (!top) return null;
  if (top.count < posts.length) return `${top.count} of these ${posts.length} are about ${top.topic}.`;
  return `${posts.length === 2 ? 'Both are' : 'They are all'} about ${top.topic}.`;
}

export function whatWorked(posts: readonly MeasuredPost[], now: Date): Omit<WhatWorked, 'state'> & {
  state: 'early' | 'steady' | 'ready';
} {
  const settled = posts.filter(
    (post) => now.getTime() - Date.parse(post.postedAt) >= SETTLED_DAYS * DAY_MS && post.views !== null
  );
  const byFormat = (['reel', 'post'] as const).map((format) => settled.filter((post) => post.format === format));
  const enough = byFormat.filter((group) => group.length > OTHERS_NEEDED);
  if (enough.length === 0) {
    const [reels, photos] = byFormat as [MeasuredPost[], MeasuredPost[]];
    const format: WorkedFormat = photos.length > reels.length ? 'post' : 'reel';
    const have = Math.max(reels.length, photos.length);
    return { state: 'early', need: { count: OTHERS_NEEDED + 1 - have, format }, posts: [], pattern: null };
  }

  const best = enough
    .flatMap((group) => group.map((post) => judge(post, group.filter((other) => other.id !== post.id))))
    .filter((judged) => judged.facts.length > 0)
    .sort(
      (a, b) =>
        b.first - a.first || b.times - a.times || Date.parse(b.post.postedAt) - Date.parse(a.post.postedAt)
    )
    .slice(0, SHOWN_MAX)
    .map(
      ({ post, facts }): WorkedPost => ({
        id: post.id,
        title: post.title,
        format: post.format,
        topic: post.topic,
        postedAt: post.postedAt,
        url: post.url,
        onBoard: post.onBoard,
        facts,
      })
    );
  return { state: best.length > 0 ? 'ready' : 'steady', need: null, posts: best, pattern: sharedTopic(best) };
}
