import { describe, expect, it } from "vitest";
import {
  downloadName,
  findMatches,
  fitPageZoom,
  matchBoxes,
  readPageText,
  stepZoom,
  turnRight,
  turnedRatio,
} from "@/lib/cockpit/attachment-viewer";
import type { PdfPage } from "@/lib/cockpit/report-pdf";

function item(str: string, x: number, y: number, hasEOL = false) {
  return {
    str,
    transform: [10, 0, 0, 10, x, y],
    width: str.length * 5,
    height: 10,
    hasEOL,
  };
}

/** A 200 × 400 page whose points map straight to the screen, top down. */
function page(items: ReturnType<typeof item>[]): PdfPage {
  return {
    rotate: 0,
    getViewport: () => ({
      width: 200,
      height: 400,
      convertToViewportPoint: (x: number, y: number) => [x, 400 - y],
    }),
    getTextContent: async () => ({ items }),
    render: () => ({ cancel: () => undefined, promise: Promise.resolve() }),
  };
}

describe("zoom and fit", () => {
  it("steps through set sizes and stops at the ends", () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.75);
    // A pinch can leave an in-between size; the buttons go to the next set one.
    expect(stepZoom(1.37, 1)).toBe(1.5);
    expect(stepZoom(1.37, -1)).toBe(1.25);
    expect(stepZoom(5, 1)).toBe(5);
    expect(stepZoom(0.25, -1)).toBe(0.25);
  });

  it("fits a page whole, and never wider than the popup", () => {
    expect(fitPageZoom(0.5, { width: 800, height: 800 })).toBe(0.5);
    expect(fitPageZoom(2, { width: 800, height: 800 })).toBe(1);
    expect(fitPageZoom(0.5, { width: 0, height: 0 })).toBe(1);
  });

  it("turns a page right, swapping its shape", () => {
    expect(turnRight(0)).toBe(90);
    expect(turnRight(270)).toBe(0);
    expect(turnedRatio(0.5, 90)).toBe(2);
    expect(turnedRatio(0.5, 180)).toBe(0.5);
  });
});

describe("find", () => {
  it("finds words in any case, also when the PDF splits them", async () => {
    const first = await readPageText(
      page([item("Haemo", 20, 300), item("globin", 45, 300, true)])
    );
    const second = await readPageText(
      page([item("HAEMOGLOBIN 11.3", 20, 100)])
    );

    const matches = findMatches([first, second], " haemoglobin ");
    expect(matches.map((match) => match.pageIndex)).toEqual([0, 1]);
    expect(findMatches([first, second], "  ")).toEqual([]);

    // Split over two pieces of text: one box on each.
    expect(
      matchBoxes(matches[0]!, first, page([]), 0).map((box) => box.left)
    ).toEqual([10, 22.5]);
  });

  it("boxes only the matching part of a line", async () => {
    const target = page([item("WBC 8.2", 20, 200)]);
    const text = await readPageText(target);
    const [match] = findMatches([text], "8.2");
    const [box] = matchBoxes(match!, text, target, 0);
    expect(box!.left).toBeCloseTo(20);
    expect(box!.width).toBeCloseTo(7.5);
    expect(box!.top).toBeCloseTo(47.625);
    expect(box!.height).toBeCloseTo(3);
  });
});

describe("downloadName", () => {
  it("keeps a real file name and completes one without an ending", () => {
    expect(downloadName("cbc.pdf", "application/pdf")).toBe("cbc.pdf");
    expect(downloadName("Lab report · 12/12 · Us", "image/jpeg")).toBe(
      "Lab report · 12-12 · Us.jpg"
    );
    expect(downloadName("", null)).toBe("file");
  });
});
