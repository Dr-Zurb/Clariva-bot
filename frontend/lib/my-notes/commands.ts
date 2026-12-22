/**
 * My notes: what the keys and buttons do to the lines. Each is an editor command:
 * it gives false when there is nothing to do, and changes the page only when it is
 * given `dispatch`.
 */

import { Fragment, Slice, type Node as DocNode } from "@tiptap/pm/model";
import {
  NodeSelection,
  Selection,
  TextSelection,
  type Command,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import type { NoteLine, NoteLineKind, NotePicture } from "@/types/own-note";
import { INDENT_MAX, nextKind, sameLine } from "./lines";
import { lineOf, linesOf, nodeOf, type LineAttrs } from "./note-doc";

type TextKind = LineAttrs["kind"];

const isLine = (node: DocNode | null | undefined): node is DocNode => node?.type.name === "line";
const attrsOf = (node: DocNode): LineAttrs => node.attrs as LineAttrs;
const inList = (kind: NoteLineKind): boolean =>
  kind === "tick" || kind === "list" || kind === "number";

/** Every line and picture the selection touches. */
function touched(state: EditorState): Array<{ node: DocNode; pos: number }> {
  const { from, to } = state.selection;
  const found: Array<{ node: DocNode; pos: number }> = [];
  state.doc.nodesBetween(from, to, (node, pos, parent) => {
    if (parent === state.doc) found.push({ node, pos });
    return false;
  });
  return found;
}

/** The selected lines as they are saved, for moving to another page. Blank ones are left out. */
export const selectedLines = (state: EditorState): NoteLine[] =>
  touched(state)
    .map(({ node }) => lineOf(node))
    .filter((line) => line.picture || line.text.trim() !== "");

/** The kind all selected lines share, or null. */
export function selectedKind(state: EditorState): TextKind | null {
  const kinds = new Set(
    touched(state)
      .filter(({ node }) => isLine(node))
      .map(({ node }) => attrsOf(node).kind),
  );
  return kinds.size === 1 ? Array.from(kinds)[0]! : null;
}

/** Changes the selected lines. Gives false when that changes nothing. */
const changeLines =
  (change: (attrs: LineAttrs) => Partial<LineAttrs>): Command =>
  (state, dispatch) => {
    const { tr } = state;
    for (const { node, pos } of touched(state)) {
      if (!isLine(node)) continue;
      const before = attrsOf(node);
      const after = { ...before, ...change(before) };
      const same =
        before.kind === after.kind && before.done === after.done && before.indent === after.indent;
      if (!same) tr.setNodeMarkup(pos, undefined, after);
    }
    if (!tr.docChanged) return false;
    tr.setStoredMarks(state.storedMarks);
    dispatch?.(tr);
    return true;
  };

/** Pressing the kind a line already has makes it plain again. */
export const toggleKind =
  (wanted: TextKind): Command =>
  (state, dispatch, view) => {
    const kind = selectedKind(state) === wanted ? "plain" : wanted;
    return changeLines(({ done, indent }) => ({
      kind,
      done: kind === "tick" && done,
      indent: kind === "heading" ? 0 : indent,
    }))(state, dispatch, view);
  };

export const indentBy = (by: 1 | -1): Command =>
  changeLines(({ kind, indent }) => ({
    indent: kind === "heading" ? 0 : Math.min(INDENT_MAX, Math.max(0, indent + by)),
  }));

/** Enter: another line of the same kind. In a blank list line it steps out of the list. */
export const enter: Command = (state, dispatch) => {
  const { tr, selection } = state;
  if (selection instanceof NodeSelection) {
    tr.insert(selection.to, state.schema.nodes.line!.create());
    tr.setSelection(TextSelection.create(tr.doc, selection.to + 1));
    dispatch?.(tr.scrollIntoView());
    return true;
  }
  tr.deleteSelection();
  const { $from } = tr.selection;
  const line = $from.parent;
  if (!isLine(line)) return false;
  const { kind, indent } = attrsOf(line);
  const start = $from.before();

  if (line.content.size === 0 && (kind !== "plain" || indent > 0)) {
    const out = indent > 0 ? { indent: indent - 1 } : { kind: "plain", done: false };
    tr.setNodeMarkup(start, undefined, { ...line.attrs, ...out });
  } else if ($from.parentOffset === 0 && line.content.size > 0) {
    // In front of a line it pushes the line down, with its tick.
    tr.insert(start, line.type.create({ kind: kind === "heading" ? "plain" : kind, indent }));
  } else {
    const marks = state.storedMarks ?? $from.marks();
    tr.split($from.pos, 1, [{ type: line.type, attrs: { kind: nextKind(kind), indent } }]);
    tr.ensureMarks(marks.filter(({ type }) => type.name !== "link"));
  }
  dispatch?.(tr.scrollIntoView());
  return true;
};

/** Backspace at the start of a line: out of the list first, then onto the line above. */
export const backspaceAtStart: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  const line = $from.parent;
  if (!empty || $from.parentOffset > 0 || !isLine(line)) return false;
  const { tr, doc } = state;
  const { kind, indent } = attrsOf(line);
  const start = $from.before();
  const above = doc.resolve(start).nodeBefore;

  if (indent > 0) tr.setNodeMarkup(start, undefined, { ...line.attrs, indent: indent - 1 });
  else if (kind !== "plain") {
    tr.setNodeMarkup(start, undefined, { ...line.attrs, kind: "plain", done: false });
  } else if (!above) return true;
  else if (above.type.name === "picture") {
    // The first press selects a picture, and the next one deletes it.
    tr.setSelection(NodeSelection.create(doc, start - above.nodeSize));
  } else if (above.content.size === 0) tr.delete(start - above.nodeSize, start);
  else tr.join(start);
  dispatch?.(tr.scrollIntoView());
  return true;
};

const makeNodes = (state: EditorState, lines: NoteLine[]): DocNode[] =>
  lines.map((line) => state.schema.nodeFromJSON({ ...nodeOf(line) }));

/** Puts pasted lines where the cursor is, or over what is selected. */
export const insertLines =
  (lines: NoteLine[]): Command =>
  (state, dispatch) => {
    if (lines.length === 0) return false;
    const { tr } = state;
    tr.deleteSelection();
    const { $from } = tr.selection;
    const here = isLine($from.parent) ? $from.parent : null;
    // Plain rows pasted in a list join it.
    const list = here && inList(attrsOf(here).kind) ? attrsOf(here) : null;
    const nodes = makeNodes(
      state,
      lines.map((line) =>
        list && line.kind === "plain" ? { ...line, kind: list.kind, indent: list.indent } : line,
      ),
    );

    if (here && here.content.size === 0 && lines.length > 1) {
      const start = $from.before();
      tr.replaceWith(start, start + here.nodeSize, nodes);
      const end = start + Fragment.from(nodes).size;
      tr.setSelection(Selection.near(tr.doc.resolve(end), -1));
    } else {
      const joins = lines.length === 1 || (here && attrsOf(here).kind === nodes[0]!.attrs.kind);
      tr.replaceSelection(new Slice(Fragment.from(nodes), joins ? 1 : 0, 1));
    }
    dispatch?.(tr.scrollIntoView().setMeta("paste", true));
    return true;
  };

/**
 * Puts a picture under the line at `at`, or in its place when it is blank. The
 * cursor goes to the line after it.
 */
export const insertPicture =
  (picture: NotePicture, at?: number): Command =>
  (state, dispatch) => {
    const { tr, schema, doc } = state;
    const $at = doc.resolve(at ?? state.selection.to);
    const index = Math.min($at.index(0), doc.childCount - 1);
    const line = doc.child(index);
    const start = $at.posAtIndex(index, 0);
    const node = schema.nodes.picture!.create({ picture });
    const replaces = isLine(line) && line.content.size === 0;
    const from = replaces ? start : start + line.nodeSize;
    const next = doc.maybeChild(index + 1);
    const room = isLine(next) && next.content.size === 0 ? [] : [schema.nodes.line!.create()];
    tr.replaceWith(from, start + line.nodeSize, [node, ...room]);
    tr.setSelection(TextSelection.create(tr.doc, from + node.nodeSize + 1));
    dispatch?.(tr.scrollIntoView());
    return true;
  };

const placeOf = (doc: DocNode, index: number): number => {
  let pos = 0;
  for (let i = 0; i < index; i += 1) pos += doc.child(i).nodeSize;
  return pos;
};

/**
 * Brings the page to `lines`, changed elsewhere, without touching the rest: only
 * the part that differs is swapped, so the cursor and Undo keep working. Null when
 * the page is already like that.
 */
export function bringTo(state: EditorState, lines: NoteLine[]): Transaction | null {
  const { doc, tr, selection } = state;
  const now = linesOf(doc);
  const most = Math.min(now.length, lines.length);
  let start = 0;
  while (start < most && sameLine(now[start]!, lines[start]!)) start += 1;
  let end = 0;
  while (end < most - start && sameLine(now[now.length - 1 - end]!, lines[lines.length - 1 - end]!)) {
    end += 1;
  }
  if (start + end === now.length && start + end === lines.length) return null;

  const cursorLine = doc.maybeChild(selection.$from.index(0));
  const offset = selection.$from.parentOffset;
  const nodes = makeNodes(state, lines.slice(start, lines.length - end));
  if (lines.length === 0) nodes.push(state.schema.nodes.line!.create());
  tr.replaceWith(placeOf(doc, start), placeOf(doc, now.length - end), nodes);

  tr.doc.forEach((node, pos) => {
    // The cursor stays in its line when that line was one of those swapped.
    if (!isLine(node) || !node.attrs.id || node.attrs.id !== cursorLine?.attrs.id) return;
    if (!selection.empty && nodes.every((swapped) => swapped !== node)) return;
    tr.setSelection(TextSelection.create(tr.doc, pos + 1 + Math.min(offset, node.content.size)));
  });
  return tr.setMeta("addToHistory", false).setMeta("preventUpdate", true);
}
