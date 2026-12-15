/**
 * Add-only templates (TPL-D1). Applying a template adds what is missing and
 * leaves everything the doctor wrote as it is. Each section's `apply-*` file
 * says what "already there" means for it and returns a `TemplateAdd`; the
 * search boxes and the Templates drawer use the same result.
 */

import type { RxFormAction, RxFormFields } from "@/components/cockpit/rx/RxFormContext";
import type { CustomSubsection } from "@/lib/cockpit/custom-subsections";
import {
  applyLastVisitCustomSection,
  customSectionHasContent,
  findMatchingCustomSection,
} from "@/lib/cockpit/last-visit-apply";
import { planPhraseTokenPresent } from "@/lib/cockpit/plan-quick-picks";
import type { RxTemplateScope } from "@/types/rx-template";

/** How to take a template off again. */
export interface TemplateUndo {
  /** The note's values before and after. Undo works while `after` still holds. */
  before?: Partial<RxFormFields>;
  after?: Partial<RxFormFields>;
  /** For what is not on the form, such as row ids or chart rows. */
  onUndo?: () => void;
}

export interface TemplateAdd {
  actions: RxFormAction[];
  /** How many things went on the note. */
  added: number;
  /** How many were already there, and stay as written. */
  skipped: number;
  /** The section is marked "None", which a template never unticks. */
  markedNone?: boolean;
  /** Not on the note and could not be added: a card for someone else, or a full list. */
  leftOut?: number;
  /** Chart rows that did not save. */
  failed?: number;
  /** Only free text went on, so there is nothing to count. */
  textOnly?: boolean;
  /** The section's own words for what happened, in place of the usual line. */
  notice?: string;
  /** Set once it is on the note or the chart. */
  undo?: TemplateUndo;
}

export const NOTHING_TO_ADD: TemplateAdd = { actions: [], added: 0, skipped: 0 };

/** One Undo for all the parts: back to the first "before", from the last "after". */
function joinTemplateUndos(parts: readonly TemplateAdd[]): TemplateUndo | undefined {
  const undos = parts.flatMap((part) => part.undo ?? []);
  const onForm = undos.filter((undo) => undo.before && undo.after);
  const others = undos.flatMap((undo) => undo.onUndo ?? []);
  if (onForm.length === 0 && others.length === 0) return undefined;
  return {
    ...(onForm.length > 0
      ? {
          before: Object.assign({}, ...onForm.map((undo) => undo.before).reverse()),
          after: Object.assign({}, ...onForm.map((undo) => undo.after)),
        }
      : {}),
    ...(others.length > 0 ? { onUndo: () => others.forEach((run) => run()) } : {}),
  };
}

export function joinTemplateAdds(parts: readonly TemplateAdd[]): TemplateAdd {
  const undo = joinTemplateUndos(parts);
  return {
    ...(undo ? { undo } : {}),
    actions: parts.flatMap((part) => part.actions),
    added: parts.reduce((sum, part) => sum + part.added, 0),
    skipped: parts.reduce((sum, part) => sum + part.skipped, 0),
    leftOut: parts.reduce((sum, part) => sum + (part.leftOut ?? 0), 0),
    failed: parts.reduce((sum, part) => sum + (part.failed ?? 0), 0),
  };
}

/** Puts the template's lines under the text. Lines already written are left out. */
export function addTemplateText(
  current: string | null | undefined,
  incoming: string | null | undefined,
): { value: string; added: number; skipped: number } {
  const value = current ?? "";
  const text = incoming?.trim() ?? "";
  if (!text) return { value, added: 0, skipped: 0 };
  if (!value.trim()) return { value: text, added: 1, skipped: 0 };
  const missing = text
    .split("\n")
    .filter((line) => line.trim() && !planPhraseTokenPresent(value, line));
  if (missing.length === 0) return { value, added: 0, skipped: 1 };
  return { value: `${value.trimEnd()}\n${missing.join("\n")}`, added: 1, skipped: 0 };
}

type TextField = {
  [K in keyof RxFormFields]: RxFormFields[K] extends string ? K : never;
}[keyof RxFormFields];

/** `addTemplateText` for a text box on the form. */
export function addTextToField(
  fields: RxFormFields,
  key: TextField,
  incoming: string | null | undefined,
): TemplateAdd {
  const { value, added, skipped } = addTemplateText(fields[key], incoming);
  return {
    actions: added > 0 ? [{ type: "SET_FIELD", key, value }] : [],
    added,
    skipped,
  };
}

/**
 * The doctor's own sections: one with the same name gets the missing text, the
 * rest are added. `targetId` sends everything to one section instead.
 */
export function addTemplateCustomSections(
  current: readonly CustomSubsection[],
  offered: readonly CustomSubsection[] | undefined,
  targetId?: string,
): { sections: CustomSubsection[]; added: number; skipped: number } {
  const sections = [...current];
  let added = 0;
  let skipped = 0;
  for (const section of offered ?? []) {
    if (!section?.id?.trim() || (!section.title?.trim() && !customSectionHasContent(section))) {
      continue;
    }
    const targetIndex = targetId ? sections.findIndex((s) => s.id === targetId) : -1;
    const index = targetIndex >= 0 ? targetIndex : findMatchingCustomSection(sections, section);
    if (index < 0) {
      sections.push(applyLastVisitCustomSection(null, section));
      added += 1;
      continue;
    }
    const merged = applyLastVisitCustomSection(sections[index]!, section);
    const isSame =
      (merged.body ?? "") === (sections[index]!.body ?? "") &&
      JSON.stringify(merged.children ?? []) === JSON.stringify(sections[index]!.children ?? []);
    if (isSame) {
      skipped += 1;
      continue;
    }
    sections[index] = merged;
    added += 1;
  }
  return { sections, added, skipped };
}

/** What one thing in a section is called, when a template can hold several. */
export const TEMPLATE_ITEM_NOUNS: Partial<
  Record<RxTemplateScope, readonly [one: string, many: string]>
> = {
  chief_complaints: ["complaint", "complaints"],
  past_medical: ["item", "items"],
  past_surgical: ["procedure", "procedures"],
  family_history: ["condition", "conditions"],
  social_history: ["detail", "details"],
  vitals: ["vital", "vitals"],
  exam_systemic: ["system", "systems"],
  test_results: ["test", "tests"],
  medicines: ["medicine", "medicines"],
  diagnoses: ["diagnosis", "diagnoses"],
  known_conditions: ["condition", "conditions"],
  referral: ["detail", "details"],
};

export function countTemplateItems(scope: RxTemplateScope, n: number): string | null {
  const noun = TEMPLATE_ITEM_NOUNS[scope];
  return noun ? `${n} ${noun[n === 1 ? 0 : 1]}` : null;
}

/** These sections fill what is blank, so "already filled in" says it better. */
const FILLS_BLANKS: ReadonlySet<RxTemplateScope> = new Set<RxTemplateScope>([
  "social_history",
  "vitals",
  "exam_systemic",
  "exam_general",
  "exam_cvs",
  "exam_resp",
  "exam_abd",
  "exam_cns",
  "follow_up",
]);

/** The one line that says what a template did. */
export function templateAddNotice(
  scope: RxTemplateScope,
  templateName: string,
  {
    added,
    skipped,
    markedNone,
    leftOut = 0,
    failed = 0,
    textOnly,
    notice,
  }: Omit<TemplateAdd, "actions">,
): string {
  if (notice) return notice;
  const name = `“${templateName.trim()}”`;
  if (added === 0) {
    if (failed > 0) return `Could not add ${name}. Check the connection and try again`;
    if (markedNone) return `This section is marked “None”, so ${name} was not added`;
    if (leftOut > 0) return `There is no free card for ${name} here, so it was not added`;
    return FILLS_BLANKS.has(scope)
      ? `Already filled in here, so ${name} was not added`
      : `Everything in ${name} is already here`;
  }
  const count = textOnly ? null : countTemplateItems(scope, added);
  return [
    count ? `Added ${count} from ${name}` : `Added ${name}`,
    count && skipped > 0 ? `${skipped} already there, left as written` : "",
    leftOut + failed > 0 ? `${leftOut + failed} could not be added` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
