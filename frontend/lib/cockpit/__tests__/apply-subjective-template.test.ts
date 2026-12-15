import { describe, expect, it } from "vitest";
import {
  addCustomBlockTemplate,
  addScopedTemplate,
  addSubjectiveTemplate,
  buildCustomBlockTemplateSavePayload,
  buildScopedTemplateSavePayload,
  buildSubjectiveClearAllActions,
  buildSubjectiveTemplateSavePayload,
  customBlockSectionHasContent,
  fullSubjectiveHasContent,
  rxFormHasClearableSubjectiveContent,
  rxFormHasSubjectiveContent,
  scopeHasContent,
  subjectiveComplaintCount,
  templateCustomBlockSourceSectionId,
  templateHasSubjectiveContent,
} from "@/lib/cockpit/apply-subjective-template";
import type { DoctorRxTemplate } from "@/types/rx-template";
import {
  createEmptyRxFormFields,
  rxFormReducer,
  type RxFormFields,
  type RxFormState,
} from "@/components/cockpit/rx/RxFormContext";
import type { TemplateAdd } from "@/lib/cockpit/template-add";
import type { CustomSubsection } from "@/types/prescription";
import { sortCustomBlockTemplatesForSection } from "@/lib/cockpit/template-picker-summary";

function makeTemplate(overrides: Partial<DoctorRxTemplate> = {}): DoctorRxTemplate {
  return {
    id: "tpl-1",
    doctor_id: "doc-1",
    name: "Migraine subjective",
    description: null,
    cc: null,
    hopi: null,
    provisional_diagnosis: "Tension headache",
    investigations: "CBC",
    follow_up: "1 week",
    patient_education: null,
    clinical_notes: null,
    medicines_json: [{ medicineName: "Paracetamol", sortOrder: 0 }],
    subjective_json: {
      complaints: [{ id: "c-1", name: "Headache", severity: "7/10" }],
      familyHistory: "Mother — migraine",
      socialHistory: "Office worker",
      pastSurgicalHistory: null,
    },
    objective_json: {},
    plan_json: {},
    assessment_json: {},
    pmh_json: {},
    allergies_json: {},
    scope: "subjective_full",
    use_count: 0,
    last_used_at: null,
    archived_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

const emptyFields = () => createEmptyRxFormFields();

/** The form after a template was added to it. */
function after(fields: RxFormFields, { actions }: TemplateAdd): RxFormFields {
  const state: RxFormState = {
    fields,
    isDirty: false,
    isSaving: false,
    isSubmitting: false,
    lastSavedAt: null,
    submitError: null,
  };
  return actions.reduce(rxFormReducer, state).fields;
}

describe("apply-subjective-template", () => {
  it("detects subjective content on templates and form fields", () => {
    expect(templateHasSubjectiveContent(makeTemplate())).toBe(true);
    expect(
      templateHasSubjectiveContent(
        makeTemplate({ subjective_json: {}, medicines_json: [{ medicineName: "X", sortOrder: 0 }] }),
      ),
    ).toBe(false);

    expect(rxFormHasSubjectiveContent(emptyFields())).toBe(false);
    expect(
      rxFormHasSubjectiveContent({
        ...emptyFields(),
        complaints: [{ id: "1", name: "Fever", category: "default" }],
      }),
    ).toBe(true);
  });

  it("detects clearable visit content (bodies, not custom title shells)", () => {
    expect(rxFormHasClearableSubjectiveContent(emptyFields())).toBe(false);
    expect(
      rxFormHasClearableSubjectiveContent({
        ...emptyFields(),
        hopi: "Dictation only",
      }),
    ).toBe(true);
    expect(
      rxFormHasClearableSubjectiveContent({
        ...emptyFields(),
        customSubsections: [{ id: "s1", title: "Travel", body: null, children: [] }],
      }),
    ).toBe(false);
    expect(
      rxFormHasClearableSubjectiveContent({
        ...emptyFields(),
        customSubsections: [
          { id: "s1", title: "Travel", body: "Bali", children: [] },
        ],
      }),
    ).toBe(true);
  });

  it("buildSubjectiveClearAllActions empties form-state fields and keeps custom shells", () => {
    const fields = {
      ...emptyFields(),
      complaints: [{ id: "1", name: "Fever", category: "default" }],
      hopi: "Extra notes",
      cc: "Fever",
      familyHistoryStructured: { notes: "Father — DM" },
      socialHistoryStructured: {
        smoking: { status: "never" as const, products: [] },
      },
      pastSurgicalHistoryStructured: { notes: "Appendectomy 2010" },
      customSubsections: [
        {
          id: "s1",
          title: "Travel",
          body: "Bali",
          children: [{ id: "c1", title: "Dates", body: "June" }],
        },
      ],
    };

    let state: RxFormState = {
      fields,
      isDirty: false,
      isSaving: false,
      isSubmitting: false,
      lastSavedAt: null,
      submitError: null,
    };
    for (const action of buildSubjectiveClearAllActions(fields)) {
      state = rxFormReducer(state, action);
    }

    expect(state.fields.complaints).toEqual([]);
    expect(state.fields.cc).toBe("");
    expect(state.fields.hopi).toBe("");
    expect(rxFormHasClearableSubjectiveContent(state.fields)).toBe(false);
    expect(state.fields.customSubsections).toEqual([
      {
        id: "s1",
        title: "Travel",
        body: null,
        children: [{ id: "c1", title: "Dates", body: null }],
      },
    ]);
  });

  it("builds save payload with complaints + histories only (empty medicines)", () => {
    const payload = buildSubjectiveTemplateSavePayload({
      ...emptyFields(),
      complaints: [
        { id: "c-1", name: "  Cough  ", category: "respiratory", severity: "mild" },
        { id: "c-2", name: "", category: "default" },
      ],
      familyHistory: " Father — DM ",
      socialHistory: "",
      pastSurgicalHistory: "None",
    });

    expect(payload.medicines).toEqual([]);
    expect(payload.subjective?.complaints).toHaveLength(1);
    expect(payload.subjective?.complaints?.[0].name).toBe("Cough");
    expect(payload.subjective?.familyHistory).toBe("Father — DM");
    expect(payload.subjective?.pastSurgicalHistory).toBe("None");
    expect(payload.subjective?.socialHistory).toBeNull();
  });

  it("builds save payload with structured social history", () => {
    const fields = createEmptyRxFormFields();
    fields.socialHistoryStructured = {
      smoking: { status: "never", products: [] },
      notes: "Office worker",
    };

    const payload = buildSubjectiveTemplateSavePayload(fields);
    expect(payload.subjective?.socialHistoryStructured?.smoking?.status).toBe("never");
    expect(payload.subjective?.socialHistory).toContain("Non-smoker");
    expect(payload.subjective?.socialHistory).toContain("Office worker");
  });

  it("touches only subjective fields (not Dx/meds)", () => {
    const { actions } = addSubjectiveTemplate(
      makeTemplate({
        subjective_json: {
          complaints: [{ id: "c-1", name: "Headache", severity: "7/10" }],
          familyHistory: "Mother — migraine",
          socialHistoryStructured: {
            alcohol: {
              status: "current",
              drinks: [{ id: "d1", type: "spirits" }],
              cage: { cutDown: true, annoyed: false, guilty: false, eyeOpener: false },
            },
          },
        },
      }),
      emptyFields(),
    );

    expect(actions.map((a) => a.type)).toEqual([
      "SET_FIELD",
      "SET_FAMILY_HISTORY_STRUCTURED",
      "SET_SOCIAL_HISTORY_STRUCTURED",
    ]);
    expect(actions[0]).toMatchObject({ key: "complaints" });
    expect(actions[2]).toMatchObject({
      structured: expect.objectContaining({
        alcohol: expect.objectContaining({ status: "current" }),
      }),
    });
  });

  it("builds save payload with structured family and past surgical history", () => {
    const fields = createEmptyRxFormFields();
    fields.familyHistoryStructured = {
      relatives: { father: [{ id: "fh-1", condition: "htn" }] },
    };
    fields.pastSurgicalHistoryStructured = {
      procedures: [{ id: "psh-1", procedure: "appendectomy", agoValue: 16, agoUnit: "years" }],
    };

    const payload = buildSubjectiveTemplateSavePayload(fields);
    expect(payload.subjective?.familyHistoryStructured?.relatives?.father?.[0]).toMatchObject({
      condition: "htn",
    });
    expect(payload.subjective?.familyHistory).toBe("Father: Hypertension");
    expect(payload.subjective?.pastSurgicalHistoryStructured?.procedures?.[0]).toMatchObject({
      procedure: "appendectomy",
      agoValue: 16,
      agoUnit: "years",
    });
    expect(payload.subjective?.pastSurgicalHistory).toBe("Appendectomy (16 years ago)");
  });

  it("counts named complaints for picker summary", () => {
    expect(subjectiveComplaintCount(makeTemplate())).toBe(1);
    expect(
      subjectiveComplaintCount(
        makeTemplate({
          subjective_json: {
            complaints: [{ id: "1", name: "A" }, { id: "2", name: "" }],
          },
        }),
      ),
    ).toBe(1);
  });

  it("round-trips phase-2 structured social history on save and apply (sh-08)", () => {
    const normalizedDiet = { type: "vegetarian" as const };
    const normalizedCaffeine = {
      status: "current" as const,
      items: [
        {
          id: "caf-test",
          type: "tea" as const,
          amount: 2,
          frequencyUnit: "day" as const,
          frequency: 1,
          phase: "current" as const,
        },
      ],
    };
    const phase2 = {
      diet: normalizedDiet,
      caffeine: normalizedCaffeine,
      sleep: { hoursPerNight: 6, quality: "poor" as const },
      stress: { level: "high" as const, support: "limited" as const },
      sexual: { enabled: true, active: true, protection: "sometimes" as const },
    };

    const fields = createEmptyRxFormFields();
    fields.socialHistoryStructured = phase2;

    const payload = buildSubjectiveTemplateSavePayload(fields);
    expect(payload.subjective?.socialHistoryStructured).toMatchObject(phase2);
    expect(payload.subjective?.socialHistory).toContain("Diet: Vegetarian");
    expect(payload.subjective?.socialHistory).toContain("Sexual: active");

    const { actions } = addSubjectiveTemplate(
      makeTemplate({ subjective_json: payload.subjective ?? {} }),
      emptyFields(),
    );
    const socialAction = actions.find((a) => a.type === "SET_SOCIAL_HISTORY_STRUCTURED");
    expect(socialAction).toMatchObject({
      type: "SET_SOCIAL_HISTORY_STRUCTURED",
      structured: expect.objectContaining({
        sleep: { hoursPerNight: 6, quality: "poor" },
        sexual: expect.objectContaining({ enabled: true, active: true }),
      }),
    });
  });

  it("round-trips phase-3 alcohol fields on save and apply (sh-13)", () => {
    const phase3 = {
      alcohol: {
        status: "current" as const,
        drinks: [
          {
            id: "d1",
            type: "beer",
            amount: 330,
            amountUnit: "ml" as const,
            abv: 8,
            frequency: 2,
            frequencyUnit: "interval" as const,
          },
        ],
        auditC: { frequency: 3, typicalQuantity: 2, bingeFrequency: 1 },
        maxPerSession: { amount: 8, amountUnit: "peg" as const },
      },
    };

    const fields = createEmptyRxFormFields();
    fields.socialHistoryStructured = phase3;

    const payload = buildSubjectiveTemplateSavePayload(fields);
    expect(payload.subjective?.socialHistoryStructured?.alcohol).toMatchObject({
      auditC: { frequency: 3, typicalQuantity: 2, bingeFrequency: 1 },
      maxPerSession: { amount: 8 },
    });
    expect(payload.subjective?.socialHistoryStructured?.alcohol?.drinks?.[0]).toMatchObject({
      abv: 8,
      frequencyUnit: "interval",
    });

    const { actions } = addSubjectiveTemplate(
      makeTemplate({ subjective_json: payload.subjective ?? {} }),
      emptyFields(),
    );
    const socialAction = actions.find((a) => a.type === "SET_SOCIAL_HISTORY_STRUCTURED");
    expect(socialAction).toMatchObject({
      type: "SET_SOCIAL_HISTORY_STRUCTURED",
      structured: expect.objectContaining({
        alcohol: expect.objectContaining({
          auditC: { frequency: 3, typicalQuantity: 2, bingeFrequency: 1 },
          maxPerSession: expect.objectContaining({ amount: 8 }),
        }),
      }),
    });
  });

  describe("scoped templates (subj-16)", () => {
    it("scopeHasContent guards per scope", () => {
      const fields = emptyFields();
      expect(scopeHasContent("chief_complaints", fields)).toBe(false);
      expect(scopeHasContent("family_history", fields)).toBe(false);

      fields.complaints = [{ id: "1", name: "Fever", category: "default" }];
      expect(scopeHasContent("chief_complaints", fields)).toBe(true);
      expect(scopeHasContent("family_history", fields)).toBe(false);

      fields.familyHistoryStructured = {
        relatives: { father: [{ id: "fh-1", condition: "htn" }] },
      };
      expect(scopeHasContent("family_history", fields)).toBe(true);
    });

    it("buildScopedTemplateSavePayload saves only the scope slice", () => {
      const fields = emptyFields();
      fields.complaints = [{ id: "c-1", name: "Cough", category: "respiratory" }];
      fields.familyHistory = "Father — DM";
      fields.socialHistoryStructured = {
        smoking: { status: "never", products: [] },
      };
      fields.pastSurgicalHistory = "Appendectomy";

      const ccPayload = buildScopedTemplateSavePayload("chief_complaints", fields);
      expect(ccPayload.scope).toBe("chief_complaints");
      expect(ccPayload.subjective?.complaints).toHaveLength(1);
      expect(ccPayload.subjective?.familyHistory).toBeUndefined();
      expect(ccPayload.subjective?.socialHistoryStructured).toBeUndefined();
      expect(ccPayload.subjective?.pastSurgicalHistory).toBeUndefined();

      const fhPayload = buildScopedTemplateSavePayload("family_history", fields);
      expect(fhPayload.subjective?.familyHistory).toBe("Father — DM");
      expect(fhPayload.subjective?.complaints).toBeUndefined();

      const shPayload = buildScopedTemplateSavePayload("social_history", fields);
      expect(shPayload.subjective?.socialHistoryStructured?.smoking?.status).toBe("never");
      expect(shPayload.subjective?.complaints).toBeUndefined();

      const pshPayload = buildScopedTemplateSavePayload("past_surgical", fields);
      expect(pshPayload.subjective?.pastSurgicalHistory).toBe("Appendectomy");
      expect(pshPayload.subjective?.complaints).toBeUndefined();
    });

    it("each scope touches only its own slice", () => {
      const template = makeTemplate({
        scope: "chief_complaints",
        hopi: "Seen with her mother",
        subjective_json: {
          complaints: [{ id: "c-1", name: "Headache" }],
          familyHistory: "Mother — migraine",
          socialHistoryStructured: {
            smoking: { status: "never", products: [] },
          },
          pastSurgicalHistory: "Appendectomy",
        },
      });
      const changed = (scope: Parameters<typeof addScopedTemplate>[0]) =>
        addScopedTemplate(scope, template, emptyFields()).actions.map((a) =>
          a.type === "SET_FIELD" ? a.key : a.type,
        );

      expect(changed("chief_complaints")).toEqual(["complaints"]);
      expect(changed("family_history")).toEqual(["SET_FAMILY_HISTORY_STRUCTURED"]);
      expect(changed("social_history")).toEqual(["SET_SOCIAL_HISTORY_STRUCTURED"]);
      expect(changed("past_surgical")).toEqual(["SET_PAST_SURGICAL_HISTORY_STRUCTURED"]);
      expect(changed("free_text_notes")).toEqual(["hopi"]);
    });
  });

  describe("templates only add (TPL-D1)", () => {
    it("puts missing complaints on top, skips one already there and keeps Additional notes", () => {
      const fields = emptyFields();
      fields.complaints = [
        { id: "mine", name: "Fever", category: "default", duration: "3 days", severity: "high" },
      ];
      fields.hopi = "Came back from a trip";
      const result = addScopedTemplate(
        "chief_complaints",
        makeTemplate({
          subjective_json: {
            complaints: [
              { id: "t-1", name: "Cough", category: "default" },
              { id: "t-2", name: "fever", category: "default", duration: "9 days" },
            ],
          },
        }),
        fields,
      );
      expect(result).toMatchObject({ added: 1, skipped: 1 });

      const next = after(fields, result);
      expect(next.complaints.map((c) => c.name)).toEqual(["Cough", "Fever"]);
      expect(next.complaints[1]).toEqual(fields.complaints[0]);
      expect(next.hopi).toBe("Came back from a trip");
    });

    it("leaves duration and severity blank, also on complaints inside a complaint", () => {
      const next = after(
        emptyFields(),
        addScopedTemplate(
          "chief_complaints",
          makeTemplate({
            subjective_json: {
              complaints: [
                {
                  id: "t-1",
                  name: "Headache",
                  category: "pain",
                  duration: "3 days",
                  severity: "7/10",
                  onset: "Sudden",
                  associatedComplaints: [
                    { id: "t-2", name: "Nausea", duration: "1 day", severity: "mild" },
                  ],
                },
              ],
            },
          }),
          emptyFields(),
        ),
      );
      const [headache] = next.complaints;
      expect(headache).toMatchObject({ name: "Headache", onset: "Sudden" });
      expect(headache?.duration).toBeUndefined();
      expect(headache?.severity).toBeUndefined();
      expect(headache?.associatedComplaints?.[0]).toMatchObject({ name: "Nausea" });
      expect(headache?.associatedComplaints?.[0]?.duration).toBeUndefined();
      expect(headache?.associatedComplaints?.[0]?.severity).toBeUndefined();
    });

    it("adds family conditions beside the ones written", () => {
      const fields = emptyFields();
      fields.familyHistoryStructured = {
        relatives: { father: [{ id: "fh-1", condition: "htn" }] },
      };
      const result = addScopedTemplate(
        "family_history",
        makeTemplate({
          subjective_json: {
            familyHistoryStructured: {
              relatives: {
                father: [
                  { id: "t-1", condition: "htn" },
                  { id: "t-2", condition: "dm" },
                ],
                mother: [{ id: "t-3", condition: "htn" }],
              },
            },
          },
        }),
        fields,
      );
      expect(result).toMatchObject({ added: 2, skipped: 1 });
      const { relatives } = after(fields, result).familyHistoryStructured;
      expect(relatives?.father?.map((e) => e.condition)).toEqual(["htn", "dm"]);
      expect(relatives?.father?.[0]?.id).toBe("fh-1");
      expect(relatives?.mother).toHaveLength(1);
    });

    it("never unticks a history marked None", () => {
      const template = makeTemplate({
        subjective_json: {
          familyHistoryStructured: { relatives: { father: [{ id: "t-1", condition: "htn" }] } },
          pastSurgicalHistoryStructured: {
            procedures: [{ id: "t-2", procedure: "appendectomy" }],
          },
        },
      });
      const fields = emptyFields();
      fields.familyHistoryStructured = { none: true };
      fields.pastSurgicalHistoryStructured = { none: true };
      for (const scope of ["family_history", "past_surgical"] as const) {
        expect(addScopedTemplate(scope, template, fields)).toMatchObject({
          actions: [],
          added: 0,
          markedNone: true,
        });
      }
    });

    it("adds missing procedures and leaves the ones written", () => {
      const fields = emptyFields();
      fields.pastSurgicalHistoryStructured = {
        procedures: [{ id: "mine", procedure: "appendectomy", agoValue: 2, agoUnit: "years" }],
      };
      const result = addScopedTemplate(
        "past_surgical",
        makeTemplate({
          subjective_json: {
            pastSurgicalHistoryStructured: {
              procedures: [
                { id: "t-1", procedure: "appendectomy", agoValue: 9, agoUnit: "years" },
                { id: "t-2", procedure: "cholecystectomy" },
              ],
            },
          },
        }),
        fields,
      );
      const { procedures } = after(fields, result).pastSurgicalHistoryStructured;
      expect(procedures?.map((p) => p.procedure)).toEqual(["appendectomy", "cholecystectomy"]);
      expect(procedures?.[0]).toMatchObject({ id: "mine", agoValue: 2 });
    });

    it("leaves out when the old patient had the operation", () => {
      const saved = [
        { agoValue: 3, agoUnit: "years", notes: "open" },
        { notes: "2019" },
        { notes: "left side, in May 2019; uneventful" },
        { notes: "laparoscopic 2019" },
      ] as const;
      const result = addScopedTemplate(
        "past_surgical",
        makeTemplate({
          subjective_json: {
            pastSurgicalHistoryStructured: {
              procedures: saved.map((entry, index) => ({
                id: `t-${index}`,
                procedure: "other" as const,
                procedureOther: `Dummy operation ${index}`,
                ...entry,
              })),
            },
          },
        }),
        emptyFields(),
      );
      const { procedures } = after(emptyFields(), result).pastSurgicalHistoryStructured;
      expect(procedures?.every((p) => p.agoValue == null && p.agoUnit == null)).toBe(true);
      // A date in the doctor's own sentence stays: only a bare one can be told apart.
      expect(procedures?.map((p) => p.notes)).toEqual([
        "open",
        undefined,
        "left side; uneventful",
        "laparoscopic 2019",
      ]);
    });

    it("fills only the social topics that are blank", () => {
      const fields = emptyFields();
      fields.socialHistoryStructured = { smoking: { status: "never", products: [] } };
      const result = addScopedTemplate(
        "social_history",
        makeTemplate({
          subjective_json: {
            socialHistoryStructured: {
              smoking: { status: "current", products: [] },
              diet: { type: "vegetarian" },
            },
          },
        }),
        fields,
      );
      expect(result).toMatchObject({ added: 1, skipped: 1 });
      const next = after(fields, result).socialHistoryStructured;
      expect(next.smoking?.status).toBe("never");
      expect(next.diet?.type).toBe("vegetarian");
    });
  });

  describe("whole-subjective bundle (subj-18)", () => {
    it("full save includes pmh_json alongside subjective_json and stamps subjective_full scope", () => {
      const fields = emptyFields();
      fields.complaints = [{ id: "c-1", name: "Fever", category: "default" }];
      const pmh = {
        conditions: [{ condition: "Diabetes", status: "active" as const }],
        medications: [{ drugName: "Metformin", strength: "500mg" }],
      };

      const payload = buildSubjectiveTemplateSavePayload(fields, pmh);
      expect(payload.scope).toBe("subjective_full");
      expect(payload.subjective?.complaints).toHaveLength(1);
      expect(payload.pmh).toEqual(pmh);
      expect(payload.medicines).toEqual([]);
    });

    it("full save omits pmh when snapshot is empty", () => {
      const payload = buildSubjectiveTemplateSavePayload(emptyFields(), { conditions: [], medications: [] });
      expect(payload.pmh).toBeUndefined();
    });

    it("fullSubjectiveHasContent accepts form-state or PMH snapshot", () => {
      expect(fullSubjectiveHasContent(emptyFields(), null)).toBe(false);
      expect(
        fullSubjectiveHasContent(emptyFields(), {
          conditions: [{ condition: "HTN" }],
        }),
      ).toBe(true);
      expect(
        fullSubjectiveHasContent(
          { ...emptyFields(), complaints: [{ id: "1", name: "Pain", category: "default" }] },
          null,
        ),
      ).toBe(true);
    });

    it("templateHasSubjectiveContent includes PMH but not allergies-only templates", () => {
      expect(
        templateHasSubjectiveContent(
          makeTemplate({
            subjective_json: {},
            pmh_json: { conditions: [{ condition: "Asthma" }] },
          }),
        ),
      ).toBe(true);
      expect(
        templateHasSubjectiveContent(
          makeTemplate({
            subjective_json: {},
            pmh_json: {},
            allergies_json: { allergies: [{ allergen: "Penicillin" }] },
          }),
        ),
      ).toBe(false);
    });

    it("full apply actions still touch only form-state fields (PMH is server-backed)", () => {
      const { actions } = addSubjectiveTemplate(
        makeTemplate({
          pmh_json: { conditions: [{ condition: "Diabetes" }] },
        }),
        emptyFields(),
      );
      expect(actions.map((a) => a.type)).toEqual([
        "SET_FIELD",
        "SET_FAMILY_HISTORY_STRUCTURED",
        "SET_SOCIAL_HISTORY_STRUCTURED",
      ]);
    });

    it("subjective_full save captures customSubsections alongside static fields (subj-41)", () => {
      const fields = emptyFields();
      fields.customSubsections = [
        {
          id: "sec-a",
          title: "Diet",
          body: "Low salt",
          children: [{ id: "child-a", title: "Breakfast", body: "Oats" }],
        },
        { id: "sec-b", title: "", body: null, children: [] },
      ];

      const payload = buildSubjectiveTemplateSavePayload(fields);
      expect(payload.subjective?.customSubsections).toEqual([
        {
          id: "sec-a",
          title: "Diet",
          body: "Low salt",
          children: [{ id: "child-a", title: "Breakfast", body: "Oats" }],
        },
      ]);
    });

    it("subjective_full adds to a section with the same id and creates the rest (subj-41)", () => {
      const fields = emptyFields();
      fields.customSubsections = [{ id: "sec-a", title: "Diet", body: "Old", children: [] }];

      const template = makeTemplate({
        scope: "subjective_full",
        subjective_json: {
          customSubsections: [
            {
              id: "sec-a",
              title: "Diet advice",
              body: "Low salt",
              children: [{ id: "child-a", title: "Breakfast", body: "Oats" }],
            },
            { id: "sec-b", title: "Exercise", body: "Walk daily", children: [] },
          ],
        },
      });

      const next = after(fields, addSubjectiveTemplate(template, fields));
      expect(next.customSubsections).toHaveLength(2);
      expect(next.customSubsections[0]).toMatchObject({
        id: "sec-a",
        title: "Diet",
        children: [{ title: "Breakfast", body: "Oats" }],
      });
      expect(next.customSubsections[0]?.body).toMatch(/^Old[\s\S]*Low salt$/);
      expect(next.customSubsections[1]).toMatchObject({ id: "sec-b", body: "Walk daily" });
    });

    it("fullSubjectiveHasContent includes custom sections (subj-41)", () => {
      const fields = emptyFields();
      fields.customSubsections = [
        { id: "sec-a", title: "Diet", body: "Low salt", children: [] },
      ];
      expect(fullSubjectiveHasContent(fields, null)).toBe(true);
    });

    it("templateHasSubjectiveContent includes customSubsections (subj-41)", () => {
      expect(
        templateHasSubjectiveContent(
          makeTemplate({
            subjective_json: {
              customSubsections: [{ id: "sec-a", title: "Diet", body: "Low salt", children: [] }],
            },
          }),
        ),
      ).toBe(true);
    });
  });

  describe("custom_block templates (subj-40)", () => {
    const sectionA: CustomSubsection = {
      id: "sec-a",
      title: "Diet advice",
      body: "Low salt",
      children: [{ id: "child-a", title: "Breakfast", body: "Oats" }],
    };

    const sectionB: CustomSubsection = {
      id: "sec-b",
      title: "Exercise",
      body: "Walk daily",
      children: [],
    };

    function makeCustomBlockTemplate(section: CustomSubsection): DoctorRxTemplate {
      return makeTemplate({
        scope: "custom_block",
        subjective_json: { customSubsections: [section] },
      });
    }

    it("customBlockSectionHasContent requires body or child content, not title alone", () => {
      expect(customBlockSectionHasContent({ id: "1", title: "Only title", body: null, children: [] })).toBe(
        false,
      );
      expect(customBlockSectionHasContent(sectionA)).toBe(true);
      expect(
        customBlockSectionHasContent({
          id: "2",
          title: "X",
          body: null,
          children: [{ id: "c", title: "", body: "notes" }],
        }),
      ).toBe(true);
    });

    it("buildCustomBlockTemplateSavePayload snapshots only the target section", () => {
      const fields = emptyFields();
      fields.customSubsections = [sectionA, sectionB];

      const payload = buildCustomBlockTemplateSavePayload("sec-a", fields);
      expect(payload).toEqual({
        scope: "custom_block",
        medicines: [],
        subjective: {
          customSubsections: [
            {
              id: "sec-a",
              title: "Diet advice",
              body: "Low salt",
              children: [{ id: "child-a", title: "Breakfast", body: "Oats" }],
            },
          ],
        },
      });
      expect(buildCustomBlockTemplateSavePayload("sec-b", fields)?.subjective?.customSubsections).toHaveLength(
        1,
      );
      expect(buildCustomBlockTemplateSavePayload("missing", fields)).toBeNull();
      expect(
        buildCustomBlockTemplateSavePayload("sec-a", {
          ...fields,
          customSubsections: [{ ...sectionA, body: null, children: [] }],
        }),
      ).toBeNull();
    });

    it("adds under what the section says, and keeps its title", () => {
      const fields = emptyFields();
      fields.customSubsections = [{ ...sectionA, title: "My diet notes", body: "Old body", children: [] }];

      const result = addCustomBlockTemplate("sec-a", makeCustomBlockTemplate(sectionA), fields);
      const [section] = after(fields, result).customSubsections;
      expect(section?.title).toBe("My diet notes");
      expect(section?.body).toMatch(/^Old body[\s\S]*Low salt$/);
      expect(section?.children).toHaveLength(1);
    });

    it("goes to the section it was picked in, not to its own", () => {
      const fields = emptyFields();
      fields.customSubsections = [sectionA, { ...sectionB, body: null }];

      const result = addCustomBlockTemplate("sec-b", makeCustomBlockTemplate(sectionA), fields);
      const next = after(fields, result).customSubsections;
      expect(next).toHaveLength(2);
      expect(next[0]).toEqual(sectionA);
      expect(next[1]).toMatchObject({ id: "sec-b", title: "Exercise", body: "Low salt" });
    });

    it("creates the section when it is not on the form", () => {
      const result = addCustomBlockTemplate(
        "sec-a",
        makeCustomBlockTemplate(sectionA),
        emptyFields(),
      );
      expect(after(emptyFields(), result).customSubsections).toEqual([sectionA]);
    });

    it("malformed or empty templates are a safe no-op", () => {
      const fields = emptyFields();
      fields.customSubsections = [sectionB];
      const nothing = { actions: [], added: 0, skipped: 0 };

      expect(
        addCustomBlockTemplate(
          "sec-b",
          makeTemplate({ scope: "custom_block", subjective_json: { customSubsections: [] } }),
          fields,
        ),
      ).toEqual(nothing);
      expect(
        addCustomBlockTemplate(
          "sec-b",
          makeCustomBlockTemplate({ id: "x", title: "Title only", body: null, children: [] }),
          fields,
        ),
      ).toEqual(nothing);
    });

    it("templateCustomBlockSourceSectionId exposes the stamped section id for picker surfacing", () => {
      expect(templateCustomBlockSourceSectionId(makeCustomBlockTemplate(sectionA))).toBe("sec-a");
      expect(
        templateCustomBlockSourceSectionId(
          makeTemplate({ scope: "custom_block", subjective_json: { customSubsections: [] } }),
        ),
      ).toBeNull();
    });

    it("sortCustomBlockTemplatesForSection lists own-id templates first", () => {
      const own = makeCustomBlockTemplate(sectionA);
      const other = makeCustomBlockTemplate(sectionB);
      const sorted = sortCustomBlockTemplatesForSection([other, own], "sec-a");
      expect(sorted.map((t) => templateCustomBlockSourceSectionId(t))).toEqual(["sec-a", "sec-b"]);
    });
  });

  describe("tolerant reconciliation (subj-42)", () => {
    it("re-creates a deleted section, and a second pick adds nothing", () => {
      const template = makeTemplate({
        scope: "subjective_full",
        subjective_json: {
          customSubsections: [{ id: "sec-a", title: "Diet", body: "Low salt", children: [] }],
        },
      });

      const first = after(emptyFields(), addSubjectiveTemplate(template, emptyFields()));
      expect(first.customSubsections).toHaveLength(1);
      expect(first.customSubsections[0]?.id).toBe("sec-a");
      expect(addSubjectiveTemplate(template, first)).toMatchObject({ actions: [], added: 0 });
    });

    it("drops malformed entries without failing the whole template", () => {
      const template = makeTemplate({
        subjective_json: {
          customSubsections: [
            { id: "sec-a", title: "Keep", body: "New", children: [] },
            { id: "", title: "Also bad", body: null, children: [] },
          ],
        },
      });
      const next = after(emptyFields(), addSubjectiveTemplate(template, emptyFields()));
      expect(next.customSubsections.map((section) => section.title)).toEqual(["Keep"]);
    });
  });
});
