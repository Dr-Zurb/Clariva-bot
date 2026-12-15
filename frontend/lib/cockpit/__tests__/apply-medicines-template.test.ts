import { describe, expect, it } from "vitest";
import {
  buildMedicinesTemplateSavePayload,
  defaultMedicinesSaveName,
  MEDICINES_TEMPLATE_SCOPE,
  medicinesScopeHasContent,
  medicinesToAddFromTemplate,
  rxMedicinesFromPackSuggestion,
  templateMedicineToRxMedicine,
  templateMedicinesHasContent,
} from "@/lib/cockpit/apply-medicines-template";
import {
  createEmptyRxFormFields,
  EMPTY_RX_MEDICINE,
} from "@/components/cockpit/rx/RxFormContext";
import type { DoctorRxTemplate } from "@/types/rx-template";

function makeTemplate(
  medicines_json: DoctorRxTemplate["medicines_json"],
): DoctorRxTemplate {
  return {
    id: "tpl-1",
    doctor_id: "doc-1",
    name: "URI pack",
    description: null,
    scope: MEDICINES_TEMPLATE_SCOPE,
    medicines_json,
    cc: null,
    hopi: null,
    provisional_diagnosis: null,
    investigations: null,
    follow_up: null,
    patient_education: null,
    clinical_notes: null,
    subjective_json: {},
    objective_json: {},
    plan_json: {},
    assessment_json: {},
    pmh_json: { conditions: [], medications: [] },
    allergies_json: { allergies: [] },
    use_count: 0,
    last_used_at: null,
    archived_at: null,
    created_at: "2026-07-13T00:00:00Z",
    updated_at: "2026-07-13T00:00:00Z",
  };
}

describe("apply-medicines-template", () => {
  it("detects content from named medicine rows", () => {
    expect(
      medicinesScopeHasContent({
        ...createEmptyRxFormFields(),
        medicines: [{ ...EMPTY_RX_MEDICINE, medicineName: "PCM" }],
      }),
    ).toBe(true);
    expect(
      medicinesScopeHasContent({
        ...createEmptyRxFormFields(),
        medicines: [{ ...EMPTY_RX_MEDICINE }],
      }),
    ).toBe(false);
    expect(
      templateMedicinesHasContent(
        makeTemplate([{ medicineName: "PCM", sortOrder: 0 }]),
      ),
    ).toBe(true);
    expect(templateMedicinesHasContent(makeTemplate([]))).toBe(false);
  });

  it("builds a scoped save payload on medicines_json fields", () => {
    const payload = buildMedicinesTemplateSavePayload({
      ...createEmptyRxFormFields(),
      medicines: [
        {
          ...EMPTY_RX_MEDICINE,
          medicineName: "Paracetamol",
          dosage: "500 mg",
          frequencyCode: "TID",
          frequency: "Three times daily",
          durationValue: 5,
          durationUnit: "days",
          duration: "5 days",
        },
        { ...EMPTY_RX_MEDICINE },
      ],
    });
    expect(payload.scope).toBe(MEDICINES_TEMPLATE_SCOPE);
    expect(payload.medicines).toEqual([
      expect.objectContaining({
        medicineName: "Paracetamol",
        dosage: "500 mg",
        frequencyCode: "TID",
        sortOrder: 0,
      }),
    ]);
  });

  it("adds what is missing, in the template's order, and skips the rest (TPL-D1)", () => {
    const listed = { ...EMPTY_RX_MEDICINE, medicineName: "paracetamol ", dosage: "650 mg" };
    const { medicines, skipped } = medicinesToAddFromTemplate(
      makeTemplate([
        { medicineName: "Second", sortOrder: 2 },
        { medicineName: "First", sortOrder: 1 },
        { medicineName: "Paracetamol", dosage: "500 mg", sortOrder: 0 },
      ]),
      [listed, { ...EMPTY_RX_MEDICINE }],
    );
    expect(medicines.map((m) => m.medicineName)).toEqual(["First", "Second"]);
    expect(skipped).toBe(1);
  });

  it("keeps a taper's two rows, and a gel beside the tablet", () => {
    const taper = makeTemplate([
      { medicineName: "Prednisolone", dosage: "20 mg", sortOrder: 0 },
      { medicineName: "Prednisolone", dosage: "10 mg", sortOrder: 1 },
    ]);
    expect(medicinesToAddFromTemplate(taper, []).medicines).toHaveLength(2);

    const gel = makeTemplate([{ medicineName: "Diclofenac", routeCode: "topical" }]);
    const tablet = { ...EMPTY_RX_MEDICINE, medicineName: "Diclofenac", routeCode: "oral" };
    expect(medicinesToAddFromTemplate(gel, [tablet]).medicines).toHaveLength(1);
  });

  it("adds nothing from a template without medicines", () => {
    expect(medicinesToAddFromTemplate(makeTemplate([]), [])).toEqual({
      medicines: [],
      skipped: 0,
    });
  });

  it("maps template medicine fields onto RxMedicine defaults", () => {
    expect(
      templateMedicineToRxMedicine({
        medicineName: "Amlodipine",
        dosage: "5 mg",
        doseQty: 1,
        doseUnit: "tab",
        frequencyCode: "OD",
      }),
    ).toEqual(
      expect.objectContaining({
        medicineName: "Amlodipine",
        dosage: "5 mg",
        doseQty: 1,
        doseUnit: "tab",
        frequencyCode: "OD",
        drugMasterId: null,
        route: "",
      }),
    );
  });

  it("seeds a short save name from the medicine list", () => {
    expect(
      defaultMedicinesSaveName({
        ...createEmptyRxFormFields(),
        medicines: [{ ...EMPTY_RX_MEDICINE, medicineName: "Paracetamol" }],
      }),
    ).toBe("Paracetamol");
    expect(
      defaultMedicinesSaveName({
        ...createEmptyRxFormFields(),
        medicines: [
          { ...EMPTY_RX_MEDICINE, medicineName: "A" },
          { ...EMPTY_RX_MEDICINE, medicineName: "B" },
          { ...EMPTY_RX_MEDICINE, medicineName: "C" },
        ],
      }),
    ).toBe("Medicines (3)");
  });

  it("maps a pack suggestion onto RxMedicine rows for save", () => {
    const meds = rxMedicinesFromPackSuggestion({
      useCount: 5,
      lastUsedAt: "2026-09-01T00:00:00Z",
      medicines: [
        {
          medicineName: "Azithromycin",
          nameKey: "azithromycin",
          dosage: "",
          doseQty: 1,
          doseUnit: "tab",
          frequencyCode: "OD",
          frequency: "",
          durationValue: 5,
          durationUnit: "days",
          duration: "",
          foodTiming: null,
          routeCode: null,
          route: "",
          form: null,
          drugMasterId: null,
        },
      ],
    });
    expect(meds[0]).toEqual(
      expect.objectContaining({
        medicineName: "Azithromycin",
        doseQty: 1,
        frequencyCode: "OD",
        durationValue: 5,
      }),
    );
  });
});
