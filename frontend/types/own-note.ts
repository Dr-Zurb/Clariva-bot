/** My notes. Matches CONTRACTS.md "My notes". */

export type NoteLineKind = "heading" | "tick" | "list" | "number" | "plain" | "picture";

/** How part of a line looks, from one letter up to another. */
export interface NoteMark {
  kind: "bold" | "italic" | "underline" | "strike" | "highlight" | "link";
  from: number;
  to: number;
  /** Where a link goes. Only on a link, and always there. */
  href?: string;
}

/** The file has this id. The size is in pixels. */
export interface NotePicture {
  id: string;
  width: number;
  height: number;
}

export interface NoteLine {
  id: string;
  kind: NoteLineKind;
  text: string;
  done: boolean;
  /** How far in the line sits, 1 to 4. Left out at the edge. */
  indent?: number;
  marks?: NoteMark[];
  /** Only on a picture line, and always there. */
  picture?: NotePicture;
}

/** A daily page has a day, YYYY-MM-DD. A page the doctor named has a title, which can be "". */
export interface NotePageSummary {
  id: string;
  day: string | null;
  title: string | null;
}

export interface NotePage extends NotePageSummary {
  lines: NoteLine[];
  /** Goes up on every save. A save names the version it started from. */
  version: number;
}

/** The id is made here, so a page asked for twice is made once. */
export type NewNotePage = Pick<NotePage, "id" | "lines"> & { title: string };

export interface NotePageChange {
  version: number;
  title?: string;
  lines?: NoteLine[];
}
