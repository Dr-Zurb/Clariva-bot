/**
 * A posting plan for the doctor's Instagram page. This is not a chat skill.
 * The route returns a suggestion. Nothing is saved until the doctor uses it.
 */

import {
  PLAN_AUDIENCE_MAX,
  PLAN_LANGUAGE_MAX,
  PLAN_POSTS_MAX,
  PLAN_SERIES_MAX,
  PLAN_TOPICS_MAX,
  PLAN_TOPIC_MAX,
  type PostingPlanFields,
} from '../../../types/social-check-up';
import { NEVER_WRITE, neverClaim } from './never';

export const POSTING_PLAN_SKILL = 'posting-plan';
const PACE_DEFAULT = 2;

export function postingPlanPrompt(input: { profile: string | null; month: string }): string {
  return [
    "Suggest a posting plan for a doctor's Instagram page.",
    'The page teaches everyday health and makes the doctor known. It never asks for patients.',
    'Use the specialty, the city, and the languages in the profile. Without a specialty, keep to general health.',
    `topics: exactly ${PLAN_TOPICS_MAX} everyday things people ask about in this specialty, each one to three words. One of them fits the month.`,
    'audience: who the posts speak to, in a few words, such as Parents of young children.',
    'language: from the profile, such as Hindi and English. English when none is listed.',
    'postsPerWeek: 2 or 3. A pace the doctor can keep.',
    'series: one idea that repeats every week, in a few words, such as One skin myth a week.',
    'Plain words. No hashtags and no emoji.',
    'Do not suggest anything the profile says the doctor will not claim.',
    'Do not diagnose, name a medicine, or name a dose.',
    NEVER_WRITE,
    'Reply as JSON only: {"topics":["..."],"audience":"...","language":"...","postsPerWeek":2,"series":"..."}.',
    `Month: ${input.month}`,
    ...(input.profile ? ['Profile:', input.profile] : []),
  ].join('\n');
}

function line(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/g, ' ').trim().replace(/[.]+$/, '');
  return text.length > max || neverClaim(text) ? '' : text;
}

/** Null when there is no topic to work with. Any other line may come back blank. */
export function readPostingPlan(raw: unknown): PostingPlanFields | null {
  if (!raw || typeof raw !== 'object') return null;
  const reply = raw as Record<string, unknown>;
  const topics: string[] = [];
  for (const item of Array.isArray(reply.topics) ? reply.topics : []) {
    const topic = line(item, PLAN_TOPIC_MAX);
    if (!topic || topics.some((known) => known.toLowerCase() === topic.toLowerCase())) continue;
    topics.push(topic);
    if (topics.length === PLAN_TOPICS_MAX) break;
  }
  if (topics.length === 0) return null;
  const pace = Number(reply.postsPerWeek);
  return {
    topics,
    audience: line(reply.audience, PLAN_AUDIENCE_MAX),
    language: line(reply.language, PLAN_LANGUAGE_MAX),
    postsPerWeek: Number.isInteger(pace) && pace >= 1 && pace <= PLAN_POSTS_MAX ? pace : PACE_DEFAULT,
    series: line(reply.series, PLAN_SERIES_MAX),
  };
}
