/**
 * Compact read-back of the current draft (cai-53).
 * Item ids stay. String values can be masked before a model sees them.
 * This module never logs the snapshot.
 */

import { examinationTextOf, type RxFormFields } from "@/components/cockpit/rx/RxFormContext";
import {
  parseInvestigationOrdersFromFlat,
} from "@/lib/cockpit/investigation-order-catalog";
import {
  CHART_VITAL_KEYS,
  type ChartVitalKey,
} from "@/lib/cockpit/chart-edit-operations";

export interface ChartDraftSnapshot {
  complaints: { itemId: string; name: string; duration: string | null }[];
  medicines: {
    itemId: string;
    name: string;
    dosage: string | null;
    frequencyCode: string | null;
    doseQty: number | null;
    doseUnit: string | null;
    foodTiming: string | null;
    durationValue: number | null;
    durationUnit: string | null;
    instructions: string | null;
  }[];
  diagnoses: { itemId: string; label: string }[];
  investigations: { itemId: string; label: string }[];
  vitals: Record<ChartVitalKey, number | null>;
  examination: string;
  advice: string;
  clinicalNotes: string;
  referral: string;
  followUp: { value: number | null; unit: string | null };
}

const VITAL_FIELD: Record<ChartVitalKey, keyof RxFormFields> = {
  bpSystolic: "vitalsBpSystolic",
  bpDiastolic: "vitalsBpDiastolic",
  hr: "vitalsHr",
  tempC: "vitalsTempC",
  spo2: "vitalsSpo2",
  weightKg: "vitalsWtKg",
  heightCm: "vitalsHtCm",
  rr: "vitalsRr",
  glucoseMgDl: "vitalsGlucoseMgDl",
};

export function chartVitalField(key: ChartVitalKey): keyof RxFormFields {
  return VITAL_FIELD[key];
}

export function medicineItemId(index: number): string {
  return `medicine:${index}`;
}

export function buildChartDraftSnapshot(fields: RxFormFields): ChartDraftSnapshot {
  const vitals = {} as Record<ChartVitalKey, number | null>;
  for (const key of CHART_VITAL_KEYS) {
    const raw = fields[VITAL_FIELD[key]];
    vitals[key] = typeof raw === "number" ? raw : null;
  }

  return {
    complaints: fields.complaints
      .filter((row) => row.name.trim())
      .map((row) => ({
        itemId: row.id,
        name: row.name,
        duration: row.duration ?? null,
      })),
    medicines: fields.medicines
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => row.medicineName.trim())
      .map(({ row, index }) => ({
        itemId: medicineItemId(index),
        name: row.medicineName,
        dosage: row.dosage.trim() ? row.dosage : null,
        frequencyCode: row.frequencyCode,
        doseQty: row.doseQty,
        doseUnit: row.doseUnit,
        foodTiming: row.foodTiming,
        durationValue: row.durationValue,
        durationUnit: row.durationUnit,
        instructions: row.instructions.trim() ? row.instructions : null,
      })),
    diagnoses: fields.diagnoses
      .filter((row) => row.label.trim())
      .map((row) => ({ itemId: row.id, label: row.label })),
    investigations: parseInvestigationOrdersFromFlat(fields.investigationsOrders).map(
      (order) => ({ itemId: order.id, label: order.label })
    ),
    vitals,
    examination: examinationTextOf(fields),
    advice: fields.advice,
    clinicalNotes: fields.clinicalNotes,
    referral: fields.referral,
    followUp: {
      value: fields.followUpValue,
      unit: fields.followUpUnit,
    },
  };
}

/** Replace clinical strings. Item ids are left so a later edit can point at a row. */
export function maskChartDraftSnapshot(
  snapshot: ChartDraftSnapshot,
  mask: (text: string) => string
): ChartDraftSnapshot {
  const text = (value: string | null): string | null =>
    value == null ? null : mask(value);
  return {
    ...snapshot,
    complaints: snapshot.complaints.map((row) => ({
      ...row,
      name: mask(row.name),
      duration: text(row.duration),
    })),
    medicines: snapshot.medicines.map((row) => ({
      ...row,
      name: mask(row.name),
      dosage: text(row.dosage),
      instructions: text(row.instructions),
    })),
    diagnoses: snapshot.diagnoses.map((row) => ({
      ...row,
      label: mask(row.label),
    })),
    investigations: snapshot.investigations.map((row) => ({
      ...row,
      label: mask(row.label),
    })),
    examination: mask(snapshot.examination),
    advice: mask(snapshot.advice),
    clinicalNotes: mask(snapshot.clinicalNotes),
    referral: mask(snapshot.referral),
  };
}
