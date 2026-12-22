/** My notes: the pages a doctor writes for themselves (migrations 307 and 308). */

export const NOTE_LINE_KINDS = ['heading', 'tick', 'list', 'number', 'plain', 'picture'] as const;
export type NoteLineKind = (typeof NOTE_LINE_KINDS)[number];

export const NOTE_MARK_KINDS = [
  'bold',
  'italic',
  'underline',
  'strike',
  'highlight',
  'link',
] as const;

/** How part of a line looks, from one letter up to another, counted as JavaScript does. */
export interface NoteMark {
  kind: (typeof NOTE_MARK_KINDS)[number];
  from: number;
  to: number;
  /** Where a link goes. Only on a link, and always there. */
  href?: string;
}

export interface NoteLine {
  /** Made by the screen that wrote the line, so two screens can be put together. */
  id: string;
  kind: NoteLineKind;
  text: string;
  done: boolean;
  /** How far in the line sits, 1 to 4. Left out at the edge. */
  indent?: number;
  marks?: NoteMark[];
  /** Only on a picture line, and always there. The size is in pixels. */
  picture?: { id: string; width: number; height: number };
}

/** A daily page has a day, YYYY-MM-DD. A page the doctor named has a title, which can be ''. */
export interface NotePageSummary {
  id: string;
  day: string | null;
  title: string | null;
}

export interface NotePage extends NotePageSummary {
  lines: NoteLine[];
  /** Goes up on every save. A save must name the version it started from. */
  version: number;
}

/** The screen makes the id, so asking twice for the same page makes it once. */
export type NewNotePage = Pick<NotePage, 'id' | 'lines'> & { title: string };

export interface NotePageChange {
  version: number;
  title?: string;
  lines?: NoteLine[];
}
