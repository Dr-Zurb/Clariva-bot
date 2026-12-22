/** My notes: what comes in from other apps and websites. */

import { describe, expect, it } from "vitest";
import { hrefFrom, isPlainlyWebAddress, readableHref } from "@/lib/my-notes/links";
import { linesFromHtml, linesFromText } from "@/lib/my-notes/pasted-lines";
import type { NoteLine } from "@/types/own-note";

const shape = (lines: NoteLine[]) =>
  lines.map(({ kind, text, indent, done }) =>
    [kind, indent ?? "", done ? "done" : "", ":", text].join(""),
  );

describe("pasted text", () => {
  it("knows the signs people put in front of lines", () => {
    const text = "Clinic:\r\n- gloves\n• masks\n[ ] call lab\n[x] pay bill\n☐ scrub\n1. one\n2) two\n# Skin";
    expect(shape(linesFromText(text))).toEqual([
      "plain:Clinic:",
      "list:gloves",
      "list:masks",
      "tick:call lab",
      "tickdone:pay bill",
      "tick:scrub",
      "number:one",
      "number:two",
      "heading:Skin",
    ]);
  });

  it("leaves numbers, minus signs and < alone", () => {
    const text = "2.5 mg twice\n-5 to 10\nif Na<k & BP < 90\n1/2 tab";
    expect(linesFromText(text).map(({ text: row }) => row)).toEqual(text.split("\n"));
  });

  it("keeps one blank row between parts, and none at the end", () => {
    expect(shape(linesFromText("a\n\n\n\nb\n\n"))).toEqual(["plain:a", "plain:", "plain:b"]);
  });
});

describe("a pasted web page or document", () => {
  it("keeps headings, lists in lists, ticks, styles and links", () => {
    const lines = linesFromHtml(`
      <h2>Acne <b>vulgaris</b></h2>
      <p>First   line<br>second <em>line</em></p>
      <ul><li>one<ul><li>inner</li></ul></li><li><input type="checkbox" checked> two</li></ul>
      <ol><li><p>step</p></li></ol>
      <p>See <a href="https://example.test/a?b=1&amp;c=2">the <strong>guide</strong></a>.</p>`);
    expect(shape(lines)).toEqual([
      "heading:Acne vulgaris",
      "plain:First line",
      "plain:second line",
      "list:one",
      "list1:inner",
      "tickdone:two",
      "number:step",
      "plain:See the guide.",
    ]);
    expect(lines[0]!.marks).toBeUndefined();
    expect(lines[2]!.marks).toEqual([{ kind: "italic", from: 7, to: 11 }]);
    expect(lines[7]!.marks).toEqual([
      { kind: "link", from: 4, to: 13, href: "https://example.test/a?b=1&c=2" },
      { kind: "bold", from: 8, to: 13 },
    ]);
  });

  it("reads Google Docs, which wraps everything in a <b> that is not bold", () => {
    const [line] = linesFromHtml(
      '<meta charset="utf-8"><b style="font-weight:normal" id="docs-internal-guid-1">' +
        '<p><span style="font-weight:400">plain </span><span style="font-weight:700">bold</span></p></b>',
    );
    expect(line).toMatchObject({ text: "plain bold", marks: [{ kind: "bold", from: 6, to: 10 }] });
  });

  it("puts each row of a table on a line", () => {
    const table = "<table><tr><th>Drug</th><th>Dose</th></tr><tr><td>A</td><td>5 mg</td></tr></table>";
    expect(shape(linesFromHtml(table))).toEqual(["plain:Drug Dose", "plain:A 5 mg"]);
  });

  it("brings in no scripts, no pictures from the internet, and no dangerous links", () => {
    const lines = linesFromHtml(
      '<style>p{}</style><script>bad()</script><p>a<img src="https://track.test/x.gif">' +
        '<a href="javascript:bad()">b</a></p>',
    );
    expect(lines).toEqual([{ id: expect.any(String), kind: "plain", text: "ab", done: false }]);
    expect(linesFromHtml('<img src="https://example.test/a.png">')).toEqual([]);
  });

  it("starts a new line for each row of code", () => {
    expect(shape(linesFromHtml("<pre>a\nb</pre>"))).toEqual(["plain:a", "plain:b"]);
  });
});

describe("addresses", () => {
  it.each([
    ["https://example.com/a?b=1", "https://example.com/a?b=1"],
    [" example.com/page ", "https://example.com/page"],
    ["www.example.co.in", "https://www.example.co.in"],
    ["lab@example.com", "mailto:lab@example.com"],
    ["tel:+911234567890", "tel:+911234567890"],
    ["javascript:alert(1)", null],
    ["data:text/html,x", null],
    ["file:///etc/passwd", null],
    ["gloves", null],
    ["two words.com", null],
    ["", null],
  ])("%s", (typed, expected) => {
    expect(hrefFrom(typed)).toBe(expected);
  });

  it("are only made links while typing when they are plainly that", () => {
    expect(isPlainlyWebAddress("www.example.com")).toBe(true);
    expect(isPlainlyWebAddress("fever.no")).toBe(false);
    expect(readableHref("https://www.example.com/")).toBe("example.com");
  });
});
