import { describe, expect, it } from "vitest";
import { applyWordChanges, cutFollow, wordKeyFromFocus } from "../card-follow";

describe("card follow", () => {
  it("loads a new cut only when the box has no time", () => {
    expect(cutFollow(false)).toBe("apply");
    expect(cutFollow(true)).toBe("wait");
  });

  it("leaves the field in focus and copies the others", () => {
    const change = applyWordChanges(
      { script: "old", caption: "keep", note: "room two" },
      { script: "the new script", caption: "keep", note: "shorter" },
      "script"
    );
    expect(change.words.script).toBeUndefined();
    expect(change.note).toBe("shorter");
    expect(change.held).toEqual({ key: "script", label: "script", value: "the new script" });
    expect(JSON.stringify(change)).not.toContain("room two");
  });

  it("names a focused field from its label", () => {
    expect(wordKeyFromFocus("Caption", false)).toBe("caption");
    expect(wordKeyFromFocus("Title", true)).toBe("note");
    expect(wordKeyFromFocus("Title", false)).toBeNull();
  });
});
