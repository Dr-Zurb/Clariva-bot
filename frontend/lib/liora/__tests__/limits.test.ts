import { describe, expect, it } from "vitest";
import { questionsLeftLine } from "@/lib/liora/limits";

describe("questionsLeftLine", () => {
  it.each([
    // [left now, left in total, line]
    [21, undefined, null],
    [20, undefined, "20 questions left today."],
    [1, null, "1 question left today."],
    [0, undefined, null],
    // Free start: the total decides once it is the smaller number.
    [100, 243, null],
    [31, 31, null],
    [30, 30, "30 free questions left."],
    [1, 1, "1 free question left."],
    [5, 25, "5 questions left today."],
    [0, 0, null],
  ])("%s now, %s in total", (asksLeft, freeLeft, line) => {
    expect(questionsLeftLine({ asksLeft, freeLeft })).toBe(line);
  });
});
