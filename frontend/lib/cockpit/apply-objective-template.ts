/**
 * Apply / save objective-only Rx templates (obj-17).
 *
 * Pure form-state engine — adding returns reducer actions only (no server
 * chart writes, no doctor_settings layout writes). A template adds and never
 * replaces (TPL-D1). Mirrors `apply-subjective-template.ts` discipline.
 */

import {
  examFindingsWithPlainText,
  type RxFormAction,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import {
  hasCustomSubsectionsContent,
  sanitizeCustomSubsectionForStorage,
  serializeCustomSubsectionsForPayload,
  type CustomSubsection,
} from "@/lib/cockpit/custom-subsections";
import { resolveExamSystem } from "@/lib/cockpit/exam-schema";
import { normalizeExamFindingEntries } from "@/lib/cockpit/exam-finding-utils";
import { resolvePrimaryBpForPayload } from "@/lib/cockpit/bp-readings";
import { createEmptyGlucoseReading, glucoseClusterHasData } from "@/lib/cockpit/glucose-readings";
import {
  addTemplateCustomSections,
  addTemplateText,
  joinTemplateAdds,
  NOTHING_TO_ADD,
  type TemplateAdd,
} from "@/lib/cockpit/template-add";
import { normalizeTestResults, testResultsToFillIn } from "@/lib/cockpit/test-results";
import type {
  CreateRxTemplatePayload,
  DoctorRxTemplate,
  RxTemplateObjective,
  RxTemplateScope,
} from "@/types/rx-template";
import type { ExamSystemFinding, TestResultRow, TestResultSource } from "@/types/prescription";

/** Objective scopes wired through the form-state template engine (obj-17 / obj-23). */
export type FormStateObjectiveTemplateScope = Extract<
  RxTemplateScope,
  | "vitals"
  | "exam_systemic"
  | "exam_general"
  | "exam_cvs"
  | "exam_resp"
  | "exam_abd"
  | "exam_cns"
  | "exam_additional_notes"
  | "objective_notes"
  | "test_results"
  | "point_of_care"
  | "objective_custom_block"
  | "objective_full"
>;

export const FORM_STATE_OBJECTIVE_TEMPLATE_SCOPES: FormStateObjectiveTemplateScope[] = [
  "vitals",
  "exam_systemic",
  "exam_general",
  "exam_cvs",
  "exam_resp",
  "exam_abd",
  "exam_cns",
  "exam_additional_notes",
  "objective_notes",
  "test_results",
  "point_of_care",
  "objective_custom_block",
  "objective_full",
];

/** obj-23 / rpt-01: legacy POC scope still maps 1:1 to a row source for remapped apply. */
const RESULT_SCOPE_TO_SOURCE: Record<"point_of_care", TestResultSource> = {
  point_of_care: "in_clinic_poc",
};

/** Normalized result rows for one source, in entry order. */
function resultRowsForSource(rows: TestResultRow[], source: TestResultSource): TestResultRow[] {
  return normalizeTestResults(rows).filter((row) => row.source === source);
}

/** All structured result rows (Reports scope — rpt-01). */
function allResultRows(rows: TestResultRow[] | undefined): TestResultRow[] {
  return normalizeTestResults(rows);
}

export type PerSystemExamScope = Extract<
  FormStateObjectiveTemplateScope,
  | "exam_general"
  | "exam_cvs"
  | "exam_resp"
  | "exam_abd"
  | "exam_cns"
  | "exam_additional_notes"
  | "objective_notes"
>;

const PER_SYSTEM_EXAM_SCOPE_TO_SYSTEM_ID: Record<PerSystemExamScope, string> = {
  exam_general: "general",
  exam_cvs: "cvs",
  exam_resp: "resp",
  exam_abd: "abd",
  exam_cns: "cns",
  exam_additional_notes: "additional_notes",
  objective_notes: "objective_notes",
};

/** Map a core / sibling exam systemId → its dedicated template scope (for card chrome). */
export const EXAM_SYSTEM_ID_TO_TEMPLATE_SCOPE: Record<string, PerSystemExamScope> = {
  general: "exam_general",
  cvs: "exam_cvs",
  resp: "exam_resp",
  abd: "exam_abd",
  cns: "exam_cns",
  additional_notes: "exam_additional_notes",
  objective_notes: "objective_notes",
};

export function examSystemIdToTemplateScope(
  systemId: string,
): PerSystemExamScope | null {
  return EXAM_SYSTEM_ID_TO_TEMPLATE_SCOPE[systemId] ?? null;
}

const VITALS_FORM_KEYS = [
  "vitalsBpSystolic",
  "vitalsBpDiastolic",
  "vitalsHr",
  "vitalsTempC",
  "vitalsSpo2",
  "vitalsWtKg",
  "vitalsHtCm",
  "vitalsRr",
  "vitalsPainScore",
  "vitalsGlucoseMgDl",
  "vitalsGcsTotal",
  "vitalsBpPosture",
  "vitalsBpLimb",
  "vitalsHeadCircumferenceCm",
  "vitalsMuacCm",
  "vitalsWaistCm",
] as const satisfies readonly (keyof RxFormFields)[];

type VitalsFormKey = (typeof VITALS_FORM_KEYS)[number];

function isPerSystemExamScope(scope: FormStateObjectiveTemplateScope): scope is PerSystemExamScope {
  return scope in PER_SYSTEM_EXAM_SCOPE_TO_SYSTEM_ID;
}

export function templateObjective(template: DoctorRxTemplate): RxTemplateObjective {
  return template.objective_json ?? {};
}

function findExamFinding(
  findings: ExamSystemFinding[],
  systemId: string,
): ExamSystemFinding | undefined {
  return findings.find((f) => f.systemId === systemId);
}

function normalizeExamFindingForPayload(finding: ExamSystemFinding): ExamSystemFinding {
  return {
    systemId: finding.systemId.trim(),
    status: finding.status,
    findings: normalizeExamFindingEntries(finding.findings as unknown[]),
    notes: finding.notes?.trim() || null,
  };
}

function pickVitalsFromFields(fields: RxFormFields): RxTemplateObjective {
  const primaryBp = resolvePrimaryBpForPayload(fields);
  return {
    vitalsBpSystolic: primaryBp.systolic,
    vitalsBpDiastolic: primaryBp.diastolic,
    vitalsHr: fields.vitalsHr,
    vitalsTempC: fields.vitalsTempC,
    vitalsSpo2: fields.vitalsSpo2,
    vitalsWtKg: fields.vitalsWtKg,
    vitalsHtCm: fields.vitalsHtCm,
    vitalsRr: fields.vitalsRr,
    vitalsPainScore: fields.vitalsPainScore,
    vitalsGlucoseMgDl: fields.vitalsGlucoseMgDl,
    vitalsGcsTotal: fields.vitalsGcsTotal,
    vitalsBpPosture: primaryBp.posture,
    vitalsBpLimb: primaryBp.limb,
    vitalsHeadCircumferenceCm: fields.vitalsHeadCircumferenceCm,
    vitalsMuacCm: fields.vitalsMuacCm,
    vitalsWaistCm: fields.vitalsWaistCm,
  };
}

function vitalsHasContent(fields: RxFormFields): boolean {
  return VITALS_FORM_KEYS.some((key) => fields[key] != null);
}

function examFindingsHaveContent(findings: ExamSystemFinding[]): boolean {
  return findings.length > 0;
}

export function objectiveCustomBlockSectionHasContent(section: CustomSubsection): boolean {
  if (section.body?.trim()) return true;
  return (section.children ?? []).some((child) => child.title.trim() || child.body?.trim());
}

/** What an Objective or whole-visit template can add. Vitals are never part of it. */
export function templateHasObjectiveContent(template: DoctorRxTemplate): boolean {
  const objective = templateObjective(template);
  if ((objective.examinationJson ?? []).length > 0) return true;
  if (normalizeTestResults(objective.testResultsJson).length > 0) return true;
  if (hasCustomSubsectionsContent(objective.customSections ?? [])) return true;
  return false;
}

/** What an Objective or whole-visit template keeps from this visit. */
function rxFormHasObjectiveTemplateContent(fields: RxFormFields): boolean {
  if (examFindingsHaveContent(fields.examFindings)) return true;
  if (normalizeTestResults(fields.testResultsStructured).length > 0) return true;
  if (hasCustomSubsectionsContent(fields.objectiveCustomSections)) return true;
  return false;
}

function vitalsObjectiveHasContent(objective: RxTemplateObjective): boolean {
  return VITALS_FORM_KEYS.some((key) => objective[key] != null);
}

export function objectiveScopeHasContent(
  scope: FormStateObjectiveTemplateScope,
  fields: RxFormFields,
  options?: { sectionId?: string },
): boolean {
  switch (scope) {
    case "vitals":
      return vitalsHasContent(fields);
    case "exam_systemic":
      return examFindingsHaveContent(fields.examFindings);
    case "exam_general":
    case "exam_cvs":
    case "exam_resp":
    case "exam_abd":
    case "exam_cns":
    case "exam_additional_notes":
    case "objective_notes": {
      const finding = findExamFinding(
        fields.examFindings,
        PER_SYSTEM_EXAM_SCOPE_TO_SYSTEM_ID[scope],
      );
      if (scope === "exam_additional_notes" || scope === "objective_notes") {
        return Boolean(finding?.notes?.trim());
      }
      return finding != null;
    }
    case "test_results":
      return allResultRows(fields.testResultsStructured).length > 0;
    case "point_of_care":
      // Legacy scope: still gated on in-clinic POC rows for remapped apply/save.
      return (
        resultRowsForSource(fields.testResultsStructured, RESULT_SCOPE_TO_SOURCE.point_of_care)
          .length > 0
      );
    case "objective_custom_block": {
      const sectionId = options?.sectionId;
      if (!sectionId) return false;
      const section = fields.objectiveCustomSections.find((s) => s.id === sectionId);
      return section != null && objectiveCustomBlockSectionHasContent(section);
    }
    case "objective_full":
      return rxFormHasObjectiveTemplateContent(fields);
  }
}

export function buildObjectiveTemplateSavePayload(
  scope: FormStateObjectiveTemplateScope,
  fields: RxFormFields,
  options?: { sectionId?: string },
): Pick<CreateRxTemplatePayload, "objective" | "medicines" | "scope"> {
  const full = buildFullObjectiveTemplateSavePayload(fields);

  switch (scope) {
    case "vitals":
      return { scope, medicines: [], objective: pickVitalsFromFields(fields) };
    case "exam_systemic":
      return {
        scope,
        medicines: [],
        objective: {
          examinationJson: fields.examFindings.map(normalizeExamFindingForPayload),
        },
      };
    case "exam_general":
    case "exam_cvs":
    case "exam_resp":
    case "exam_abd":
    case "exam_cns":
    case "exam_additional_notes":
    case "objective_notes": {
      const systemId = PER_SYSTEM_EXAM_SCOPE_TO_SYSTEM_ID[scope];
      const finding = findExamFinding(fields.examFindings, systemId);
      return {
        scope,
        medicines: [],
        objective: {
          examinationJson: finding ? [normalizeExamFindingForPayload(finding)] : [],
        },
      };
    }
    case "test_results":
      // rpt-01: Reports templates capture ALL structured rows (any source).
      return {
        scope,
        medicines: [],
        objective: {
          testResultsJson: allResultRows(fields.testResultsStructured),
        },
      };
    case "point_of_care":
      // Legacy write path kept for tests / remapped apply tooling — UI no longer saves here.
      return {
        scope,
        medicines: [],
        objective: {
          testResultsJson: resultRowsForSource(
            fields.testResultsStructured,
            RESULT_SCOPE_TO_SOURCE.point_of_care,
          ),
        },
      };
    case "objective_custom_block": {
      const sectionId = options?.sectionId;
      if (!sectionId) {
        return { scope, medicines: [], objective: {} };
      }
      const payload = buildObjectiveCustomBlockTemplateSavePayload(sectionId, fields);
      return payload ?? { scope, medicines: [], objective: {} };
    }
    case "objective_full":
      return full;
  }
}

/** Vitals belong to this patient, so only a Vitals template keeps them. */
export function buildFullObjectiveTemplateSavePayload(
  fields: RxFormFields,
): Pick<CreateRxTemplatePayload, "objective" | "medicines" | "scope"> {
  const objective: RxTemplateObjective = {
    examinationJson: fields.examFindings.map(normalizeExamFindingForPayload),
    testResults: fields.testResults.trim() || null,
    testResultsJson: normalizeTestResults(fields.testResultsStructured),
  };

  const customSnapshots = serializeCustomSubsectionsForPayload(fields.objectiveCustomSections);
  if (customSnapshots.length > 0) {
    objective.customSections = customSnapshots;
  }

  return {
    scope: "objective_full",
    medicines: [],
    objective,
  };
}

/** Blood pressure is one reading: never half the doctor's and half the template's. */
const BP_FORM_KEYS: ReadonlySet<VitalsFormKey> = new Set<VitalsFormKey>([
  "vitalsBpSystolic",
  "vitalsBpDiastolic",
  "vitalsBpPosture",
  "vitalsBpLimb",
]);

/** Fills the vitals that are blank. */
function addVitals(objective: RxTemplateObjective, fields: RxFormFields): TemplateAdd {
  const parts: TemplateAdd[] = [];

  if (objective.vitalsBpSystolic != null || objective.vitalsBpDiastolic != null) {
    const current = resolvePrimaryBpForPayload(fields);
    const isBlank = current.systolic == null && current.diastolic == null;
    parts.push({
      actions: isBlank
        ? [
            {
              type: "SET_FIELD",
              key: "vitalsBpReadings",
              value: [
                {
                  systolic: objective.vitalsBpSystolic ?? null,
                  diastolic: objective.vitalsBpDiastolic ?? null,
                  posture: objective.vitalsBpPosture ?? null,
                  limb: objective.vitalsBpLimb ?? null,
                  sequenceLabel: null,
                },
                ...fields.vitalsBpReadings.slice(1),
              ],
            },
          ]
        : [],
      added: isBlank ? 1 : 0,
      skipped: isBlank ? 0 : 1,
    });
  }

  for (const key of VITALS_FORM_KEYS) {
    const value = objective[key];
    if (BP_FORM_KEYS.has(key) || value == null) continue;
    if (key === "vitalsGlucoseMgDl") {
      const isBlank = !glucoseClusterHasData(fields);
      parts.push({
        actions: isBlank
          ? [
              {
                type: "SET_FIELD",
                key: "vitalsGlucoseReadings",
                value: [
                  { ...createEmptyGlucoseReading(), valueMgDl: Number(value) },
                  ...fields.vitalsGlucoseReadings.slice(1),
                ],
              },
            ]
          : [],
        added: isBlank ? 1 : 0,
        skipped: isBlank ? 0 : 1,
      });
      continue;
    }
    const isBlank = fields[key] == null;
    parts.push({
      actions: isBlank ? [{ type: "SET_FIELD", key, value }] : [],
      added: isBlank ? 1 : 0,
      skipped: isBlank ? 0 : 1,
    });
  }
  return joinTemplateAdds(parts);
}

/** "Abnormal" with nothing under it is a card that was only opened. */
function isExamSystemWritten(finding: ExamSystemFinding): boolean {
  return (
    finding.status === "normal" ||
    (finding.findings ?? []).length > 0 ||
    Boolean(finding.notes?.trim())
  );
}

/** Fills the systems that have nothing written yet. */
function addExamFindings(
  offered: readonly ExamSystemFinding[] | undefined,
  fields: RxFormFields,
): TemplateAdd {
  const rows = (offered ?? []).map(normalizeExamFindingForPayload).filter(isExamSystemWritten);
  const next = [...examFindingsWithPlainText(fields)];
  let added = 0;
  for (const row of rows) {
    const index = next.findIndex((finding) => finding.systemId === row.systemId);
    if (index >= 0 && isExamSystemWritten(next[index]!)) continue;
    if (index >= 0) next[index] = row;
    else next.push(row);
    added += 1;
  }
  return {
    actions: added > 0 ? [{ type: "SET_EXAM_FINDINGS", examFindings: next }] : [],
    added,
    skipped: rows.length - added,
  };
}

/** A notes card on its own: adds the missing lines under what is written. */
function addExamNotes(
  offered: ExamSystemFinding | undefined,
  systemId: string,
  fields: RxFormFields,
): TemplateAdd {
  const findings = examFindingsWithPlainText(fields);
  const current = findExamFinding(findings, systemId);
  const { value, added, skipped } = addTemplateText(current?.notes, offered?.notes);
  if (added === 0) return { actions: [], added, skipped };
  const row: ExamSystemFinding = {
    systemId,
    status: current?.status ?? offered?.status ?? "abnormal",
    findings: current?.findings ?? [],
    notes: value,
  };
  return {
    actions: [
      {
        type: "SET_EXAM_FINDINGS",
        examFindings: [...findings.filter((finding) => finding.systemId !== systemId), row],
      },
    ],
    added,
    skipped,
  };
}

/**
 * Adds the tests to fill in. The same test is listed once per date. Without a
 * date on either side there is no way to tell two apart, so the one already
 * written stays.
 */
function addResults(
  saved: TestResultRow[],
  fields: RxFormFields,
  date?: string | null,
): TemplateAdd {
  const offered = testResultsToFillIn(saved, date);
  const current = normalizeTestResults(fields.testResultsStructured);
  const usedIds = new Set(current.map((row) => row.id));
  const missing = offered
    .filter(
      (row) =>
        !current.some(
          (listed) =>
            listed.source === row.source &&
            listed.name.toLowerCase() === row.name.toLowerCase() &&
            (!listed.date || !row.date || listed.date === row.date),
        ),
    )
    .map((row) => (usedIds.has(row.id) ? { ...row, id: crypto.randomUUID() } : row));
  return {
    actions:
      missing.length > 0
        ? [{ type: "SET_TEST_RESULTS", testResults: [...current, ...missing] }]
        : [],
    added: missing.length,
    skipped: offered.length - missing.length,
  };
}

function addCustomSections(
  offered: CustomSubsection[] | undefined,
  fields: RxFormFields,
  targetId?: string,
): TemplateAdd {
  const { sections, added, skipped } = addTemplateCustomSections(
    fields.objectiveCustomSections,
    offered?.filter((section) => section?.id?.trim()).map(sanitizeCustomSubsectionForStorage),
    targetId,
  );
  return {
    actions: added > 0 ? [{ type: "SET_OBJECTIVE_CUSTOM_SECTIONS", sections }] : [],
    added,
    skipped,
  };
}

/**
 * Add an objective template to what is written (TPL-D1). `resultDate` is the day
 * the doctor is adding results for; without it new tests have no date.
 */
export function addObjectiveTemplate(
  scope: FormStateObjectiveTemplateScope,
  template: DoctorRxTemplate,
  fields: RxFormFields,
  options?: { sectionId?: string; resultDate?: string },
): TemplateAdd {
  const objective = templateObjective(template);

  switch (scope) {
    case "vitals":
      return addVitals(objective, fields);
    case "exam_systemic":
      return addExamFindings(objective.examinationJson, fields);
    case "exam_general":
    case "exam_cvs":
    case "exam_resp":
    case "exam_abd":
    case "exam_cns": {
      const systemId = PER_SYSTEM_EXAM_SCOPE_TO_SYSTEM_ID[scope];
      return addExamFindings(
        (objective.examinationJson ?? []).filter((row) => row.systemId === systemId),
        fields,
      );
    }
    case "exam_additional_notes":
    case "objective_notes": {
      const systemId = PER_SYSTEM_EXAM_SCOPE_TO_SYSTEM_ID[scope];
      return addExamNotes(
        findExamFinding(objective.examinationJson ?? [], systemId),
        systemId,
        fields,
      );
    }
    case "test_results":
      return addResults(
        allResultRows(objective.testResultsJson),
        fields,
        options?.resultDate,
      );
    case "point_of_care":
      return addResults(
        resultRowsForSource(objective.testResultsJson ?? [], RESULT_SCOPE_TO_SOURCE.point_of_care),
        fields,
      );
    case "objective_custom_block": {
      const section = templateObjectiveCustomBlockSection(template);
      if (!section || !objectiveCustomBlockSectionHasContent(section)) return NOTHING_TO_ADD;
      return addCustomSections([section], fields, options?.sectionId);
    }
    case "objective_full":
      // Older templates also hold the old patient's vitals and, in
      // `objective.testResults`, the results as text. Both stay out.
      return joinTemplateAdds([
        addExamFindings(objective.examinationJson, fields),
        addResults(allResultRows(objective.testResultsJson), fields),
        addCustomSections(objective.customSections, fields),
      ]);
  }
}

/** First well-formed custom section carried by an `objective_custom_block` template. */
export function templateObjectiveCustomBlockSection(
  template: DoctorRxTemplate,
): CustomSubsection | null {
  const sections = templateObjective(template).customSections ?? [];
  const titled = sections.find(
    (section) => typeof section?.title === "string" && section.title.trim(),
  );
  return titled ?? sections[0] ?? null;
}

/** Stable id stamped on an `objective_custom_block` template's primary section. */
export function templateObjectiveCustomBlockSourceSectionId(
  template: DoctorRxTemplate,
): string | null {
  const section = templateObjectiveCustomBlockSection(template);
  return typeof section?.id === "string" && section.id.trim() ? section.id : null;
}

export function buildObjectiveCustomBlockTemplateSavePayload(
  sectionId: string,
  fields: RxFormFields,
): Pick<CreateRxTemplatePayload, "objective" | "medicines" | "scope"> | null {
  const section = fields.objectiveCustomSections.find((s) => s.id === sectionId);
  if (!section || !objectiveCustomBlockSectionHasContent(section)) return null;

  const snapshot = sanitizeCustomSubsectionForStorage(section);
  return {
    scope: "objective_custom_block",
    medicines: [],
    objective: { customSections: [snapshot] },
  };
}

export function templateObjectiveScopeHasContent(
  template: DoctorRxTemplate,
  scope: FormStateObjectiveTemplateScope,
): boolean {
  const objective = templateObjective(template);

  switch (scope) {
    case "vitals":
      return vitalsObjectiveHasContent(objective);
    case "exam_systemic":
      return (objective.examinationJson ?? []).length > 0;
    case "exam_general":
    case "exam_cvs":
    case "exam_resp":
    case "exam_abd":
    case "exam_cns":
    case "exam_additional_notes":
    case "objective_notes": {
      const finding = findExamFinding(
        objective.examinationJson ?? [],
        PER_SYSTEM_EXAM_SCOPE_TO_SYSTEM_ID[scope],
      );
      if (scope === "exam_additional_notes" || scope === "objective_notes") {
        return Boolean(finding?.notes?.trim());
      }
      return finding != null;
    }
    case "test_results":
      return allResultRows(objective.testResultsJson ?? []).length > 0;
    case "point_of_care":
      return (
        resultRowsForSource(
          objective.testResultsJson ?? [],
          RESULT_SCOPE_TO_SOURCE.point_of_care,
        ).length > 0
      );
    case "objective_custom_block":
      return hasCustomSubsectionsContent(objective.customSections ?? []);
    case "objective_full":
      return templateHasObjectiveContent(template);
  }
}

export function defaultObjectiveSaveName(
  scope: FormStateObjectiveTemplateScope,
  fields: RxFormFields,
  options?: { sectionId?: string; sectionTitle?: string },
): string {
  switch (scope) {
    case "vitals":
      if (fields.vitalsBpSystolic != null && fields.vitalsBpDiastolic != null) {
        return `${fields.vitalsBpSystolic}/${fields.vitalsBpDiastolic}`;
      }
      if (fields.vitalsHr != null) return `HR ${fields.vitalsHr}`;
      return "Vitals";
    case "exam_systemic":
      return "Structured exam";
    case "exam_general":
    case "exam_cvs":
    case "exam_resp":
    case "exam_abd":
    case "exam_cns":
    case "exam_additional_notes":
    case "objective_notes":
      return resolveExamSystem(PER_SYSTEM_EXAM_SCOPE_TO_SYSTEM_ID[scope]).label;
    case "test_results": {
      const [first] = allResultRows(fields.testResultsStructured);
      return first?.name ?? "Reports";
    }
    case "point_of_care": {
      const [first] = resultRowsForSource(
        fields.testResultsStructured,
        RESULT_SCOPE_TO_SOURCE.point_of_care,
      );
      return first?.name ?? "Point-of-care results";
    }
    case "objective_custom_block":
      return options?.sectionTitle?.trim() || "Custom section";
    case "objective_full":
      return "Objective bundle";
  }
}

function clearObjectiveCustomSectionVisitBodies(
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

/** True when Clear all on the Objective tab should be enabled. */
export function rxFormHasClearableObjectiveContent(fields: RxFormFields): boolean {
  return (
    vitalsHasContent(fields) ||
    Boolean(fields.testResults.trim()) ||
    rxFormHasObjectiveTemplateContent(fields)
  );
}

/**
 * Reducer actions that empty Objective form fields (vitals, structured exam,
 * reports, custom section visit bodies). Keeps custom section titles/structure.
 */
export function buildObjectiveClearAllActions(fields: RxFormFields): RxFormAction[] {
  const actions: RxFormAction[] = [];
  for (const key of VITALS_FORM_KEYS) {
    actions.push({ type: "SET_FIELD", key, value: null });
  }
  actions.push({
    type: "SET_FIELD",
    key: "vitalsBpReadings",
    value: [
      {
        systolic: null,
        diastolic: null,
        posture: null,
        limb: null,
        sequenceLabel: null,
      },
    ],
  });
  actions.push({ type: "SET_FIELD", key: "vitalsText", value: "" });
  actions.push({ type: "SET_FIELD", key: "vitalsNotes", value: {} });
  actions.push({ type: "SET_EXAM_FINDINGS", examFindings: [] });
  actions.push({ type: "SET_FIELD", key: "examinationFindings", value: "" });
  actions.push({ type: "SET_FIELD", key: "testResults", value: "" });
  actions.push({ type: "SET_TEST_RESULTS", testResults: [] });
  if (fields.objectiveCustomSections.length > 0) {
    actions.push({
      type: "SET_OBJECTIVE_CUSTOM_SECTIONS",
      sections: clearObjectiveCustomSectionVisitBodies(fields.objectiveCustomSections),
    });
  }
  return actions;
}
