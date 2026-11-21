import { describe, expect, it } from "vitest";
import {
  arrowMark,
  hitTest,
  moveMark,
  paintOf,
  penMark,
  shapeMark,
  spanBox,
  fitText,
  labelLines,
  markFits,
  seatText,
  textBox,
} from "../review-still";

describe("review still", () => {
  it("keeps shift as a square on screen", () => {
    expect(spanBox({ x: 0, y: 0 }, { x: 0.5, y: 0.1 }, true, 200, 100)).toEqual(
      { x: 0, y: 0, w: 0.5, h: 1 }
    );
  });

  it("drops a drag that is too small to see", () => {
    expect(
      spanBox({ x: 0.5, y: 0.5 }, { x: 0.51, y: 0.51 }, false, 200, 200)
    ).toBeNull();
  });

  it("draws the arrow from the press to the release", () => {
    expect(
      arrowMark({ x: -0.2, y: 0.2 }, { x: 1.4, y: 0.8 }, "red", true)
    ).toEqual({
      type: "arrow",
      color: "#ff3b30",
      head: true,
      weight: "medium",
      x1: 0,
      y1: 0.2,
      x2: 1,
      y2: 0.8,
    });
  });

  it("ignores an arrow that does not move", () => {
    expect(
      arrowMark({ x: 0.2, y: 0.2 }, { x: 0.2, y: 0.2 }, "red", true)
    ).toBeNull();
  });

  it("keeps a second mark when the first one moves", () => {
    const first = arrowMark(
      { x: 0.1, y: 0.1 },
      { x: 0.4, y: 0.1 },
      "red",
      true
    );
    const second = arrowMark(
      { x: 0.1, y: 0.8 },
      { x: 0.8, y: 0.8 },
      "yellow",
      false
    );
    if (!first || !second) throw new Error("marks");
    const moved = moveMark(first, 0.1, 0.2);
    expect(moved).toMatchObject({ x1: 0.2, y1: 0.3, x2: 0.5, y2: 0.3 });
    expect(second).toMatchObject({
      x1: 0.1,
      y1: 0.8,
      color: "#ffcc00",
      head: false,
    });
  });

  it("hits the end of the selected arrow before the line", () => {
    const arrow = arrowMark({ x: 0, y: 0 }, { x: 1, y: 0 }, "white", true);
    if (!arrow) throw new Error("arrow");
    expect(hitTest([arrow], 0, { x: 1, y: 0 }, 100, 100)).toEqual({
      index: 0,
      handle: "end",
    });
    expect(hitTest([arrow], null, { x: 0.5, y: 0 }, 100, 100)).toEqual({
      index: 0,
      handle: "body",
    });
  });

  it("reads a named color as hex and sizes a label from the frame", () => {
    expect(paintOf("Red")).toBe("#ff3b30");
    const box = textBox(
      {
        type: "text",
        color: "#ffcc00",
        x: 0.1,
        y: 0.2,
        size: 0.05,
        text: "dsfm.hadsklf",
      },
      976,
      766
    );
    expect(box).toMatchObject({ x: 0.1, y: 0.2 });
    const oneWidth = 0.05 * 13 * 0.62 * (766 / 976);
    expect(box.w).toBeLessThan(oneWidth);
    expect(box.w).toBeGreaterThan(0.05);
  });

  it("wraps a long label inside the picture and keeps the tap as its center", () => {
    const mark = {
      type: "text" as const,
      color: "#ff3b30",
      x: 0.5,
      y: 0.5,
      size: 0.05,
      text: "one two three four five six seven eight nine ten",
      angle: 0,
      bold: false,
    };
    expect(labelLines(mark, 200, 200).length).toBeGreaterThan(1);
    const box = textBox(mark, 200, 200);
    expect(box.w).toBeLessThanOrEqual(0.88);
    expect(box.h).toBeGreaterThan(mark.size);
    const seated = seatText(mark, 200, 200, 0.5, 0.5);
    const seatedBox = textBox(seated, 200, 200);
    expect(seatedBox.x + seatedBox.w / 2).toBeCloseTo(0.5, 2);
    expect(seatedBox.y + seatedBox.h / 2).toBeCloseTo(0.5, 2);
  });

  it("keeps a short line on one row and splits a word that would leave the picture", () => {
    const short = {
      type: "text" as const,
      color: "#ff3b30",
      x: 0.1,
      y: 0.2,
      size: 0.045,
      text: "Fix the opening",
      bold: false,
    };
    expect(labelLines(short, 960, 540)).toEqual(["Fix the opening"]);
    const wide = {
      type: "text" as const,
      color: "#111111",
      x: 0,
      y: 0,
      size: 0.08,
      text: "Supercalifragilisticexpialidocious",
      bold: false,
    };
    const lines = labelLines(wide, 320, 320);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join("")).toBe(wide.text);
    const box = textBox(wide, 320, 320);
    expect(box.w).toBeLessThanOrEqual(0.88);
  });

  it("ends the box on the last wrapped line", () => {
    const mark = {
      type: "text" as const,
      color: "#ff3b30",
      x: 0,
      y: 0,
      size: 0.05,
      text: "a".repeat(400),
      bold: false,
    };
    const box = textBox(mark, 960, 540);
    const tight = labelLines(mark, 960, 540).length;
    const rows = box.h / (mark.size * 1.25);
    expect(rows).toBeLessThan(tight);
    expect(box.h).toBeLessThan(1);
  });

  it("keeps the corner as the line grows and pulls it back onto the picture", () => {
    const mark = {
      type: "text" as const,
      color: "#ff3b30",
      x: 0.82,
      y: 0.9,
      size: 0.05,
      text: "one two three four five six seven",
      bold: false,
    };
    const fitted = fitText(mark, 400, 400);
    const box = textBox(fitted, 400, 400);
    expect(fitted.x).toBeLessThan(mark.x);
    expect(box.x + box.w).toBeLessThanOrEqual(1);
    expect(box.y + box.h).toBeLessThanOrEqual(1);
    const stays = fitText({ ...mark, x: 0.1, y: 0.1, text: "Hi" }, 400, 400);
    expect(stays.x).toBe(0.1);
    expect(stays.y).toBe(0.1);
  });

  it("keeps a long note and a very small size", () => {
    const text = Array.from({ length: 6 }, () => "one two").join("\n");
    const mark = {
      type: "text" as const,
      color: "#ff3b30",
      x: 0,
      y: 0,
      size: 0.01,
      text,
      bold: false,
    };
    expect(labelLines(mark, 400, 400)).toHaveLength(6);
    expect(markFits(mark)).toBe(true);
    expect(markFits({ ...mark, size: 0.2, text: "Hi" })).toBe(true);
  });

  it("keeps a pen stroke that actually travels", () => {
    const mark = penMark(
      [
        { x: 0.1, y: 0.1 },
        { x: 0.1, y: 0.1 },
        { x: 0.4, y: 0.2 },
      ],
      "black"
    );
    expect(mark).toEqual({
      type: "pen",
      color: "#1c1c1e",
      weight: "medium",
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.4, y: 0.2 },
      ],
    });
    expect(
      shapeMark(
        "box",
        { x: 0.2, y: 0.2 },
        { x: 0.2, y: 0.5 },
        "red",
        false,
        200,
        200
      )
    ).toBeNull();
  });
});
