import * as React from 'react';

jest.mock('@react-pdf/renderer', () => ({
  StyleSheet: { create: (s: unknown) => s },
  Text: () => null,
}));
jest.mock('../../../src/templates/prescription-pdf/fonts/font-files', () => ({
  HINDI_FONT: 'Hindi',
  SYMBOL_FONT: 'Symbols',
  canPrint: (letter: string) => /[\p{Script=Devanagari}।₹≤≥→β□]/u.test(letter),
}));

import { styles } from '../../../src/templates/prescription-pdf/styles';
import { Text } from '../../../src/templates/prescription-pdf/Text';

type Shown = React.ReactElement<{
  children: React.ReactNode;
  style: Array<Record<string, unknown>>;
  hyphenationPenalty?: number;
  hyphenationCallback?: (word: string, english: (word: string) => string[]) => string[];
}>;

const show = (props: Record<string, unknown>): Shown => Text(props) as Shown;

const styleOf = (shown: Shown): Record<string, unknown> => Object.assign({}, ...shown.props.style);

const childrenOf = (shown: Shown): React.ReactNode[] =>
  React.Children.toArray(shown.props.children);

/** The text as printed, with [Hindi] and <symbols> in their own fonts. */
function pieces(shown: Shown): string {
  return childrenOf(shown)
    .map((child) => {
      if (typeof child === 'string') return child;
      const { style, children } = (child as React.ReactElement<Record<string, unknown>>).props;
      const [font] = (style as { fontFamily: string[] }).fontFamily;
      return font === 'Hindi' ? `[${children as string}]` : `<${children as string}>`;
    })
    .join('');
}

describe('Text on the printed prescription', () => {
  it('hands text that Helvetica can print to the library exactly as it came', () => {
    const props = {
      children: ['Reg. No.: ', 'TEST-1'],
      style: { fontSize: 14, letterSpacing: 0.5 },
    };
    expect(show(props).props).toEqual(props);
    expect(show({ children: 'Fever × 3 days – 100.4 °F, 50 \u00b5g' }).props).toEqual({
      children: 'Fever × 3 days – 100.4 °F, 50 \u00b5g',
    });
  });

  it.each([
    ['बुखार, खाँसी (3 दिन)।', '[बुखार,] [खाँसी] (3 [दिन)।]'],
    ['Tab. Paracetamol बुखार होने पर', 'Tab. Paracetamol [बुखार] [होने] [पर]'],
    ['BP/शुगर रोज़', 'BP[/शुगर] [रोज़]'],
    ['Fee ₹500 only', 'Fee [₹500] only'],
    ['सुबह-शाम\nखाने के बाद', '[सुबह-शाम]\n[खाने] [के] [बाद]'],
    ['Temp ≥101 °F (β-hCG)', 'Temp <≥101> °F <(β-hCG)>'],
    ['≤94% → तुरंत आएँ', '<≤94%> <→> [तुरंत] [आएँ]'],
  ])('changes the font only between words: %s', (typed, printed) => {
    expect(pieces(show({ children: typed }))).toBe(printed);
  });

  it('prints look-alikes in the normal font, with the usual line breaks', () => {
    const shown = show({ children: 'SpO₂ 98%, for 3\u20115 days' });
    expect(childrenOf(shown)).toEqual(['SpO2 98%, for 3-5 days']);
    expect(shown.props.hyphenationPenalty).toBeUndefined();
  });

  it('drops the extra space between letters in a Hindi title', () => {
    const style = [styles.sectionLabel, { color: '#1D4ED8', fontSize: 9 }];
    expect(styleOf(show({ children: 'परहेज़', style })).letterSpacing).toBe(0);
    expect(styleOf(show({ children: 'परहेज़', style })).color).toBe('#1D4ED8');
    expect(styleOf(show({ children: 'SpO₂ ≤94%', style })).letterSpacing).toBe(0.5);
  });

  it('keeps \u00b5 small in a title, because a capital one reads as M', () => {
    const shown = show({ children: 'Dose (\u00b5g), β-blocker', style: styles.sectionLabel });
    expect(pieces(shown)).toBe('DOSE (\u00b5G), <β-BLOCKER>');
    expect(styleOf(shown).textTransform).toBe('none');
  });

  it('prints a symbol in bold when the text around it is bold', () => {
    const weight = (fontFamily: string): unknown => {
      const [piece] = childrenOf(show({ children: '≤94%', style: { fontFamily } }));
      return (piece as React.ReactElement<{ style: { fontWeight: string } }>).props.style
        .fontWeight;
    };
    expect(weight('Helvetica-Bold')).toBe('bold');
    expect(weight('Helvetica')).toBe('normal');
  });

  it('gives other fonts more height only when the text is larger than the page text', () => {
    const height = (children: string, fontSize: number): unknown =>
      styleOf(show({ children, style: { fontSize } })).lineHeight;
    expect(height('टेस्ट क्लिनिक', 14)).toBe(styles.page.lineHeight);
    expect(height('β Clinic', 14)).toBe(styles.page.lineHeight);
    expect(height('टेस्ट क्लिनिक', 10)).toBeUndefined();
    expect(height('SpO₂', 14)).toBeUndefined();
  });

  it('lets a Hindi word break only where a dash, slash, comma or plus was typed', () => {
    const breakWord = show({ children: 'दर्द' }).props.hyphenationCallback!;
    const english = (word: string): string[] => [word.slice(0, 2), word.slice(2)];
    expect(breakWord('सुबह-दोपहर-शाम', english)).toEqual(['सुबह-', '', 'दोपहर-', '', 'शाम']);
    expect(breakWord('बुखार,खाँसी', english)).toEqual(['बुखार,', '', 'खाँसी']);
    expect(breakWord('(सीबीसी,', english)).toEqual(['(सीबीसी,']);
    expect(breakWord('डॉ.शर्मा', english)).toEqual(['डॉ.शर्मा']);
    expect(breakWord('fever', english)).toEqual(['fe', 'ver']);
  });
});
