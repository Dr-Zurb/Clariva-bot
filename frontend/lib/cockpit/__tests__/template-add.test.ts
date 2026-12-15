/** Adding a template's text, and the line that says what happened (TPL-D1). */

import { describe, expect, it, vi } from "vitest";
import {
  NOTHING_TO_ADD,
  addTemplateText,
  joinTemplateAdds,
  templateAddNotice,
} from "@/lib/cockpit/template-add";

describe("addTemplateText", () => {
  it("fills an empty box and goes under what is written", () => {
    expect(addTemplateText("", " Rest ")).toEqual({ value: "Rest", added: 1, skipped: 0 });
    expect(addTemplateText("Rest", "Drink fluids").value).toBe("Rest\nDrink fluids");
  });

  it("leaves out lines already written", () => {
    expect(addTemplateText("Rest\nDrink fluids", "drink fluids\nSteam twice a day").value).toBe(
      "Rest\nDrink fluids\nSteam twice a day",
    );
    expect(addTemplateText("Rest", "Rest")).toEqual({ value: "Rest", added: 0, skipped: 1 });
  });
});

describe("templateAddNotice", () => {
  it("counts what was added and what was left as written", () => {
    expect(templateAddNotice("medicines", "Viral fever", { added: 4, skipped: 0 })).toBe(
      "Added 4 medicines from “Viral fever”",
    );
    expect(templateAddNotice("medicines", "Viral fever", { added: 1, skipped: 2 })).toBe(
      "Added 1 medicine from “Viral fever” · 2 already there, left as written",
    );
    expect(templateAddNotice("advice", "Fever advice", { added: 1, skipped: 0 })).toBe(
      "Added “Fever advice”",
    );
  });

  it("says why nothing was added", () => {
    const nothing = { added: 0, skipped: 1 };
    expect(templateAddNotice("medicines", "X", nothing)).toBe("Everything in “X” is already here");
    expect(templateAddNotice("exam_systemic", "X", nothing)).toBe(
      "Already filled in here, so “X” was not added",
    );
    expect(templateAddNotice("family_history", "X", { ...nothing, markedNone: true })).toBe(
      "This section is marked “None”, so “X” was not added",
    );
    expect(templateAddNotice("known_conditions", "X", { ...nothing, failed: 2 })).toBe(
      "Could not add “X”. Check the connection and try again",
    );
  });

  it("owns up to what could not be added", () => {
    expect(
      templateAddNotice("known_conditions", "X", { added: 1, skipped: 0, failed: 1 }),
    ).toBe("Added 1 condition from “X” · 1 could not be added");
  });
});

describe("joinTemplateAdds", () => {
  it("makes one Undo that goes back to before the first part", () => {
    const rows = vi.fn();
    const onChart = vi.fn();
    const { undo } = joinTemplateAdds([
      NOTHING_TO_ADD,
      {
        ...NOTHING_TO_ADD,
        added: 1,
        undo: { before: { advice: "" }, after: { advice: "Rest" }, onUndo: rows },
      },
      { ...NOTHING_TO_ADD, added: 1, undo: { onUndo: onChart } },
      {
        ...NOTHING_TO_ADD,
        added: 1,
        undo: {
          before: { advice: "Rest", clinicalNotes: "" },
          after: { advice: "Rest\nFluids", clinicalNotes: "Dummy" },
        },
      },
    ]);
    expect(undo?.before).toEqual({ advice: "", clinicalNotes: "" });
    expect(undo?.after).toEqual({ advice: "Rest\nFluids", clinicalNotes: "Dummy" });
    undo?.onUndo?.();
    expect(rows).toHaveBeenCalledTimes(1);
    expect(onChart).toHaveBeenCalledTimes(1);
  });

  it("has no Undo when nothing was added", () => {
    expect(joinTemplateAdds([NOTHING_TO_ADD, NOTHING_TO_ADD]).undo).toBeUndefined();
  });
});
