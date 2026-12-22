/** My notes: the rules for a page's lines, whatever is showing them. */

import type { NoteLine, NoteLineKind, NoteMark } from "@/types/own-note";

/** The server's limits. */
const TEXT_MAX = 5000;
const LINES_MAX = 500;
export const INDENT_MAX = 4;

export const newLine = (kind: NoteLineKind, text = ""): NoteLine => ({
  id: crypto.randomUUID(),
  kind,
  text,
  done: false,
});

/** The kind of the line that follows this one. */
export function nextKind(kind: NoteLineKind): NoteLineKind {
  if (kind === "heading") return "tick";
  return kind === "picture" ? "plain" : kind;
}

const isBlank = (line: NoteLine): boolean => !line.picture && line.text.trim() === "";

/** `count` lines from `index` on, swapped for others. */
const swap = (lines: NoteLine[], index: number, count: number, ...others: NoteLine[]) => [
  ...lines.slice(0, index),
  ...others,
  ...lines.slice(index + count),
];

/** Adds a blank line to write on, unless the page already ends with one. */
export function withLineToWriteOn(lines: NoteLine[], firstKind: NoteLineKind): NoteLine[] {
  const last = lines.at(-1);
  if (last && isBlank(last)) return lines;
  return [...lines, newLine(last ? nextKind(last.kind) : firstKind)];
}

/** Gives a blank last line the kind that follows from the line above it. */
export function continueLastLine(lines: NoteLine[]): NoteLine[] {
  const last = lines.at(-1);
  const above = lines.at(-2);
  if (!last || !above || !isBlank(last)) return lines;
  return swap(lines, lines.length - 1, 1, { ...last, kind: nextKind(above.kind) });
}

/** Blank lines at the end are only there to write on, so they are not saved. */
export function linesToSave(lines: NoteLine[]): NoteLine[] {
  return lines.slice(0, lines.findLastIndex((line) => !isBlank(line)) + 1);
}

const sameMarks = (a: NoteMark[], b: NoteMark[]): boolean =>
  a.length === b.length &&
  a.every((mark, i) => {
    const other = b[i]!;
    return (
      mark.kind === other.kind &&
      mark.from === other.from &&
      mark.to === other.to &&
      mark.href === other.href
    );
  });

export const sameLine = (a: NoteLine, b: NoteLine): boolean =>
  a.id === b.id &&
  a.kind === b.kind &&
  a.text === b.text &&
  a.done === b.done &&
  (a.indent ?? 0) === (b.indent ?? 0) &&
  a.picture?.id === b.picture?.id &&
  sameMarks(a.marks ?? [], b.marks ?? []);

export const sameLines = (a: NoteLine[], b: NoteLine[]): boolean =>
  a.length === b.length && a.every((line, i) => sameLine(line, b[i]!));

/** Why a page cannot be saved as it is, in words for the doctor. */
export function limitProblem(lines: NoteLine[]): string | null {
  if (lines.some(({ text }) => text.length > TEXT_MAX)) {
    return "One line is too long to save. Split it into two.";
  }
  return lines.length > LINES_MAX ? "This page is full. Move some lines to a new page." : null;
}

/**
 * Puts two screens' changes to one page together. `base` is what both started
 * from. A line changed here wins over the same line changed there, and a line
 * written on either screen is never lost. Blank lines at the end of this screen
 * stay at the end.
 */
export function mergeLines(base: NoteLine[], here: NoteLine[], theirs: NoteLine[]): NoteLine[] {
  const mine = linesToSave(here);
  const before = new Map(base.map((line) => [line.id, line]));
  const own = new Map(mine.map((line) => [line.id, line]));
  const changed = (line: NoteLine): boolean => {
    const old = before.get(line.id);
    return !old || !sameLine(old, line);
  };

  const merged = theirs.flatMap((line) => {
    const kept = own.get(line.id);
    if (kept) return [changed(kept) ? kept : line];
    // Not here: written there, or deleted here. A deleted line stays if they changed it.
    return changed(line) ? [line] : [];
  });
  const there = new Set(merged.map(({ id }) => id));
  mine.forEach((line, i) => {
    if (there.has(line.id) || !changed(line)) return;
    const above = merged.findIndex(({ id }) => id === mine[i - 1]?.id);
    const at = above === -1 && base.length === 0 ? merged.length : above + 1;
    merged.splice(at, 0, line);
  });
  const all = new Set(merged.map(({ id }) => id));
  return [...merged, ...here.slice(mine.length).filter(({ id }) => !all.has(id))];
}
