/**
 * Titles for the Ideas column. This is not a chat skill.
 * The route returns titles. It does not create a card.
 */

import { CLINICAL_LINE } from './app-help';
import { NEVER_WRITE, neverClaim } from './never';

export const IDEA_TITLE_SKILL = 'idea-titles';
export const IDEA_TITLE_QUICK_MAX = 5;
export const IDEA_TITLE_COUNT_MAX = 20;
export const IDEA_TITLE_DEFAULT = 5;
export const IDEA_TITLE_LIMIT = 200;
export const IDEA_STEER_LIMIT = 80;
export const IDEA_AVOID_MAX = 40;
export { CLINICAL_LINE };

const CLINICAL =
  /\b(diagnos\w*|dose|dosing|what medicine|which medicine|what drug|which drug|treatment plan)\b/i;

export function ideaSteerIsClinical(steer: string): boolean {
  return CLINICAL.test(steer);
}

const ABOUT_THE_APP =
  /\b(where|how do i|how to|page|button|menu|column|columns|setting|settings)\b/i;
const ASKS_TO_WRITE = /\b(give me|suggest|write|come up with|draft|need|want|add|make)\b/i;
const ABOUT_TITLES = /\b(ideas?|titles?|posts?)\b/i;

/** A request for post titles. A question about where Ideas is stays app help. */
export function questionWantsIdeaTitles(question: string): boolean {
  if (!ABOUT_TITLES.test(question)) return false;
  if (ABOUT_THE_APP.test(question)) return false;
  return ASKS_TO_WRITE.test(question) || /\b\d{1,3}\b/.test(question);
}

const COUNT_WORDS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
};

/** True when the question names a count, as a digit or a word from one to twenty. */
export function ideaTitleCountIsNamed(question: string): boolean {
  if (/\b\d{1,3}\b/.test(question)) return true;
  return /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/i.test(
    question
  );
}

const CONTINUE_EXACT = /^(?:more like these|shorter titles|different ones|in hindi)$/i;
const CONTINUE_MORE =
  /^(?:i need more\b.*|(?:\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)?\s*more\b.*)$/i;

/** A follow-up that keeps the last title list going. */
export function questionContinuesTitles(question: string): boolean {
  const text = question.trim();
  if (CONTINUE_EXACT.test(text)) return true;
  return CONTINUE_MORE.test(text);
}

/** The count named in the question. Unnamed stays at 5. Past 20 is capped. */
export function ideaTitleCountFromQuestion(question: string): { count: number; capped: boolean } {
  const digits = question.match(/\b(\d{1,3})\b/);
  const word = question
    .toLowerCase()
    .match(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/
    );
  const named = digits ? Number(digits[1]) : word ? COUNT_WORDS[word[1]] : IDEA_TITLE_DEFAULT;
  const asked = named ?? IDEA_TITLE_DEFAULT;
  if (!Number.isFinite(asked) || asked < 1) return { count: IDEA_TITLE_DEFAULT, capped: false };
  if (asked > IDEA_TITLE_COUNT_MAX) return { count: IDEA_TITLE_COUNT_MAX, capped: true };
  return { count: asked, capped: false };
}

export function ideaTitleReplyText(titles: readonly string[], capped: boolean): string {
  const lines = titles.map((title, index) => `${index + 1}. ${title}`).join('\n');
  if (!capped) return lines;
  return `Here are ${titles.length} titles. Ask again for the rest.\n${lines}`;
}

export function ideaTitlePrompt(input: {
  count: number;
  steer: string;
  avoid: readonly string[];
  profile: string | null;
  notes?: string | null;
  board?: string | null;
  question?: string;
  earlier?: readonly { role: string; text: string }[];
  shown?: readonly string[];
}): string {
  const avoid = input.avoid.map((title) => title.trim()).filter((title) => title.length > 0);
  const lines = [
    `Write ${input.count} short titles for a doctor's Ideas list.`,
    'Each title is one line a doctor could post about, at most 80 characters.',
    'Use the languages in the profile when they are listed. When the question names a language, use that language instead.',
    'When notes are listed, use them. Do not invent a note.',
    'When a board is listed, skip topics already on it and fill what it is missing.',
    'Do not repeat a title already in Ideas or already shown in this chat.',
    'Do not claim anything the profile says the doctor will not claim.',
    'Do not diagnose, name a medicine, or name a dose.',
    NEVER_WRITE,
    'A blank steer means everyday topics for this specialty and city.',
    `Reply as JSON only: {"titles":["..."]} with exactly ${input.count} titles.`,
  ];
  if (input.profile) {
    lines.push('Profile:', input.profile);
  }
  if (input.notes) {
    lines.push('Notes:', input.notes);
  }
  const board = input.board?.trim() ?? '';
  if (board) lines.push('Board:', board);
  lines.push(
    'Already in Ideas:',
    avoid.length > 0 ? avoid.map((title) => `- ${title}`).join('\n') : '(none)'
  );
  const shown = (input.shown ?? []).map((title) => title.trim()).filter((title) => title.length > 0);
  if (shown.length > 0) {
    lines.push('Already shown in this chat:', shown.map((title) => `- ${title}`).join('\n'));
  }
  const steer = input.steer.trim();
  if (steer) lines.push(`Steer: ${steer}`);
  const earlier = (input.earlier ?? [])
    .map((message) => `${message.role}: ${message.text}`)
    .filter((line) => line.trim().length > 0);
  if (earlier.length > 0) lines.push('Recent chat:', earlier.join('\n'));
  const question = input.question?.trim() ?? '';
  if (question) lines.push(`Question: ${question}`);
  return lines.join('\n');
}

function cleanTitle(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:\d+[.)\]]\s*|[-*•]\s+)/, '')
    .trim();
}

/**
 * The first `count` titles that are new and make no claim on the never list.
 * The list can come back shorter when a title was dropped for its claim. Null
 * when the model came up short, or when nothing is left.
 */
export function readIdeaTitles(
  raw: unknown,
  count: number,
  avoid: readonly string[]
): string[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const list = (raw as { titles?: unknown }).titles;
  if (!Array.isArray(list)) return null;
  const blocked = new Set(
    avoid.map((item) => item.trim().toLowerCase()).filter((item) => item.length > 0)
  );
  const titles: string[] = [];
  let claims = 0;
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const title = cleanTitle(item);
    if (title.length < 1 || title.length > IDEA_TITLE_LIMIT) continue;
    const key = title.toLowerCase();
    if (blocked.has(key)) continue;
    if (titles.some((existing) => existing.toLowerCase() === key)) continue;
    if (neverClaim(title)) {
      claims += 1;
      continue;
    }
    titles.push(title);
    if (titles.length === count) return titles;
  }
  return titles.length > 0 && titles.length + claims >= count ? titles : null;
}
