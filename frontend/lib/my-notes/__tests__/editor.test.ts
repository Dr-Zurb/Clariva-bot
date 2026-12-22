/** My notes: writing on a page, with the real editor. */

import { Editor } from "@tiptap/core";
import { NodeSelection, TextSelection, type Command } from "@tiptap/pm/state";
import { afterEach, describe, expect, it } from "vitest";
import {
  bringTo,
  indentBy,
  insertLines,
  insertPicture,
  selectedLines,
  toggleKind,
} from "@/lib/my-notes/commands";
import { noteExtensions, PictureNode } from "@/lib/my-notes/editor";
import { docOf, linesOf } from "@/lib/my-notes/note-doc";
import type { NoteLine, NoteLineKind } from "@/types/own-note";

const line = (text: string, kind: NoteLineKind = "plain", over: Partial<NoteLine> = {}) => ({
  id: `id-${text}`,
  kind,
  text,
  done: false,
  ...over,
});
const PICTURE = { id: "11111111-1111-4111-8111-111111111111", width: 800, height: 600 };
const picture: NoteLine = { ...line("", "picture"), id: "id-picture", picture: PICTURE };

let editor: Editor;

function open(...lines: NoteLine[]): void {
  editor = new Editor({
    element: document.body.appendChild(document.createElement("div")),
    extensions: noteExtensions(PictureNode),
    content: docOf(lines),
  });
}
afterEach(() => {
  editor.destroy();
  document.body.replaceChildren();
});

const lines = () => linesOf(editor.state.doc);
const shape = () =>
  lines().map(({ kind, text, indent, done }) =>
    [kind, indent ?? "", done ? "done" : "", ":", text].join(""),
  );
const run = (command: Command) => command(editor.state, editor.view.dispatch, editor.view);

/** The place in the document of a letter in a line. */
function at(index: number, offset: number): number {
  let pos = 1;
  for (let i = 0; i < index; i += 1) pos += editor.state.doc.child(i).nodeSize;
  return pos + offset;
}
const select = (from: number, to = from) =>
  editor.view.dispatch(
    editor.state.tr.setSelection(TextSelection.create(editor.state.doc, from, to)),
  );
const cursor = () => {
  const { $from } = editor.state.selection;
  return [$from.index(0), $from.parentOffset];
};
/** Types letter by letter, as the "- " and "[] " shortcuts listen to that. */
function type(text: string): void {
  for (const letter of text) {
    const { view } = editor;
    const { from, to } = view.state.selection;
    const deflt = () => view.state.tr.insertText(letter, from, to);
    if (!view.someProp("handleTextInput", (handle) => handle(view, from, to, letter, deflt))) {
      view.dispatch(deflt());
    }
  }
}
const press = (key: string, over: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...over });
  editor.view.dom.dispatchEvent(event);
  return event.defaultPrevented;
};

describe("a page in the editor", () => {
  it("comes back out exactly as it was saved", () => {
    const page = [
      line("Skin", "heading"),
      line("steroid taper", "tick", {
        done: true,
        indent: 2,
        marks: [
          { kind: "bold", from: 0, to: 7 },
          { kind: "underline", from: 0, to: 13 },
          { kind: "link", from: 8, to: 13, href: "https://example.test/a?b=1&c=2" },
        ],
      }),
      line("if Na<k & BP < 90", "list"),
      line("one", "number"),
      picture,
      line(""),
    ];
    open(...page);
    expect(lines()).toEqual(page);
  });

  it("gives every line its own id, also after a split or a paste", () => {
    open(line("ab", "tick"));
    select(at(0, 1));
    press("Enter");
    run(insertLines([line("ab"), line("ab")]));
    const ids = lines().map(({ id }) => id);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    expect(ids[0]).toBe("id-ab");
  });
});

describe("Enter", () => {
  it("starts another line of the same kind, not ticked, and a tick after a heading", () => {
    open(line("a", "tick", { done: true, indent: 1 }));
    select(at(0, 1));
    press("Enter");
    expect(shape()).toEqual(["tick1done:a", "tick1:"]);
    expect(cursor()).toEqual([1, 0]);
    editor.destroy();
    open(line("Skin", "heading"));
    select(at(0, 4));
    press("Enter");
    expect(shape()).toEqual(["heading:Skin", "tick:"]);
  });

  it("splits a line in the middle, styles and all", () => {
    open(line("abcd", "list", { marks: [{ kind: "bold", from: 1, to: 3 }] }));
    select(at(0, 2));
    press("Enter");
    expect(shape()).toEqual(["list:ab", "list:cd"]);
    expect(lines().map(({ marks }) => marks)).toEqual([
      [{ kind: "bold", from: 1, to: 2 }],
      [{ kind: "bold", from: 0, to: 1 }],
    ]);
  });

  it("pushes a line down with its tick at its start", () => {
    open(line("a", "tick", { done: true }));
    select(at(0, 0));
    press("Enter");
    expect(shape()).toEqual(["tick:", "tickdone:a"]);
    expect(lines()[1]!.id).toBe("id-a");
  });

  it("steps out of a list from a blank line of it", () => {
    open(line("a", "tick"), line("", "tick", { indent: 1 }));
    select(at(1, 0));
    press("Enter");
    expect(shape()).toEqual(["tick:a", "tick:"]);
    press("Enter");
    expect(shape()).toEqual(["tick:a", "plain:"]);
    press("Enter");
    expect(shape()).toEqual(["tick:a", "plain:", "plain:"]);
  });

  it("takes the place of what is selected, across lines", () => {
    open(line("abc", "tick"), line("def", "tick"));
    select(at(0, 1), at(1, 2));
    press("Enter");
    expect(shape()).toEqual(["tick:a", "tick:f"]);
  });
});

describe("Backspace at the start of a line", () => {
  it("moves it out, makes it plain, then joins it to the line above", () => {
    open(line("a", "tick"), line("b", "tick", { indent: 1 }));
    select(at(1, 0));
    press("Backspace");
    expect(shape()).toEqual(["tick:a", "tick:b"]);
    press("Backspace");
    expect(shape()).toEqual(["tick:a", "plain:b"]);
    press("Backspace");
    expect(shape()).toEqual(["tick:ab"]);
    expect(cursor()).toEqual([0, 1]);
  });

  it("takes away a blank line above, and does nothing on the first line", () => {
    open(line("", "tick"), line("b"));
    select(at(1, 0));
    press("Backspace");
    expect(shape()).toEqual(["plain:b"]);
    press("Backspace");
    expect(shape()).toEqual(["plain:b"]);
  });

  it("selects a picture above first, so it is not deleted by accident", () => {
    open(line("a"), picture, line("b"));
    select(at(2, 0));
    press("Backspace");
    expect(shape()).toEqual(["plain:a", "picture:", "plain:b"]);
    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
    press("Backspace");
    expect(shape()).toEqual(["plain:a", "plain:b"]);
  });
});

describe("many lines at once", () => {
  it("selects all, styles, changes kind, deletes, and undoes each", () => {
    open(line("a"), line("b", "list"), line("c"));
    editor.commands.selectAll();
    editor.commands.toggleBold();
    expect(lines().every(({ marks }) => marks?.[0]?.kind === "bold")).toBe(true);
    run(toggleKind("tick"));
    expect(shape()).toEqual(["tick:a", "tick:b", "tick:c"]);
    run(toggleKind("tick"));
    expect(shape()).toEqual(["plain:a", "plain:b", "plain:c"]);
    editor.commands.undo();
    editor.commands.selectAll();
    press("Backspace");
    expect(lines().map(({ text }) => text)).toEqual([""]);
    editor.commands.undo();
    expect(lines().map(({ text }) => text)).toEqual(["a", "b", "c"]);
  });

  it("moves lines in and out with Tab, and lets Tab go on when it cannot", () => {
    open(line("a", "tick"), line("b", "tick"));
    editor.commands.selectAll();
    expect(press("Tab")).toBe(true);
    expect(shape()).toEqual(["tick1:a", "tick1:b"]);
    expect(press("Tab", { shiftKey: true })).toBe(true);
    expect(press("Tab", { shiftKey: true })).toBe(false);
    for (let i = 0; i < 6; i += 1) run(indentBy(1));
    expect(shape()).toEqual(["tick4:a", "tick4:b"]);
    expect(press("Tab")).toBe(false);
  });

  it("gives the selected lines for moving, without the blank ones", () => {
    open(line("a"), line(""), line("b"), picture, line("c"));
    select(at(0, 1), at(4, 0));
    expect(selectedLines(editor.state).map(({ id }) => id)).toEqual([
      "id-a",
      "id-b",
      "id-picture",
      "id-c",
    ]);
  });
});

describe("shortcuts while typing", () => {
  it.each([
    ["- gloves", "list:gloves"],
    ["[] gloves", "tick:gloves"],
    ["[x] gloves", "tickdone:gloves"],
    ["1. gloves", "number:gloves"],
    ["# gloves", "heading:gloves"],
    ["5 - 6 days", "plain:5 - 6 days"],
    ["12. gloves", "plain:12. gloves"],
  ])("%s", (typed, expected) => {
    open(line(""));
    select(at(0, 0));
    type(typed);
    expect(shape()).toEqual([expected]);
  });

  it("change the kind of a line in a list too, and Backspace takes that back", () => {
    open(line("a", "tick"), line("", "tick"));
    select(at(1, 0));
    type("- ");
    expect(shape()).toEqual(["tick:a", "list:"]);
    press("Backspace");
    expect(shape()).toEqual(["tick:a", "tick:- "]);
  });

  it("makes a link of a web address, and never of a missing space", () => {
    open(line(""));
    select(at(0, 0));
    type("see www.example.com/a now");
    expect(lines()[0]!.marks).toEqual([
      { kind: "link", from: 4, to: 21, href: "https://www.example.com/a" },
    ]);
    editor.destroy();
    open(line(""));
    select(at(0, 0));
    type("fever.no cough since Mon.in OPD ");
    expect(lines()[0]!.marks).toBeUndefined();
  });
});

describe("numbers", () => {
  const numbers = () =>
    Array.from(editor.view.dom.querySelectorAll("[data-line=number]"), (row) =>
      row.firstElementChild!.textContent,
    );

  it("count by themselves, at each indent, past a picture, and again after other lines", () => {
    open(
      line("a", "number"),
      line("a1", "number", { indent: 1 }),
      line("a2", "number", { indent: 1 }),
      picture,
      line("b", "number"),
      line("b1", "number", { indent: 1 }),
      line("other"),
      line("c", "number"),
    );
    expect(numbers()).toEqual(["1.", "1.", "2.", "2.", "1.", "1."]);
    select(at(0, 1));
    press("Enter");
    expect(numbers()).toEqual(["1.", "2.", "1.", "2.", "3.", "1.", "1."]);
  });
});

describe("pasting", () => {
  it("puts one line into the line the cursor is in", () => {
    open(line("ab", "tick"));
    select(at(0, 1));
    run(insertLines([line("X", "plain", { marks: [{ kind: "bold", from: 0, to: 1 }] })]));
    expect(shape()).toEqual(["tick:aXb"]);
    expect(lines()[0]!.marks).toEqual([{ kind: "bold", from: 1, to: 2 }]);
    expect(cursor()).toEqual([0, 2]);
  });

  it("makes ticks of rows pasted in a list of ticks", () => {
    open(line("ab", "tick"));
    select(at(0, 1));
    run(insertLines([line("one"), line("two"), line("three")]));
    expect(shape()).toEqual(["tick:aone", "tick:two", "tick:threeb"]);
    expect(cursor()).toEqual([2, 5]);
  });

  it("takes the place of a blank line, with every line's own kind", () => {
    open(line("a"), line(""));
    select(at(1, 0));
    run(insertLines([line("Skin", "heading"), line("one", "list")]));
    expect(shape()).toEqual(["plain:a", "heading:Skin", "list:one"]);
    expect(cursor()).toEqual([2, 3]);
  });
});

describe("a picture", () => {
  it("goes under the line, with a line after it to write on, and can be undone", () => {
    open(line("a"), line("b"));
    select(at(0, 1));
    run(insertPicture(PICTURE));
    expect(shape()).toEqual(["plain:a", "picture:", "plain:", "plain:b"]);
    expect(cursor()).toEqual([2, 0]);
    editor.commands.undo();
    expect(shape()).toEqual(["plain:a", "plain:b"]);
  });

  it("takes the place of a blank line, and is never the last line", () => {
    open(line("a"), line(""));
    select(at(1, 0));
    run(insertPicture(PICTURE));
    expect(shape()).toEqual(["plain:a", "picture:", "plain:"]);
    select(at(2, 0));
    press("Backspace");
    expect(lines().at(-1)!.kind).toBe("plain");
  });
});

describe("copying", () => {
  const copied = () => editor.view.serializeForClipboard(editor.state.selection.content());

  it("gives other apps the ticks, dots and numbers as text", () => {
    open(
      line("Clinic", "heading"),
      line("gloves", "tick", { done: true }),
      line("masks", "tick", { indent: 1 }),
      line("x", "list"),
      line("one", "number"),
      line("two", "number"),
    );
    editor.commands.selectAll();
    expect(copied().text).toBe("Clinic\n☑ gloves\n  ☐ masks\n• x\n1. one\n2. two");
    select(at(1, 1), at(1, 3));
    expect(copied().text).toBe("lo");
  });

  it("gives styled lists to Word, and comes back into My notes as it was", () => {
    const page = [
      line("one", "number"),
      line("two", "number", { marks: [{ kind: "bold", from: 0, to: 3 }] }),
      line("masks", "tick", { done: true, indent: 1 }),
      picture,
      line("last", "list"),
    ];
    open(...page);
    editor.commands.selectAll();
    const box = copied().dom;
    expect(box.querySelectorAll("ol")[1]!.getAttribute("start")).toBe("2");
    expect(box.textContent).toContain("☑ masks");
    editor.commands.setContent(box.innerHTML);
    expect(lines()).toEqual(page.map((was) => ({ ...was, id: expect.any(String) })));
  });

  it("does not trust a page that only looks like My notes", () => {
    open(line(""));
    editor.commands.setContent(
      '<p data-note-line="picture" data-indent="99"><span data-note-text>a' +
        '<a href="javascript:alert(1)">b</a></span></p>' +
        '<div data-note-picture="../../secret" data-width="1" data-height="1"></div>',
    );
    expect(lines()).toEqual([
      { id: expect.any(String), kind: "plain", text: "ab", done: false, indent: 4 },
    ]);
  });
});

describe("a change from another screen", () => {
  const bring = (...wanted: NoteLine[]) => {
    const change = bringTo(editor.state, wanted);
    if (change) editor.view.dispatch(change);
    return change !== null;
  };

  it("does nothing when nothing changed", () => {
    open(line("a"), line("b"));
    expect(bring(line("a"), line("b"))).toBe(false);
  });

  it("keeps the cursor in its line, and what was typed can still be undone", () => {
    open(line("a"), line("bc"));
    select(at(1, 2));
    type("d");
    const mine = lines()[1]!;
    expect(bring(line("new"), line("a", "tick"), mine)).toBe(true);
    expect(shape()).toEqual(["plain:new", "tick:a", "plain:bcd"]);
    expect(cursor()).toEqual([2, 3]);
    editor.commands.undo();
    expect(shape()).toEqual(["plain:new", "tick:a", "plain:bc"]);
  });

  it("keeps the cursor when the line it is in is the one that changed", () => {
    open(line("a"), line("bcd", "plain"));
    select(at(1, 2));
    bring(line("a"), { ...line("bcd", "tick"), done: true });
    expect(shape()).toEqual(["plain:a", "tickdone:bcd"]);
    expect(cursor()).toEqual([1, 2]);
  });

  it("can empty the page", () => {
    open(line("a"), line("b"));
    bring();
    expect(lines().map(({ text }) => text)).toEqual([""]);
  });
});
