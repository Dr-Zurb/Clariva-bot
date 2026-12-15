import { describe, expect, it } from "vitest";
import {
  addInvestigationsTemplate,
  buildInvestigationsTemplateSavePayload,
  defaultInvestigationsSaveName,
  INVESTIGATIONS_TEMPLATE_SCOPE,
  investigationsScopeHasContent,
  templateInvestigationsHasContent,
} from "@/lib/cockpit/apply-investigations-template";
import { createEmptyRxFormFields } from "@/components/cockpit/rx/RxFormContext";
import type { DoctorRxTemplate } from "@/types/rx-template";

function makeTemplate(investigations: string | null): DoctorRxTemplate {
  return {
    id: "tpl-1",
    doctor_id: "doc-1",
    name: "Routine fever",
    description: null,
    scope: INVESTIGATIONS_TEMPLATE_SCOPE,
    medicines_json: [],
    cc: null,
    hopi: null,
    provisional_diagnosis: null,
    investigations,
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

describe("apply-investigations-template", () => {
  it("detects content from non-empty order lists", () => {
    expect(
      investigationsScopeHasContent({
        ...createEmptyRxFormFields(),
        investigationsOrders: "CBC; LFT",
      }),
    ).toBe(true);
    expect(
      investigationsScopeHasContent({
        ...createEmptyRxFormFields(),
        investigationsOrders: "  ",
      }),
    ).toBe(false);
    expect(templateInvestigationsHasContent(makeTemplate("CBC"))).toBe(true);
    expect(templateInvestigationsHasContent(makeTemplate(""))).toBe(false);
  });

  it("builds a scoped save payload on the investigations TEXT column", () => {
    const payload = buildInvestigationsTemplateSavePayload({
      ...createEmptyRxFormFields(),
      investigationsOrders: " CBC ; LFT ",
    });
    expect(payload).toEqual({
      scope: INVESTIGATIONS_TEMPLATE_SCOPE,
      investigations: "CBC ; LFT",
      medicines: [],
    });
  });

  it("saves the tests of a set, not its old name", () => {
    const payload = buildInvestigationsTemplateSavePayload({
      ...createEmptyRxFormFields(),
      investigationsOrders: "Routine test 2: CBC, LFT; ECG",
    });
    expect(payload.investigations).toBe("CBC; LFT; ECG");
  });

  it("saves the picked tests of a panel inside a package", () => {
    const payload = buildInvestigationsTemplateSavePayload({
      ...createEmptyRxFormFields(),
      investigationsOrders: "Routine: KFT / RFT, CBC (Haemoglobin, ESR)",
    });
    expect(payload.investigations).toBe("KFT / RFT; CBC: Haemoglobin, ESR");
  });

  it("adds the template under its name without removing what is there", () => {
    const result = addInvestigationsTemplate(makeTemplate("CBC; LFT"), {
      investigationsOrders: "ECG",
    });
    expect(result).toMatchObject({
      added: 2,
      notice: "Added 2 tests from “Routine fever”",
      actions: [
        {
          type: "SET_FIELD",
          key: "investigationsOrders",
          value: "ECG; Routine fever: CBC, LFT",
        },
      ],
    });
  });

  it("does nothing when every test is already listed", () => {
    expect(
      addInvestigationsTemplate(makeTemplate("CBC"), { investigationsOrders: "CBC; LFT" }),
    ).toMatchObject({
      actions: [],
      added: 0,
      notice: "Every test in “Routine fever” is already listed",
    });
  });

  it("keeps picked X-ray views inside the package", () => {
    const { actions } = addInvestigationsTemplate(makeTemplate("Chest X-ray: PA; ECG"), {
      investigationsOrders: "",
    });
    expect(actions).toEqual([
      {
        type: "SET_FIELD",
        key: "investigationsOrders",
        value: "Routine fever: Chest X-ray (PA), ECG",
      },
    ]);
  });

  it("seeds a short save name from the order list", () => {
    expect(
      defaultInvestigationsSaveName({
        ...createEmptyRxFormFields(),
        investigationsOrders: "CBC",
      }),
    ).toBe("CBC");
    expect(
      defaultInvestigationsSaveName({
        ...createEmptyRxFormFields(),
        investigationsOrders: "CBC; LFT; KFT",
      }),
    ).toBe("Investigations (3)");
    // One set on its own offers its own name. Saving over it still asks first.
    expect(
      defaultInvestigationsSaveName({
        ...createEmptyRxFormFields(),
        investigationsOrders: "Routine test 2: CBC, LFT",
      }),
    ).toBe("Routine test 2");
  });
});
