/** My notes: turns what is pasted from another app or website into lines. */

import type { NoteLine, NoteLineKind, NoteMark } from "@/types/own-note";
import { INDENT_MAX, newLine } from "./lines";
import { hrefFrom } from "./links";

const BLOCKS = new Set(
  (
    "ADDRESS ARTICLE ASIDE BLOCKQUOTE BODY DD DETAILS DIV DL DT FIGCAPTION FIGURE FOOTER FORM " +
    "H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN NAV OL P PRE SECTION SUMMARY TABLE TBODY TFOOT THEAD TR UL"
  ).split(" "),
);
const SKIPPED = new Set(
  (
    "AUDIO BUTTON CANVAS HEAD IFRAME IMG INPUT LINK META NOSCRIPT OBJECT SCRIPT SELECT STYLE SVG " +
    "TEMPLATE TEXTAREA TITLE VIDEO"
  ).split(" "),
);
const TAG_MARKS: Record<string, NoteMark["kind"]> = {
  B: "bold",
  STRONG: "bold",
  I: "italic",
  EM: "italic",
  U: "underline",
  INS: "underline",
  S: "strike",
  STRIKE: "strike",
  DEL: "strike",
  MARK: "highlight",
};

/** The server's limit for one line. */
const MARKS_MAX = 200;

type Style = Pick<NoteMark, "kind" | "href">;

/** What a line inside this part of the page looks like. */
interface Around {
  styles: Style[];
  /** The list item this is in. Only its first line gets the tick, dot or number. */
  item: { kind: NoteLineKind; done: boolean; used: boolean } | null;
  heading: boolean;
  /** How many lists deep. */
  depth: number;
}

function stylesOf(element: HTMLElement, around: Around): Style[] {
  const { fontWeight, fontStyle, textDecoration, textDecorationLine } = element.style;
  const kinds = new Set<NoteMark["kind"]>();
  const byTag = TAG_MARKS[element.tagName];
  if (byTag) kinds.add(byTag);
  if (fontWeight === "bold" || Number(fontWeight) >= 600) kinds.add("bold");
  // Google Docs puts everything it copies in a <b> that is not bold.
  if (fontWeight === "normal" || Number(fontWeight || 700) < 600) kinds.delete("bold");
  if (fontStyle === "italic") kinds.add("italic");
  const lines = `${textDecoration} ${textDecorationLine}`;
  if (lines.includes("underline")) kinds.add("underline");
  if (lines.includes("line-through")) kinds.add("strike");

  const styles = around.styles.concat(Array.from(kinds, (kind) => ({ kind })));
  const href = element.tagName === "A" && hrefFrom(element.getAttribute("href") ?? "");
  // A link is underlined as it is, and one link cannot sit in another.
  return href
    ? [...styles.filter(({ kind }) => kind !== "link" && kind !== "underline"), { kind: "link", href }]
    : styles;
}

function itemOf(element: HTMLElement): Around["item"] {
  const box = element.querySelector<HTMLInputElement>(
    ':scope > input[type="checkbox"], :scope > label > input[type="checkbox"], :scope > p > input[type="checkbox"]',
  );
  if (box || element.getAttribute("role") === "checkbox") {
    const done = box?.hasAttribute("checked") || element.getAttribute("aria-checked") === "true";
    return { kind: "tick", done, used: false };
  }
  const kind = element.parentElement?.tagName === "OL" ? "number" : "list";
  return { kind, done: false, used: false };
}

export function linesFromHtml(html: string): NoteLine[] {
  const lines: NoteLine[] = [];
  let open: { around: Around; text: string; marks: NoteMark[] } | null = null;

  const close = () => {
    if (!open) return;
    const { around, text: raw, marks } = open;
    open = null;
    const text = raw.trimEnd();
    if (text === "") return;
    const item = around.item && !around.item.used ? around.item : null;
    if (item) item.used = true;
    const kept = marks
      .map((mark) => ({ ...mark, to: Math.min(mark.to, text.length) }))
      .filter((mark) => mark.from < mark.to && !(around.heading && mark.kind === "bold"))
      .slice(0, MARKS_MAX);
    lines.push({
      ...newLine(around.heading ? "heading" : (item?.kind ?? "plain"), text),
      done: item?.done ?? false,
      ...(around.depth > 1 ? { indent: Math.min(around.depth - 1, INDENT_MAX) } : {}),
      ...(kept.length > 0 ? { marks: kept } : {}),
    });
  };

  const write = (typed: string, around: Around) => {
    open ??= { around, text: "", marks: [] };
    const spaced = typed.replace(/\s+/g, " ");
    const text = open.text === "" || open.text.endsWith(" ") ? spaced.trimStart() : spaced;
    if (text === "") return;
    const from = open.text.length;
    open.text += text;
    for (const style of around.styles) {
      const before = open.marks.findLast(
        ({ kind, href, to }) => kind === style.kind && href === style.href && to === from,
      );
      if (before) before.to = open.text.length;
      else if (!open.marks.some(({ kind, to }) => kind === style.kind && to === open!.text.length)) {
        open.marks.push({ ...style, from, to: open.text.length });
      }
    }
  };

  const walk = (node: Node, around: Around) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? "";
      // Only in a <pre> does a line break in the page's code mean a new line.
      const rows = node.parentElement?.closest("pre") ? text.split("\n") : [text];
      rows.forEach((row, i) => {
        if (i > 0) close();
        write(row, around);
      });
      return;
    }
    if (!(node instanceof HTMLElement) || SKIPPED.has(node.tagName.toUpperCase())) return;
    const tag = node.tagName;
    if (tag === "BR") return close();
    const isBlock = BLOCKS.has(tag);
    if (isBlock) close();
    const isItem = tag === "LI";
    const inside: Around = {
      styles: stylesOf(node, around),
      item: isItem ? itemOf(node) : around.item,
      heading: around.heading || /^H[1-6]$/.test(tag),
      depth: around.depth + (tag === "UL" || tag === "OL" ? 1 : 0),
    };
    node.childNodes.forEach((child) => walk(child, inside));
    if (isBlock) close();
    // Cells of a table stay on one line, with a gap between them.
    if (tag === "TD" || tag === "TH") write(" ", around);
  };

  walk(new DOMParser().parseFromString(html, "text/html").body, {
    styles: [],
    item: null,
    heading: false,
    depth: 0,
  });
  close();
  return lines;
}

/** Signs people type or apps write in front of a line, and the kind each one means. */
const SIGNS: ReadonlyArray<{ sign: RegExp; kind: NoteLineKind; done?: boolean }> = [
  { sign: /^(?:[-*•]\s*)?\[\s?\]\s+|^[☐□]\s*/, kind: "tick" },
  { sign: /^(?:[-*•]\s*)?\[[xX]\]\s+|^[☑☒✓✔✅]\s*/, kind: "tick", done: true },
  { sign: /^[-*•◦▪]\s+/, kind: "list" },
  { sign: /^\d{1,3}[.)]\s+/, kind: "number" },
  { sign: /^#{1,3}\s+/, kind: "heading" },
];

export function linesFromText(text: string): NoteLine[] {
  const rows = text.replace(/\r\n?/g, "\n").trimEnd().split("\n");
  return rows
    .filter((row, i) => row.trim() !== "" || rows[i - 1]?.trim() !== "")
    .map((row) => {
      const found = SIGNS.find(({ sign }) => sign.test(row.trimStart()));
      if (!found) return newLine("plain", row.trimEnd());
      return {
        ...newLine(found.kind, row.trim().replace(found.sign, "")),
        done: found.done ?? false,
      };
    });
}
