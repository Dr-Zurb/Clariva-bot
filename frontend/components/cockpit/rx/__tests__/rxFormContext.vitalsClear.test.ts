/**
 * A BP or glucose value the doctor clears must be cleared on save, not
 * brought back from the older flat copy (found in the pad-12 browser walk).
 * Dummy values only.
 */
import { describe, expect, it } from "vitest";
import {
  buildRxPayload,
  createEmptyRxFormFields,
  rxFormFieldsFromPrescription,
  rxFormReducer,
  type RxFormState,
} from "@/components/cockpit/rx/RxFormContext";
import { createEmptyBpReading } from "@/lib/cockpit/bp-readings";
import { createEmptyGlucoseReading } from "@/lib/cockpit/glucose-readings";
import type { PrescriptionWithRelations } from "@/types/prescription";

function stateFrom(fields = createEmptyRxFormFields()): RxFormState {
  return {
    fields,
    isDirty: false,
    isSaving: false,
    isSubmitting: false,
    lastSavedAt: null,
    submitError: null,
  };
}

function savedVisit(overrides: Partial<PrescriptionWithRelations>): PrescriptionWithRelations {
  return {
    id: "rx-dummy",
    appointment_id: "appt-dummy",
    patient_id: "pat-dummy",
    prescription_medicines: [],
    ...overrides,
  } as unknown as PrescriptionWithRelations;
}

describe("clearing a saved vital", () => {
  it("clears a saved BP when the doctor empties both boxes", () => {
    const fields = rxFormFieldsFromPrescription(
      savedVisit({ vitals_bp_systolic: 118, vitals_bp_diastolic: 76 } as Partial<PrescriptionWithRelations>),
    );
    expect(buildRxPayload(fields).vitalsBpSystolic).toBe(118);

    const cleared = rxFormReducer(stateFrom(fields), {
      type: "SET_FIELD",
      key: "vitalsBpReadings",
      value: [createEmptyBpReading()],
    });
    const payload = buildRxPayload(cleared.fields);
    expect(payload.vitalsBpSystolic).toBeNull();
    expect(payload.vitalsBpDiastolic).toBeNull();
  });

  it("saves the edited BP, not the old one", () => {
    const fields = rxFormFieldsFromPrescription(
      savedVisit({ vitals_bp_systolic: 118, vitals_bp_diastolic: 76 } as Partial<PrescriptionWithRelations>),
    );
    const edited = rxFormReducer(stateFrom(fields), {
      type: "SET_FIELD",
      key: "vitalsBpReadings",
      value: [{ ...createEmptyBpReading(), systolic: 124, diastolic: 82 }],
    });
    expect(edited.fields.vitalsBpSystolic).toBe(124);
    const payload = buildRxPayload(edited.fields);
    expect(payload.vitalsBpSystolic).toBe(124);
    expect(payload.vitalsBpDiastolic).toBe(82);
  });

  it("clears a saved glucose when the doctor empties the box", () => {
    const fields = rxFormFieldsFromPrescription(
      savedVisit({ vitals_glucose_mg_dl: 140 } as Partial<PrescriptionWithRelations>),
    );
    expect(buildRxPayload(fields).vitalsGlucoseMgDl).toBe(140);

    const cleared = rxFormReducer(stateFrom(fields), {
      type: "SET_FIELD",
      key: "vitalsGlucoseReadings",
      value: [createEmptyGlucoseReading()],
    });
    expect(buildRxPayload(cleared.fields).vitalsGlucoseMgDl).toBeNull();
  });

  it("a BP written only to the flat fields (a template) still saves", () => {
    const fields = createEmptyRxFormFields();
    const next = rxFormReducer(stateFrom(fields), {
      type: "SET_FIELD",
      key: "vitalsBpSystolic",
      value: 130,
    });
    const both = rxFormReducer(next, { type: "SET_FIELD", key: "vitalsBpDiastolic", value: 85 });
    const payload = buildRxPayload(both.fields);
    expect(payload.vitalsBpSystolic).toBe(130);
    expect(payload.vitalsBpDiastolic).toBe(85);
  });
});
