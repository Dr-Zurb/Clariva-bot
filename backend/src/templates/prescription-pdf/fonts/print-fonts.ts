/**
 * Gives the fonts in `font-files.ts` to the prescription library. `Text.tsx` uses
 * them for the words that need them.
 */

import { Font } from '@react-pdf/renderer';
import { FONT_FILES, fontIsReady } from './font-files';

/** The parts of the library's font object that are used here. */
interface Shape {
  /** The typed letters this shape stands for. */
  codePoints: number[];
}
interface Run {
  glyphs: Shape[];
  positions: unknown[];
}
interface PdfFont {
  getGlyph(id: number, letters?: number[]): Shape;
  glyphForCodePoint(letter: number): Shape;
  hasGlyphForCodePoint(letter: number): boolean;
  layout(text: string, ...options: unknown[]): Run;
}

/** The Hindi font draws ई and ऐ in two pieces, but also has each of them in one. */
const TWO_PIECE_LETTERS = [0x0908, 0x0910];

/**
 * react-pdf 4.5 loses track of which shape belongs to which letter, and then
 * drops letters. Versions from 4.9 (with fontkit 3) have both faults fixed, so
 * this can go when the library is updated.
 *
 * 1. A shape keeps the letters of the word it was first used in, also for later
 *    prescriptions: after "में", "ऐंठन" printed without its last letter.
 * 2. When one letter is drawn in two pieces, a piece is lost at the start of a
 *    line: "ई" printed as a hook only.
 */
function keepLettersTogether(font: PdfFont): void {
  const shapeOf = font.getGlyph.bind(font);
  font.getGlyph = (id, letters = []): Shape => {
    const Glyph = shapeOf(id).constructor as new (
      id: number,
      letters: number[],
      font: PdfFont
    ) => Shape;
    return new Glyph(id, letters, font);
  };

  const layout = font.layout.bind(font);
  font.layout = (text, ...options): Run => {
    const run = layout(text, ...options);
    const { glyphs, positions } = run;
    for (let i = glyphs.length - 1; i > 0; i -= 1) {
      const letter = glyphs[i - 1]!.codePoints[0]!;
      if (glyphs[i]!.codePoints.length === 0 && TWO_PIECE_LETTERS.includes(letter)) {
        glyphs.splice(i - 1, 2, font.glyphForCodePoint(letter));
        positions.splice(i, 1);
      }
    }
    return run;
  };
}

async function load(family: string, onFailure: (error: unknown) => void): Promise<void> {
  try {
    const files = FONT_FILES[family]!();
    Font.register({ family, fonts: files });
    const fonts: PdfFont[] = [];
    for (const { fontStyle, fontWeight } of files) {
      const source = Font.getFont({ fontFamily: family, fontStyle, fontWeight });
      await source.load();
      fonts.push(source.data as unknown as PdfFont);
    }
    fonts.forEach(keepLettersTogether);
    fontIsReady(family, fonts[0]!);
  } catch (error) {
    // A prescription must print even when a font file is missing.
    delete Font.getRegisteredFonts()[family];
    Font.register({
      family,
      fonts: [{ src: 'Helvetica' }, { src: 'Helvetica', fontStyle: 'italic' }],
    });
    onFailure(error);
  }
}

let loading: Promise<unknown> | null = null;

/**
 * Call before rendering a prescription. The files are read only once. If one
 * fails, its letters print as empty boxes and everything else as usual.
 */
export async function loadPrintFonts(onFailure: (error: unknown) => void): Promise<void> {
  loading ??= Promise.all(Object.keys(FONT_FILES).map((family) => load(family, onFailure)));
  await loading;
}
