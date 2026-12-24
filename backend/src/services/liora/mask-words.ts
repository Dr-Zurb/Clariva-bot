/**
 * Ordinary words the AxoAid mask must not read as a town or a person.
 * Data only. A word goes here when it cannot be a patient's name or a place.
 */

import { LIORA_PAGES } from './pages';

/** "pain from three days", "cough in winter", "worse at night". None of these is a town. */
export const TIME_AND_COUNT_WORDS = [
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'first', 'second', 'third', 'last', 'past', 'few', 'several', 'some', 'many', 'each', 'every',
  'minutes', 'hour', 'hours', 'day', 'days', 'week', 'weeks', 'month', 'months', 'year', 'years',
  'morning', 'mornings', 'afternoon', 'noon', 'evening', 'evenings', 'night', 'nights', 'midnight',
  'daytime', 'bedtime', 'winter', 'winters', 'summer', 'summers', 'monsoon', 'childhood', 'birth',
  'once', 'times', 'least', 'most', 'start', 'beginning', 'end', 'between',
  'school', 'office', 'work', 'din', 'raat', 'subah', 'shaam',
] as const;

/** "Fever, Avoid oily food" must not lose "Avoid". A name after one of these is still hidden. */
export const INSTRUCTION_WORDS = [
  'start', 'stop', 'continue', 'give', 'add', 'take', 'repeat', 'apply', 'avoid', 'advise', 'advised',
  'advice', 'drink', 'plenty', 'eat', 'review', 'refer', 'referred', 'change', 'remove', 'increase',
  'decrease', 'reduce', 'follow', 'call', 'check', 'send', 'plan', 'warm', 'cold', 'since',
] as const;

/** Names of screens, products, and the plain words typed in front of them. */
const APP_EXTRA = [
  'open', 'close', 'add', 'change', 'edit', 'delete', 'remove', 'show', 'find', 'use', 'set', 'see',
  'how', 'what', 'where', 'when', 'why', 'which', 'can', 'does', 'the', 'my', 'your', 'new', 'and',
  'page', 'screen', 'button', 'menu', 'tab', 'board', 'column', 'plan', 'mode', 'login', 'password',
  'clinic', 'creator', 'fee', 'fees', 'price', 'prices', 'slot', 'slots', 'queue', 'token', 'invoice',
  'invoices', 'exam', 'cards', 'template', 'templates', 'help', 'support', 'account',
  'google', 'calendar', 'maps', 'drive', 'meet', 'pay', 'play', 'store', 'app', 'apple', 'chrome',
  'safari', 'android', 'iphone', 'windows', 'microsoft', 'excel', 'word', 'instagram', 'facebook',
  'youtube', 'whatsapp', 'business', 'meta', 'razorpay', 'paytm', 'halo', 'aid', 'sense', 'axolem',
] as const;

const APP_WORDS: ReadonlySet<string> = new Set([
  ...LIORA_PAGES.flatMap((page) =>
    page.name
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((word) => word.length >= 2)
  ),
  ...INSTRUCTION_WORDS,
  ...APP_EXTRA,
]);

/** "Booking Rules" and "Drink Plenty" are not people. Every word must be known, so "Riya Booking" stays hidden. */
export function isAppPhrase(phrase: string): boolean {
  const words = phrase.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every((word) => APP_WORDS.has(word));
}
