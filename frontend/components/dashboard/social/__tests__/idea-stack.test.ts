import { describe, expect, it } from "vitest";

import {
  ideaAvoidTitles,
  leaveIdeaStack,
  liftIdeaStack,
  pushIdeaStack,
  showsIdeaSense,
} from "../idea-stack";

describe("idea stack", () => {
  it("puts the new batch on top and leaves an opened card out of undo", () => {
    const stack = pushIdeaStack([], ["a", "b"]);
    const shown = liftIdeaStack(
      [
        { id: "old", title: "Old" },
        { id: "b", title: "Second" },
        { id: "a", title: "First" },
      ],
      stack,
    );
    expect(shown.map((card) => card.id)).toEqual(["a", "b", "old"]);
    const opened = leaveIdeaStack(stack, "a");
    expect(opened).toEqual(["b"]);
    expect(showsIdeaSense("thoughts")).toBe(true);
    expect(showsIdeaSense("chosen")).toBe(false);
  });

  it("sends Ideas titles only, with the stack first", () => {
    expect(
      ideaAvoidTitles(
        [
          { id: "c", stage: "chosen", title: "Chosen title" },
          { id: "a", stage: "thoughts", title: "Fees" },
          { id: "b", stage: "thoughts", title: "Parents" },
        ],
        ["b"],
      ),
    ).toEqual(["Parents", "Fees"]);
  });
});
