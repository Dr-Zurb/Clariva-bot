/**
 * prescribe-pad: the Prescribe page's sections (PP-3, PP-13).
 *
 * A Prescribe section is named `${tab}:${sectionId}` — the same key the
 * placement uses (`placementKey`) and the doctor's account stores
 * (`prescribe_section_order`, backend `types/prescribe-section-order.ts`).
 */

import type { RxFormFields } from "@/components/cockpit/rx/RxFormContext";
import type { PlacementTab } from "@/components/cockpit/rx/placement/SectionPlacement";
import {
  SUBJECTIVE_SECTION_LABELS,
  isCustomBlockSectionId,
  type StaticSubjectiveSectionId,
  type SubjectiveSectionId,
} from "@/lib/cockpit/subjective-section-order";
import {
  OBJECTIVE_SECTION_LABELS,
  type ObjectiveSectionId,
  type StaticObjectiveSectionId,
} from "@/lib/cockpit/objective-section-order";
import {
  ASSESSMENT_SECTION_LABELS,
  type AssessmentSectionId,
  type StaticAssessmentSectionId,
} from "@/lib/cockpit/assessment-section-order";
import {
  PLAN_SECTION_LABELS,
  type PlanSectionId,
  type StaticPlanSectionId,
} from "@/lib/cockpit/plan-section-order";
import type { PrescribeSectionName } from "@/types/doctor-settings";
import { scopeHasContent } from "@/lib/cockpit/apply-subjective-template";
import { assessmentScopeHasContent } from "@/lib/cockpit/apply-assessment-template";
import {
  adviceScopeHasContent,
  clinicalNotesScopeHasContent,
  followUpScopeHasContent,
  referralScopeHasContent,
} from "@/lib/cockpit/apply-plan-template";
import { objectiveScopeHasContent } from "@/lib/cockpit/apply-objective-template";
import { investigationsScopeHasContent } from "@/lib/cockpit/apply-investigations-template";
import { medicinesScopeHasContent } from "@/lib/cockpit/apply-medicines-template";

/** A custom section the doctor has in this visit, of one of the four kinds (pad-10). */
export interface PrescribeCustomSection {
  tab: PlacementTab;
  sectionId: `custom_block:${string}`;
  custom: { id: string; title: string };
}

export type PrescribeSection =
  | { tab: "subjective"; sectionId: StaticSubjectiveSectionId }
  | { tab: "objective"; sectionId: StaticObjectiveSectionId }
  | { tab: "assessment"; sectionId: StaticAssessmentSectionId }
  | { tab: "plan"; sectionId: StaticPlanSectionId }
  | PrescribeCustomSection;

export function isPrescribeCustomSection(
  section: PrescribeSection,
): section is PrescribeCustomSection {
  return "custom" in section;
}

export function prescribeSectionName(section: PrescribeSection): PrescribeSectionName {
  return `${section.tab}:${section.sectionId}`;
}

const CUSTOM_LISTS = [
  ["subjective", "customSubsections"],
  ["objective", "objectiveCustomSections"],
  ["assessment", "assessmentCustomSections"],
  ["plan", "planCustomSections"],
] as const;

/**
 * The custom sections in this visit, all four kinds, in tab order (pad-10).
 * Each is placed from its own list; nothing is copied (PP-4).
 */
export function prescribeCustomSections(
  fields: Pick<
    RxFormFields,
    "customSubsections" | "objectiveCustomSections" | "assessmentCustomSections" | "planCustomSections"
  >,
): PrescribeCustomSection[] {
  const out: PrescribeCustomSection[] = [];
  for (const [tab, key] of CUSTOM_LISTS) {
    for (const block of fields[key] ?? []) {
      const sectionId = `custom_block:${block.id}`;
      // The same rule the tabs use, so the page never asks a tab to place a
      // section it would not render (ids are UUIDs).
      if (!isCustomBlockSectionId(sectionId)) continue;
      out.push({
        tab,
        sectionId: `custom_block:${block.id}`,
        custom: { id: block.id, title: block.title },
      });
    }
  }
  return out;
}

const UNTITLED_CUSTOM_SECTION = "Untitled section";

const SOAP_TAB_TITLES: Record<PlacementTab, string> = {
  subjective: "Subjective",
  objective: "Objective",
  assessment: "Assessment",
  plan: "Plan",
};

/**
 * For Manage sections (pad-10 3.4): a custom section's SOAP tab, only when
 * another custom section of a different kind has the same title. `null`
 * otherwise, so the menu stays short.
 */
export function prescribeCustomSectionKind(
  section: PrescribeSection,
  all: readonly PrescribeSection[],
): string | null {
  if (!isPrescribeCustomSection(section)) return null;
  const title = prescribeSectionTitle(section).toLowerCase();
  const clash = all.some(
    (other) =>
      isPrescribeCustomSection(other) &&
      other.tab !== section.tab &&
      prescribeSectionTitle(other).toLowerCase() === title,
  );
  return clash ? SOAP_TAB_TITLES[section.tab] : null;
}

/** The section's title, the same one its SOAP tab shows. */
export function prescribeSectionTitle(section: PrescribeSection): string {
  if (isPrescribeCustomSection(section)) {
    return section.custom.title.trim() || UNTITLED_CUSTOM_SECTION;
  }
  switch (section.tab) {
    case "subjective":
      return SUBJECTIVE_SECTION_LABELS[section.sectionId];
    case "objective":
      return OBJECTIVE_SECTION_LABELS[section.sectionId];
    case "assessment":
      return ASSESSMENT_SECTION_LABELS[section.sectionId];
    case "plan":
      return PLAN_SECTION_LABELS[section.sectionId];
  }
}

/** PP-3: the eleven sections, in the owner's order, for a visit with a chart. */
export const PRESCRIBE_DEFAULT_SECTIONS: readonly PrescribeSection[] = [
  { tab: "objective", sectionId: "vitals" },
  { tab: "subjective", sectionId: "patient_background" },
  { tab: "subjective", sectionId: "allergies" },
  { tab: "subjective", sectionId: "chief_complaints" },
  { tab: "objective", sectionId: "exam" },
  { tab: "objective", sectionId: "test_results" },
  { tab: "assessment", sectionId: "diagnoses" },
  { tab: "plan", sectionId: "investigations" },
  { tab: "plan", sectionId: "medications" },
  { tab: "plan", sectionId: "advice" },
  { tab: "plan", sectionId: "follow_up" },
];

/**
 * Sections reached from Manage sections (pad-09). PP-13: one that holds
 * something for this visit is shown on the page anyway (`prescribe-page-order`).
 * Known conditions is chart data, not visit data, so it is never forced in.
 */
export const PRESCRIBE_EXTRA_SECTIONS: readonly PrescribeSection[] = [
  { tab: "subjective", sectionId: "past_surgical" },
  { tab: "subjective", sectionId: "family_history" },
  { tab: "subjective", sectionId: "social_history" },
  { tab: "subjective", sectionId: "free_text_notes" },
  { tab: "objective", sectionId: "notes" },
  { tab: "assessment", sectionId: "known_conditions" },
  { tab: "assessment", sectionId: "assessment_notes" },
  { tab: "plan", sectionId: "referral" },
  { tab: "plan", sectionId: "clinical_notes" },
];

/** Patient background and Allergies need a chart (as in Subjective). */
const CHART_ONLY: ReadonlySet<string> = new Set([
  "subjective:patient_background",
  "subjective:allergies",
]);

/** Past surgical history is its own section only without a chart; with one it
 * lives inside Patient background (`resolveStaticSectionIds`). */
const NO_CHART_ONLY: ReadonlySet<string> = new Set(["subjective:past_surgical"]);

/** Whether the section exists for this visit, as in its SOAP tab. */
export function isPrescribeSectionAvailable(
  section: PrescribeSection,
  hasChart: boolean,
): boolean {
  const name = prescribeSectionName(section);
  if (hasChart) return !NO_CHART_ONLY.has(name);
  return !CHART_ONLY.has(name);
}

/**
 * The default page for this visit. Without a chart, Patient background and
 * Allergies give way to Past surgical history, in their place (PP-3 safeguard).
 */
export function prescribeDefaultSections(hasChart: boolean): PrescribeSection[] {
  if (hasChart) return [...PRESCRIBE_DEFAULT_SECTIONS];
  const result: PrescribeSection[] = [];
  for (const section of PRESCRIBE_DEFAULT_SECTIONS) {
    const name = prescribeSectionName(section);
    if (!CHART_ONLY.has(name)) {
      result.push(section);
      continue;
    }
    if (name === "subjective:patient_background") {
      result.push({ tab: "subjective", sectionId: "past_surgical" });
    }
  }
  return result;
}

/**
 * True when the section holds something typed for this visit (PP-13, PA-3).
 * Patient background, Allergies and Known conditions are chart data, not visit
 * data, so they are never forced onto the page.
 */
export function prescribeSectionHasVisitContent(
  section: PrescribeSection,
  fields: RxFormFields,
): boolean {
  if (isPrescribeCustomSection(section)) {
    // Titles (the section's and its sub-sections') come from the doctor's
    // defaults and stay when a visit is cleared, so only a body is visit
    // content — the same rule as clearing a tab (`apply-plan-template.ts`).
    const list = CUSTOM_LISTS.find(([tab]) => tab === section.tab)![1];
    const block = (fields[list] ?? []).find((b) => b.id === section.custom.id);
    if (!block) return false;
    return (
      Boolean(block.body?.trim()) ||
      (block.children ?? []).some((child) => Boolean(child.body?.trim()))
    );
  }
  switch (prescribeSectionName(section)) {
    case "objective:vitals":
      return objectiveScopeHasContent("vitals", fields);
    case "subjective:chief_complaints":
      return scopeHasContent("chief_complaints", fields);
    case "objective:exam":
      return objectiveScopeHasContent("exam_systemic", fields);
    case "objective:test_results":
      return (
        objectiveScopeHasContent("test_results", fields) || Boolean(fields.testResults.trim())
      );
    case "assessment:diagnoses":
      return assessmentScopeHasContent("diagnoses", fields);
    case "plan:investigations":
      return investigationsScopeHasContent(fields);
    case "plan:medications":
      return medicinesScopeHasContent(fields);
    case "plan:advice":
      return adviceScopeHasContent(fields);
    case "plan:follow_up":
      return followUpScopeHasContent(fields);
    case "subjective:past_surgical":
      return scopeHasContent("past_surgical", fields);
    case "subjective:family_history":
      return scopeHasContent("family_history", fields);
    case "subjective:social_history":
      return scopeHasContent("social_history", fields);
    case "subjective:free_text_notes":
      return scopeHasContent("free_text_notes", fields);
    case "objective:notes":
      return objectiveScopeHasContent("objective_notes", fields);
    case "assessment:assessment_notes":
      return assessmentScopeHasContent("assessment_notes", fields);
    case "plan:referral":
      return referralScopeHasContent(fields);
    case "plan:clinical_notes":
      return clinicalNotesScopeHasContent(fields);
    default:
      return false;
  }
}

/** Section ids per tab, in page order — what each tab mounts in placed mode. */
export function placedIdsByTab(sections: readonly PrescribeSection[]): {
  subjective: SubjectiveSectionId[];
  objective: ObjectiveSectionId[];
  assessment: AssessmentSectionId[];
  plan: PlanSectionId[];
} {
  const out = {
    subjective: [] as SubjectiveSectionId[],
    objective: [] as ObjectiveSectionId[],
    assessment: [] as AssessmentSectionId[],
    plan: [] as PlanSectionId[],
  };
  for (const section of sections) {
    switch (section.tab) {
      case "subjective":
        out.subjective.push(section.sectionId);
        break;
      case "objective":
        out.objective.push(section.sectionId);
        break;
      case "assessment":
        out.assessment.push(section.sectionId);
        break;
      case "plan":
        out.plan.push(section.sectionId);
        break;
    }
  }
  return out;
}

export type { PlacementTab };
