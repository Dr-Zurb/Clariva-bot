/**
 * The doctor's own templates as rows in a section's search box (TPL-D1).
 * Matched by name only, so a row is never a surprise.
 */

import { resolveExamSystem } from "@/lib/cockpit/exam-schema";
import { normalizeDiagnoses } from "@/lib/cockpit/diagnoses";
import {
  resolveFamilyHistoryForCarryForward,
  resolvePastSurgicalHistoryForCarryForward,
} from "@/lib/cockpit/carry-forward-subjective";
import {
  FAMILY_HISTORY_SINGLE_RELATIVE_ROWS,
  familyHistoryEntryLabel,
  getFamilyHistoryRelativeEntries,
  getFamilyHistorySiblingCards,
  getOtherRelativeEntries,
} from "@/lib/cockpit/family-history";
import { pastSurgicalProcedureEntryLabel } from "@/lib/cockpit/past-surgical-history";
import { countTemplateItems } from "@/lib/cockpit/template-add";
import { testResultsToFillIn } from "@/lib/cockpit/test-results";
import type { DoctorRxTemplate, RxTemplateScope } from "@/types/rx-template";

/** Sections whose search box offers templates. Allergies is left out on purpose. */
export type SearchableTemplateScope = Extract<
  RxTemplateScope,
  | "medicines"
  | "exam_systemic"
  | "diagnoses"
  | "chief_complaints"
  | "test_results"
  | "family_history"
  | "past_surgical"
  | "past_medical"
  | "known_conditions"
  | "referral"
>;

export const TEMPLATE_SUGGESTION_MIN_QUERY = 2;
export const TEMPLATE_SUGGESTION_CAP = 3;
const PREVIEW_ITEMS = 4;

export interface SectionTemplateSuggestion {
  id: string;
  label: string;
  /** The first few things inside. */
  detail?: string;
  badge: string;
  /** Enter never takes this row unless the doctor moved to it. */
  pickOnly: true;
  template: DoctorRxTemplate;
}

export function normalizeSuggestionText(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

/** 3 = the whole name, 2 = starts with, 1 = somewhere inside, 0 = no match. */
export function suggestionMatchQuality(terms: readonly string[], query: string): number {
  let best = 0;
  for (const raw of terms) {
    const term = normalizeSuggestionText(raw);
    if (term === query) return 3;
    if (term.startsWith(query)) best = 2;
    else if (best === 0 && term.includes(query)) best = 1;
  }
  return best;
}

/** "A, B, C, D, +2" */
export function previewTemplateItems(items: readonly string[]): string {
  const shown = items.slice(0, PREVIEW_ITEMS).join(", ");
  const more = items.length - PREVIEW_ITEMS;
  return more > 0 ? `${shown}, +${more}` : shown;
}

/** Names of what the template would add to this section. */
export function sectionTemplateItems(
  template: DoctorRxTemplate,
  scope: SearchableTemplateScope,
): string[] {
  const named = (names: readonly (string | null | undefined)[]): string[] =>
    names.map((name) => name?.trim() ?? "").filter(Boolean);

  switch (scope) {
    case "medicines":
      return named((template.medicines_json ?? []).map((m) => m.medicineName));
    case "exam_systemic":
      return named(
        (template.objective_json?.examinationJson ?? []).map(
          (row) => resolveExamSystem(row.systemId).label,
        ),
      );
    case "diagnoses":
      return normalizeDiagnoses(template.assessment_json?.diagnoses).map((d) => d.label);
    case "chief_complaints":
      return named((template.subjective_json?.complaints ?? []).map((c) => c.name));
    case "test_results":
      return testResultsToFillIn(template.objective_json?.testResultsJson).map((r) => r.name);
    case "family_history": {
      const family = resolveFamilyHistoryForCarryForward(template.subjective_json ?? {});
      if (!family) return [];
      return [
        ...FAMILY_HISTORY_SINGLE_RELATIVE_ROWS.flatMap((row) =>
          getFamilyHistoryRelativeEntries(family, row.key).map(
            (entry) => `${row.label}: ${familyHistoryEntryLabel(entry)}`,
          ),
        ),
        ...getFamilyHistorySiblingCards(family).flatMap((card) =>
          card.entries.map((entry) => `Sibling: ${familyHistoryEntryLabel(entry)}`),
        ),
        ...getOtherRelativeEntries(family).map(
          (entry) => `${family.other?.trim() || "Other"}: ${familyHistoryEntryLabel(entry)}`,
        ),
      ];
    }
    case "past_surgical": {
      const surgical = resolvePastSurgicalHistoryForCarryForward(template.subjective_json ?? {});
      return (surgical?.procedures ?? []).map(pastSurgicalProcedureEntryLabel);
    }
    case "past_medical":
      return named([
        ...(template.pmh_json?.conditions ?? []).map((c) => c.condition),
        ...(template.pmh_json?.medications ?? []).map((m) => m.drugName),
      ]);
    case "known_conditions":
      return named((template.assessment_json?.knownConditions ?? []).map((c) => c.condition));
    case "referral": {
      const plan = template.plan_json ?? {};
      return named([...(plan.referralSpecialties ?? []), plan.referralReason, plan.referral]);
    }
  }
}

/** Up to three templates whose name fits the text, the closest name first. */
export function matchSectionTemplates({
  query,
  templates,
  scope,
}: {
  query: string;
  /** This section's templates, most recently used first. */
  templates: readonly DoctorRxTemplate[];
  scope: SearchableTemplateScope;
}): SectionTemplateSuggestion[] {
  const q = normalizeSuggestionText(query);
  if (q.length < TEMPLATE_SUGGESTION_MIN_QUERY) return [];

  return templates
    .map((template) => ({ template, quality: suggestionMatchQuality([template.name], q) }))
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality)
    .slice(0, TEMPLATE_SUGGESTION_CAP)
    .map(({ template }) => {
      const items = sectionTemplateItems(template, scope);
      const count = items.length > 0 ? countTemplateItems(scope, items.length) : null;
      return {
        id: `template:${template.id}`,
        label: template.name.trim(),
        ...(items.length > 0 ? { detail: previewTemplateItems(items) } : {}),
        badge: count ? `Template · ${count}` : "Template",
        pickOnly: true,
        template,
      };
    });
}
