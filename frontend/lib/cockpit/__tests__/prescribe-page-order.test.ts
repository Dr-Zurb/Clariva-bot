/**
 * prescribe-pad · pad-07 — the Prescribe page's own order and hidden list.
 * No patient data: dummy text only.
 */

import { describe, expect, it, vi } from "vitest";
import {
  createEmptyRxFormFields,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import {
  prescribeSectionHasVisitContent,
  prescribeSectionName,
} from "@/lib/cockpit/prescribe-page";
import {
  PRESCRIBE_ALL_SECTIONS,
  hidePrescribeSection,
  movePrescribeSection,
  resetPrescribePage,
  resolvePrescribePage,
  resolvePrescribePageNames,
  savePrescribePageSettings,
  showPrescribeSection,
  stepPrescribeSection,
  type PrescribePageSettings,
} from "@/lib/cockpit/prescribe-page-order";
import type { PrescribeSectionName } from "@/types/doctor-settings";

const api = vi.hoisted(() => ({ patchDoctorSettings: vi.fn() }));
vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, ...api };
});

const PP3: PrescribeSectionName[] = [
  "objective:vitals",
  "subjective:patient_background",
  "subjective:allergies",
  "subjective:chief_complaints",
  "objective:exam",
  "objective:test_results",
  "assessment:diagnoses",
  "plan:investigations",
  "plan:medications",
  "plan:advice",
  "plan:follow_up",
];

function page(
  settings: PrescribePageSettings | null,
  opts: { hasChart?: boolean; withContent?: PrescribeSectionName[] } = {},
) {
  const result = resolvePrescribePage({
    hasChart: opts.hasChart ?? true,
    settings,
    withContent: new Set(opts.withContent ?? []),
  });
  return {
    shown: result.sections.map(prescribeSectionName),
    offPage: result.offPage.map(prescribeSectionName),
  };
}

describe("prescribe-page-order (pad-07)", () => {
  it("1.1 / 3.3 is the PP-3 list when nothing is saved", () => {
    expect(page(null).shown).toEqual(PP3);
    expect(page({ order: [], hidden: [] }).shown).toEqual(PP3);
  });

  it("1.2 uses a saved order as it is, and ignores a name that no longer exists", () => {
    const order = [
      "assessment:diagnoses",
      "plan:retired_section",
      "objective:vitals",
      "plan:medications",
      "assessment:diagnoses",
    ] as PrescribeSectionName[];
    expect(page({ order, hidden: [] }).shown).toEqual([
      "assessment:diagnoses",
      "objective:vitals",
      "plan:medications",
    ]);
  });

  it("1.3 leaves a section the saved order does not mention off the page, for Manage sections", () => {
    const { shown, offPage } = page({ order: ["plan:medications"], hidden: [] });
    expect(shown).toEqual(["plan:medications"]);
    expect(offPage).toContain("objective:vitals");
    expect(offPage).toContain("subjective:family_history");
    expect(offPage).not.toContain("plan:medications");
  });

  it("hides what the hidden list names, and lists it for Manage sections", () => {
    const { shown, offPage } = page({ order: [], hidden: ["plan:advice"] });
    expect(shown).toEqual(PP3.filter((n) => n !== "plan:advice"));
    expect(offPage).toContain("plan:advice");
  });

  it("1.4 without a chart, Past surgical history takes the first place of Patient background and Allergies", () => {
    const order = [
      "plan:medications",
      "subjective:allergies",
      "objective:vitals",
      "subjective:patient_background",
    ] as PrescribeSectionName[];
    const { shown, offPage } = page({ order, hidden: [] }, { hasChart: false });
    expect(shown).toEqual(["plan:medications", "subjective:past_surgical", "objective:vitals"]);
    expect(offPage).not.toContain("subjective:patient_background");
    expect(offPage).not.toContain("subjective:allergies");
  });

  it("1.4 without a chart and nothing saved, matches the Phase 1 page", () => {
    expect(page(null, { hasChart: false }).shown).toEqual([
      "objective:vitals",
      "subjective:past_surgical",
      ...PP3.slice(3),
    ]);
  });

  it("1.4 Past surgical history is hidden only when every place it takes is hidden", () => {
    const hiddenBoth = page(
      { order: [], hidden: ["subjective:patient_background", "subjective:allergies"] },
      { hasChart: false },
    );
    expect(hiddenBoth.shown).not.toContain("subjective:past_surgical");
    const hiddenOne = page(
      { order: [], hidden: ["subjective:patient_background"] },
      { hasChart: false },
    );
    expect(hiddenOne.shown[1]).toBe("subjective:past_surgical");
  });

  it("1.4 a saved Past surgical history place is kept without a chart", () => {
    const order = [
      "subjective:patient_background",
      "plan:medications",
      "subjective:past_surgical",
    ] as PrescribeSectionName[];
    expect(page({ order, hidden: [] }, { hasChart: false }).shown).toEqual([
      "plan:medications",
      "subjective:past_surgical",
    ]);
  });

  it("1.5 a hidden section that holds something shows at its place in the order", () => {
    const { shown } = page(
      { order: [], hidden: ["assessment:diagnoses"] },
      { withContent: ["assessment:diagnoses"] },
    );
    expect(shown).toEqual(PP3);
  });

  it("1.5 a section not in the order that holds something shows below the last section", () => {
    const { shown } = page(
      { order: ["plan:medications", "objective:vitals"], hidden: [] },
      { withContent: ["plan:clinical_notes", "assessment:diagnoses"] },
    );
    expect(shown).toEqual([
      "plan:medications",
      "objective:vitals",
      "assessment:diagnoses",
      "plan:clinical_notes",
    ]);
  });

  it("3.2 matches a custom section by its tab, never another tab's section with the same id", () => {
    const result = resolvePrescribePageNames({
      available: ["plan:medications", "plan:custom_block:dummy-1"],
      defaultOrder: ["plan:medications"],
      hasChart: true,
      settings: {
        order: ["subjective:custom_block:dummy-1", "plan:medications"],
        hidden: [],
      },
      withContent: new Set(["assessment:custom_block:dummy-1"]),
    });
    expect(result.shown).toEqual(["plan:medications"]);
    expect(result.offPage).toEqual(["plan:custom_block:dummy-1"]);
  });
});

describe("moving a section (pad-08)", () => {
  function names(
    settings: PrescribePageSettings | null,
    opts: { hasChart?: boolean; withContent?: PrescribeSectionName[] } = {},
  ) {
    return resolvePrescribePage({
      hasChart: opts.hasChart ?? true,
      settings,
      withContent: new Set(opts.withContent ?? []),
    }).names;
  }

  it("moves across groups, before or after", () => {
    const next = movePrescribeSection(names(null), "objective:vitals", "plan:medications", "after");
    expect(page(next).shown).toEqual([
      ...PP3.slice(1, 9),
      "objective:vitals",
      "plan:advice",
      "plan:follow_up",
    ]);
    expect(next.hidden).toEqual([]);
  });

  it("keeps a hidden section's place when others move around it", () => {
    const start = { order: [...PP3], hidden: ["plan:advice"] as PrescribeSectionName[] };
    const next = movePrescribeSection(names(start), "plan:follow_up", "plan:medications", "before");
    expect(next.order.slice(-4)).toEqual([
      "plan:investigations",
      "plan:follow_up",
      "plan:medications",
      "plan:advice",
    ]);
    expect(next.hidden).toEqual(["plan:advice"]);
  });

  it("steps one place up or down, and does nothing at either end", () => {
    expect(page(stepPrescribeSection(names(null), "plan:advice", "down")!).shown.slice(-2)).toEqual([
      "plan:follow_up",
      "plan:advice",
    ]);
    expect(stepPrescribeSection(names(null), "objective:vitals", "up")).toBeNull();
    expect(stepPrescribeSection(names(null), "plan:follow_up", "down")).toBeNull();
  });

  it("a section shown only for its content joins the order but stays hidden", () => {
    const start = names(null, { withContent: ["plan:referral"] });
    const next = stepPrescribeSection(start, "plan:referral", "up")!;
    expect(next.order.slice(-2)).toEqual(["plan:referral", "plan:follow_up"]);
    expect(next.hidden).toEqual(["plan:referral"]);
    // On a visit where it is empty, it is not on the page.
    expect(page(next).shown).not.toContain("plan:referral");
  });

  it("a move on a visit without a chart keeps Patient background and Allergies for chart visits", () => {
    const next = stepPrescribeSection(names(null, { hasChart: false }), "objective:vitals", "down")!;
    expect(next.order).toContain("subjective:patient_background");
    expect(next.order).toContain("subjective:allergies");
    expect(page(next).shown.slice(0, 4)).toEqual([
      "subjective:patient_background",
      "objective:vitals",
      "subjective:allergies",
      "subjective:chief_complaints",
    ]);
  });
});

describe("hide, show and reset (pad-09)", () => {
  function names(
    settings: PrescribePageSettings | null,
    opts: { hasChart?: boolean; withContent?: PrescribeSectionName[] } = {},
  ) {
    return resolvePrescribePage({
      hasChart: opts.hasChart ?? true,
      settings,
      withContent: new Set(opts.withContent ?? []),
    }).names;
  }

  it("hiding keeps the section's place for later", () => {
    const next = hidePrescribeSection(names(null), "plan:advice");
    expect(next.order).toEqual(PP3);
    expect(next.hidden).toEqual(["plan:advice"]);
    expect(page(next).shown).not.toContain("plan:advice");
  });

  it("bringing a section in puts it at the bottom", () => {
    const hidden = hidePrescribeSection(names(null), "objective:vitals");
    const back = showPrescribeSection(names(hidden), "objective:vitals");
    expect(page(back).shown).toEqual([...PP3.slice(1), "objective:vitals"]);
    const extra = showPrescribeSection(names(null), "subjective:family_history");
    expect(page(extra).shown.at(-1)).toBe("subjective:family_history");
  });

  it("un-hiding a section already on the page for its content keeps its place", () => {
    const hidden = hidePrescribeSection(names(null), "assessment:diagnoses");
    const withNote = names(hidden, { withContent: ["assessment:diagnoses"] });
    expect(withNote.shown).toEqual(PP3);
    const back = showPrescribeSection(withNote, "assessment:diagnoses");
    expect(page(back).shown).toEqual(PP3);
  });

  it("without a chart, Past surgical history can be brought back when both its places are hidden", () => {
    const start = names(
      { order: [], hidden: ["subjective:patient_background", "subjective:allergies"] },
      { hasChart: false },
    );
    expect(start.shown).not.toContain("subjective:past_surgical");
    const next = showPrescribeSection(start, "subjective:past_surgical");
    expect(page(next, { hasChart: false }).shown.at(-1)).toBe("subjective:past_surgical");
  });

  it("reset is the default page", () => {
    expect(page(resetPrescribePage()).shown).toEqual(PP3);
  });
});

describe("visit content for the page (PA-3)", () => {
  function contentNames(fields: RxFormFields) {
    return PRESCRIBE_ALL_SECTIONS.filter((s) => prescribeSectionHasVisitContent(s, fields)).map(
      prescribeSectionName,
    );
  }

  it("an empty visit holds nothing", () => {
    expect(contentNames(createEmptyRxFormFields())).toEqual([]);
  });

  it("sees what is written in the eleven, not chart data", () => {
    const fields = {
      ...createEmptyRxFormFields(),
      advice: "Dummy advice",
      diagnoses: [{ id: "d1", label: "Dummy diagnosis" }],
    } as unknown as RxFormFields;
    const names = contentNames(fields);
    expect(names).toContain("plan:advice");
    expect(names).not.toContain("subjective:patient_background");
    expect(names).not.toContain("subjective:allergies");
    expect(names).not.toContain("assessment:known_conditions");
  });
});

describe("saving the page's lists (pad-07 2.3, 2.4)", () => {
  it("writes only the Prescribe keys and returns what was saved", async () => {
    api.patchDoctorSettings.mockResolvedValueOnce({
      success: true,
      data: {
        settings: {
          prescribe_section_order: ["plan:medications"],
          prescribe_section_hidden: ["plan:advice"],
        },
      },
    });
    const saved = await savePrescribePageSettings("test-token", {
      order: ["plan:medications"],
      hidden: ["plan:advice"],
    });
    expect(api.patchDoctorSettings).toHaveBeenCalledWith("test-token", {
      prescribe_section_order: ["plan:medications"],
      prescribe_section_hidden: ["plan:advice"],
    });
    expect(saved).toEqual({ order: ["plan:medications"], hidden: ["plan:advice"] });
  });

  it("lets the caller know a save failed", async () => {
    api.patchDoctorSettings.mockRejectedValueOnce(new Error("Request failed"));
    await expect(
      savePrescribePageSettings("test-token", { hidden: ["plan:advice"] }),
    ).rejects.toThrow();
  });
});
