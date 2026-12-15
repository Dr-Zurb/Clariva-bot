/**
 * Chart edits apply only through the form reducer (cai-53).
 * A locked prescription produces no actions, so autosave has nothing to write.
 */

import { describe, expect, it } from "vitest";
import {
  createEmptyRxFormFields,
  rxFormReducer,
  type RxFormAction,
  type RxFormState,
} from "@/components/cockpit/rx/RxFormContext";
import { planChartEdits } from "@/lib/cockpit/chart-edit-apply";
import { chartEditLabel } from "@/lib/cockpit/chart-edit-operations";
import {
  buildChartDraftSnapshot,
  maskChartDraftSnapshot,
} from "@/lib/cockpit/chart-draft-snapshot";

function fresh(): RxFormState {
  return {
    fields: createEmptyRxFormFields([]),
    consultationType: null,
    isDirty: false,
    isSaving: false,
    isSubmitting: false,
    lastSavedAt: null,
    submitError: null,
  };
}

function apply(state: RxFormState, actions: RxFormAction[]): RxFormState {
  return actions.reduce(
    (current, action) => rxFormReducer(current, action),
    state
  );
}

describe("planChartEdits", () => {
  it("keeps the doctor's words in a complaint and does not add it twice", () => {
    const add = (state: RxFormState, name: string, more = {}) => {
      const plan = planChartEdits({
        fields: state.fields,
        writable: true,
        operations: [
          { op: "add", section: "complaints", value: { name, ...more }, source: "doctor" },
        ],
      });
      expect(plan.ok).toBe(true);
      return plan.ok ? apply(state, plan.actions) : state;
    };
    let state = add(fresh(), "baye pair me dard");
    expect(state.fields.complaints[0]).toMatchObject({
      name: "Baye pair me dard",
      laterality: "Left",
      category: "pain",
    });

    state = add(state, "left leg pain", { duration: "3 days" });
    expect(state.fields.complaints.map(({ name, duration }) => [name, duration])).toEqual([
      ["Baye pair me dard", "3 days"],
    ]);

    const changed = planChartEdits({
      fields: state.fields,
      writable: true,
      operations: [
        {
          op: "change",
          section: "complaints",
          itemId: state.fields.complaints[0]!.id,
          value: { name: "Pain in right leg" },
          expected: { name: "Baye pair me dard", duration: "3 days" },
          source: "doctor",
        },
      ],
    });
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    state = apply(state, changed.actions);
    expect(state.fields.complaints[0]).toMatchObject({
      name: "Pain in right leg",
      laterality: "Right",
      duration: "3 days",
    });
  });

  it("applies add, change, and remove through the reducer", () => {
    let state = fresh();
    const added = planChartEdits({
      fields: state.fields,
      writable: true,
      createId: () => "complaint-1",
      operations: [
        {
          op: "add",
          section: "complaints",
          value: { name: "Fever", duration: "3 days", severity: "mild" },
          source: "doctor",
        },
        {
          op: "add",
          section: "medicines",
          value: {
            name: "Paracetamol",
            strengthValue: 650,
            strengthUnit: "mg",
            frequencyCode: "PRN",
            doseQty: 1,
            doseUnit: "tab",
          },
          source: "doctor",
        },
        {
          op: "add",
          section: "diagnoses",
          value: { label: "Viral fever" },
          source: "doctor",
        },
        {
          op: "add",
          section: "investigations",
          value: { label: "CBC" },
          source: "doctor",
        },
      ],
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.actions.map((action) => action.type)).toEqual([
      "ADD_COMPLAINT",
      "ADD_MEDICINE",
      "ADD_DIAGNOSIS",
      "SET_FIELD",
    ]);
    state = apply(state, added.actions);
    expect(state.isDirty).toBe(true);
    expect(state.fields.complaints.map((row) => row.name)).toContain("Fever");
    expect(state.fields.medicines[0]?.medicineName).toBe("Paracetamol");
    expect(state.fields.medicines[0]?.dosage).toContain("650");
    expect(state.fields.diagnoses[0]?.label).toBe("Viral fever");
    expect(state.fields.investigationsOrders.toLowerCase()).toContain("cbc");

    const snapshot = buildChartDraftSnapshot(state.fields);
    const complaint = snapshot.complaints[0];
    const medicine = snapshot.medicines[0];
    const diagnosis = snapshot.diagnoses[0];
    const investigation = snapshot.investigations[0];
    expect(complaint?.itemId).toBe("complaint-1");
    expect(medicine?.itemId).toBe("medicine:0");

    const changed = planChartEdits({
      fields: state.fields,
      writable: true,
      operations: [
        {
          op: "change",
          section: "complaints",
          itemId: complaint?.itemId,
          value: { name: "Fever", duration: "5 days" },
          expected: { name: "Fever", duration: "3 days" },
          source: "doctor",
        },
        {
          op: "change",
          section: "medicines",
          itemId: medicine?.itemId,
          value: {
            name: "Paracetamol",
            strengthValue: 500,
            strengthUnit: "mg",
            frequencyCode: "PRN",
          },
          expected: {
            name: "Paracetamol",
            strengthValue: 650,
            strengthUnit: "mg",
            frequencyCode: "PRN",
          },
          source: "doctor",
        },
        {
          op: "change",
          section: "vitals",
          itemId: "hr",
          value: 88,
          expected: null,
          source: "record",
        },
        {
          op: "change",
          section: "examination",
          value: "Throat congested",
          expected: "",
          source: "doctor",
        },
        {
          op: "change",
          section: "advice",
          value: "Rest and fluids",
          expected: "",
          source: "doctor",
        },
        {
          op: "change",
          section: "clinicalNotes",
          value: "Looks tired",
          expected: "",
          source: "doctor",
        },
        {
          op: "change",
          section: "referral",
          value: "ENT if worse",
          expected: "",
          source: "doctor",
        },
        {
          op: "change",
          section: "followUp",
          value: { value: 3, unit: "days" },
          expected: { value: null, unit: null },
          source: "doctor",
        },
      ],
    });
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    state = apply(state, changed.actions);
    expect(state.fields.complaints[0]?.duration).toBe("5 days");
    expect(state.fields.medicines[0]?.dosage).toContain("500");
    expect(state.fields.vitalsHr).toBe(88);
    expect(buildChartDraftSnapshot(state.fields).examination).toBe(
      "Ear, nose and throat: Throat congested"
    );
    expect(state.fields.advice).toBe("Rest and fluids");
    expect(state.fields.clinicalNotes).toBe("Looks tired");
    expect(state.fields.referral).toBe("ENT if worse");
    expect(state.fields.followUpValue).toBe(3);
    expect(state.fields.followUpUnit).toBe("days");

    const removed = planChartEdits({
      fields: state.fields,
      writable: true,
      operations: [
        {
          op: "remove",
          section: "complaints",
          itemId: complaint?.itemId,
          expected: { name: "Fever", duration: "5 days" },
          source: "doctor",
        },
        {
          op: "remove",
          section: "medicines",
          itemId: medicine?.itemId,
          expected: { name: "Paracetamol" },
          source: "doctor",
        },
        {
          op: "remove",
          section: "diagnoses",
          itemId: diagnosis?.itemId,
          expected: { label: "Viral fever" },
          source: "doctor",
        },
        {
          op: "remove",
          section: "investigations",
          itemId: investigation?.itemId,
          expected: { label: investigation?.label },
          source: "doctor",
        },
      ],
    });
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.actions.map((action) => action.type)).toEqual([
      "REMOVE_COMPLAINT",
      "REMOVE_MEDICINE",
      "REMOVE_DIAGNOSIS",
      "SET_FIELD",
    ]);
    state = apply(state, removed.actions);
    expect(state.fields.complaints).toHaveLength(0);
    expect(state.fields.diagnoses).toHaveLength(0);
    expect(state.fields.investigationsOrders.trim()).toBe("");
    expect(
      state.fields.medicines.some((row) => row.medicineName === "Paracetamol")
    ).toBe(false);
  });

  it("adds exam text to the cards and never drops or replaces what is there", () => {
    const exam = (state: RxFormState, value: string, expected = "") =>
      planChartEdits({
        fields: state.fields,
        writable: true,
        operations: [{ op: "change", section: "examination", value, expected, source: "doctor" }],
      });
    let state = fresh();
    for (const text of ["wheeze b/l", "left breast lump"]) {
      const plan = exam(state, text);
      if (!plan.ok) throw new Error("edit failed");
      state = apply(state, plan.actions);
    }
    expect(state.fields.examFindings.map((row) => row.systemId)).toEqual([
      "resp",
      "additional_notes",
    ]);
    // The card already says wheeze, so this is left for the doctor.
    expect(exam(state, "chest clear")).toMatchObject({ actions: [], stale: ["examination"] });
    expect(exam(state, "pallor", "something else")).toMatchObject({ stale: ["examination"] });
  });

  it("calls only the doctor's own exam cards normal", () => {
    const state = fresh();
    const plan = planChartEdits({
      fields: state.fields,
      writable: true,
      operations: [
        { op: "change", section: "examination", value: "rest normal", expected: "", source: "doctor" },
      ],
      keptExamCards: ["skin", "general"],
    });
    if (!plan.ok) throw new Error("edit failed");
    expect(
      apply(state, plan.actions).fields.examFindings.map((row) => row.systemId)
    ).toEqual(["skin", "general"]);
  });

  it("applies nothing when the prescription is not writable", () => {
    const state = fresh();
    const plan = planChartEdits({
      fields: state.fields,
      writable: false,
      operations: [
        {
          op: "add",
          section: "complaints",
          value: { name: "Fever" },
          source: "doctor",
        },
      ],
    });
    expect(plan).toEqual({ ok: false, reason: "not_writable", actions: [] });
    expect(state.isDirty).toBe(false);
  });

  it("leaves a row alone when the expected value is stale", () => {
    let state = fresh();
    const added = planChartEdits({
      fields: state.fields,
      writable: true,
      createId: () => "complaint-1",
      operations: [
        {
          op: "add",
          section: "complaints",
          value: { name: "Fever", duration: "3 days" },
          source: "doctor",
        },
      ],
    });
    if (!added.ok) throw new Error("add failed");
    state = apply(state, added.actions);
    const stale = planChartEdits({
      fields: state.fields,
      writable: true,
      operations: [
        {
          op: "change",
          section: "complaints",
          itemId: "complaint-1",
          value: { name: "Cough" },
          expected: { name: "Headache" },
          source: "doctor",
        },
      ],
    });
    expect(stale.ok).toBe(true);
    if (!stale.ok) return;
    expect(stale.actions).toEqual([]);
    expect(stale.stale).toEqual(["complaint-1"]);
    expect(state.fields.complaints[0]?.name).toBe("Fever");
  });

  it("masks values in the draft snapshot and keeps the item id", () => {
    let state = fresh();
    const added = planChartEdits({
      fields: state.fields,
      writable: true,
      createId: () => "complaint-1",
      operations: [
        {
          op: "add",
          section: "complaints",
          value: { name: "Priya fever" },
          source: "doctor",
        },
      ],
    });
    if (!added.ok) throw new Error("add failed");
    state = apply(state, added.actions);
    const masked = maskChartDraftSnapshot(
      buildChartDraftSnapshot(state.fields),
      (text) => text.replace(/Priya/g, "Patient A")
    );
    expect(masked.complaints[0]?.itemId).toBe("complaint-1");
    expect(masked.complaints[0]?.name).toBe("Patient A fever");
    expect(JSON.stringify(masked)).not.toContain("Priya");
  });

  it("keeps every investigation when one accept adds more than one", () => {
    const added = planChartEdits({
      fields: fresh().fields,
      writable: true,
      operations: [
        { op: "add", section: "investigations", value: { label: "CBC" }, source: "doctor" },
        { op: "add", section: "investigations", value: { label: "Dengue NS1" }, source: "doctor" },
      ],
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const state = apply(fresh(), added.actions);
    expect(state.fields.investigationsOrders.toLowerCase()).toContain("cbc");
    expect(state.fields.investigationsOrders.toLowerCase()).toContain("dengue ns1");
  });

  it("names a remove by the row that would go, not the word remove", () => {
    expect(
      chartEditLabel({
        op: "remove",
        section: "investigations",
        itemId: "inv-1",
        expected: { label: "CBC" },
        source: "draft",
      }),
    ).toBe("CBC");
  });
});
