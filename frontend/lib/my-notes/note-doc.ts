/** My notes: a page's lines as the editor's document, and back. */

import type { JSONContent } from "@tiptap/core";
import type { Node as DocNode } from "@tiptap/pm/model";
import type { NoteLine, NoteLineKind, NoteMark, NotePicture } from "@/types/own-note";

/** The order marks are listed in, so the same page always gives the same lines. */
const MARK_ORDER: ReadonlyArray<NoteMark["kind"]> = [
  "bold",
  "italic",
  "underline",
  "strike",
  "highlight",
  "link",
];

/** What the editor keeps about a line of text. */
export interface LineAttrs {
  id: string | null;
  kind: Exclude<NoteLineKind, "picture">;
  done: boolean;
  indent: number;
}

/** The text cut wherever a style starts or ends. */
function contentOf({ text, marks = [] }: NoteLine): JSONContent[] {
  const cuts = new Set([0, text.length]);
  marks.forEach(({ from, to }) => cuts.add(from).add(Math.min(to, text.length)));
  const edges = Array.from(cuts).sort((a, b) => a - b);
  return edges.slice(1).map((to, i) => {
    const from = edges[i]!;
    return {
      type: "text",
      text: text.slice(from, to),
      marks: marks
        .filter((mark) => mark.from <= from && mark.to >= to)
        .map(({ kind, href }) => ({ type: kind, ...(href ? { attrs: { href } } : {}) })),
    };
  });
}

export function nodeOf(line: NoteLine): JSONContent {
  const { id, kind, done, indent = 0, picture } = line;
  if (picture) return { type: "picture", attrs: { id, picture } };
  return { type: "line", attrs: { id, kind, done, indent }, content: contentOf(line) };
}

export const docOf = (lines: NoteLine[]): JSONContent => ({
  type: "doc",
  content: lines.length > 0 ? lines.map(nodeOf) : [{ type: "line" }],
});

function marksOf(node: DocNode): NoteMark[] {
  const marks: NoteMark[] = [];
  node.forEach((piece, from) => {
    const to = from + piece.nodeSize;
    for (const { type, attrs } of piece.marks) {
      const kind = type.name as NoteMark["kind"];
      const href = kind === "link" ? (attrs.href as string) : undefined;
      const before = marks.find(
        (mark) => mark.kind === kind && mark.href === href && mark.to === from,
      );
      if (before) before.to = to;
      else marks.push({ kind, from, to, ...(href === undefined ? {} : { href }) });
    }
  });
  return marks.sort(
    (a, b) => a.from - b.from || MARK_ORDER.indexOf(a.kind) - MARK_ORDER.indexOf(b.kind),
  );
}

export function lineOf(node: DocNode): NoteLine {
  if (node.type.name === "picture") {
    const { id, picture } = node.attrs as { id: string; picture: NotePicture };
    return { id, kind: "picture", text: "", done: false, picture };
  }
  const { id, kind, done, indent } = node.attrs as LineAttrs;
  const marks = marksOf(node);
  return {
    id: id!,
    kind,
    text: node.textContent,
    done,
    ...(indent > 0 ? { indent } : {}),
    ...(marks.length > 0 ? { marks } : {}),
  };
}

export function linesOf(doc: DocNode): NoteLine[] {
  const lines: NoteLine[] = [];
  doc.forEach((node) => lines.push(lineOf(node)));
  return lines;
}

/** The number in front of each numbered line. Null on every other line. */
export function numbersOf(doc: DocNode): Array<number | null> {
  /** The last number given at each indent. */
  let counts: number[] = [];
  const numbers: Array<number | null> = [];
  doc.forEach((node) => {
    // A picture between two steps does not start the steps again.
    if (node.type.name === "picture") return numbers.push(null);
    const { kind, indent } = node.attrs as LineAttrs;
    if (kind !== "number") {
      counts = counts.slice(0, indent);
      return numbers.push(null);
    }
    const next = (counts[indent] ?? 0) + 1;
    counts = counts.slice(0, indent);
    counts[indent] = next;
    return numbers.push(next);
  });
  return numbers;
}
