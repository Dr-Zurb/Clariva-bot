/**
 * Fonts for the letters that Helvetica, the page font, does not have: Hindi, and
 * symbols such as ≤ → μ. Prescriptions and consultation transcripts use them for
 * the words that need them, so a page without such letters does not change.
 *
 * Both may be embedded in documents. Noto Sans Devanagari is under the SIL Open
 * Font License, `OFL.txt` next to it. Liberation Sans has the shapes and widths
 * of Helvetica and comes with pdfjs-dist.
 */

import { dirname, join } from 'path';

export const HINDI_FONT = 'Noto Sans Devanagari';
export const SYMBOL_FONT = 'Liberation Sans';

export interface FontFile {
  src: string;
  fontStyle?: 'normal' | 'italic';
  fontWeight?: number;
}

/** The normal one first. Throws when a package is missing. */
export const FONT_FILES: Record<string, () => FontFile[]> = {
  /** Only one file, so Hindi is never bold or slanted. */
  [HINDI_FONT]: () => {
    const src = join(__dirname, 'NotoSansDevanagari-Regular.ttf');
    return [{ src }, { src, fontStyle: 'italic' }];
  },
  [SYMBOL_FONT]: () => {
    const folder = join(dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts');
    return [
      { src: join(folder, 'LiberationSans-Regular.ttf') },
      { src: join(folder, 'LiberationSans-Bold.ttf'), fontWeight: 700 },
      { src: join(folder, 'LiberationSans-Italic.ttf'), fontStyle: 'italic' },
    ];
  },
};

interface OpenFont {
  hasGlyphForCodePoint(letter: number): boolean;
}

const open = new Map<string, OpenFont>();

/** Call when a font has been read and can be used. Until then it has no letters. */
export function fontIsReady(family: string, font: OpenFont): void {
  open.set(family, font);
}

/**
 * Never true for a letter that takes two places in a string, such as an emoji:
 * the prescription library looks for each half.
 */
export function hasLetter(family: string, letter: string): boolean {
  return letter.length === 1 && !!open.get(family)?.hasGlyphForCodePoint(letter.charCodeAt(0));
}

/** True when one of the fonts above has the letter. */
export function canPrint(letter: string): boolean {
  return [...open.keys()].some((family) => hasLetter(family, letter));
}
