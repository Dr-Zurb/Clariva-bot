/**
 * Makes typed or pasted text safe to print.
 *
 * When no font has a letter, the library prints a different one or nothing at
 * all: "3-5 days" with a non-breaking hyphen, as AI tools and Word write it, came
 * out as "35 days", and "50 μg" as "50 ¼g". So a letter that cannot be printed
 * becomes one with the same meaning. If there is none it becomes an empty box, so
 * that the reader sees something is missing. Only the print changes, not the chart.
 */

import { canPrint } from './fonts/font-files';

const HELVETICA = '\\n\\x20-\\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';

export const NOT_IN_HELVETICA = new RegExp(`[^${HELVETICA}]`, 'u');
const EVERY_OTHER_LETTER = new RegExp(`[^${HELVETICA}]`, 'gu');

const BOX = '□';

const SAME_MEANING: Array<[typed: string, printed: string]> = [
  // Dashes that only look like "-": hyphen, non-breaking hyphen, figure dash, hyphen bullet.
  ['\u2010\u2011\u2012\u2043', '-'],
  // The Greek letter mu, as the micro sign that Helvetica has.
  ['\u03bc', '\u00b5'],
  ['✓✔☑✅', '√'],
  ['✗✘✕✖☒❌', '×'],
  ['☐', BOX],
  ['⇒➔➜➡⟶', '→'],
  ['⇐⬅⟵', '←'],
  ['⇑⬆', '↑'],
  ['⇓⬇', '↓'],
  ['≦⩽', '≤'],
  ['≧⩾', '≥'],
  ['∼', '~'],
  ['∅⌀', 'Ø'],
  ['★⭐', '*'],
  ['⚠❗', '!'],
  ['‣▸▶➤◆❖', '•'],
  ['℞', 'Rx'],
  // Word's own list bullets, tick and arrow.
  ['\uf0b7\uf0a7\uf0d8', '•'],
  ['\uf0fc', '√'],
  ['\uf0e0', '→'],
];

/** Control characters, joiners, text direction marks, skin tones, the frame of 1️⃣. */
const INVISIBLE = /(?!\s)\p{Cc}|[\p{Default_Ignorable_Code_Point}\p{Emoji_Modifier}\u20e3]/u;

/** Not a stroke through a sign: without it "≯" would print as ">". */
const ACCENT = /(?![\u0334-\u0338\u20d0-\u20ff])\p{M}/gu;

function plainForm(letter: string): string {
  if (INVISIBLE.test(letter) || letter.replace(ACCENT, '') === '') return '';
  if (/\s/.test(letter)) return ' ';

  // Unicode's own plain form: ₂ is 2, ℃ is °C, ṇ is n.
  const plain = letter.normalize('NFKD').replace(ACCENT, '');
  // Not for ① or ㎡, where a new digit could join the number next to it.
  const addsDigit = /\d/.test(plain) && !/[\p{Nd}₀-₉]/u.test(letter);
  const prints = [...plain].every((l) => !NOT_IN_HELVETICA.test(l) || canPrint(l));
  return prints && !addsDigit ? plain : BOX;
}

/** "10⁹" must not print as "109", and in "38⁰C" the zero stands for a degree sign. */
function superscript(typed: string, digit: string, power: string): string {
  if (!NOT_IN_HELVETICA.test(power)) return typed;
  if (power === '⁰') return `${digit}°`;
  const plain = power.normalize('NFKD').replace('\u2212', '-');
  // "CD4⁺" and "3⁺" read the same without a sign in between.
  return digit && /\d/.test(plain) ? `${digit}^${plain}` : `${digit}${plain}`;
}

/** "1⅓" must not print as "11/3". */
function fraction(_typed: string, digit: string, part: string): string {
  const plain = part.normalize('NFKD').replace('⁄', '/');
  return digit ? `${digit} ${plain}` : plain;
}

export function printable(text: string): string {
  return (
    text
      .replace(/\r\n?|[\v\u2028\u2029]/g, '\n')
      // Joiners shape Hindi words. Anywhere else they do nothing.
      .replace(/(?<!\p{Script=Devanagari})[\u200b-\u200d]/gu, '')
      .replace(/\P{Script=Devanagari}\p{M}+/gu, (letters) => letters.normalize('NFC'))
      .replace(/(\d?)([⁰¹²³⁴-⁹⁺⁻]+)/gu, superscript)
      .replace(/(\d?)([⅐-⅚])/gu, fraction)
      .replace(EVERY_OTHER_LETTER, (letter) => {
        const same = SAME_MEANING.find(([typed]) => typed.includes(letter));
        if (same) return same[1];
        return canPrint(letter) ? letter : plainForm(letter);
      })
  );
}
