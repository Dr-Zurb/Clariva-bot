/**
 * Turn accepted chart edits into the form's existing reducer actions (cai-53).
 * No direct state writes. A locked prescription produces no actions.
 */

import {
  EMPTY_RX_MEDICINE,
  examFindingsWithPlainText,
  examinationTextOf,
  rxFormReducer,
  type RxFormAction,
  type RxFormFields,
  type RxMedicine,
} from "@/components/cockpit/rx/RxFormContext";
import { applyExamText } from "@/lib/cockpit/apply-exam-text";
import {
  formatStrengthLabel,
  inferFormFromDoseUnit,
  singleDoseScheduleForFrequency,
} from "@/lib/chart/chart-medication";
import {
  buildChartDraftSnapshot,
  chartVitalField,
  medicineItemId,
  type ChartDraftSnapshot,
} from "@/lib/cockpit/chart-draft-snapshot";
import {
  parseChartEditOperations,
  type ChartEditOperation,
  type ComplaintEditValue,
  type FollowUpEditValue,
  type LabelEditValue,
  type MedicineEditValue,
} from "@/lib/cockpit/chart-edit-operations";
import {
  captureAiComplaints,
  captureChanges,
} from "@/lib/cockpit/complaint-capture";
import { followTitle } from "@/lib/cockpit/complaint-title-details";
import { createEmptyDiagnosisRow } from "@/lib/cockpit/diagnoses";
import { EXAM_OBJECTIVE_NOTES_SYSTEM_ID } from "@/lib/cockpit/exam-schema";
import {
  parseInvestigationOrdersFromFlat,
  serializeInvestigationOrdersToFlat,
} from "@/lib/cockpit/investigation-order-catalog";
import {
  formatDurationLegacyLabel,
  getFrequencyLegacyLabel,
} from "@/lib/medicineCodes";
import type {
  DoseUnit,
  DurationUnit,
  FoodTiming,
  FrequencyCode,
} from "@/types/prescription";

export type ChartEditPlan =
  | { ok: false; reason: "not_writable" | "invalid"; actions: [] }
  | { ok: true; actions: RxFormAction[]; stale: string[] };

export function planChartEdits(input: {
  fields: RxFormFields;
  operations: unknown;
  writable: boolean;
  createId?: () => string;
  /** The exam cards on this doctor's page, for "rest normal". */
  keptExamCards?: readonly string[];
}): ChartEditPlan {
  if (!input.writable) return { ok: false, reason: "not_writable", actions: [] };
  const parsed = parseChartEditOperations(input.operations);
  if (!parsed.ok) return { ok: false, reason: "invalid", actions: [] };

  const createId = input.createId ?? (() => crypto.randomUUID());
  const actions: RxFormAction[] = [];
  const stale: string[] = [];
  let fields = input.fields;

  for (const op of parsed.operations) {
    const key = op.itemId ?? op.section;
    const action = actionFor(op, fields, createId, input.keptExamCards);
    if (!action) {
      stale.push(key);
      continue;
    }
    actions.push(...action);
    for (const step of action) {
      fields = rxFormReducer(
        {
          fields,
          isDirty: false,
          isSaving: false,
          isSubmitting: false,
          lastSavedAt: null,
          submitError: null,
        },
        step,
      ).fields;
    }
  }

  return { ok: true, actions, stale };
}

function actionFor(
  op: ChartEditOperation,
  fields: RxFormFields,
  createId: () => string,
  keptExamCards?: readonly string[]
): RxFormAction[] | null {
  switch (op.section) {
    case "complaints":
      return complaintActions(op, fields, createId);
    case "medicines":
      return medicineActions(op, fields);
    case "diagnoses":
      return diagnosisActions(op, fields, createId);
    case "investigations":
      return investigationActions(op, fields);
    case "vitals":
      return vitalActions(op, fields);
    case "followUp":
      return followUpActions(op, fields);
    case "examination":
      return examinationActions(op, fields, keptExamCards);
    case "advice":
      return textActions(op, fields, "advice");
    case "clinicalNotes":
      return textActions(op, fields, "clinicalNotes");
    case "referral":
      return textActions(op, fields, "referral");
    default:
      return null;
  }
}

function complaintActions(
  op: ChartEditOperation,
  fields: RxFormFields,
  createId: () => string
): RxFormAction[] | null {
  if (op.op === "add") {
    const { name, duration, severity } = op.value as ComplaintEditValue;
    const read = { name, patch: { duration, severity }, associated: [] };
    return captureChanges(captureAiComplaints([read], fields.complaints)).map(
      (change) =>
        change.type === "ADD_COMPLAINT"
          ? { ...change, complaint: { ...change.complaint, id: createId() } }
          : change
    );
  }
  const index = fields.complaints.findIndex((row) => row.id === op.itemId);
  const current = index >= 0 ? fields.complaints[index] : undefined;
  if (!current) return null;
  const expected = op.expected as { name: string; duration?: string };
  if (current.name !== expected.name) return null;
  if ((current.duration ?? "") !== (expected.duration ?? "")) return null;
  if (op.op === "remove") return [{ type: "REMOVE_COMPLAINT", index }];
  const value = op.value as ComplaintEditValue;
  return [
    {
      type: "UPDATE_COMPLAINT",
      index,
      patch: {
        ...followTitle(current, { name: value.name }),
        ...(value.duration !== undefined ? { duration: value.duration } : {}),
        ...(value.severity !== undefined ? { severity: value.severity } : {}),
      },
    },
  ];
}

function medicineFromValue(value: MedicineEditValue, base?: RxMedicine): RxMedicine {
  const next: RxMedicine = { ...(base ?? EMPTY_RX_MEDICINE) };
  next.medicineName = value.name;
  if (value.strengthValue !== undefined || value.strengthUnit !== undefined) {
    next.dosage =
      formatStrengthLabel(value.strengthValue ?? null, value.strengthUnit ?? null) || "";
  }
  if (value.frequencyCode !== undefined) {
    const frequencyCode = value.frequencyCode as FrequencyCode | null;
    next.frequencyCode = frequencyCode;
    next.frequency = frequencyCode ? getFrequencyLegacyLabel(frequencyCode) : "";
    next.doseSchedule = singleDoseScheduleForFrequency(frequencyCode);
  }
  if (value.doseQty !== undefined) next.doseQty = value.doseQty;
  if (value.doseUnit !== undefined) {
    next.doseUnit = value.doseUnit as DoseUnit | null;
    next.form = next.doseUnit ? inferFormFromDoseUnit(next.doseUnit) : null;
  }
  if (value.foodTiming !== undefined) next.foodTiming = value.foodTiming as FoodTiming | null;
  if (value.durationValue !== undefined) next.durationValue = value.durationValue;
  if (value.durationUnit !== undefined) next.durationUnit = value.durationUnit as DurationUnit | null;
  if (value.durationValue !== undefined || value.durationUnit !== undefined) {
    next.duration = formatDurationLegacyLabel(next.durationValue, next.durationUnit);
  }
  if (value.instructions !== undefined) next.instructions = value.instructions;
  return next;
}

function medicineMatches(row: RxMedicine, expected: MedicineEditValue): boolean {
  if (row.medicineName !== expected.name) return false;
  if (
    (expected.strengthValue !== undefined || expected.strengthUnit !== undefined) &&
    (row.dosage || "") !==
      (formatStrengthLabel(expected.strengthValue ?? null, expected.strengthUnit ?? null) || "")
  ) {
    return false;
  }
  if (expected.frequencyCode !== undefined && (row.frequencyCode ?? null) !== expected.frequencyCode) {
    return false;
  }
  if (expected.doseQty !== undefined && (row.doseQty ?? null) !== expected.doseQty) return false;
  if (expected.doseUnit !== undefined && (row.doseUnit ?? null) !== expected.doseUnit) return false;
  if (expected.foodTiming !== undefined && (row.foodTiming ?? null) !== expected.foodTiming) return false;
  if (expected.durationValue !== undefined && (row.durationValue ?? null) !== expected.durationValue) {
    return false;
  }
  if (expected.durationUnit !== undefined && (row.durationUnit ?? null) !== expected.durationUnit) {
    return false;
  }
  if (expected.instructions !== undefined && (row.instructions || "") !== expected.instructions) return false;
  return true;
}

function medicineActions(
  op: ChartEditOperation,
  fields: RxFormFields
): RxFormAction[] | null {
  if (op.op === "add") {
    return [{ type: "ADD_MEDICINE", medicine: medicineFromValue(op.value as MedicineEditValue) }];
  }
  const index = medicineIndex(op.itemId, fields);
  const current = index == null ? undefined : fields.medicines[index];
  if (!current || !medicineMatches(current, op.expected as MedicineEditValue)) return null;
  if (op.op === "remove") return [{ type: "REMOVE_MEDICINE", index }];
  const next = medicineFromValue(op.value as MedicineEditValue, current);
  return [
    {
      type: "UPDATE_MEDICINE",
      index,
      patch: {
        medicineName: next.medicineName,
        dosage: next.dosage,
        frequency: next.frequency,
        frequencyCode: next.frequencyCode,
        doseSchedule: next.doseSchedule,
        doseQty: next.doseQty,
        doseUnit: next.doseUnit,
        form: next.form,
        foodTiming: next.foodTiming,
        durationValue: next.durationValue,
        durationUnit: next.durationUnit,
        duration: next.duration,
        instructions: next.instructions,
      },
    },
  ];
}

function medicineIndex(itemId: string | undefined, fields: RxFormFields): number | null {
  if (!itemId) return null;
  const match = /^medicine:(\d+)$/.exec(itemId);
  if (!match) return null;
  const index = Number(match[1]);
  if (!Number.isInteger(index) || index < 0 || index >= fields.medicines.length) return null;
  return index;
}

function diagnosisActions(
  op: ChartEditOperation,
  fields: RxFormFields,
  createId: () => string
): RxFormAction[] | null {
  if (op.op === "add") {
    const value = op.value as LabelEditValue;
    const diagnosis = createEmptyDiagnosisRow(
      fields.diagnoses.some((row) => row.kind === "primary") ? "secondary" : "primary"
    );
    diagnosis.id = createId();
    diagnosis.label = value.label;
    return [{ type: "ADD_DIAGNOSIS", diagnosis }];
  }
  const current = fields.diagnoses.find((row) => row.id === op.itemId);
  if (!current) return null;
  if (current.label !== (op.expected as LabelEditValue).label) return null;
  if (op.op === "remove") return [{ type: "REMOVE_DIAGNOSIS", id: current.id }];
  return [
    {
      type: "UPDATE_DIAGNOSIS",
      id: current.id,
      patch: { label: (op.value as LabelEditValue).label },
    },
  ];
}

function investigationActions(
  op: ChartEditOperation,
  fields: RxFormFields
): RxFormAction[] | null {
  const orders = parseInvestigationOrdersFromFlat(fields.investigationsOrders);
  if (op.op === "add") {
    const label = (op.value as LabelEditValue).label;
    const next = serializeInvestigationOrdersToFlat(
      parseInvestigationOrdersFromFlat(
        fields.investigationsOrders.trim()
          ? `${fields.investigationsOrders}; ${label}`
          : label
      )
    );
    if (next === fields.investigationsOrders) return [];
    return [{ type: "SET_FIELD", key: "investigationsOrders", value: next }];
  }
  const expected = (op.expected as LabelEditValue).label;
  const index = orders.findIndex((order) => order.id === op.itemId && order.label === expected);
  if (index < 0) return null;
  if (op.op === "remove") {
    const next = serializeInvestigationOrdersToFlat(orders.filter((_, i) => i !== index));
    return [{ type: "SET_FIELD", key: "investigationsOrders", value: next }];
  }
  const replacement = (op.value as LabelEditValue).label;
  const without = orders.filter((_, i) => i !== index);
  const next = serializeInvestigationOrdersToFlat(
    parseInvestigationOrdersFromFlat(
      without.length ? `${serializeInvestigationOrdersToFlat(without)}; ${replacement}` : replacement
    )
  );
  return [{ type: "SET_FIELD", key: "investigationsOrders", value: next }];
}

function vitalActions(op: ChartEditOperation, fields: RxFormFields): RxFormAction[] | null {
  const key = op.itemId as keyof ChartDraftSnapshot["vitals"] | undefined;
  if (!key) return null;
  const field = chartVitalField(key);
  const current = fields[field];
  const now = typeof current === "number" ? current : null;
  if (now !== op.expected) return null;
  const value = op.op === "remove" ? null : (op.value as number);
  return [{ type: "SET_FIELD", key: field, value }];
}

function followUpActions(op: ChartEditOperation, fields: RxFormFields): RxFormAction[] | null {
  const expected = op.expected as FollowUpEditValue;
  if (fields.followUpValue !== expected.value || fields.followUpUnit !== expected.unit) return null;
  if (op.op === "remove") {
    return [
      { type: "SET_FIELD", key: "followUpValue", value: null },
      { type: "SET_FIELD", key: "followUpUnit", value: null },
    ];
  }
  const value = op.value as FollowUpEditValue;
  return [
    { type: "SET_FIELD", key: "followUpValue", value: value.value },
    { type: "SET_FIELD", key: "followUpUnit", value: value.unit },
  ];
}

/**
 * The examination is on the cards, so new text is added there. Nothing already
 * on a card changes. An edit that would make a card say two things is refused.
 */
function examinationActions(
  op: ChartEditOperation,
  fields: RxFormFields,
  keptExamCards?: readonly string[]
): RxFormAction[] | null {
  const current = examinationTextOf(fields);
  if (op.op === "remove") {
    if (current !== op.expected) return null;
    return [
      { type: "SET_FIELD", key: "examinationFindings", value: "" },
      {
        type: "SET_EXAM_FINDINGS",
        examFindings: fields.examFindings.filter(
          (row) => row.systemId === EXAM_OBJECTIVE_NOTES_SYSTEM_ID
        ),
      },
    ];
  }
  if (op.expected !== "" && op.expected !== current) return null;
  const value = op.value as string;
  // Words already there come back unchanged. Other new wording is a rewrite.
  if (op.expected !== "" && !value.startsWith(current)) return null;
  const added = op.expected === "" ? value : value.slice(current.length);
  const result = applyExamText(examFindingsWithPlainText(fields), added, keptExamCards);
  if (result.tooLong || result.checks.length > 0) return null;
  return [{ type: "SET_EXAM_FINDINGS", examFindings: result.examFindings }];
}

function textActions(
  op: ChartEditOperation,
  fields: RxFormFields,
  key: "advice" | "clinicalNotes" | "referral"
): RxFormAction[] | null {
  if (fields[key] !== op.expected) return null;
  const value = op.op === "remove" ? "" : (op.value as string);
  return [{ type: "SET_FIELD", key, value }];
}

export { medicineItemId };
