/**
 * Typed edits the chart agent may propose (cai-53).
 * Keep this schema in lockstep with `backend/src/services/chart-ai/edit-operations.ts`
 * and the Chart edit operations section of CONTRACTS.md.
 * Validation never logs the value.
 */

import { z } from "zod";

export const CHART_EDIT_SECTIONS = [
  "complaints",
  "vitals",
  "examination",
  "diagnoses",
  "investigations",
  "medicines",
  "advice",
  "followUp",
  "referral",
  "clinicalNotes",
] as const;

/** Fields this phase does not edit. */
export const CHART_EDIT_LATER = [
  "familyHistory",
  "socialHistory",
  "pastSurgicalHistory",
  "customSections",
  "structuredExam",
  "labReports",
  "patientEducation",
  "hopi",
  "chiefComplaintText",
] as const;

export const CHART_VITAL_KEYS = [
  "bpSystolic",
  "bpDiastolic",
  "hr",
  "tempC",
  "spo2",
  "weightKg",
  "heightCm",
  "rr",
  "glucoseMgDl",
] as const;

export type ChartVitalKey = (typeof CHART_VITAL_KEYS)[number];

export const CHART_EDIT_SOURCES = [
  "doctor",
  "draft",
  "record",
  "document",
  "template",
] as const;

const VITAL_RANGE: Record<ChartVitalKey, readonly [number, number]> = {
  bpSystolic: [40, 300],
  bpDiastolic: [20, 200],
  hr: [20, 300],
  tempC: [30, 45],
  spo2: [50, 100],
  weightKg: [0.5, 400],
  heightCm: [20, 250],
  rr: [4, 80],
  glucoseMgDl: [20, 800],
};

const complaintValue = z
  .object({
    name: z.string().trim().min(1).max(80),
    duration: z.string().trim().max(40).optional(),
    severity: z.enum(["minimal", "mild", "moderate", "severe"]).optional(),
  })
  .strict();

const medicineValue = z
  .object({
    name: z.string().trim().min(1).max(120),
    strengthValue: z.number().positive().max(100000).nullable().optional(),
    doseQty: z.number().positive().max(100).nullable().optional(),
    strengthUnit: z.enum(["mg", "g", "mcg", "iu", "pct"]).nullable().optional(),
    doseUnit: z
      .enum([
        "tab",
        "cap",
        "ml",
        "spoon",
        "drops",
        "puff",
        "sachet",
        "unit",
        "application",
      ])
      .nullable()
      .optional(),
    frequencyCode: z
      .enum([
        "OD",
        "BID",
        "TID",
        "QID",
        "QHS",
        "PRN",
        "STAT",
        "CUSTOM",
        "Q4H",
        "Q6H",
        "Q8H",
        "Q12H",
        "Q24H",
        "QW",
      ])
      .nullable()
      .optional(),
    foodTiming: z
      .enum([
        "before_food",
        "after_food",
        "with_food",
        "empty_stomach",
        "bedtime",
      ])
      .nullable()
      .optional(),
    durationValue: z.number().int().positive().max(3650).nullable().optional(),
    durationUnit: z.enum(["days", "weeks", "months"]).nullable().optional(),
    instructions: z.string().trim().max(240).optional(),
    notInCatalog: z.literal(true).optional(),
  })
  .strict();

const labelValue = z
  .object({
    label: z.string().trim().min(1).max(200),
    notInCatalog: z.literal(true).optional(),
  })
  .strict();
const investigationValue = z
  .object({
    label: z.string().trim().min(1).max(120),
    notInCatalog: z.literal(true).optional(),
  })
  .strict();
const textValue = z.string().trim().max(4000);
const followUpValue = z
  .object({
    value: z.number().int().positive().max(365).nullable(),
    unit: z.enum(["days", "weeks", "months", "as_needed"]).nullable(),
  })
  .strict();

const LIST_SECTIONS = new Set([
  "complaints",
  "medicines",
  "diagnoses",
  "investigations",
]);
const TEXT_SECTIONS = new Set([
  "examination",
  "advice",
  "clinicalNotes",
  "referral",
]);

function valueSchema(section: string): z.ZodType | null {
  if (section === "complaints") return complaintValue;
  if (section === "medicines") return medicineValue;
  if (section === "diagnoses") return labelValue;
  if (section === "investigations") return investigationValue;
  if (TEXT_SECTIONS.has(section)) return textValue;
  if (section === "followUp") return followUpValue;
  if (section === "vitals") return z.number().finite();
  return null;
}

function expectedSchema(section: string): z.ZodType | null {
  if (section === "vitals") return z.number().finite().nullable();
  return valueSchema(section);
}

function inVitalRange(key: string, value: number): boolean {
  const range = VITAL_RANGE[key as ChartVitalKey];
  if (!range) return false;
  return value >= range[0] && value <= range[1];
}

export const chartEditOperationSchema = z
  .object({
    op: z.enum(["add", "change", "remove"]),
    section: z.enum(CHART_EDIT_SECTIONS),
    itemId: z.string().trim().min(1).max(80).optional(),
    value: z.unknown().optional(),
    expected: z.unknown().optional(),
    source: z.enum(CHART_EDIT_SOURCES),
  })
  .strict()
  .superRefine((data, ctx) => {
    const fail = (path: string): void => {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "invalid",
        path: [path],
      });
    };
    const list = LIST_SECTIONS.has(data.section);
    const text = TEXT_SECTIONS.has(data.section);
    const vital = data.section === "vitals";
    const follow = data.section === "followUp";

    if (data.op === "add" && !list) {
      fail("op");
      return;
    }
    if (
      data.op === "add" &&
      (data.itemId !== undefined || data.expected !== undefined)
    ) {
      fail("itemId");
      return;
    }
    if (
      (data.op === "change" || data.op === "remove") &&
      (list || vital) &&
      !data.itemId
    ) {
      fail("itemId");
      return;
    }
    if ((text || follow) && data.itemId !== undefined) {
      fail("itemId");
      return;
    }
    if (
      vital &&
      data.itemId &&
      !CHART_VITAL_KEYS.includes(data.itemId as ChartVitalKey)
    ) {
      fail("itemId");
      return;
    }
    if (data.op === "remove" && data.value !== undefined) {
      fail("value");
      return;
    }
    if (data.op !== "remove" && data.value === undefined) {
      fail("value");
      return;
    }
    if (data.op !== "add" && data.expected === undefined) {
      fail("expected");
      return;
    }

    if (data.value !== undefined) {
      const schema = valueSchema(data.section);
      if (!schema || !schema.safeParse(data.value).success) {
        fail("value");
        return;
      }
      if (
        vital &&
        data.itemId &&
        typeof data.value === "number" &&
        !inVitalRange(data.itemId, data.value)
      ) {
        fail("value");
        return;
      }
      if (follow && !followUpPairOk(data.value)) {
        fail("value");
        return;
      }
    }
    if (data.expected !== undefined) {
      const schema = expectedSchema(data.section);
      if (!schema || !schema.safeParse(data.expected).success) {
        fail("expected");
        return;
      }
      if (follow && !followUpPairOk(data.expected)) {
        fail("expected");
      }
    }
  });

function followUpPairOk(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const row = value as { value?: number | null; unit?: string | null };
  if (row.unit == null || row.unit === "as_needed") return row.value == null;
  return typeof row.value === "number";
}

export const chartEditOperationsSchema = z
  .array(chartEditOperationSchema)
  .max(40);

export type ChartEditOperation = z.infer<typeof chartEditOperationSchema>;

/** The words the doctor reviews. A remove has no new value, so the label is what would be removed. */
export function chartEditLabel(op: ChartEditOperation): string {
  const value = op.op === "remove" ? op.expected : op.value ?? op.expected;
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    if ("name" in value && typeof value.name === "string") return value.name;
    if ("label" in value && typeof value.label === "string") return value.label;
    if ("value" in value && "unit" in value) return `${String(value.value ?? "")} ${String(value.unit ?? "")}`.trim();
  }
  if (typeof value === "number") return String(value);
  return op.op;
}

export type ComplaintEditValue = z.infer<typeof complaintValue>;
export type MedicineEditValue = z.infer<typeof medicineValue>;
export type LabelEditValue = z.infer<typeof labelValue>;
export type FollowUpEditValue = z.infer<typeof followUpValue>;

export function parseChartEditOperations(
  raw: unknown
):
  | { ok: true; operations: ChartEditOperation[] }
  | { ok: false; paths: string[] } {
  const parsed = chartEditOperationsSchema.safeParse(raw);
  if (!parsed.success) {
    const paths = parsed.error.issues.map((issue) => issue.path.join("."));
    return { ok: false, paths };
  }
  return { ok: true, operations: parsed.data };
}
