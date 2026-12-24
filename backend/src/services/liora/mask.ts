/**
 * Halo Sense patient-detail mask.
 * Hides who a person is. Keeps age, sex, the condition, and the doctor's city.
 * Pure and synchronous. Never logs its input, its output, or the name book.
 * The caller must not log `labeled`. Those keys stay in memory for one conversation.
 * Phone numbers and emails are hidden here. The shared helper is not called.
 */

import { INSTRUCTION_WORDS, isAppPhrase, TIME_AND_COUNT_WORDS } from './mask-words';
import { textHasRareCondition } from './rare';

export const MASK_KINDS = ['name', 'phone', 'email', 'address', 'date', 'id', 'handle', 'link', 'rare'] as const;

export type MaskKind = (typeof MASK_KINDS)[number];

export type MaskCounts = Record<MaskKind, number>;

export interface MaskOptions {
  now?: Date;
  /** Kept as written. A smaller place is hidden. */
  doctorCity?: string | null;
  /** The asking doctor's own patient names. Matched wherever they appear. */
  patientNames?: readonly string[];
  /**
   * Names that are also ordinary words, and names under 3 letters.
   * Matched only when capitalized or next to a name cue.
   */
  cueNames?: readonly string[];
  /** Names already labeled in this conversation, in order. First is Patient A. */
  labeled?: readonly string[];
  /** The line before clinical words were shielded. The rare-condition rule reads this. */
  rareSource?: string;
}

export interface MaskResult {
  text: string;
  counts: MaskCounts;
  labeled: string[];
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_RE = Object.keys(MONTH_INDEX)
  .sort((a, b) => b.length - a.length)
  .join('|');

const RELATIONS =
  'mother|father|mom|dad|mummy|papa|sister|brother|wife|husband|son|daughter|grandmother|grandfather|grandma|grandpa|uncle|aunt|parent|parents';

const NAME_STOP = new Set([
  'has',
  'had',
  'have',
  'with',
  'for',
  'the',
  'and',
  'came',
  'come',
  'aayi',
  'aaya',
  'this',
  'that',
  'pain',
  'fever',
  'cough',
  'sugar',
  'thyroid',
  'diabetes',
  'dengue',
  'malaria',
  'anxiety',
  'migraine',
  'asthma',
  'pcos',
  'pregnancy',
  'anemia',
  'anaemia',
  'eczema',
  'psoriasis',
  'arthritis',
  'hypertension',
  'obesity',
  'depression',
  'covid',
  'typhoid',
  'cholesterol',
  'vitamin',
  'patient',
  'today',
  'yesterday',
  'tomorrow',
  'please',
  'bring',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]);

const PLACE_STOP = new Set([
  ...NAME_STOP,
  'her',
  'his',
  'their',
  'mind',
  'bed',
  'general',
  'clinic',
  'hospital',
  'opd',
  'review',
  'time',
  'case',
  'detail',
  'shock',
  'hindi',
  'english',
  'total',
  'all',
  'our',
  'your',
  'area',
  'city',
  'town',
  'home',
  'here',
  'there',
  'kal',
  'about',
  'after',
  'before',
  'again',
  'also',
  'just',
  'only',
  'still',
  'very',
  'more',
  'less',
  'not',
  'than',
  'then',
  'when',
  'what',
  'where',
  'who',
  'how',
  'why',
  'which',
  'into',
  'during',
  'making',
  'ideas',
  'chosen',
  'ready',
  'board',
  'column',
  'columns',
  'card',
  'cards',
  'post',
  'posts',
  'reel',
  'reels',
  'hook',
  'caption',
  'story',
  'stories',
  'carousel',
  'carousels',
  'draft',
  'drafts',
  'social',
  ...TIME_AND_COUNT_WORDS,
  ...INSTRUCTION_WORDS,
  ...Object.keys(MONTH_INDEX),
]);

/**
 * A shielded dose word, such as OD or mg. clinical-keep.ts writes the marker.
 * A shielded clinical word uses a different one, so "Baner 2" and a complaint is not a dose.
 */
const SHIELDED_DOSE = '\\uE002\\d+\\uE001';
const DOSE_UNIT = `(?:mg|mcg|gm?|ml|iu|units?)(?![A-Za-z])|%|${SHIELDED_DOSE}`;
const DOSE_TIMING = `(?:od|bd|bid|tds|tid|qid|hs|qhs|sos|prn|stat)\\b|${SHIELDED_DOSE}`;
const DOSE_AFTER_NUMBER = `${DOSE_TIMING}|(?:once|twice|thrice|daily)\\b|(?:before|after)\\s+(?:food|meals?|breakfast|lunch|dinner)\\b|x\\s*\\d`;

/**
 * True when a dose follows, so the word is a medicine and not a town.
 * Without this "Dolo 650, Zoltrix 10 OD" loses Zoltrix and leaves its dose beside Dolo.
 */
const DOSE_NEXT = new RegExp(
  `^(?:\\s+[A-Z][A-Za-z]+)?\\s+(?:${DOSE_TIMING}|\\d+(?:\\.\\d+)?\\s*(?:${DOSE_UNIT}|${DOSE_AFTER_NUMBER}))`,
  'i'
);

/** `after` is the text right behind the word. */
export function doseFollows(after: string): boolean {
  return DOSE_NEXT.test(after);
}

const CLINICAL_SECOND = new Set([
  'pain',
  'ache',
  'sugar',
  'pressure',
  'loss',
  'fall',
  'rash',
  'fever',
  'cough',
  'cold',
  'infection',
  'disease',
  'syndrome',
  'deficiency',
  'level',
  'test',
  'profile',
  'count',
  'rate',
  'motion',
]);

const TITLES = new Set(['mr', 'mrs', 'ms', 'smt', 'shri', 'dr', 'miss']);

const CLINICAL_FIRST = new Set([
  'fasting',
  'blood',
  'high',
  'low',
  'loose',
  'sore',
  'body',
  'back',
  'neck',
  'skin',
  'hair',
  'weight',
  'chest',
  'knee',
  'ear',
  'dental',
  'severe',
  'mild',
  'chronic',
  'acute',
]);

export function emptyMaskCounts(): MaskCounts {
  return { name: 0, phone: 0, email: 0, address: 0, date: 0, id: 0, handle: 0, link: 0, rare: 0 };
}

export function maskText(text: string, options?: MaskOptions): MaskResult {
  const counts = emptyMaskCounts();
  const source = typeof text === 'string' ? text : '';
  if (!source.trim()) {
    return { text: source, counts, labeled: seedBook(options?.labeled) };
  }

  const now = clock(options?.now);
  const city = norm(options?.doctorCity ?? '');
  const book = seedBook(options?.labeled);
  let out = source;

  out = sub(out, /https?:\/\/[^\s]+/gi, 'link', counts, () => '');
  out = sub(out, /\bwww\.[^\s]+/gi, 'link', counts, () => '');
  out = sub(out, /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gi, 'email', counts, () => '');
  out = sub(out, /(^|[^\w])@([A-Za-z0-9._]{2,})/g, 'handle', counts, (_match, groups) => groups[0] ?? '');

  out = sub(out, /\b(?:pan\s+)?[A-Z]{5}\d{4}[A-Z]\b/gi, 'id', counts, () => '');
  out = sub(out, /\b(?:aadhaar|aadhar)\s+\d{4}\s\d{4}\s\d{4}\b/gi, 'id', counts, () => '');
  out = sub(out, /\b\d{4}\s\d{4}\s\d{4}\b/g, 'id', counts, () => '');
  out = sub(out, /\b\d{12}\b/g, 'id', counts, () => '');
  out = sub(out, /\b(?:abha)\s*[:=]?\s*\d{2}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/gi, 'id', counts, () => '');
  out = sub(out, /\b\d{14}\b/g, 'id', counts, () => '');
  out = sub(
    out,
    /\b(?:uhid|mrn|abha|aadhaar|aadhar|file|visit|opd|reg(?:istration)?)\s*(?:no\.?|number|#|:)?\s*[A-Za-z0-9-]*\d[A-Za-z0-9-]*/gi,
    'id',
    counts,
    () => ''
  );

  out = sub(
    out,
    /(?:(?:call|phone|whatsapp|mobile|mob|wa)\s+)?(?:on\s+)?(?:(?:\+|00)?91[\s.-]?|0)?(?<!\d)[6-9]\d{4}[\s.-]?\d{5}\b/gi,
    'phone',
    counts,
    () => ''
  );

  out = sub(out, /\b(?:pin\s*code|pincode)\s*[:=]?\s*[1-9]\d{5}\b/gi, 'address', counts, () => '');
  out = sub(out, /\b[1-9]\d{5}\b/g, 'address', counts, () => '');

  out = maskDates(out, now, counts);
  out = sub(
    out,
    /\b(?:house|flat|plot|room|shop|h\.?\s*no\.?)\s*(?:no\.?|number)?\s*[0-9][A-Za-z0-9/-]*/gi,
    'address',
    counts,
    () => ''
  );
  out = sub(
    out,
    /\b(?:lane|road|street|marg|nagar|colony|society)\s+[0-9][A-Za-z0-9/-]*/gi,
    'address',
    counts,
    () => ''
  );
  out = sub(out, /\b(?:from|in|at|near)\s+([A-Za-z]{3,})\b/gi, 'address', counts, (_match, groups) => {
    const word = norm(groups[0] ?? '');
    if (!word || word === city || city.split(' ').includes(word) || PLACE_STOP.has(word)) return null;
    return '';
  });
  out = sub(out, /,\s*([A-Z][a-z]{2,})\b/g, 'address', counts, (_match, groups, after) => {
    const word = norm(groups[0] ?? '');
    if (!word || word === city || city.split(' ').includes(word) || PLACE_STOP.has(word)) return null;
    if (doseFollows(after)) return null;
    // The comma stays, so what follows is not read as part of the item before it.
    return ',';
  });

  const listed = [...(options?.patientNames ?? []), ...(options?.labeled ?? [])];
  out = maskListed(out, listed, city, book, counts);
  out = maskNamePatterns(out, city, book, counts);
  out = maskFirstNames(out, book, counts);
  out = maskCueNames(out, options?.cueNames ?? [], city, book, counts);
  if (textHasRareCondition(options?.rareSource ?? source)) {
    counts.rare += 1;
    const cityDisplay = (options?.doctorCity ?? '').trim();
    out = applyRareRule(out, city);
    if (cityDisplay && !textHasCity(out, city) && sourceHasSmallerPlace(source, city)) {
      out = putCity(out, cityDisplay);
    }
  }

  const changed = MASK_KINDS.some((kind) => counts[kind] > 0);
  return { text: changed ? tidy(out) : source, counts, labeled: book };
}

function seedBook(labeled: readonly string[] | undefined): string[] {
  const book: string[] = [];
  for (const name of labeled ?? []) {
    const key = norm(name);
    if (key.length >= 3 && !book.includes(key)) book.push(key);
  }
  return book;
}

function clock(now: Date | undefined): Date {
  if (now && !Number.isNaN(now.getTime())) return now;
  return new Date();
}

function norm(value: string): string {
  return value.toLowerCase().replace(/[.'’]/g, '').replace(/\s+/g, ' ').trim();
}

function label(index: number): string {
  return `Patient ${String.fromCharCode(65 + index)}`;
}

function assign(book: string[], raw: string): string {
  const key = norm(raw);
  const exact = book.indexOf(key);
  if (exact >= 0) return label(exact);
  const first = key.split(' ')[0] ?? '';
  if (key.includes(' ')) {
    const shorter = book.indexOf(first);
    if (shorter >= 0) {
      book[shorter] = key;
      return label(shorter);
    }
  } else if (first.length >= 3) {
    const hits = book
      .map((item, index) => ({ item, index }))
      .filter((entry) => entry.item === first || entry.item.startsWith(`${first} `));
    if (hits.length === 1) return label(hits[0].index);
  }
  book.push(key);
  return label(book.length - 1);
}

function sub(
  input: string,
  pattern: RegExp,
  kind: MaskKind,
  counts: MaskCounts,
  replacer: (match: string, groups: string[], after: string) => string | null
): string {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  return input.replace(re, (...args: unknown[]) => {
    const match = String(args[0]);
    const groups: string[] = [];
    for (let i = 1; i < args.length - 2; i += 1) {
      const value = args[i];
      groups.push(typeof value === 'string' ? value : '');
    }
    const whole = String(args[args.length - 1]);
    const next = replacer(match, groups, whole.slice(Number(args[args.length - 2]) + match.length));
    if (next === null || next === match) return match;
    counts[kind] += 1;
    return next;
  });
}

function maskDates(input: string, now: Date, counts: MaskCounts): string {
  let out = input;
  out = sub(out, /\b(?:on\s+|dated\s+)?(\d{4})-(\d{2})-(\d{2})\b/gi, 'date', counts, (_match, groups) => {
    return calendarPhrase(Number(groups[0]), Number(groups[1]) - 1, Number(groups[2]), now);
  });
  out = sub(
    out,
    /\b(?:on\s+|dated\s+)?(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/gi,
    'date',
    counts,
    (_match, groups) => {
      const year = expandYear(groups[2] ?? '', now);
      return calendarPhrase(year, Number(groups[1]) - 1, Number(groups[0]), now);
    }
  );
  const written = new RegExp(
    `\\b(?:on\\s+|dated\\s+|ko\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+(${MONTH_RE})\\.?(?:\\s+ko)?(?:\\s*,?\\s*(\\d{4}))?`,
    'gi'
  );
  out = sub(out, written, 'date', counts, (_match, groups) => {
    const month = MONTH_INDEX[norm(groups[1] ?? '')];
    if (month === undefined) return null;
    const year = groups[2] ? Number(groups[2]) : inferredYear(now, month, Number(groups[0]));
    return calendarPhrase(year, month, Number(groups[0]), now);
  });
  return out;
}

function expandYear(text: string, now: Date): number {
  if (text.length === 4) return Number(text);
  const short = Number(text);
  if (Number.isNaN(short)) return now.getUTCFullYear();
  return 2000 + short;
}

function inferredYear(now: Date, month: number, day: number): number {
  const year = now.getUTCFullYear();
  const candidate = makeDate(year, month, day);
  if (!candidate) return year;
  if (daysBefore(now, candidate) < -1) return year - 1;
  return year;
}

function calendarPhrase(year: number, month: number, day: number, now: Date): string | null {
  const date = makeDate(year, month, day);
  if (!date) return null;
  const days = daysBefore(now, date);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days > 1 && days <= 90) return `${days} days ago`;
  if (days === -1) return 'tomorrow';
  if (days < 0 && days >= -30) return `in ${-days} days`;
  const name = MONTH_NAMES[date.getUTCMonth()] ?? 'that month';
  if (date.getUTCFullYear() === now.getUTCFullYear()) return `in ${name}`;
  return `in ${name} ${date.getUTCFullYear()}`;
}

function makeDate(year: number, month: number, day: number): Date | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) {
    return null;
  }
  return date;
}

function daysBefore(now: Date, then: Date): number {
  const a = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const b = Date.UTC(then.getUTCFullYear(), then.getUTCMonth(), then.getUTCDate());
  return Math.round((a - b) / 86400000);
}

function maskListed(
  input: string,
  names: readonly string[],
  city: string,
  book: string[],
  counts: MaskCounts
): string {
  const sorted = names
    .map((name) => norm(name))
    .filter((name) => name.length >= 3 && name !== city)
    .sort((a, b) => b.length - a.length);
  let out = input;
  const seen = new Set<string>();
  for (const name of sorted) {
    if (seen.has(name)) continue;
    seen.add(name);
    const parts = name.split(' ').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const re = new RegExp(`\\b${parts.join('\\s+')}\\b`, 'gi');
    out = sub(out, re, 'name', counts, (match) => assign(book, match));
  }
  return out;
}

function usableName(raw: string, city: string): boolean {
  const key = norm(raw);
  if (key.length < 3) return false;
  if (key === city || city.split(' ').includes(key)) return false;
  if (NAME_STOP.has(key) || PLACE_STOP.has(key)) return false;
  const [first, second] = key.split(' ');
  if (first && (CLINICAL_FIRST.has(first) || TITLES.has(first))) return false;
  if (second && CLINICAL_SECOND.has(second)) return false;
  return true;
}

function maskNamePatterns(input: string, city: string, book: string[], counts: MaskCounts): string {
  let out = input;
  const relation = new RegExp(
    `\\b(her|his|their)\\s+(${RELATIONS})\\s+([A-Z][a-z]{2,})\\b`,
    'g'
  );
  out = sub(out, relation, 'name', counts, (_match, groups) => {
    const person = groups[2] ?? '';
    if (!usableName(person, city)) return null;
    return `${groups[0]} ${groups[1]}`;
  });

  const possessive = new RegExp(
    `\\b([A-Z][a-z]+(?:\\s+[A-Z][a-z]+)?)'s\\s+(${RELATIONS})\\b`,
    'g'
  );
  out = sub(out, possessive, 'name', counts, (_match, groups) => {
    const person = groups[0] ?? '';
    if (!usableName(person, city)) return null;
    return `${assign(book, person)}'s ${groups[1]}`;
  });

  out = sub(
    out,
        /\b(?:[Mm]y|[Mm]era|[Mm]eri)\s+[Pp]atient(?:\s+[Nn]amed)?\s+([A-Za-z]{3,}(?:\s+[A-Z][a-z]+)?)\b/g,
    'name',
    counts,
    (_match, groups) => {
      const person = groups[0] ?? '';
      if (!usableName(person, city)) return null;
      return assign(book, person);
    }
  );
  out = sub(
    out,
        /\b(?:[Pp]t|[Pp]atient)\s+[Nn]amed\s+([A-Za-z]{3,}(?:\s+[A-Z][a-z]+)?)\b/g,
    'name',
    counts,
    (_match, groups) => {
      const person = groups[0] ?? '';
      if (!usableName(person, city)) return null;
      return assign(book, person);
    }
  );
  out = sub(out, /\bnaam\s+hai\s+([A-Za-z]{3,})\b/gi, 'name', counts, (_match, groups) => {
    const person = groups[0] ?? '';
    if (!usableName(person, city)) return null;
    return assign(book, person);
  });
  const title = '(?:[Mm]r|[Mm]rs|[Mm]s|[Ss]mt|[Ss]hri|[Dd]r|[Mm]iss)';
  out = sub(
    out,
    new RegExp(`\\b${title}\\.?\\s+([A-Z][a-z]+(?:\\s+[A-Z][a-z]+){0,2})(?:\\s+ji)?\\b`, 'g'),
    'name',
    counts,
    (_match, groups) => {
      const person = groups[0] ?? '';
      if (!usableName(person, city)) return null;
      return assign(book, person);
    }
  );
  out = sub(out, new RegExp(`\\b${title}\\.?\\s+([a-z]{3,})\\b`, 'g'), 'name', counts, (_match, groups) => {
    const person = groups[0] ?? '';
    if (!usableName(person, city)) return null;
    return assign(book, person);
  });
  out = sub(out, /\b([A-Z][a-z]{2,})\s+ji\b/g, 'name', counts, (_match, groups) => {
    const person = groups[0] ?? '';
    if (!usableName(person, city)) return null;
    return assign(book, person);
  });
  out = sub(out, /\bpatient\s+([A-Z][a-z]{2,})\b/g, 'name', counts, (_match, groups) => {
    const person = groups[0] ?? '';
    if (!usableName(person, city)) return null;
    return assign(book, person);
  });
  out = sub(out, /\b([A-Z][a-z]{2,})\s+([A-Z][a-z]{2,})\b/g, 'name', counts, (_match, groups) => {
    const person = `${groups[0] ?? ''} ${groups[1] ?? ''}`;
    if (!usableName(person, city) || isAppPhrase(person)) return null;
    return assign(book, person);
  });
  out = sub(
    out,
    /\b([A-Z][a-z]{2,})\s*,\s*(?=\d{1,3}\s*[FfMm]\b)/g,
    'name',
    counts,
    (_match, groups) => {
      const person = groups[0] ?? '';
      if (!usableName(person, city)) return null;
      return `${assign(book, person)}, `;
    }
  );
  out = sub(
    out,
    /\b([A-Z][a-z]{2,})\s+(has|had|came|aaya|aayi|ko|ka|ki)\b/g,
    'name',
    counts,
    (_match, groups) => {
      const person = groups[0] ?? '';
      if (!usableName(person, city)) return null;
      return `${assign(book, person)} ${groups[1]}`;
    }
  );
  return out;
}

function maskFirstNames(input: string, book: string[], counts: MaskCounts): string {
  const firsts = new Map<string, number>();
  book.forEach((key, index) => {
    const first = key.split(' ')[0] ?? '';
    if (first.length < 3 || NAME_STOP.has(first)) return;
    if (firsts.has(first)) firsts.set(first, -1);
    else firsts.set(first, index);
  });
  let out = input;
  for (const [first, index] of firsts) {
    if (index < 0) continue;
    const re = new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    out = sub(out, re, 'name', counts, () => label(index));
  }
  return out;
}

const RARE_PLACE_KEEP = new Set([
  'their',
  'the',
  'this',
  'that',
  'her',
  'his',
  'its',
  'our',
  'your',
  'some',
  'any',
  'these',
  'those',
  'with',
  'who',
  'whom',
]);

function maskCueNames(
  input: string,
  names: readonly string[],
  city: string,
  book: string[],
  counts: MaskCounts
): string {
  const sorted = names
    .map((name) => norm(name))
    .filter((name) => name.length >= 2 && name !== city && !city.split(' ').includes(name))
    .sort((a, b) => b.length - a.length);
  let out = input;
  const seen = new Set<string>();
  for (const name of sorted) {
    if (seen.has(name)) continue;
    seen.add(name);
    const parts = name.split(' ').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const body = parts.join('\\s+');
    const labelFor = (): string => {
      counts.name += 1;
      return assign(book, name);
    };
    const cue = new RegExp(
      `\\b(?:patient|pt|named|naam\\s+hai|mr|mrs|ms|smt|shri|dr|miss)\\.?\\s+${body}(?:\\s+ji\\b)?`,
      'gi'
    );
    out = out.replace(cue, () => labelFor());
    const titled = name
      .split(' ')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('\\s+');
    out = out.replace(new RegExp(`\\b${titled}(?:\\s+ji\\b)?`, 'g'), () => labelFor());
    out = out.replace(new RegExp(`\\b${body}\\s+ji\\b`, 'gi'), () => labelFor());
  }
  return out;
}

function applyRareRule(text: string, city: string): string {
  let out = text;
  out = out.replace(/\b[Aa]\s+(\d{1,3})\s*-?\s*years?\s*-?\s*old\b/g, (_match, age: string) =>
    rareAgePhrase(Number(age), true)
  );
  out = out.replace(/\b(\d{1,3})\s*-?\s*years?\s*-?\s*old\b/gi, (_match, age: string) =>
    rareAgePhrase(Number(age), false)
  );
  out = out.replace(/\b(\d{1,3})\s*([FfMm])\b/g, (_match, age: string, sex: string) => {
    return `${rareAgeBand(Number(age))} ${sex.toUpperCase()}`;
  });
  out = out.replace(/\b(?:in|from|at|near)\s+([A-Za-z]{3,})\b/gi, (match, word: string) => {
    const key = norm(word);
    if (RARE_PLACE_KEEP.has(key) || PLACE_STOP.has(key)) return match;
    if (city && (key === city || city.split(' ').includes(key))) return match;
    return '';
  });
  return out;
}

function textHasCity(text: string, city: string): boolean {
  if (!city) return false;
  const body = city
    .split(' ')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s+');
  return new RegExp(`\\b${body}\\b`, 'i').test(text);
}

function sourceHasSmallerPlace(source: string, city: string): boolean {
  const patterns = [/\b(?:from|in|at|near)\s+([A-Za-z]{3,})\b/gi, /,\s*([A-Z][a-z]{2,})\b/g];
  for (const pattern of patterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(source))) {
      const word = norm(match[1] ?? '');
      if (!word || word === city || city.split(' ').includes(word) || PLACE_STOP.has(word)) continue;
      return true;
    }
  }
  return false;
}

function putCity(text: string, cityDisplay: string): string {
  const withAt = text.search(/\bwith\b/i);
  if (withAt >= 0) return `${text.slice(0, withAt)}in ${cityDisplay} ${text.slice(withAt)}`;
  return `${text} in ${cityDisplay}`;
}

function rareAgePhrase(age: number, sentenceStart: boolean): string {
  if (!Number.isFinite(age) || age < 0 || age > 120) return sentenceStart ? 'Someone' : 'someone';
  if (age < 10) return sentenceStart ? 'A young child' : 'a young child';
  if (age < 20) return sentenceStart ? 'A teenager' : 'a teenager';
  const decade = Math.floor(age / 10) * 10;
  return sentenceStart ? `Someone in their ${decade}s` : `someone in their ${decade}s`;
}

function rareAgeBand(age: number): string {
  if (!Number.isFinite(age) || age < 0 || age > 120) return 'someone';
  if (age < 10) return 'under 10';
  if (age < 20) return 'teens';
  return `${Math.floor(age / 10) * 10}s`;
}

function tidy(text: string): string {
  let out = text.replace(/[ \t]+/g, ' ');
  out = out.replace(/\s+([,.;!?])/g, '$1');
  out = out.replace(/(?:,\s*){2,}/g, ', ');
  out = out.replace(/\s+(?:at|from|on|near|call|phone|whatsapp|wa|email)\s*(?=[,.]|$)/gi, '');
  out = out.replace(/^(?:at|from|on|near)\s+/i, '');
  out = out.replace(/\s{2,}/g, ' ');
  out = out.replace(/^[,;\s]+/, '');
  out = out.replace(/[,;\s]+$/, '');
  return out.trim();
}
