/**
 * Page breaks between and inside sections. A section that fits on one page is not
 * split: it moves to the next page as a whole. A taller one continues there.
 *
 * Do not use `wrap={false}` for this. The library never splits such a box, and when
 * it is taller than a page the rest of it is not printed.
 *
 * Use: <View>{BEFORE_TITLE}<Text minPresenceAhead={roomAfterTitle(…)}>…</View>
 */

import * as React from 'react';
import { View } from '@react-pdf/renderer';

/** The library moves a title to the next page only if something stands before it. */
export const BEFORE_TITLE = <View />;

/**
 * Room for three lines of the largest text. With less than that, a short text
 * after a title moves to the next page and leaves the title behind.
 */
export const THREE_LINES = 50;

/** About half an A4 page. */
const MANY_LINES = 20;

/** A guess for the widest page. Only the look depends on it, not what is printed. */
export function linesIn(text: string): number {
  return text.split('\n').reduce((lines, line) => lines + Math.ceil((line.length || 1) / 80), 0);
}

/**
 * How much must follow a title on the same page: the whole section, or for a long
 * one only its start, so that it does not leave half a page empty.
 */
export function roomAfterTitle(lines: number): number {
  return lines > MANY_LINES ? THREE_LINES : Infinity;
}
