/**
 * Text on the transcript PDF. pdfkit prints a text in one font, and Helvetica has
 * no Hindi and few symbols: "≤94%" came out as "d94%" and Hindi as random letters.
 *
 * Text that Helvetica can print goes to pdfkit as it is. For the rest the lines
 * are made here, because pdfkit cannot change the font within a line without
 * moving the words up or down.
 */

import type PDFDocument from 'pdfkit';
import { logger } from '../config/logger';
import {
  FONT_FILES,
  fontIsReady,
  hasLetter,
  HINDI_FONT,
} from '../templates/prescription-pdf/fonts/font-files';
import { piecesOf } from '../templates/prescription-pdf/pieces';
import { NOT_IN_HELVETICA, printable } from '../templates/prescription-pdf/printable';

type PdfKitDoc = InstanceType<typeof PDFDocument>;

export interface TextStyle {
  font:   'Helvetica' | 'Helvetica-Bold' | 'Helvetica-Oblique';
  size:   number;
  color:  string;
  align?: 'left' | 'center';
}

/** Letters in one font. Spaces are a run of their own. */
interface Run {
  text:   string;
  family: string;
}

/** Parts of the font size: the top of a line to the foot of its letters, and
 *  what the signs above a Hindi letter need on top of that. */
const HELVETICA_ASCENT = 0.718;
const HINDI_EXTRA = 0.2;

/** The open font, which the types of pdfkit leave out. */
interface WithOpenFont {
  _font: { font: Parameters<typeof fontIsReady>[1] };
}

/** Call once for each document. A transcript must print even without the fonts. */
export function openTranscriptFonts(doc: PdfKitDoc): void {
  for (const family of Object.keys(FONT_FILES)) {
    try {
      const files = FONT_FILES[family]!();
      files.forEach((file) => doc.font(file.src));
      doc.font(files[0]!.src);
      fontIsReady(family, (doc as unknown as WithOpenFont)._font.font);
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : String(error) },
        'Transcript font did not load; Hindi letters or symbols in transcripts will print as "?"',
      );
    }
  }
}

function useFont(doc: PdfKitDoc, family: string, style: TextStyle): void {
  const files = FONT_FILES[family]?.();
  const file =
    files?.find(
      ({ fontWeight, fontStyle }) =>
        (style.font === 'Helvetica-Bold' && fontWeight === 700) ||
        (style.font === 'Helvetica-Oblique' && fontStyle === 'italic'),
    ) ?? files?.[0];
  doc.font(file?.src ?? style.font).fontSize(style.size);
}

/** A row of words and spaces, each made of one or more runs. */
function wordsOf(paragraph: string): Run[][] {
  const words: Run[][] = [];
  let wasSpace = true;
  const add = (text: string, family: string): void => {
    const isSpace = text.startsWith(' ');
    if (isSpace || wasSpace) words.push([]);
    const word = words[words.length - 1]!;
    const last = word[word.length - 1];
    if (last?.family === family) last.text += text;
    else word.push({ text, family });
    wasSpace = isSpace;
  };

  for (const { text, fontFamily } of piecesOf(paragraph)) {
    for (const part of text.match(/ +|[^ ]+/g) ?? []) {
      if (!fontFamily) {
        add(part, 'Helvetica');
        continue;
      }
      for (const letter of part) {
        const family = fontFamily.find((name) =>
          name === 'Helvetica' ? !NOT_IN_HELVETICA.test(letter) : hasLetter(name, letter),
        );
        if (family) add(letter, family);
        else add(NOT_IN_HELVETICA.test(letter) ? '?' : letter, 'Helvetica');
      }
    }
  }
  return words;
}

/** A word that is wider than the page, letter by letter. */
function lettersOf(word: Run[]): Run[][] {
  return word.flatMap(({ text, family }) =>
    (text.match(/\P{M}\p{M}*|\p{M}+/gu) ?? []).map((letter) => [{ text: letter, family }]),
  );
}

function linesOf(doc: PdfKitDoc, text: string, style: TextStyle, width: number): Run[][] {
  const widthOf = (runs: Run[]): number =>
    runs.reduce((sum, run) => {
      useFont(doc, run.family, style);
      return sum + doc.widthOfString(run.text);
    }, 0);

  const lines: Run[][] = [];
  for (const paragraph of text.split('\n')) {
    let line: Run[] = [];
    let used = 0;
    for (const word of wordsOf(paragraph)) {
      const wordWidth = widthOf(word);
      for (const part of wordWidth > width ? lettersOf(word) : [word]) {
        const partWidth = part === word ? wordWidth : widthOf(part);
        if (used > 0 && used + partWidth > width) {
          lines.push(line);
          line = [];
          used = 0;
          if (part[0]!.text.startsWith(' ')) continue;
        }
        for (const run of part) {
          const last = line[line.length - 1];
          if (last?.family === run.family) last.text += run.text;
          else line.push({ ...run });
        }
        used += partWidth;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * Prints below what is already there, or at `top`. With `top` it never starts a
 * new page. Afterwards `doc.y` is below the text.
 */
export function drawText(doc: PdfKitDoc, text: string, style: TextStyle, top?: number): void {
  const typed = printable(text);
  doc.font(style.font).fontSize(style.size).fillColor(style.color);
  if (top === undefined && !NOT_IN_HELVETICA.test(typed)) {
    doc.text(typed, { align: style.align ?? 'left' });
    return;
  }

  const { left, right } = doc.page.margins;
  const width = doc.page.width - left - right;
  const lines = linesOf(doc, typed, style, width);
  const hasHindi = lines.flat().some(({ family }) => family === HINDI_FONT);
  const extra = hasHindi ? HINDI_EXTRA * style.size : 0;
  const lineHeight = doc.font(style.font).currentLineHeight(true) + extra;

  let y = top ?? doc.y;
  for (const line of lines) {
    if (top === undefined && y + lineHeight > doc.page.maxY()) {
      doc.addPage();
      doc.fillColor(style.color);
      y = doc.y;
    }
    const widths = line.map((run) => {
      useFont(doc, run.family, style);
      return doc.widthOfString(run.text);
    });
    const lineWidth = widths.reduce((sum, w) => sum + w, 0);
    let x = left + (style.align === 'center' ? (width - lineWidth) / 2 : 0);
    line.forEach((run, i) => {
      useFont(doc, run.family, style);
      doc.text(run.text, x, y + extra + HELVETICA_ASCENT * style.size, {
        lineBreak: false,
        baseline:  'alphabetic',
      });
      x += widths[i]!;
    });
    y += lineHeight;
  }
  doc.font(style.font).fontSize(style.size);
  doc.x = left;
  doc.y = y;
}
