import { describe, expect, it } from "vitest";
import { packReviewLine, readReviewLine } from "../review-line";

describe("review line", () => {
  it("reads each time as a character offset and ignores the chip label", () => {
    const root = document.createElement("div");
    root.append(document.createTextNode("Move "));
    const chip = document.createElement("span");
    chip.dataset.reviewTime = "1";
    chip.dataset.atMs = "4000";
    chip.textContent = "0:04";
    root.append(chip, document.createTextNode("the caption"));
    const later = document.createElement("span");
    later.dataset.reviewTime = "1";
    later.dataset.atMs = "8000";
    later.textContent = "0:08";
    root.append(later);

    expect(readReviewLine(root)).toEqual({
      text: "Move the caption",
      marks: [
        { atMs: 4000, endMs: null, atIndex: 5 },
        { atMs: 8000, endMs: null, atIndex: 16 },
      ],
    });
  });

  it("keeps each time on the same character after trimming", () => {
    expect(
      packReviewLine("  Move the caption", [
        { atMs: 1000, endMs: null, atIndex: 7 },
        { atMs: 2000, endMs: 4000, atIndex: 18 },
      ])
    ).toEqual({
      text: "Move the caption",
      marks: [
        { atMs: 1000, endMs: null, atIndex: 5 },
        { atMs: 2000, endMs: 4000, atIndex: 16 },
      ],
    });
    expect(
      packReviewLine("   ", [{ atMs: 1, endMs: null, atIndex: 1 }])
    ).toEqual({
      text: "",
      marks: [],
    });
  });
});
