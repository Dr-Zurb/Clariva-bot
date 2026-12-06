import { describe, expect, it } from "vitest";
import {
  createEmptyRxFormFields,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import {
  PRESCRIBE_EXTRA_SECTIONS,
  isPrescribeSectionAvailable,
  placedIdsByTab,
  prescribeCustomSectionKind,
  prescribeCustomSections,
  prescribeDefaultSections,
  prescribeSectionHasVisitContent,
  prescribeSectionName,
  prescribeSectionTitle,
} from "@/lib/cockpit/prescribe-page";
import {
  PRESCRIBE_ALL_SECTIONS,
  resolvePrescribePage,
} from "@/lib/cockpit/prescribe-page-order";

/** The page for a doctor with nothing saved (pad-07 3.3: unchanged from Phase 1). */
function names(hasChart: boolean, fields: RxFormFields = createEmptyRxFormFields()) {
  const withContent = new Set(
    PRESCRIBE_ALL_SECTIONS.filter((s) => prescribeSectionHasVisitContent(s, fields)).map(
      prescribeSectionName,
    ),
  );
  return resolvePrescribePage({ hasChart, settings: null, withContent }).sections.map(
    prescribeSectionName,
  );
}

describe("prescribe-page (pad-04)", () => {
  it("has eleven sections with a chart, in the PP-3 order", () => {
    expect(names(true)).toEqual([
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
    ]);
  });

  it("without a chart replaces Patient background and Allergies with Past surgical history", () => {
    const list = prescribeDefaultSections(false).map(prescribeSectionName);
    expect(list[1]).toBe("subjective:past_surgical");
    expect(list).not.toContain("subjective:patient_background");
    expect(list).not.toContain("subjective:allergies");
    expect(list).toHaveLength(10);
  });

  it("adds an extra section with visit content after the eleven, in a fixed order", () => {
    const fields = {
      ...createEmptyRxFormFields(),
      clinicalNotes: "Dummy private note",
      familyHistory: "Dummy family history",
    } as RxFormFields;
    expect(names(true, fields).slice(11)).toEqual([
      "subjective:family_history",
      "plan:clinical_notes",
    ]);
  });

  it("never forces Known conditions in: it is chart data, not visit data", () => {
    const known = PRESCRIBE_EXTRA_SECTIONS.find(
      (s) => prescribeSectionName(s) === "assessment:known_conditions",
    )!;
    expect(prescribeSectionHasVisitContent(known, createEmptyRxFormFields())).toBe(false);
  });

  it("does not add Past surgical history as an extra when the patient has a chart", () => {
    const fields = {
      ...createEmptyRxFormFields(),
      pastSurgicalHistory: "Dummy appendicectomy",
    } as RxFormFields;
    expect(names(true, fields)).not.toContain("subjective:past_surgical");
    expect(
      isPrescribeSectionAvailable({ tab: "subjective", sectionId: "past_surgical" }, true),
    ).toBe(false);
  });

  it("groups section ids by tab in page order", () => {
    const grouped = placedIdsByTab(prescribeDefaultSections(true));
    expect(grouped.objective).toEqual(["vitals", "exam", "test_results"]);
    expect(grouped.subjective).toEqual([
      "patient_background",
      "allergies",
      "chief_complaints",
    ]);
    expect(grouped.assessment).toEqual(["diagnoses"]);
    expect(grouped.plan).toEqual(["investigations", "medications", "advice", "follow_up"]);
  });
});

describe("custom sections on the page (pad-10)", () => {
  const block = (id: string, title: string, body = "") => ({ id, title, body, children: [] });
  const fieldsWith = (over: Partial<RxFormFields>): RxFormFields => ({
    ...createEmptyRxFormFields(),
    ...over,
  });

  it("lists every custom section of all four kinds, in tab order, by title", () => {
    const fields = fieldsWith({
      planCustomSections: [block("00000000-0000-4000-8000-0000000000d1", "Diet chart")],
      customSubsections: [block("00000000-0000-4000-8000-0000000000a1", "Sleep")],
      objectiveCustomSections: [block("00000000-0000-4000-8000-0000000000b1", "")],
      assessmentCustomSections: [block("00000000-0000-4000-8000-0000000000c1", "Risk")],
    });
    const custom = prescribeCustomSections(fields);
    expect(custom.map(prescribeSectionName)).toEqual([
      "subjective:custom_block:00000000-0000-4000-8000-0000000000a1",
      "objective:custom_block:00000000-0000-4000-8000-0000000000b1",
      "assessment:custom_block:00000000-0000-4000-8000-0000000000c1",
      "plan:custom_block:00000000-0000-4000-8000-0000000000d1",
    ]);
    expect(custom.map(prescribeSectionTitle)).toEqual([
      "Sleep",
      "Untitled section",
      "Risk",
      "Diet chart",
    ]);
  });

  it("counts a body as visit content, not a title or a sub-section title", () => {
    const fields = fieldsWith({
      planCustomSections: [
        block("00000000-0000-4000-8000-0000000000d1", "Diet chart"),
        { id: "00000000-0000-4000-8000-0000000000d2", title: "Exercise", body: "", children: [{ id: "c", title: "Walk", body: "" }] },
        { id: "00000000-0000-4000-8000-0000000000d3", title: "Yoga", body: "", children: [{ id: "c", title: "", body: "Dummy 20 min" }] },
        block("00000000-0000-4000-8000-0000000000d4", "Rest", "Dummy two days"),
      ],
    });
    const has = prescribeCustomSections(fields).map((s) =>
      prescribeSectionHasVisitContent(s, fields),
    );
    expect(has).toEqual([false, false, true, true]);
  });

  it("is off the page until named in the order, and shows with content (PA-2, PA-3)", () => {
    const fields = fieldsWith({
      objectiveCustomSections: [block("00000000-0000-4000-8000-0000000000b1", "Gait"), block("00000000-0000-4000-8000-0000000000b2", "Pain score", "Dummy 4/10")],
    });
    const customSections = prescribeCustomSections(fields);
    const withContent = new Set(
      customSections.filter((s) => prescribeSectionHasVisitContent(s, fields)).map(prescribeSectionName),
    );
    const page = resolvePrescribePage({ hasChart: true, settings: null, withContent, customSections });
    const shown = page.sections.map(prescribeSectionName);
    expect(shown).not.toContain("objective:custom_block:00000000-0000-4000-8000-0000000000b1");
    expect(shown.at(-1)).toBe("objective:custom_block:00000000-0000-4000-8000-0000000000b2");
    expect(page.offPage.map(prescribeSectionName)).toContain("objective:custom_block:00000000-0000-4000-8000-0000000000b1");

    const placed = resolvePrescribePage({
      hasChart: true,
      settings: { order: ["objective:custom_block:00000000-0000-4000-8000-0000000000b1", "objective:vitals"], hidden: [] },
      withContent: new Set(),
      customSections,
    });
    expect(placed.sections.map(prescribeSectionName)).toEqual([
      "objective:custom_block:00000000-0000-4000-8000-0000000000b1",
      "objective:vitals",
    ]);
    expect(placedIdsByTab(placed.sections).objective).toEqual(["custom_block:00000000-0000-4000-8000-0000000000b1", "vitals"]);
  });

  it("names the SOAP tab only when two kinds share a title (3.4)", () => {
    const fields = fieldsWith({
      customSubsections: [block("00000000-0000-4000-8000-0000000000a1", "Notes")],
      planCustomSections: [block("00000000-0000-4000-8000-0000000000d1", "notes"), block("00000000-0000-4000-8000-0000000000d2", "Diet")],
      objectiveCustomSections: [block("00000000-0000-4000-8000-0000000000b1", "Diet ")],
    });
    const all = prescribeCustomSections(fields);
    expect(all.map((s) => prescribeCustomSectionKind(s, all))).toEqual([
      "Subjective",
      "Objective",
      "Plan",
      "Plan",
    ]);
    const single = prescribeCustomSections(fieldsWith({ planCustomSections: [block("00000000-0000-4000-8000-0000000000d1", "Notes")] }));
    expect(prescribeCustomSectionKind(single[0]!, single)).toBeNull();
  });
});
