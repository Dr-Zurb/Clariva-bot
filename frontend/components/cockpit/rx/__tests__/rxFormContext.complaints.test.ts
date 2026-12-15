import { describe, it, expect } from "vitest";
import {
  buildRxPayload,
  createEmptyComplaint,
  createEmptyRxFormFields,
  deriveCcFromComplaints,
  deriveHopiFromComplaints,
  formatComplaintHopiLine,
  rxFormFieldsFromPrescription,
  rxFormReducer,
  type Complaint,
  type RxFormState,
} from "@/components/cockpit/rx/RxFormContext";
import type { PrescriptionWithRelations } from "@/types/prescription";

const COMPLAINT_A: Complaint = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Headache",
  onset: "2 days ago",
  duration: "2d",
  character: "Throbbing",
  severity: "severe",
};

const COMPLAINT_B: Complaint = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Leg pain",
  location: "both calves",
  severity: "moderate",
};

function baseState(fields = createEmptyRxFormFields()): RxFormState {
  return {
    fields,
    isDirty: false,
    isSaving: false,
    isSubmitting: false,
    lastSavedAt: null,
    submitError: null,
  };
}

describe("complaint derivation", () => {
  const card = (name: string, details: Partial<Complaint> = {}): Complaint => ({
    ...createEmptyComplaint(),
    name,
    ...details,
  });

  it("derives cc as titles with their duration, in card order", () => {
    expect(deriveCcFromComplaints([COMPLAINT_A, COMPLAINT_B])).toBe(
      "Headache × 2 days, Leg pain",
    );
  });

  it("formats one complaint as an OLDCARTS line, without the duration", () => {
    expect(formatComplaintHopiLine(COMPLAINT_A)).toBe(
      "Headache — Onset: 2 days ago; How it feels: Throbbing; Severity: Severe",
    );
  });

  it("derives hopi as double-newline separated complaint blocks", () => {
    expect(deriveHopiFromComplaints([COMPLAINT_A, COMPLAINT_B])).toBe(
      [
        "Headache — Onset: 2 days ago; How it feels: Throbbing; Severity: Severe",
        "Leg pain — Site: both calves; Severity: Moderate",
      ].join("\n\n"),
    );
  });

  it("writes nothing in the history for a card the complaint line already covers", () => {
    const fever = card("Fever", { duration: "3 days" });
    const payload = buildRxPayload({ ...createEmptyRxFormFields(), complaints: [fever] });
    expect(payload.cc).toBe("Fever × 3 days");
    expect(payload.hopi).toBeNull();
    expect(deriveHopiFromComplaints([fever, COMPLAINT_B])).toBe(
      "Leg pain — Site: both calves; Severity: Moderate",
    );
  });

  it("does not repeat the side, severity or temperature that the title says", () => {
    const pain = card("Severe pain in left leg", {
      severity: "severe",
      laterality: "Left",
      character: "Burning",
    });
    expect(deriveCcFromComplaints([pain])).toBe("Severe pain in left leg");
    expect(deriveHopiFromComplaints([pain])).toBe(
      "Severe pain in left leg — How it feels: Burning",
    );
    // Hindi words are explained for whoever reads the prescription.
    expect(
      deriveHopiFromComplaints([card("Baye pair me dard", { laterality: "Left" })]),
    ).toBe("Baye pair me dard — Side / position: Left");
  });

  it("prints both when the title and the side box disagree", () => {
    expect(
      deriveHopiFromComplaints([card("Pain in left leg", { laterality: "Right" })]),
    ).toBe("Pain in left leg — Side / position: Right");
  });

  it("writes severity in words", () => {
    expect(formatComplaintHopiLine(card("Headache", { severity: "very_severe" }))).toBe(
      "Headache — Severity: Very severe",
    );
  });

  it("gives an associated complaint its own duration", () => {
    const parent = card("Headache", {
      duration: "2 days",
      associatedComplaints: [card("Nausea", { duration: "1 day" }), card("Vomiting")],
    });
    expect(deriveCcFromComplaints([parent])).toBe("Headache × 2 days");
    expect(deriveHopiFromComplaints([parent])).toBe(
      ["Headache", "  • Associated: Nausea × 1 day", "  • Associated: Vomiting"].join("\n"),
    );
  });

  it("leaves out an associated complaint that the title already names", () => {
    const parent = card("Headache associated with nausea", {
      associatedComplaints: [card("Nausea")],
    });
    expect(deriveHopiFromComplaints([parent])).toBe("");
    parent.associatedComplaints![0]!.duration = "1 day";
    expect(deriveHopiFromComplaints([parent])).toBe(
      ["Headache associated with nausea", "  • Associated: Nausea × 1 day"].join("\n"),
    );
  });
});

describe("rxFormReducer complaint actions", () => {
  it("adds nested associated complaints under a parent", () => {
    const child = createEmptyComplaint("33333333-3333-4333-8333-333333333333");
    child.name = "Breathlessness";
    let state = rxFormReducer(baseState(), {
      type: "ADD_COMPLAINT",
      complaint: COMPLAINT_A,
    });
    state = rxFormReducer(state, {
      type: "ADD_COMPLAINT",
      complaint: child,
      parentId: COMPLAINT_A.id,
    });
    expect(state.fields.complaints[0].associatedComplaints).toHaveLength(1);
    expect(state.fields.complaints).toHaveLength(1);
  });

  it("demotes a root complaint under another parent", () => {
    let state = rxFormReducer(baseState(), {
      type: "ADD_COMPLAINT",
      complaint: COMPLAINT_A,
    });
    state = rxFormReducer(state, {
      type: "ADD_COMPLAINT",
      complaint: COMPLAINT_B,
    });
    state = rxFormReducer(state, {
      type: "DEMOTE_COMPLAINT",
      sourceIndex: 1,
      targetParentId: COMPLAINT_A.id,
    });

    expect(state.fields.complaints).toHaveLength(1);
    expect(state.fields.complaints[0].associatedComplaints).toHaveLength(1);
    expect(state.fields.complaints[0].associatedComplaints![0].name).toBe("Leg pain");
    expect(deriveCcFromComplaints(state.fields.complaints)).toBe("Headache");
  });

  it("promotes an associated complaint to the root list", () => {
    const child = createEmptyComplaint("33333333-3333-4333-8333-333333333333");
    child.name = "Breathlessness";
    child.severity = "moderate";
    let state = rxFormReducer(baseState(), {
      type: "ADD_COMPLAINT",
      complaint: COMPLAINT_A,
    });
    state = rxFormReducer(state, {
      type: "ADD_COMPLAINT",
      complaint: child,
      parentId: COMPLAINT_A.id,
    });
    state = rxFormReducer(state, {
      type: "PROMOTE_COMPLAINT",
      parentId: COMPLAINT_A.id,
      childIndex: 0,
    });

    expect(state.fields.complaints).toHaveLength(2);
    expect(state.fields.complaints[0].associatedComplaints ?? []).toHaveLength(0);
    expect(state.fields.complaints[1].name).toBe("Breathlessness");
    expect(state.fields.complaints[1].severity).toBe("moderate");
    expect(deriveCcFromComplaints(state.fields.complaints)).toBe(
      "Headache × 2 days, Breathlessness",
    );
  });

  it("adds, updates, removes, and reorders complaints", () => {
    const empty = createEmptyComplaint("00000000-0000-4000-8000-000000000001");
    let state = rxFormReducer(baseState(), { type: "ADD_COMPLAINT", complaint: empty });
    expect(state.fields.complaints).toHaveLength(1);

    state = rxFormReducer(state, {
      type: "UPDATE_COMPLAINT",
      index: 0,
      patch: { name: "Fever", onset: "today" },
    });
    expect(state.fields.complaints[0].name).toBe("Fever");

    state = rxFormReducer(state, { type: "ADD_COMPLAINT", complaint: COMPLAINT_B });
    expect(state.fields.complaints).toHaveLength(2);

    state = rxFormReducer(state, { type: "REORDER_COMPLAINTS", fromIndex: 1, toIndex: 0 });
    expect(state.fields.complaints[0].name).toBe("Leg pain");

    state = rxFormReducer(state, { type: "REMOVE_COMPLAINT", index: 0 });
    expect(state.fields.complaints).toHaveLength(1);
    expect(state.isDirty).toBe(true);
  });
});

describe("buildRxPayload", () => {
  it("derives cc/hopi from named complaints", () => {
    const fields = createEmptyRxFormFields();
    fields.complaints = [COMPLAINT_A, COMPLAINT_B];
    const payload = buildRxPayload(fields);

    expect(payload.cc).toBe("Headache × 2 days, Leg pain");
    expect(payload.hopi).toBe(deriveHopiFromComplaints([COMPLAINT_A, COMPLAINT_B]));
    expect(payload.complaints).toHaveLength(2);
    expect(payload.familyHistory).toBeNull();
  });

  it("appends manual hopi fallback when override is set", () => {
    const fields = createEmptyRxFormFields();
    fields.complaints = [COMPLAINT_A];
    fields.hopi = "Patient also reports photophobia.";
    fields.hopiManualOverride = true;

    const payload = buildRxPayload(fields);
    expect(payload.hopi).toBe(
      `${deriveHopiFromComplaints([COMPLAINT_A])}\n\nPatient also reports photophobia.`,
    );
  });

  it("uses legacy cc/hopi when no named complaints exist", () => {
    const fields = createEmptyRxFormFields();
    fields.cc = "Legacy CC";
    fields.hopi = "Legacy HOPI narrative.";

    const payload = buildRxPayload(fields);
    expect(payload.cc).toBe("Legacy CC");
    expect(payload.hopi).toBe("Legacy HOPI narrative.");
    expect(payload.complaints).toEqual([]);
  });

  it("persists owned history fields", () => {
    const fields = createEmptyRxFormFields();
    fields.familyHistoryStructured = {
      relatives: { father: [{ id: "fh-1", condition: "htn" }] },
    };
    fields.socialHistoryStructured = {
      smoking: { status: "never", products: [] },
    };
    fields.pastSurgicalHistoryStructured = {
      procedures: [{ id: "psh-1", procedure: "appendectomy", agoValue: 16, agoUnit: "years" }],
    };

    const payload = buildRxPayload(fields);
    expect(payload.familyHistory).toBe("Father: Hypertension");
    expect(payload.familyHistoryStructured?.relatives?.father?.[0]).toMatchObject({
      condition: "htn",
    });
    expect(payload.socialHistory).toBe("Smoking: Non-smoker");
    expect(payload.socialHistoryStructured?.smoking?.status).toBe("never");
    expect(payload.pastSurgicalHistory).toBe("Appendectomy (16 years ago)");
    expect(payload.pastSurgicalHistoryStructured?.procedures?.[0]).toMatchObject({
      procedure: "appendectomy",
      agoValue: 16,
      agoUnit: "years",
    });
  });
});

describe("rxFormFieldsFromPrescription round-trip", () => {
  it("hydrates complaints and histories from a prescription row", () => {
    const rx = {
      id: "rx-1",
      appointment_id: "appt-1",
      patient_id: "pat-1",
      doctor_id: "doc-1",
      type: "structured",
      cc: "Headache, Leg pain",
      hopi: deriveHopiFromComplaints([COMPLAINT_A, COMPLAINT_B]),
      provisional_diagnosis: null,
      investigations_orders: null,
      follow_up: null,
      patient_education: null,
      clinical_notes: null,
      sent_to_patient_at: null,
      created_at: "2026-06-03T00:00:00Z",
      updated_at: "2026-06-03T00:00:00Z",
      complaints: [COMPLAINT_A, COMPLAINT_B],
      family_history: "Mother — DM",
      social_history: "Teacher",
      past_surgical_history: null,
    } as PrescriptionWithRelations;

    const fields = rxFormFieldsFromPrescription(rx);
    expect(fields.complaints).toEqual([COMPLAINT_A, COMPLAINT_B]);
    expect(fields.familyHistory).toBe("Mother — DM");
    expect(fields.familyHistoryStructured.relatives?.mother?.[0]?.condition).toBe("dm");
    expect(fields.socialHistory).toBe("Teacher");
    expect(fields.socialHistoryStructured.notes).toBe("Teacher");
    expect(fields.hopi).toBe("");
    expect(fields.hopiManualOverride).toBe(false);

    const payload = buildRxPayload(fields);
    expect(payload.cc).toBe("Headache × 2 days, Leg pain");
    expect(payload.hopi).toBe(deriveHopiFromComplaints([COMPLAINT_A, COMPLAINT_B]));
    expect(payload.complaints).toHaveLength(2);
    expect(payload.familyHistory).toBe("Mother: Diabetes mellitus");
    expect(payload.familyHistoryStructured?.relatives?.mother?.[0]?.condition).toBe("dm");
  });

  const reopen = (saved: {
    cc?: string | null;
    hopi?: string | null;
    complaints?: Complaint[];
  }) => rxFormFieldsFromPrescription(saved as PrescriptionWithRelations);

  it("keeps the doctor's own history note when a visit is reopened and saved again", () => {
    let state = baseState({
      ...createEmptyRxFormFields(),
      complaints: [COMPLAINT_A, COMPLAINT_B],
    });
    state = rxFormReducer(state, {
      type: "SET_FIELD",
      key: "hopi",
      value: "Was at a wedding last week.\n\nSister has the same.",
    });
    const first = buildRxPayload(state.fields);
    const fields = reopen({ cc: first.cc, hopi: first.hopi, complaints: state.fields.complaints });

    expect(fields.hopi).toBe("Was at a wedding last week.\n\nSister has the same.");
    expect(buildRxPayload(fields).hopi).toBe(first.hopi);
    expect(buildRxPayload(fields).cc).toBe(first.cc);
  });

  it("keeps the note when the cards add nothing to the history", () => {
    const fever = { ...createEmptyComplaint(), name: "Fever", duration: "3 days" };
    const fields = reopen({
      cc: "Fever × 3 days",
      hopi: "Fever started after the rain.",
      complaints: [fever],
    });
    expect(fields.hopi).toBe("Fever started after the rain.");
    expect(buildRxPayload(fields).hopi).toBe("Fever started after the rain.");
  });

  it("finds the note in a visit saved with the older wording", () => {
    const older = [
      "Headache — Onset: 2 days ago; Duration: 2d; How it feels: Throbbing; Severity: severe\n  • Associated: Nausea",
      "Leg pain",
    ].join("\n\n");
    const complaints = [COMPLAINT_A, { ...COMPLAINT_B, location: "", severity: undefined }];
    expect(reopen({ hopi: older, complaints }).hopi).toBe("");
    expect(reopen({ hopi: older, complaints }).hopiManualOverride).toBe(false);

    const fields = reopen({ hopi: `${older}\n\nLeg pain is worse on stairs.`, complaints });
    expect(fields.hopi).toBe("Leg pain is worse on stairs.");
    expect(buildRxPayload(fields).hopi).toBe(
      "Headache — Onset: 2 days ago; How it feels: Throbbing; Severity: Severe\n\nLeg pain is worse on stairs.",
    );
  });

  it("does not print a complaint after its card is deleted", () => {
    const fields = reopen({ cc: "Headache × 2 days", complaints: [COMPLAINT_A] });
    const state = rxFormReducer(baseState(fields), { type: "REMOVE_COMPLAINT", index: 0 });
    expect(buildRxPayload(state.fields).cc).toBeNull();
  });

  it("keeps the typed line and history of a visit without cards", () => {
    const fields = reopen({ cc: "Legacy CC", hopi: "Legacy HOPI narrative." });
    expect(buildRxPayload(fields)).toMatchObject({
      cc: "Legacy CC",
      hopi: "Legacy HOPI narrative.",
    });
  });
});
