/**
 * Apply / save subjective-only Rx templates (subj-08). A template adds and
 * never replaces (TPL-D1).
 */

import type { RxFormAction, RxFormFields } from "@/components/cockpit/rx/RxFormContext";
import { cloneComplaintsForCarryForward } from "@/lib/cockpit/carry-forward-subjective";
import {
  hasCustomSubsectionsContent,
  sanitizeCustomSubsectionForStorage,
  serializeCustomSubsectionsForPayload,
  type CustomSubsection,
} from "@/lib/cockpit/custom-subsections";
import { pmhTemplateHasContent } from "@/lib/chart/use-pmh-template-apply";
import { complaintAlreadyOnNote } from "@/lib/cockpit/last-visit-apply";
import {
  addTemplateCustomSections,
  addTextToField,
  joinTemplateAdds,
  NOTHING_TO_ADD,
  type TemplateAdd,
} from "@/lib/cockpit/template-add";
import {
  addFamilyHistory,
  addPastSurgicalHistory,
  addSocialHistory,
} from "@/lib/cockpit/template-add-history";
import type {
  DoctorRxTemplate,
  RxTemplatePmh,
  RxTemplateScope,
  RxTemplateSubjective,
} from "@/types/rx-template";
import type { Complaint } from "@/types/prescription";
import type { CreateRxTemplatePayload } from "@/types/rx-template";
import {
  EMPTY_FAMILY_HISTORY_STRUCTURED,
  hasFamilyHistoryStructuredContent,
  normalizeFamilyHistoryStructured,
  serializeFamilyHistory,
} from "@/lib/cockpit/family-history";
import {
  EMPTY_PAST_SURGICAL_HISTORY_STRUCTURED,
  hasPastSurgicalHistoryStructuredContent,
  normalizePastSurgicalHistoryStructured,
  serializePastSurgicalHistory,
} from "@/lib/cockpit/past-surgical-history";
import {
  EMPTY_SOCIAL_HISTORY_STRUCTURED,
  hasSocialHistoryStructuredContent,
  normalizeSocialHistoryStructured,
  serializeSocialHistory,
} from "@/lib/cockpit/social-history";

/** Form-state subsection scopes wired in subj-16 (excludes server-backed PMH/allergies). */
export type FormStateTemplateScope = Extract<
  RxTemplateScope,
  | "chief_complaints"
  | "past_surgical"
  | "family_history"
  | "social_history"
  | "free_text_notes"
>;

export const FORM_STATE_TEMPLATE_SCOPES: FormStateTemplateScope[] = [
  "chief_complaints",
  "past_surgical",
  "family_history",
  "social_history",
  "free_text_notes",
];

export function scopeHasContent(scope: FormStateTemplateScope, fields: RxFormFields): boolean {
  switch (scope) {
    case "chief_complaints":
      return fields.complaints.some((c) => c.name.trim());
    case "family_history":
      return (
        hasFamilyHistoryStructuredContent(fields.familyHistoryStructured) ||
        Boolean(fields.familyHistory.trim())
      );
    case "social_history":
      return (
        hasSocialHistoryStructuredContent(fields.socialHistoryStructured) ||
        Boolean(fields.socialHistory.trim())
      );
    case "past_surgical":
      return (
        hasPastSurgicalHistoryStructuredContent(fields.pastSurgicalHistoryStructured) ||
        Boolean(fields.pastSurgicalHistory.trim())
      );
    case "free_text_notes":
      return Boolean(fields.hopi.trim());
  }
}

export function buildScopedTemplateSavePayload(
  scope: FormStateTemplateScope,
  fields: RxFormFields,
): Pick<CreateRxTemplatePayload, "subjective" | "medicines" | "scope" | "hopi"> {
  const full = buildSubjectiveTemplateSavePayload(fields);
  const subj = full.subjective ?? {};

  switch (scope) {
    case "chief_complaints":
      return {
        scope,
        medicines: [],
        subjective: { complaints: subj.complaints },
      };
    case "family_history":
      return {
        scope,
        medicines: [],
        subjective: {
          familyHistory: subj.familyHistory,
          familyHistoryStructured: subj.familyHistoryStructured,
        },
      };
    case "social_history":
      return {
        scope,
        medicines: [],
        subjective: {
          socialHistory: subj.socialHistory,
          socialHistoryStructured: subj.socialHistoryStructured,
        },
      };
    case "past_surgical":
      return {
        scope,
        medicines: [],
        subjective: {
          pastSurgicalHistory: subj.pastSurgicalHistory,
          pastSurgicalHistoryStructured: subj.pastSurgicalHistoryStructured,
        },
      };
    case "free_text_notes":
      return {
        scope,
        medicines: [],
        hopi: fields.hopi.trim() || null,
      };
  }
}

/**
 * A template describes a kind of complaint. How long this patient has had it
 * and how bad it is are left blank for the doctor to ask.
 */
function withoutPatientDetails(complaint: Complaint): Complaint {
  return {
    ...complaint,
    duration: undefined,
    severity: undefined,
    ...(complaint.associatedComplaints
      ? { associatedComplaints: complaint.associatedComplaints.map(withoutPatientDetails) }
      : {}),
  };
}

/**
 * New cards go on top, as typed ones do. `SET_COMPLAINTS` is not used because it
 * also clears Additional notes.
 */
function addComplaints(template: RxTemplateSubjective, fields: RxFormFields): TemplateAdd {
  const offered = cloneComplaintsForCarryForward(template.complaints ?? []).map(
    withoutPatientDetails,
  );
  const missing = offered.filter((c) => !complaintAlreadyOnNote(fields.complaints, c));
  return {
    actions:
      missing.length > 0
        ? [{ type: "SET_FIELD", key: "complaints", value: [...missing, ...fields.complaints] }]
        : [],
    added: missing.length,
    skipped: offered.length - missing.length,
  };
}

/** Add one section's template to what is written (subj-16). */
export function addScopedTemplate(
  scope: FormStateTemplateScope,
  template: DoctorRxTemplate,
  fields: RxFormFields,
): TemplateAdd {
  const subjective = templateSubjective(template);
  switch (scope) {
    case "chief_complaints":
      return addComplaints(subjective, fields);
    case "past_surgical":
      return addPastSurgicalHistory(subjective, fields);
    case "family_history":
      return addFamilyHistory(subjective, fields);
    case "social_history":
      return addSocialHistory(subjective, fields);
    case "free_text_notes":
      return addTextToField(fields, "hopi", template.hopi);
  }
}

export function templateSubjective(template: DoctorRxTemplate): RxTemplateSubjective {
  return template.subjective_json ?? {};
}

export function templateHasSubjectiveContent(template: DoctorRxTemplate): boolean {
  // PMH is part of the whole-subjective bundle (subj-18). Allergies intentionally
  // excluded — extend here if that changes.
  if (pmhTemplateHasContent(template.pmh_json)) return true;

  const subj = templateSubjective(template);
  if ((subj.complaints ?? []).some((c) => c.name?.trim())) return true;
  if (
    subj.familyHistoryStructured &&
    hasFamilyHistoryStructuredContent(subj.familyHistoryStructured)
  ) {
    return true;
  }
  if (subj.familyHistory?.trim()) return true;
  if (
    subj.socialHistoryStructured &&
    hasSocialHistoryStructuredContent(subj.socialHistoryStructured)
  ) {
    return true;
  }
  if (subj.socialHistory?.trim()) return true;
  if (
    subj.pastSurgicalHistoryStructured &&
    hasPastSurgicalHistoryStructuredContent(subj.pastSurgicalHistoryStructured)
  ) {
    return true;
  }
  if (subj.pastSurgicalHistory?.trim()) return true;
  if (hasCustomSubsectionsContent(subj.customSubsections ?? [])) return true;
  return false;
}

export function rxFormHasSubjectiveContent(fields: RxFormFields): boolean {
  if (fields.complaints.some((c) => c.name.trim())) return true;
  if (hasFamilyHistoryStructuredContent(fields.familyHistoryStructured)) return true;
  if (fields.familyHistory.trim()) return true;
  if (hasSocialHistoryStructuredContent(fields.socialHistoryStructured)) return true;
  if (fields.socialHistory.trim()) return true;
  if (hasPastSurgicalHistoryStructuredContent(fields.pastSurgicalHistoryStructured)) return true;
  if (fields.pastSurgicalHistory.trim()) return true;
  if (hasCustomSubsectionsContent(fields.customSubsections)) return true;
  return false;
}

/** Visit-fillable content only (ignores custom-section title shells). */
function customSubsectionHasVisitBody(section: CustomSubsection): boolean {
  if (section.body?.trim()) return true;
  return (section.children ?? []).some((child) => Boolean(child.body?.trim()));
}

/**
 * Whether Clear all has form-state visit content to wipe.
 * Chart-backed PMH / allergies are intentionally excluded (same as templates).
 */
export function rxFormHasClearableSubjectiveContent(fields: RxFormFields): boolean {
  if (fields.complaints.some((c) => c.name.trim())) return true;
  if (fields.cc.trim()) return true;
  if (fields.hopi.trim()) return true;
  if (hasFamilyHistoryStructuredContent(fields.familyHistoryStructured)) return true;
  if (fields.familyHistory.trim()) return true;
  if (hasSocialHistoryStructuredContent(fields.socialHistoryStructured)) return true;
  if (fields.socialHistory.trim()) return true;
  if (hasPastSurgicalHistoryStructuredContent(fields.pastSurgicalHistoryStructured)) return true;
  if (fields.pastSurgicalHistory.trim()) return true;
  if (fields.customSubsections.some(customSubsectionHasVisitBody)) return true;
  return false;
}

/** Strip visit bodies; keep custom section titles / child titles (exam-card analogue). */
function clearCustomSubsectionVisitBodies(
  sections: readonly CustomSubsection[],
): CustomSubsection[] {
  return sections.map((section) => ({
    id: section.id,
    title: section.title,
    body: null,
    children: (section.children ?? []).map((child) => ({
      id: child.id,
      title: child.title,
      body: null,
    })),
  }));
}

/**
 * Reducer actions that empty form-state subjective fields (complaints, histories,
 * free-text notes, custom visit bodies). Does not touch chart-backed PMH/allergies.
 */
export function buildSubjectiveClearAllActions(fields: RxFormFields): RxFormAction[] {
  const actions: RxFormAction[] = [
    { type: "SET_COMPLAINTS", complaints: [] },
    { type: "SET_FIELD", key: "cc", value: "" },
    {
      type: "SET_FAMILY_HISTORY_STRUCTURED",
      structured: { ...EMPTY_FAMILY_HISTORY_STRUCTURED },
    },
    {
      type: "SET_SOCIAL_HISTORY_STRUCTURED",
      structured: { ...EMPTY_SOCIAL_HISTORY_STRUCTURED },
    },
    {
      type: "SET_PAST_SURGICAL_HISTORY_STRUCTURED",
      structured: { ...EMPTY_PAST_SURGICAL_HISTORY_STRUCTURED },
    },
  ];

  if (fields.customSubsections.length > 0) {
    actions.push({
      type: "SET_CUSTOM_SUBSECTIONS",
      sections: clearCustomSubsectionVisitBodies(fields.customSubsections),
    });
  }

  return actions;
}

/** Whole-subjective save guard — form-state fields and/or a PMH snapshot. */
export function fullSubjectiveHasContent(
  fields: RxFormFields,
  pmh?: RxTemplatePmh | null,
): boolean {
  return rxFormHasSubjectiveContent(fields) || pmhTemplateHasContent(pmh);
}

export function buildSubjectiveTemplateSavePayload(
  fields: RxFormFields,
  pmh?: RxTemplatePmh | null,
): Pick<CreateRxTemplatePayload, "subjective" | "medicines" | "scope" | "pmh"> {
  const complaints: Complaint[] = fields.complaints
    .filter((c) => c.name.trim())
    .map((c) => ({
      id: c.id,
      name: c.name.trim(),
      onset: c.onset,
      duration: c.duration,
      location: c.location,
      character: c.character,
      radiation: c.radiation,
      severity: c.severity,
      timing: c.timing,
      aggravating: c.aggravating,
      relieving: c.relieving,
      associated: c.associated,
      associatedComplaints: (c.associatedComplaints ?? [])
        .filter((ch) => ch.name.trim())
        .map((ch) => ({
          id: ch.id,
          name: ch.name.trim(),
          onset: ch.onset,
          duration: ch.duration,
          location: ch.location,
          character: ch.character,
          radiation: ch.radiation,
          severity: ch.severity,
          timing: ch.timing,
          aggravating: ch.aggravating,
          relieving: ch.relieving,
          associated: ch.associated,
          notes: ch.notes,
          category: ch.category,
        })),
      notes: c.notes,
      category: c.category,
    }));

  const familyStructured = normalizeFamilyHistoryStructured(fields.familyHistoryStructured);
  const socialStructured = normalizeSocialHistoryStructured(fields.socialHistoryStructured);
  const pastSurgicalStructured = normalizePastSurgicalHistoryStructured(
    fields.pastSurgicalHistoryStructured,
  );

  const payload: Pick<CreateRxTemplatePayload, "subjective" | "medicines" | "scope" | "pmh"> = {
    scope: "subjective_full",
    subjective: {
      complaints,
      familyHistory: hasFamilyHistoryStructuredContent(familyStructured)
        ? serializeFamilyHistory(familyStructured)
        : fields.familyHistory.trim() || null,
      familyHistoryStructured: hasFamilyHistoryStructuredContent(familyStructured)
        ? familyStructured
        : null,
      socialHistory: hasSocialHistoryStructuredContent(socialStructured)
        ? serializeSocialHistory(socialStructured)
        : fields.socialHistory.trim() || null,
      socialHistoryStructured: hasSocialHistoryStructuredContent(socialStructured)
        ? socialStructured
        : null,
      pastSurgicalHistory: hasPastSurgicalHistoryStructuredContent(pastSurgicalStructured)
        ? serializePastSurgicalHistory(pastSurgicalStructured)
        : fields.pastSurgicalHistory.trim() || null,
      pastSurgicalHistoryStructured: hasPastSurgicalHistoryStructuredContent(pastSurgicalStructured)
        ? pastSurgicalStructured
        : null,
    },
    medicines: [],
  };

  const customSnapshots = serializeCustomSubsectionsForPayload(fields.customSubsections);
  if (customSnapshots.length > 0) {
    payload.subjective!.customSubsections = customSnapshots;
  }

  if (pmhTemplateHasContent(pmh)) {
    payload.pmh = pmh ?? undefined;
  }

  return payload;
}

function addCustomSections(
  offered: CustomSubsection[] | undefined,
  fields: RxFormFields,
  targetId?: string,
): TemplateAdd {
  const { sections, added, skipped } = addTemplateCustomSections(
    fields.customSubsections,
    offered?.filter((section) => section?.id?.trim()).map(sanitizeCustomSubsectionForStorage),
    targetId,
  );
  return {
    actions: added > 0 ? [{ type: "SET_CUSTOM_SUBSECTIONS", sections }] : [],
    added,
    skipped,
  };
}

/** Add a whole-subjective template. Past medical history goes on the chart separately. */
export function addSubjectiveTemplate(
  template: DoctorRxTemplate,
  fields: RxFormFields,
): TemplateAdd {
  return joinTemplateAdds([
    addScopedTemplate("chief_complaints", template, fields),
    addScopedTemplate("past_surgical", template, fields),
    addScopedTemplate("family_history", template, fields),
    addScopedTemplate("social_history", template, fields),
    addCustomSections(templateSubjective(template).customSubsections, fields),
  ]);
}

export function subjectiveComplaintCount(template: DoctorRxTemplate): number {
  return (templateSubjective(template).complaints ?? []).filter((c) => c.name?.trim()).length;
}

/** Whether a single custom section has save/apply-able body or child content (subj-40). */
export function customBlockSectionHasContent(section: CustomSubsection): boolean {
  if (section.body?.trim()) return true;
  return (section.children ?? []).some((child) => child.title.trim() || child.body?.trim());
}

/** First well-formed custom section carried by a `custom_block` template (subj-40). */
export function templateCustomBlockSection(
  template: DoctorRxTemplate,
): CustomSubsection | null {
  const sections = templateSubjective(template).customSubsections ?? [];
  const titled = sections.find((section) => typeof section?.title === "string" && section.title.trim());
  return titled ?? sections[0] ?? null;
}

/** Stable id stamped on a `custom_block` template's primary section (subj-40). */
export function templateCustomBlockSourceSectionId(template: DoctorRxTemplate): string | null {
  const section = templateCustomBlockSection(template);
  return typeof section?.id === "string" && section.id.trim() ? section.id : null;
}

/**
 * Snapshot one live custom section into a `custom_block` template payload (subj-40).
 * Returns `null` when the section is missing or has no body/child content.
 */
export function buildCustomBlockTemplateSavePayload(
  sectionId: string,
  fields: RxFormFields,
): Pick<CreateRxTemplatePayload, "subjective" | "medicines" | "scope"> | null {
  const section = fields.customSubsections.find((s) => s.id === sectionId);
  if (!section || !customBlockSectionHasContent(section)) return null;

  const snapshot = sanitizeCustomSubsectionForStorage(section);
  return {
    scope: "custom_block",
    medicines: [],
    subjective: { customSubsections: [snapshot] },
  };
}

/** Add a `custom_block` template to one of the doctor's own sections (subj-40). */
export function addCustomBlockTemplate(
  targetSectionId: string,
  template: DoctorRxTemplate,
  fields: RxFormFields,
): TemplateAdd {
  const section = templateCustomBlockSection(template);
  if (!section || !customBlockSectionHasContent(section)) return NOTHING_TO_ADD;
  return addCustomSections([section], fields, targetSectionId);
}
