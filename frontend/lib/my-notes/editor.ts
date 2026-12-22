/**
 * My notes: the editor. A page is a flat list of lines, as it is saved, and not
 * lists inside lists. So any lines can be selected, pasted, indented or changed
 * together, and two screens can be put together line by line.
 */

import {
  Extension,
  InputRule,
  Node,
  type Extensions,
  type NodeViewRendererProps,
} from "@tiptap/core";
import Highlight from "@tiptap/extension-highlight";
import Link from "@tiptap/extension-link";
import { DOMSerializer, type Schema, type Slice } from "@tiptap/pm/model";
import { Plugin, type Command } from "@tiptap/pm/state";
import {
  Decoration,
  DecorationSet,
  type NodeView,
  type ViewMutationRecord,
} from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import { cn } from "@/lib/utils";
import type { NoteLineKind, NotePicture } from "@/types/own-note";
import { backspaceAtStart, enter, indentBy } from "./commands";
import { hrefFrom, isPlainlyWebAddress } from "./links";
import { INDENT_MAX } from "./lines";
import { numbersOf, type LineAttrs } from "./note-doc";

/** What a line is told by its neighbours. */
interface LineExtras {
  number?: number;
  hint?: string;
}

const CHECK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

const INDENTS = ["", "ml-6", "ml-12", "ml-[4.5rem]", "ml-24"];

/** Draws one line: its tick, dot or number, and its text. */
class LineView implements NodeView {
  readonly dom = document.createElement("div");
  readonly contentDOM = document.createElement("div");
  private readonly sign = document.createElement("span");

  constructor(private readonly props: NodeViewRendererProps) {
    this.sign.contentEditable = "false";
    this.dom.append(this.sign, this.contentDOM);
    this.draw(props.node.attrs as LineAttrs, props.node.textContent, props.decorations);
  }

  update: NodeView["update"] = (node, decorations) => {
    if (node.type !== this.props.node.type) return false;
    this.draw(node.attrs as LineAttrs, node.textContent, decorations);
    return true;
  };

  ignoreMutation(change: ViewMutationRecord): boolean {
    return change.type !== "selection" && !this.contentDOM.contains(change.target);
  }

  /** The tick is a button, so the editor leaves its clicks alone. */
  stopEvent(event: Event): boolean {
    return this.sign.contains(event.target as globalThis.Node | null);
  }

  private draw(
    { kind, done, indent }: LineAttrs,
    text: string,
    decorations: NodeViewRendererProps["decorations"],
  ): void {
    const extras: LineExtras = Object.assign({}, ...decorations.map(({ spec }) => spec));
    this.dom.dataset.line = kind;
    this.dom.className = cn(
      "flex items-start gap-2.5",
      INDENTS[indent],
      kind === "heading" && "mt-2 first:mt-0",
    );
    // 16px on a phone, or iPhones zoom the page in on focus.
    this.contentDOM.className = cn(
      "min-w-0 flex-1 py-1 text-base leading-6 [overflow-wrap:anywhere] sm:text-sm sm:leading-6",
      "before:pointer-events-none before:float-left before:h-0 before:text-muted-foreground before:content-[attr(data-hint)]",
      kind === "heading" && "font-semibold",
      done && "text-muted-foreground line-through",
    );
    if (extras.hint) this.contentDOM.dataset.hint = extras.hint;
    else delete this.contentDOM.dataset.hint;
    this.drawSign(kind, done, text, extras.number);
  }

  private drawSign(kind: LineAttrs["kind"], done: boolean, text: string, number?: number): void {
    this.sign.hidden = kind === "plain" || kind === "heading";
    this.sign.className = "shrink-0 select-none";
    if (kind === "number") {
      this.sign.className =
        "min-w-4 shrink-0 select-none py-1 text-right text-base leading-6 tabular-nums sm:text-sm sm:leading-6";
      this.sign.textContent = `${number}.`;
    } else if (kind === "list") {
      this.sign.className = "mx-[5px] mt-[13px] h-1.5 w-1.5 shrink-0 rounded-full bg-current";
      this.sign.textContent = "";
    } else if (kind === "tick") this.drawTick(done, text);
    else this.sign.textContent = "";
  }

  private drawTick(done: boolean, text: string): void {
    let box = this.sign.querySelector("button");
    if (!box) {
      box = document.createElement("button");
      box.type = "button";
      box.tabIndex = -1;
      box.setAttribute("role", "checkbox");
      // Keeps the cursor where it is, and a phone's keyboard shut.
      box.addEventListener("mousedown", (event) => event.preventDefault());
      box.addEventListener("click", () => this.toggle());
      this.sign.replaceChildren(box);
    }
    box.setAttribute("aria-checked", String(done));
    box.setAttribute("aria-label", done ? `Not done: ${text}` : `Done: ${text}`);
    box.className = cn(
      // The area to press is bigger than the box that shows.
      "relative mt-2 flex h-4 w-4 items-center justify-center rounded-sm border before:absolute before:-inset-2 before:content-['']",
      done
        ? "border-primary bg-primary text-primary-foreground"
        : "border-muted-foreground/70 hover:border-primary",
    );
    box.innerHTML = done ? CHECK : "";
  }

  private toggle(): void {
    const { editor, getPos } = this.props;
    const pos = getPos();
    const node = pos === undefined ? null : editor.state.doc.nodeAt(pos);
    if (pos === undefined || !node) return;
    editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, "done", !node.attrs.done));
  }
}

const startsLine: ReadonlyArray<{ find: RegExp; attrs: (done: boolean) => Partial<LineAttrs> }> = [
  { find: /^\s*\[( |x|X)?\]\s$/, attrs: (done) => ({ kind: "tick", done }) },
  { find: /^\s*[-*•]\s$/, attrs: () => ({ kind: "list" }) },
  { find: /^\s*1[.)]\s$/, attrs: () => ({ kind: "number" }) },
  { find: /^\s*#{1,3}\s$/, attrs: () => ({ kind: "heading", indent: 0 }) },
];

const TEXT_KINDS: ReadonlyArray<Exclude<NoteLineKind, "picture">> = [
  "heading",
  "tick",
  "list",
  "number",
  "plain",
];

const Line = Node.create({
  name: "line",
  group: "block",
  content: "text*",
  defining: true,

  addAttributes: () => ({
    id: { default: null },
    kind: { default: "plain" },
    done: { default: false },
    indent: { default: 0 },
  }),

  // Reads only what was copied from My notes. The rest goes through pasted-lines.ts.
  parseHTML: () => [
    {
      tag: "[data-note-line]",
      contentElement: "[data-note-text]",
      getAttrs: ({ dataset }) => {
        const kind = TEXT_KINDS.find((name) => name === dataset.noteLine) ?? "plain";
        const indent = Math.min(INDENT_MAX, Math.max(0, Math.trunc(Number(dataset.indent)) || 0));
        return { id: null, kind, done: kind === "tick" && dataset.done === "true", indent };
      },
    },
  ],
  // What another app gets when it takes styled text, such as Word or Gmail.
  renderHTML: ({ node }) => {
    const { kind, done, indent } = node.attrs as LineAttrs;
    const line = { "data-note-line": kind, "data-done": done, "data-indent": indent };
    const text = { "data-note-text": "" };
    if (kind === "list") return ["ul", line, ["li", text, 0]];
    if (kind === "number") return ["ol", line, ["li", text, 0]];
    if (kind === "tick") return ["p", line, done ? "☑ " : "☐ ", ["span", text, 0]];
    return [kind === "heading" ? "h3" : "p", line, ["span", text, 0]];
  },

  addNodeView: () => (props) => new LineView(props),

  /** "- ", "1. ", "[] " and "# " at the start of a line. Backspace straight after undoes it. */
  addInputRules() {
    return startsLine.map(
      ({ find, attrs }) =>
        new InputRule({
          find,
          handler: ({ state, range, match }) => {
            const { tr } = state;
            const $from = tr.doc.resolve(range.from);
            const line = $from.parent;
            if (line.attrs.kind === "heading") return null;
            tr.delete(range.from, range.to);
            tr.setNodeMarkup($from.before(), undefined, {
              ...line.attrs,
              ...attrs(/x/i.test(match[1] ?? "")),
            });
          },
        }),
    );
  },
});

const isPixels = (size: number): boolean => Number.isInteger(size) && size > 0 && size <= 10_000;

/** The picture itself is drawn by the pad, which gives this node its view. */
export const PictureNode = Node.create({
  name: "picture",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes: () => ({ id: { default: null }, picture: { default: null } }),
  parseHTML: () => [
    {
      tag: "div[data-note-picture]",
      getAttrs: ({ dataset }) => {
        const picture: NotePicture = {
          id: dataset.notePicture ?? "",
          width: Number(dataset.width),
          height: Number(dataset.height),
        };
        const known =
          /^[0-9a-f-]{36}$/i.test(picture.id) && isPixels(picture.width) && isPixels(picture.height);
        return known ? { id: null, picture } : false;
      },
    },
  ],
  renderHTML: ({ node }) => {
    const { id, width, height } = node.attrs.picture as NotePicture;
    return ["div", { "data-note-picture": id, "data-width": width, "data-height": height }];
  },
});

/** Every line has its own id, and the page ends with a line to write on. */
const keepWhole = new Plugin({
  appendTransaction: (transactions, _old, state) => {
    if (!transactions.some(({ docChanged }) => docChanged)) return null;
    const { tr, doc } = state;
    const ids = new Set<string>();
    doc.forEach((node, pos) => {
      let { id } = node.attrs;
      // A split or a paste leaves two lines with one id. The first keeps it.
      if (!id || ids.has(id)) tr.setNodeAttribute(pos, "id", (id = crypto.randomUUID()));
      ids.add(id);
    });
    if (doc.lastChild?.type.name === "picture") {
      tr.insert(doc.content.size, state.schema.nodes.line!.create({ id: crypto.randomUUID() }));
    }
    return tr.docChanged ? tr.setStoredMarks(state.storedMarks) : null;
  },
});

function extrasFor(doc: Parameters<typeof numbersOf>[0]): DecorationSet {
  const numbers = numbersOf(doc);
  const found: Decoration[] = [];
  doc.forEach((node, pos, index) => {
    const extras: LineExtras = {};
    const number = numbers[index];
    if (number) extras.number = number;
    if (node.type.name === "line" && node.content.size === 0 && index === doc.childCount - 1) {
      extras.hint = index === 0 ? "Write anything. It saves by itself." : "Write here";
    }
    if (Object.keys(extras).length > 0) {
      found.push(Decoration.node(pos, pos + node.nodeSize, {}, extras));
    }
  });
  return DecorationSet.create(doc, found);
}

const numbersAndHint: Plugin<DecorationSet> = new Plugin({
  state: {
    init: (_config, { doc }) => extrasFor(doc),
    apply: (tr, now) => (tr.docChanged ? extrasFor(tr.doc) : now),
  },
  props: {
    decorations: (state) => numbersAndHint.getState(state),
  },
});

const SIGN_IN_TEXT = { heading: "", plain: "", list: "• ", tick: "☐ " } as const;

/** What another app gets when it takes plain text, such as WhatsApp or the Rx pad. */
function textOf(slice: Slice): string {
  const { content, openStart } = slice;
  const only = content.childCount === 1 && openStart > 0;
  const rows: string[] = [];
  let number = 0;
  content.forEach((node) => {
    if (node.type.name !== "line") return;
    const { kind, done, indent } = node.attrs as LineAttrs;
    number = kind === "number" ? number + 1 : 0;
    const sign = kind === "number" ? `${number}. ` : done ? "☑ " : SIGN_IN_TEXT[kind];
    rows.push(only ? node.textContent : `${"  ".repeat(indent)}${sign}${node.textContent}`);
  });
  return rows.join("\n");
}

/** Copied steps keep counting. Each one is a list of its own, so it is told its number. */
class CopySerializer extends DOMSerializer {
  serializeFragment(...given: Parameters<DOMSerializer["serializeFragment"]>) {
    const copied = super.serializeFragment(...given);
    let number = 0;
    Array.from(copied.children).forEach((line) => {
      number = line.tagName === "OL" ? number + 1 : 0;
      if (number > 1) line.setAttribute("start", String(number));
    });
    return copied;
  }
}

const copySerializer = (schema: Schema): DOMSerializer =>
  new CopySerializer(DOMSerializer.nodesFromSchema(schema), DOMSerializer.marksFromSchema(schema));

const NoteKeys = Extension.create({
  name: "noteKeys",
  // Before the editor's own Enter and Backspace.
  priority: 1000,

  addKeyboardShortcuts() {
    const run = (command: Command) => () => {
      const { state, view } = this.editor;
      return command(state, view.dispatch, view);
    };
    return {
      Enter: run(enter),
      "Shift-Enter": run(enter),
      Backspace: () => this.editor.commands.undoInputRule() || run(backspaceAtStart)(),
      Tab: run(indentBy(1)),
      "Shift-Tab": run(indentBy(-1)),
    };
  },
  addProseMirrorPlugins() {
    const copying = new Plugin({
      props: {
        clipboardSerializer: copySerializer(this.editor.schema),
        clipboardTextSerializer: textOf,
      },
    });
    return [keepWhole, numbersAndHint, copying];
  },
});

export const noteExtensions = (picture: Node): Extensions => [
  StarterKit.configure({
    blockquote: false,
    bulletList: false,
    code: false,
    codeBlock: false,
    hardBreak: false,
    heading: false,
    horizontalRule: false,
    listItem: false,
    listKeymap: false,
    orderedList: false,
    paragraph: false,
    trailingNode: false,
    dropcursor: { class: "bg-primary", color: false, width: 2 },
    link: false,
  }),
  // Words typed after a link are not part of it.
  Link.extend({ inclusive: false }).configure({
    // A click puts the cursor in the link, and the bar below then offers Open.
    openOnClick: false,
    linkOnPaste: false,
    defaultProtocol: "https",
    shouldAutoLink: isPlainlyWebAddress,
    isAllowedUri: (uri) => hrefFrom(uri) !== null,
    HTMLAttributes: {
      class: "cursor-pointer text-primary underline underline-offset-2",
      rel: "noopener noreferrer nofollow",
      target: null,
    },
  }),
  Highlight.configure({
    HTMLAttributes: { class: "rounded-sm bg-yellow-200 text-inherit dark:bg-yellow-400/20" },
  }),
  Line,
  picture,
  NoteKeys,
];
