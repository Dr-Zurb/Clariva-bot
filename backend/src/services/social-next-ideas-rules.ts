/**
 * What this week's ideas should be about, and why. Rules only: AxoAid writes a
 * title for each line and is never told the reason, so a reason is never
 * something the AI made up, and no number from Instagram reaches it.
 */

import type { PostingPlan } from '../types/social-check-up';
import { IDEA_REASON_MAX, IDEAS_WAITING_MAX, type WhatWorked, type WorkedFormat } from '../types/social-next-ideas';
import { saysTopic } from './social-check-up-rules';

const DAY_MS = 24 * 60 * 60 * 1000;
const QUIET_DAYS = 14;
const TITLE_IN_REASON = 60;
/** Sorts a topic with no post before every other. */
const NEVER = 100000;

export interface IdeaSlot {
  /** What the title should be about, in the doctor's own words. */
  ask: string;
  topic: string | null;
  format: WorkedFormat | null;
  reason: string;
}

export interface PostedTitle {
  /** The card's title, or the caption of a post put up straight from Instagram. Not saved. */
  title: string;
  topic: string | null;
  postedAt: string;
}

/** One more than the doctor posts, so there is something to choose from. */
export function ideasPerWeek(postsPerWeek: number): number {
  return Math.min(postsPerWeek + 1, IDEAS_WAITING_MAX);
}

function shortened(text: string, max: number): string {
  const letters = [...text.trim()];
  return letters.length <= max ? letters.join('') : `${letters.slice(0, max - 3).join('').trimEnd()}...`;
}

function sameTopic(a: string | null, b: string): boolean {
  return a !== null && a.trim().toLowerCase() === b.trim().toLowerCase();
}

function daysSince(topic: string, posted: readonly PostedTitle[], now: Date): number | null {
  const times = posted
    .filter((post) => sameTopic(post.topic, topic) || saysTopic(post.title, topic))
    .map((post) => Date.parse(post.postedAt))
    .filter(Number.isFinite);
  return times.length === 0 ? null : Math.max(0, Math.floor((now.getTime() - Math.max(...times)) / DAY_MS));
}

function topicReason(topic: string, days: number | null, sawInstagram: boolean): string {
  const planned = `${topic} is one of the topics in your plan.`;
  // Without the Instagram posts we only know the board, so nothing is said about the rest.
  if (days === null) return sawInstagram ? `None of your recent posts are about ${topic}.` : planned;
  if (days < QUIET_DAYS) return planned;
  const weeks = Math.floor(days / 7);
  return `Your last post about ${topic}${sawInstagram ? '' : ' from the board'} was ${weeks} weeks ago.`;
}

export function pickIdeaSlots(input: {
  plan: PostingPlan;
  worked: WhatWorked;
  posted: readonly PostedTitle[];
  /** Whether `posted` holds the posts on Instagram too, with their captions. */
  sawInstagram: boolean;
  month: string;
  count: number;
  now: Date;
}): IdeaSlot[] {
  const { plan, worked, posted, sawInstagram, month, count, now } = input;
  const slots: IdeaSlot[] = [];

  const best = worked.posts.find((post) => post.topic?.trim());
  if (best) {
    const topic = best.topic!.trim();
    slots.push({
      ask: `About ${topic}`,
      topic,
      format: best.format,
      // The reason is saved on the card, and words from Instagram are not saved.
      reason: best.onBoard
        ? `“${shortened(best.title, TITLE_IN_REASON)}” did better than usual. This is more on ${topic}.`
        : `One of your ${best.format === 'reel' ? 'reels' : 'posts'} on ${topic} did better than usual. This is more on it.`,
    });
  }

  const planned = plan.topics
    .map((topic) => ({ topic, days: daysSince(topic, posted, now) }))
    .sort((a, b) => (b.days ?? NEVER) - (a.days ?? NEVER))
    .filter(({ topic }) => !slots.some((slot) => sameTopic(slot.topic, topic)))
    .map(
      ({ topic, days }): IdeaSlot => ({
        ask: `About ${topic}`,
        topic,
        format: null,
        reason: topicReason(topic, days, sawInstagram),
      })
    );
  const [quietest, ...others] = planned;
  if (quietest) slots.push(quietest);
  if (plan.series) {
    slots.push({
      ask: `The next part of the weekly series: ${plan.series}`,
      topic: null,
      format: null,
      reason: `The next part of your series, “${plan.series}”.`,
    });
  }
  slots.push(...others);
  slots.push({
    ask: `An everyday health topic people think about in ${month}, for this specialty`,
    topic: null,
    format: null,
    reason: `Picked for ${month}.`,
  });

  // A short plan with a fast pace goes round its topics again.
  for (let at = 0; slots.length < count; at += 1) {
    const topic = plan.topics[at % plan.topics.length]!;
    slots.push({
      ask: `About ${topic}, from a different side`,
      topic,
      format: null,
      reason: `${topic} is one of the topics in your plan.`,
    });
  }
  return slots.slice(0, count).map((slot) => ({ ...slot, reason: shortened(slot.reason, IDEA_REASON_MAX) }));
}

/** The Monday of this week, and of the next, as YYYY-MM-DD. `day` is the doctor's own date. */
export function weekOf(day: string): { start: string; next: string } {
  const at = Date.parse(`${day}T00:00:00Z`);
  const sinceMonday = (new Date(at).getUTCDay() + 6) % 7;
  const start = at - sinceMonday * DAY_MS;
  const ymd = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
  return { start: ymd(start), next: ymd(start + 7 * DAY_MS) };
}
