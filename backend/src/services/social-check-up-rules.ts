/**
 * The rules behind the Instagram check-up. No network, no database, no AI.
 * Each line says only what these words and dates show, so a fix is never
 * something we guessed. What cannot be checked is 'unknown', not 'todo'.
 */

import type {
  CheckUpFix,
  CheckUpLine,
  CheckUpLink,
  InstagramAccount,
  InstagramPost,
  LinkState,
  PostingPlan,
} from '../types/social-check-up';
import { stripDoctorPrefix } from '../utils/doctor-name';
import { claimWordsIn } from './liora/skills/never';
import { nameWithQualification, type RegistrationFacts } from './social-registration-line-service';

/** Instagram's limit for a bio. */
export const BIO_MAX = 150;
const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_DAYS = 7;
const PACE_DAYS = 28;
const LAST_POSTS = 12;
const ENOUGH_POSTS = 6;
const FIXES_MAX = 3;
const POST_LINKS_MAX = 3;

const VERIFY: CheckUpLink = { label: 'Get verified', href: '/dashboard/get-verified' };
const PRACTICE_INFO: CheckUpLink = {
  label: 'Practice info',
  href: '/dashboard/settings/practice-setup/practice-info',
};

const DEGREE =
  /^(?:mbbs|bds|bams|bhms|bums|bsms|bpt|mpt|md|ms|mds|mch|dm|dnb|drnb|diploma|dgo|dch|dvd|ddvl|dlo|do|dmrd|dorth|da|dpm|frcs|frcp|mrcp|mrcs|mrcog|frcog|frcr|fellow|fellowship|facs|phd)$/;

/** Lower-case words, with M.D. read as md. */
function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\b(?:\p{L}\.){2,}/gu, (short) => `${short.replace(/\./g, '')} `)
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

/** Hindi and other scripts, where an English name or topic would not be found. */
function hasOtherScript(text: string): boolean {
  return /(?!\p{Script=Latin})\p{L}/u.test(text);
}

function listed(items: readonly string[], joint: 'and' | 'or' = 'and'): string {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} ${joint} ${items[items.length - 1]}`;
}

function quoted(words: readonly string[]): string {
  return listed(words.map((word) => `“${word}”`));
}

function counted(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function saysName(text: string, name: string): boolean {
  const said = new Set(wordsOf(text));
  const parts = wordsOf(stripDoctorPrefix(name));
  const ends = [parts[0], parts[parts.length - 1]].filter((part): part is string => Boolean(part));
  // R.K. Sharma may write R K Sharma, so initials are not needed.
  const full = ends.filter((part) => part.length > 2);
  const wanted = full.length > 0 ? full : ends;
  return wanted.length > 0 && wanted.every((part) => said.has(part));
}

export function saysQualification(text: string, qualification: string): boolean {
  const said = new Set(wordsOf(text));
  const typed = wordsOf(qualification);
  const degrees = typed.filter((word) => DEGREE.test(word));
  return (degrees.length > 0 ? degrees : typed).some((word) => said.has(word));
}

/** The number on its own, not as part of a phone number. */
export function saysNumber(text: string, number: string): boolean {
  const marks = [...number.toLowerCase()].filter((mark) => /[a-z0-9]/.test(mark));
  if (marks.length === 0) return false;
  return new RegExp(`(?:^|[^a-z0-9])${marks.join('[\\s./-]*')}(?:$|[^a-z0-9])`, 'i').test(text);
}

export function saysTopic(text: string, topic: string): boolean {
  const said = wordsOf(text);
  const wanted = wordsOf(topic).filter((word) => word.length > 2);
  return wanted.length > 0 && wanted.every((word) => said.some((other) => other.startsWith(word)));
}

/** Lower case for the middle of a sentence. PCOS and IVF stay as they are. */
function inSentence(topic: string): string {
  return /^\p{Lu}\p{Ll}/u.test(topic) ? topic.charAt(0).toLowerCase() + topic.slice(1) : topic;
}

function subjectLines(plan: PostingPlan | null): string[] {
  if (!plan) return [''];
  const say = (count: number): string =>
    listed(plan.topics.slice(0, count).map((topic, at) => (at === 0 ? topic : inSentence(topic))));
  const all = say(plan.topics.length);
  const language = plan.language ? [`${all}, explained simply in ${plan.language}`] : [];
  return [...language, `${all}, explained simply`, all, say(2), say(1)];
}

/**
 * A bio to copy: name and qualification, what the doctor talks about, and the
 * registration. Shortened until it fits, and null when it cannot.
 */
export function composeBio(facts: RegistrationFacts, plan: PostingPlan | null): string | null {
  if (facts.status !== 'verified') return null;
  const who = nameWithQualification(facts);
  const number = `Reg. No. ${facts.number}`;
  const numbers = facts.council ? [`${number}, ${facts.council}`, number] : [number];
  const subjects = subjectLines(plan);
  const tries = [
    ...numbers.flatMap((last) => subjects.map((middle) => [who, middle, last])),
    ...numbers.map((last) => [who, last]),
  ].map((lines) => lines.filter(Boolean).join('\n'));
  return tries.find((bio) => [...bio].length <= BIO_MAX) ?? null;
}

type Checked = Omit<CheckUpLine, 'label'>;

const LABELS: Record<CheckUpLine['id'], string> = {
  name: 'Your name and qualification are in your bio',
  registration: 'Your registration number is in your bio',
  subject: 'Your bio says what you talk about',
  bio_claims: 'Your bio makes no claim the medical council forbids',
  link: 'There is a link, and it opens',
  recent: 'You posted in the last 7 days',
  pace: 'You kept to your plan for 4 weeks',
  reels: 'At least half of your last posts are reels',
  caption_claims: 'Your captions make no claim the medical council forbids',
};

const CANNOT_READ = 'Instagram does not let us read this.';

function unknown(id: CheckUpLine['id'], note: string): Checked {
  return { id, state: 'unknown', note };
}

type BioCheck = { lines: Checked[]; add: string[]; remove: string[] };

function checkBio(account: InstagramAccount, facts: RegistrationFacts, plan: PostingPlan | null): BioCheck {
  const add: string[] = [];
  if (account.bio === null) {
    const ids = ['name', 'registration', 'subject', 'bio_claims'] as const;
    return { lines: ids.map((id) => unknown(id, CANNOT_READ)), add, remove: [] };
  }
  const text = `${account.name}\n${account.bio}`;
  const otherScript = hasOtherScript(text);
  const lines: Checked[] = [];

  if (facts.status !== 'verified') {
    const waiting = facts.status === 'in_review';
    const note = waiting ? 'We are still checking your registration.' : 'Get verified first.';
    lines.push(unknown('name', note));
    lines.push(waiting ? unknown('registration', note) : { id: 'registration', state: 'todo', note });
  } else {
    const named = saysName(text, facts.name);
    const qualified = Boolean(facts.qualification) && saysQualification(text, facts.qualification);
    if (named && qualified) {
      lines.push({ id: 'name', state: 'done', note: null });
    } else if (otherScript && !(named && !facts.qualification)) {
      lines.push(unknown('name', 'Your bio is not all in English letters, so we could not check this.'));
    } else {
      if (!named) add.push('your name');
      if (!qualified && facts.qualification) add.push('your qualification');
      lines.push({
        id: 'name',
        state: 'todo',
        note: !facts.qualification
          ? 'Your qualification is not in Practice info yet.'
          : named
            ? 'Your qualification is missing.'
            : qualified
              ? 'Your name is missing.'
              : 'Both are missing.',
      });
    }
    const numbered = saysNumber(text, facts.number);
    if (!numbered) add.push('your registration number');
    lines.push({ id: 'registration', state: numbered ? 'done' : 'todo', note: null });
  }

  if (!plan) {
    lines.push(unknown('subject', 'Make your plan first.'));
  } else if (plan.topics.some((topic) => saysTopic(text, topic))) {
    lines.push({ id: 'subject', state: 'done', note: null });
  } else if (otherScript) {
    lines.push(unknown('subject', 'Your bio is not all in English letters, so we could not check this.'));
  } else {
    add.push('what you talk about');
    lines.push({ id: 'subject', state: 'todo', note: `It does not mention ${listed(plan.topics.map(inSentence), 'or')}.` });
  }

  const remove = claimWordsIn(text);
  lines.push({
    id: 'bio_claims',
    state: remove.length > 0 ? 'todo' : 'done',
    note: remove.length > 0 ? `It says ${quoted(remove)}.` : null,
  });
  return { lines, add, remove };
}

function checkLink(account: InstagramAccount, link: LinkState | null): Checked {
  if (account.website === null) return unknown('link', CANNOT_READ);
  if (!account.website) return { id: 'link', state: 'todo', note: 'There is no link.' };
  if (link === 'opens') return { id: 'link', state: 'done', note: null };
  if (link === 'broken') return { id: 'link', state: 'todo', note: 'Your link does not open.' };
  return unknown('link', 'We could not open your link to check it.');
}

function within(posts: readonly InstagramPost[], days: number, now: Date): InstagramPost[] {
  return posts.filter((post) => now.getTime() - Date.parse(post.postedAt) <= days * DAY_MS);
}

function checkRecent(posts: readonly InstagramPost[], now: Date): Checked {
  const newest = posts[0];
  if (!newest) return { id: 'recent', state: 'todo', note: 'You have not posted yet.' };
  const days = Math.max(0, Math.floor((now.getTime() - Date.parse(newest.postedAt)) / DAY_MS));
  if (days < RECENT_DAYS) return { id: 'recent', state: 'done', note: null };
  return { id: 'recent', state: 'todo', note: `Your last post was ${counted(days, 'day', 'days')} ago.` };
}

function checkPace(posts: readonly InstagramPost[], plan: PostingPlan | null, now: Date): Checked {
  if (!plan) return unknown('pace', 'Make your plan first.');
  if (now.getTime() - Date.parse(plan.paceSince) < PACE_DAYS * DAY_MS) {
    return unknown('pace', 'Too early to tell. We look at this once your plan is 4 weeks old.');
  }
  const planned = plan.postsPerWeek * (PACE_DAYS / 7);
  const made = within(posts, PACE_DAYS, now).length;
  if (made >= planned) return { id: 'pace', state: 'done', note: null };
  return { id: 'pace', state: 'todo', note: `You planned ${planned} posts in 4 weeks and made ${made}.` };
}

function checkReels(posts: readonly InstagramPost[]): Checked {
  if (posts.length < ENOUGH_POSTS) {
    return unknown('reels', `Too early to tell. We look at this once you have ${ENOUGH_POSTS} posts.`);
  }
  const last = posts.slice(0, LAST_POSTS);
  const reels = last.filter((post) => post.isReel).length;
  if (reels * 2 >= last.length) return { id: 'reels', state: 'done', note: null };
  const share = reels === 0 ? 'None' : `Only ${reels}`;
  return { id: 'reels', state: 'todo', note: `${share} of your last ${last.length} posts ${reels === 1 ? 'is a reel' : 'are reels'}.` };
}

function checkCaptions(posts: readonly InstagramPost[]): { line: Checked; fix: CheckUpFix | null } {
  const written = posts.slice(0, LAST_POSTS).filter((post) => post.caption !== null);
  if (written.length === 0) {
    const note = posts.length === 0 ? 'You have not posted yet.' : CANNOT_READ;
    return { line: unknown('caption_claims', note), fix: null };
  }
  const words: string[] = [];
  const flagged = written.filter((post) => {
    const found = claimWordsIn(post.caption ?? '');
    for (const word of found) {
      if (!words.some((known) => known.toLowerCase() === word.toLowerCase())) words.push(word);
    }
    return found.length > 0;
  });
  if (flagged.length === 0) return { line: { id: 'caption_claims', state: 'done', note: null }, fix: null };
  const note = `${counted(flagged.length, 'caption uses', 'captions use')} ${quoted(words)}.`;
  return {
    line: { id: 'caption_claims', state: 'todo', note },
    fix: {
      id: 'captions',
      title: `Look again at ${counted(flagged.length, 'caption', 'captions')}`,
      detail: `${flagged.length === 1 ? 'It uses' : 'They use'} ${quoted(words)}. The medical council does not allow promises, praise from patients, or discounts.`,
      bio: null,
      links: flagged
        .filter((post) => post.permalink)
        .slice(0, POST_LINKS_MAX)
        .map((post, at) => ({
          label: flagged.length === 1 ? 'Open the post' : `Open post ${at + 1}`,
          href: post.permalink as string,
        })),
    },
  };
}

function bioFix(check: BioCheck, bio: string | null): CheckUpFix | null {
  const parts = [
    check.add.length > 0 ? `Add ${listed(check.add)}.` : '',
    check.remove.length > 0 ? `Take out ${quoted(check.remove)}.` : '',
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return { id: 'bio', title: 'Change your bio', detail: parts.join(' '), bio, links: [] };
}

function simpleFix(id: string, title: string, detail: string, links: CheckUpLink[] = []): CheckUpFix {
  return { id, title, detail, bio: null, links };
}

/** A line's note without its full stop, for use as a title. */
function titleFrom(line: Checked | undefined): string {
  return (line?.note ?? '').replace(/\.$/, '');
}

export function checkUp(input: {
  account: InstagramAccount;
  facts: RegistrationFacts;
  plan: PostingPlan | null;
  link: LinkState | null;
  now: Date;
}): { lines: CheckUpLine[]; fixes: CheckUpFix[]; done: number; total: number } {
  const { account, facts, plan, now } = input;
  const bio = checkBio(account, facts, plan);
  const captions = checkCaptions(account.posts);
  const link = checkLink(account, input.link);
  const recent = checkRecent(account.posts, now);
  const pace = checkPace(account.posts, plan, now);
  const reels = checkReels(account.posts);
  const checked = [...bio.lines, link, recent, pace, reels, captions.line];

  const steady = 'A steady pace is easier to keep than a burst.';
  const fixes: (CheckUpFix | null)[] = [
    bioFix(bio, composeBio(facts, plan)),
    captions.fix,
    facts.status === 'not_verified' && account.bio !== null
      ? simpleFix(
          'verify',
          'Get verified',
          'Then we can check your name and registration number, and add them to your captions.',
          [VERIFY]
        )
      : null,
    facts.status === 'verified' && !facts.qualification
      ? simpleFix('qualification', 'Add your qualification', 'Your posts and your bio should show it.', [PRACTICE_INFO])
      : null,
    recent.state === 'todo'
      ? simpleFix(
          'recent',
          titleFrom(recent),
          plan
            ? `Your plan is ${counted(plan.postsPerWeek, 'post', 'posts')} a week. ${steady}`
            : `Start with 2 posts a week. ${steady}`
        )
      : pace.state === 'todo'
        ? simpleFix('pace', titleFrom(pace), 'If that is too many, make the plan smaller and keep to it.')
        : null,
    reels.state === 'todo'
      ? simpleFix('reels', titleFrom(reels), 'Make at least every second post a reel.')
      : null,
    link.state === 'todo'
      ? simpleFix(
          'link',
          account.website ? 'The link on your page does not open' : 'Your page has no link',
          account.website
            ? 'Change it in Instagram, under Edit profile.'
            : 'Add one in Instagram, under Edit profile, such as your clinic’s website.'
        )
      : null,
  ];

  const lines = checked.map((line) => ({ ...line, label: LABELS[line.id] }));
  return {
    lines,
    fixes: fixes.filter((fix): fix is CheckUpFix => fix !== null).slice(0, FIXES_MAX),
    done: lines.filter((line) => line.state === 'done').length,
    total: lines.filter((line) => line.state !== 'unknown').length,
  };
}
