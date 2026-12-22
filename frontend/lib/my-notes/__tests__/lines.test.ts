import { describe, expect, it } from "vitest";
import {
  limitProblem,
  linesToSave,
  mergeLines,
  sameLine,
  withLineToWriteOn,
} from "@/lib/my-notes/lines";
import type { NoteLine, NoteLineKind } from "@/types/own-note";

/** A line known by its words. */
const line = (text: string, kind: NoteLineKind = "plain", over: Partial<NoteLine> = {}) => ({
  id: `id-${text}`,
  kind,
  text,
  done: false,
  ...over,
});
const shape = (lines: NoteLine[]) => lines.map(({ kind, text }) => `${kind}:${text}`);

describe("the line to write on", () => {
  it("is added once, and never saved", () => {
    const lines = withLineToWriteOn([line("a", "tick")], "plain");
    expect(shape(lines)).toEqual(["tick:a", "tick:"]);
    expect(withLineToWriteOn(lines, "plain")).toBe(lines);
    expect(shape(linesToSave(lines))).toEqual(["tick:a"]);
    expect(linesToSave(withLineToWriteOn([], "plain"))).toEqual([]);
  });

  it("does not take blank lines out of the middle", () => {
    expect(shape(linesToSave([line("a"), line(""), line("b"), line(" ")]))).toEqual([
      "plain:a",
      "plain:",
      "plain:b",
    ]);
  });
});

describe("a picture", () => {
  const picture = line("", "picture", { picture: { id: "p", width: 8, height: 6 } });

  it("is something written, and is followed by a plain line", () => {
    expect(linesToSave([picture, line("")])).toEqual([picture]);
    expect(shape(withLineToWriteOn([picture], "tick"))).toEqual(["picture:", "plain:"]);
  });
});

describe("the same line", () => {
  it("sees a change of style, link, indent or picture", () => {
    const bold = line("abc", "plain", { marks: [{ kind: "bold", from: 0, to: 2 }] });
    const link = (href: string) =>
      line("abc", "plain", { marks: [{ kind: "link", from: 0, to: 3, href }] });
    expect(sameLine(line("abc"), bold)).toBe(false);
    expect(sameLine(line("abc"), line("abc", "plain", { indent: 1 }))).toBe(false);
    expect(sameLine(link("https://a.test"), link("https://b.test"))).toBe(false);
    // The database gives a style's parts back in its own order.
    expect(sameLine(bold, { ...bold, marks: [{ to: 2, from: 0, kind: "bold" }] })).toBe(true);
  });
});

describe("limits", () => {
  it("says so before a page is sent", () => {
    expect(limitProblem([line("a".repeat(5000))])).toBeNull();
    expect(limitProblem([line("a".repeat(5001))])).toContain("too long");
    expect(limitProblem(Array.from({ length: 501 }, () => line("a")))).toContain("full");
  });
});

describe("putting two screens together", () => {
  const [a, b, c, d] = ["a", "b", "c", "d"].map((text) => line(text)) as [
    NoteLine,
    NoteLine,
    NoteLine,
    NoteLine,
  ];

  it("keeps lines written on either screen", () => {
    expect(mergeLines([a], [a, b], [a, c])).toEqual([a, b, c]);
    expect(mergeLines([a, b], [a, d, b], [a, b, c])).toEqual([a, d, b, c]);
  });

  it("puts what was typed before the page loaded at its end", () => {
    expect(mergeLines([], [c, d], [a, b])).toEqual([a, b, c, d]);
  });

  it("keeps the line to write on last", () => {
    const blank = line("");
    expect(mergeLines([a], [a, blank], [a, b])).toEqual([a, b, blank]);
    // Emptied here, so it is deleted there, but the cursor can stay in it.
    expect(mergeLines([a, b], [a, { ...b, text: "" }], [a, b])).toEqual([a, { ...b, text: "" }]);
  });

  it("puts a line written above everything first", () => {
    expect(mergeLines([a], [b, a], [a])).toEqual([b, a]);
  });

  it("takes their change, and lets mine win on the same line", () => {
    const theirs = { ...a, text: "theirs" };
    const mine = { ...a, done: true };
    expect(mergeLines([a, b], [a, b], [theirs, b])).toEqual([theirs, b]);
    expect(mergeLines([a, b], [mine, b], [theirs, b])).toEqual([mine, b]);
  });

  it("deletes what either screen deleted, unless the other one changed it", () => {
    const changed = { ...b, text: "changed" };
    expect(mergeLines([a, b], [a], [a, b])).toEqual([a]);
    expect(mergeLines([a, b], [a, b], [a])).toEqual([a]);
    expect(mergeLines([a, b], [a], [a, changed])).toEqual([a, changed]);
    expect(mergeLines([a, b], [a, changed], [a])).toEqual([a, changed]);
  });
});
