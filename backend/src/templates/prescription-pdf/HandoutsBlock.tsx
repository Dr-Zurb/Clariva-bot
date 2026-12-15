/**
 * The guides given at this visit, with a QR code that opens them.
 *
 * It sits at the bottom left of the last page. The sections above stay together,
 * and the bottom right stays free for the doctor's signature and stamp.
 *
 * The same place carries the link as text. A patient reading the PDF on a phone
 * cannot scan their own screen, so they tap it.
 *
 * Nothing prints when no library guide was given.
 */

import * as React from 'react';
import { Link, Path, Svg, View } from '@react-pdf/renderer';
import { letterheadTypePt, type LetterheadTextSize } from '../../types/letterhead';
import type { HandoutPrint } from '../../types/handout';
import { qrMatrix } from '../../utils/qr-matrix';
import { COLORS, styles } from './styles';
import { Text } from './Text';

/** About 21 mm. A phone reads it at arm's length from an ordinary printer. */
const QR_SIZE = 60;
/** Light squares a reader needs around the code. */
const QUIET = 4;
const TITLE_MAX = 45;
/** The rest are on the page the code opens. */
const TITLES_SHOWN = 3;

/** Counts whole letters, so a Hindi letter keeps its vowel sign. */
function shortTitle(title: string): string {
  const letters = title.match(/\P{M}\p{M}*/gu) ?? [];
  if (letters.length <= TITLE_MAX) return title;
  return `${letters
    .slice(0, TITLE_MAX - 1)
    .join('')
    .trimEnd()}…`;
}

function titleLine(titles: readonly string[]): string {
  const more = titles.length - TITLES_SHOWN;
  const shown = titles.slice(0, TITLES_SHOWN).map(shortTitle).join(' · ');
  return more > 0 ? `${shown} and ${more} more` : shown;
}

const QrCode: React.FC<{ text: string }> = ({ text }) => {
  const rows = qrMatrix(text);
  const side = rows.length + QUIET * 2;
  const dark = rows
    .flatMap((row, y) =>
      row.map((isDark, x) => (isDark ? `M${x + QUIET} ${y + QUIET}h1v1h-1z` : ''))
    )
    .join('');
  return (
    <Svg
      viewBox={`0 0 ${side} ${side}`}
      // Lines the dark squares up with the text above.
      style={{ width: QR_SIZE, height: QR_SIZE, marginLeft: (-QUIET / side) * QR_SIZE }}
    >
      {/* White under the code, for a letterhead with a background picture. */}
      <Path d={`M0 0h${side}v${side}h-${side}z`} fill="#FFFFFF" />
      <Path d={dark} fill="#000000" />
    </Svg>
  );
};

interface HandoutsBlockProps {
  handouts: HandoutPrint | null | undefined;
  accentColor?: string | null;
  textSize?: LetterheadTextSize;
}

/**
 * `wrap={false}` keeps the code and its words on one page. It is safe here, and
 * only here: three short titles are far less than a page.
 */
export const HandoutsBlock: React.FC<HandoutsBlockProps> = ({
  handouts,
  accentColor,
  textSize,
}) => {
  if (!handouts || handouts.titles.length === 0) return null;
  const labelSize = letterheadTypePt('bodyLabel', textSize);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 'auto',
        // Leaves the right side of the page to the signature and the stamp.
        width: '66%',
      }}
      wrap={false}
    >
      <QrCode text={handouts.url} />
      <View style={{ flex: 1, marginLeft: 8 }}>
        <Text
          style={[
            styles.sectionLabel,
            { fontSize: labelSize, ...(accentColor ? { color: accentColor } : {}) },
          ]}
        >
          Scan for your guides
        </Text>
        <Text style={[styles.sectionBody, { fontSize: 9 }]}>{titleLine(handouts.titles)}</Text>
        <Link
          src={handouts.url}
          style={{ fontSize: 8, color: COLORS.muted, textDecoration: 'underline', marginTop: 2 }}
        >
          {handouts.url.replace(/^https:\/\//, '')}
        </Link>
      </View>
    </View>
  );
};
