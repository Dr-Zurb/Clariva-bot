/**
 * One title for each line our rules picked. This is not a chat skill.
 * The caller puts the titles on the board.
 */

import { neverClaim, NEVER_WRITE } from './never';

export const WEEKLY_IDEAS_SKILL = 'weekly-ideas';
const TITLE_MAX = 120;

export function weeklyIdeasPrompt(input: {
  asks: readonly string[];
  avoid: readonly string[];
  audience: string;
  language: string;
  profile: string | null;
}): string {
  const count = input.asks.length;
  return [
    `Write ${count} short titles for a doctor's Instagram ideas, one for each numbered line, in the same order.`,
    'Each title is one thing the doctor could teach in a short post or reel, at most 80 characters.',
    'Make each one specific, such as a common question, a mistake, or a myth. Not a broad heading.',
    'Teach everyday health. Never ask for patients.',
    ...(input.audience ? [`Who it is for: ${input.audience}.`] : []),
    input.language
      ? `Language: ${input.language}. Write Hindi in English letters.`
      : 'Use the languages in the profile when they are listed.',
    'Do not claim anything the profile says the doctor will not claim.',
    'Do not diagnose, name a medicine, or name a dose.',
    NEVER_WRITE,
    'Do not repeat or reword a title already used.',
    `Reply as JSON only: {"titles":["..."]} with exactly ${count} titles.`,
    'Lines:',
    ...input.asks.map((ask, at) => `${at + 1}. ${ask}`),
    ...(input.profile ? ['Profile:', input.profile] : []),
    'Already used:',
    input.avoid.length > 0 ? input.avoid.map((title) => `- ${title}`).join('\n') : '(none)',
  ].join('\n');
}

function plain(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

/**
 * A title for each line, in order. Null where there is none: a repeat, or a
 * claim on the never list. Null altogether when the reply is not a full list.
 */
export function readWeeklyIdeas(raw: unknown, count: number, avoid: readonly string[]): (string | null)[] | null {
  const list = (raw as { titles?: unknown } | null)?.titles;
  if (!Array.isArray(list) || list.length < count) return null;
  const used = new Set(avoid.map(plain));
  return list.slice(0, count).map((item: unknown) => {
    if (typeof item !== 'string') return null;
    const title = item
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(?:\d+[.)\]]\s*|[-*•]\s+)/, '')
      .trim();
    const key = plain(title);
    if (!key || title.length > TITLE_MAX || used.has(key) || neverClaim(title)) return null;
    used.add(key);
    return title;
  });
}
