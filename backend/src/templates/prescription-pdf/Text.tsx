/**
 * Text on the printed prescription. Text that Helvetica can print goes to the
 * library as it is. Hindi and symbols are in other fonts, and need help with:
 *
 * - Line ends. The library may break a line wherever the font or the alphabet
 *   changes, and adds a dash there: "β-hCG" printed as "β--" with hCG on the next
 *   line. So the font changes only between words, and no dashes are added. A Hindi
 *   word also takes its punctuation from the Hindi font, and breaks only where a
 *   dash, slash, comma or plus was typed.
 * - Titles. Extra space between the letters cuts the line Hindi letters hang from.
 *   A capital µ looks like M, so "µg" would read "MG": Greek keeps its small letters.
 * - Large text. The page has one line height for every size, and these fonts
 *   would touch the next line.
 */

import * as React from 'react';
import { Text as PdfText, type TextProps } from '@react-pdf/renderer';
import { FONTS, HINDI, piecesOf } from './pieces';
import { NOT_IN_HELVETICA, printable } from './printable';
import { styles } from './styles';

const AFTER_TYPED_BREAK = /(?<=[\p{L}\p{M})][-–—/,;+।])(?=[\p{L}(])/u;

/** An empty part lets the line break there without a dash being added. */
function breakHindi(word: string, breakEnglish: (word: string) => string[]): string[] {
  if (!HINDI.test(word)) return breakEnglish(word);
  return word.split(AFTER_TYPED_BREAK).flatMap((part, i) => (i === 0 ? [part] : ['', part]));
}

const LINE_ENDS = {
  hyphenationCallback: breakHindi as TextProps['hyphenationCallback'],
  /**
   * The library's value for "do not break a word with a dash". It still does so
   * when a word is wider than its column. Missing from the library's types.
   */
  hyphenationPenalty: 10000,
};

const inCapitals = (text: string): string =>
  text.replace(/[^\p{Script=Greek}\u00b5]+/gu, (letters) => letters.toUpperCase());

export const Text: React.FC<React.PropsWithChildren<TextProps>> = (props) => {
  const children = React.Children.toArray(props.children);
  const ownStyle = [props.style ?? []].flat();
  const { fontFamily, fontSize, textTransform } = Object.assign({}, ...ownStyle) as {
    fontFamily?: string;
    fontSize?: number;
    textTransform?: string;
  };
  const isTitle = textTransform === 'uppercase';

  const texts = children.map((child) => (typeof child === 'string' ? child : ''));
  if (!texts.some((text) => NOT_IN_HELVETICA.test(isTitle ? text.toUpperCase() : text))) {
    return <PdfText {...props} />;
  }

  const pieces = texts.map((text) => piecesOf(printable(isTitle ? inCapitals(text) : text)));
  const hasHindi = pieces.flat().some((piece) => piece.fontFamily === FONTS.hindi);
  const hasOtherFont = pieces.flat().some((piece) => piece.fontFamily);
  const isLarge = fontSize !== undefined && fontSize > styles.page.fontSize;
  const fontWeight = fontFamily === 'Helvetica-Bold' ? 'bold' : 'normal';
  return (
    <PdfText
      {...props}
      {...(hasOtherFont ? LINE_ENDS : {})}
      style={[
        ...ownStyle,
        { textTransform: 'none' },
        hasHindi ? { letterSpacing: 0 } : {},
        hasOtherFont && isLarge ? { lineHeight: styles.page.lineHeight } : {},
      ]}
    >
      {children.map((child, n) =>
        typeof child !== 'string'
          ? child
          : pieces[n]!.map((piece, i) =>
              piece.fontFamily ? (
                <PdfText key={`${n}-${i}`} style={{ fontFamily: piece.fontFamily, fontWeight }}>
                  {piece.text}
                </PdfText>
              ) : (
                piece.text
              )
            )
      )}
    </PdfText>
  );
};
