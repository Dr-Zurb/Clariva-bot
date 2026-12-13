/** Cuts text into pieces that are each printed in one kind of font. */

import { HINDI_FONT, SYMBOL_FONT } from './fonts/font-files';
import { NOT_IN_HELVETICA } from './printable';

/** A letter comes from the first font that has it. */
export const FONTS = {
  hindi: [HINDI_FONT, 'Helvetica', SYMBOL_FONT],
  symbols: [SYMBOL_FONT, HINDI_FONT],
};

/** Letters that only the Hindi font has. */
export const HINDI = /[\p{Script_Extensions=Devanagari}₹]/u;

/**
 * A Hindi word with its punctuation. English letters stay in the page font. The
 * first part skips to the start of a word, so a long row of dashes is read once.
 */
const HINDI_WORD =
  /(?<![^\s\p{Script=Latin}])([^\s\p{Script=Latin}]*[\p{Script_Extensions=Devanagari}₹][^\s\p{Script=Latin}]*)/u;

/** The library sees a word as everything up to the next ordinary space. */
const SYMBOL_WORD = new RegExp(`(?<![^ \\n])([^ \\n]*${NOT_IN_HELVETICA.source}[^ \\n]*)`, 'u');

export interface Piece {
  text: string;
  /** Not set where the page font will do. */
  fontFamily?: string[];
}

export function piecesOf(text: string): Piece[] {
  return text
    .split(HINDI_WORD)
    .flatMap((part): Piece[] => {
      if (HINDI.test(part)) return [{ text: part, fontFamily: FONTS.hindi }];
      return part
        .split(SYMBOL_WORD)
        .map((piece) =>
          NOT_IN_HELVETICA.test(piece)
            ? { text: piece, fontFamily: FONTS.symbols }
            : { text: piece }
        );
    })
    .filter((piece) => piece.text !== '');
}
