/**
 * TPL-D1 — a whole-tab or whole-visit template is taken back with one Undo:
 * the note, the medicine rows, and what it saved to the patient's chart. The
 * sections are the real ones, with a small made-up chart behind them.
 */

import { useCallback, useRef, useState } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  EMPTY_RX_MEDICINE,
  RxFormProvider,
  createEmptyRxFormFields,
  useRxForm,
  type RxFormContextValue,
} from "@/components/cockpit/rx/RxFormContext";
import { PrescriptionFormShellProvider } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import {
  SectionPlacementProvider,
  SectionSlot,
} from "@/components/cockpit/rx/placement/SectionPlacement";
import { PrescribeVisitTemplateButtons } from "@/components/cockpit/rx/prescribe/PrescribeVisitTemplateButtons";
import {
  PrescribePageBulkProvider,
  usePrescribePageBulkRegistry,
} from "@/components/cockpit/rx/prescribe/prescribe-page-bulk";
import { AssessmentSection } from "@/components/cockpit/rx/sections/AssessmentSection";
import { ObjectiveSection } from "@/components/cockpit/rx/sections/ObjectiveSection";
import { PlanSection } from "@/components/cockpit/rx/sections/PlanSection";
import { SubjectiveSection } from "@/components/cockpit/rx/sections/SubjectiveSection";
import type { RxFormProviderSetup } from "@/components/cockpit/rx/useRxFormProviderSetup";
import { RxLockProvider } from "@/components/cockpit/rx/useRxLock";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { DoctorRxTemplate } from "@/types/rx-template";

interface ChartRow {
  id: string;
  condition: string;
  status: string;
  note: string | null;
}

const { api, chart, picked } = vi.hoisted(() => ({
  api: {
    archivePatientCondition: vi.fn(),
    createPatientCondition: vi.fn(),
    getPatientMedicalBackground: vi.fn(),
    listPatientConditions: vi.fn(),
    listRxTemplates: vi.fn(),
    updatePatientCondition: vi.fn(),
  },
  chart: { rows: [] as ChartRow[] },
  picked: { template: null as unknown },
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  getAppointmentById: vi.fn().mockResolvedValue({ data: { appointment: {} } }),
  getDoctorSettings: vi
    .fn()
    .mockResolvedValue({ data: { settings: { specialty: null } } }),
  listPatientAllergies: vi.fn().mockResolvedValue({ data: { allergies: [] } }),
  searchDrugs: vi.fn().mockResolvedValue({ data: { results: [] } }),
  ...api,
}));
vi.mock("@/components/cockpit/rx/objective/DeskVisitDocumentsStrip", () => ({
  DeskVisitDocumentsStrip: () => null,
}));
vi.mock("@/components/cockpit/rx/plan/AdviceHandoutsStrip", () => ({
  AdviceHandoutsStrip: () => null,
}));
/** The drawer itself is tested elsewhere; here it gives back the template set. */
vi.mock("@/components/ehr/TemplatePicker", () => ({
  default: ({
    open,
    onApply,
  }: {
    open: boolean;
    onApply: (t: DoctorRxTemplate) => unknown;
  }) =>
    open ? (
      <button
        type="button"
        data-testid="apply-it"
        onClick={() => void onApply(picked.template as DoctorRxTemplate)}
      >
        Apply it
      </button>
    ) : null,
}));

const WHOLE_VISIT = {
  id: "tpl-visit",
  doctor_id: "doc-1",
  name: "Zebra visit",
  scope: "visit_full",
  medicines_json: [{ medicineName: "Placebol", dosage: "5 mg" }],
  subjective_json: { complaints: [{ id: "t-1", name: "Dummy ache" }] },
  objective_json: {
    testResultsJson: [
      { id: "t-1", source: "patient_report", name: "Dummy level", value: "1" },
    ],
  },
  assessment_json: {
    diagnoses: [{ id: "t-1", label: "Dummy syndrome", kind: "primary" }],
    knownConditions: [{ condition: "Dummy disease" }],
  },
  plan_json: { advice: "Plenty of fluids" },
  pmh_json: { conditions: [{ condition: "Dummy past illness" }] },
  allergies_json: {},
} as unknown as DoctorRxTemplate;

const TRIGGER = {
  subjective_full: "subjective-template-trigger",
  objective_full: "objective-template-trigger",
  assessment_full: "assessment-template-trigger",
  plan_full: "plan-template-trigger",
  visit_full: "prescribe-page-templates",
};
type Whole = keyof typeof TRIGGER;

const PLACED = {
  subjective: ["chief_complaints", "patient_background"],
  objective: ["test_results"],
  assessment: ["diagnoses", "known_conditions"],
  plan: ["medications", "advice"],
} as const;

let form: RxFormContextValue;
let rowIds: string[];
function Note() {
  form = useRxForm();
  return null;
}

/** What each part of the note holds, by name. */
const note = () => {
  const { fields } = form.state;
  return {
    complaints: fields.complaints.map((c) => c.name),
    tests: fields.testResultsStructured.map((r) => r.name),
    diagnoses: fields.diagnoses.map((d) => d.label),
    medicines: fields.medicines.map((m) => m.medicineName),
    advice: fields.advice,
  };
};
const chartNames = () => chart.rows.map((row) => row.condition).sort();

const SHOW_ALL = {
  sectionOrder: [],
  sectionCollapsed: {},
  sectionHidden: ["__show_all__"],
};
const ignore = () => {};
const SHELL = {
  attachments: [],
  subjectiveSectionOrder: [],
  setSubjectiveSectionOrder: ignore,
  subjectiveSectionCollapsed: {},
  setSubjectiveSectionCollapsed: ignore,
  subjectiveSectionHidden: ["__show_all__"],
  setSubjectiveSectionHidden: ignore,
  objectiveDefaults: { ...SHOW_ALL, customSections: [] },
  setObjectiveDefaults: ignore,
  assessmentDefaults: SHOW_ALL,
  setAssessmentDefaults: ignore,
  planDefaults: SHOW_ALL,
  setPlanDefaults: ignore,
} as unknown as RxFormProviderSetup;

/** One SOAP tab, or the Rx pad with a section or two from each. */
function Visit({ scope, locked }: { scope: Whole; locked: boolean }) {
  const page = scope === "visit_full";
  const shows = (tab: Whole) => page || scope === tab;
  const [medicineInstanceIds, setMedicineInstanceIds] = useState(["row-0"]);
  rowIds = medicineInstanceIds;
  const nextId = useRef(0);
  const generateInstanceIds = useCallback(
    (count: number) =>
      Array.from({ length: count }, () => `new-${(nextId.current += 1)}`),
    []
  );
  const { registry, bulk } = usePrescribePageBulkRegistry();
  const [initialFields] = useState(() => ({
    ...createEmptyRxFormFields(),
    medicines: [
      { ...EMPTY_RX_MEDICINE, medicineName: "Dummycillin", dosage: "500 mg" },
    ],
  }));
  return (
    <RxFormProvider
      appointmentId="appt-1"
      patientId="pat-1"
      token="test-token"
      entryMode="structured"
      initialFields={initialFields}
      autosaveEnabled={false}
      prescriptionIdRef={{ current: null }}
      onPrescriptionCreated={() => {}}
    >
      <RxLockProvider noteClosed={locked}>
        <PrescriptionFormShellProvider value={SHELL}>
          <PrescribePageBulkProvider registry={registry}>
            <SectionPlacementProvider>
              {page ? (
                <>
                  <PrescribeVisitTemplateButtons
                    token="test-token"
                    bulk={bulk}
                  />
                  <SectionSlot
                    tab="subjective"
                    sectionId="patient_background"
                  />
                  <SectionSlot tab="assessment" sectionId="known_conditions" />
                </>
              ) : null}
              {shows("subjective_full") ? (
                <SubjectiveSection
                  heading={null}
                  patientId="pat-1"
                  token="test-token"
                  placedSectionIds={page ? PLACED.subjective : undefined}
                />
              ) : null}
              {shows("objective_full") ? (
                <ObjectiveSection
                  heading={null}
                  placedSectionIds={page ? PLACED.objective : undefined}
                />
              ) : null}
              {shows("assessment_full") ? (
                <AssessmentSection
                  heading={null}
                  placedSectionIds={page ? PLACED.assessment : undefined}
                />
              ) : null}
              {shows("plan_full") ? (
                <PlanSection
                  heading={null}
                  safetyLifted
                  token="test-token"
                  drugMasterIndex={new Map()}
                  setDrugMasterIndex={() => {}}
                  allergies={[]}
                  ddiInteractions={[]}
                  isAcked={() => false}
                  onAcknowledge={() => {}}
                  onAckDdi={() => {}}
                  medicineInstanceIds={medicineInstanceIds}
                  setMedicineInstanceIds={setMedicineInstanceIds}
                  generateInstanceIds={generateInstanceIds}
                  placedSectionIds={page ? PLACED.plan : undefined}
                />
              ) : null}
            </SectionPlacementProvider>
          </PrescribePageBulkProvider>
        </PrescriptionFormShellProvider>
      </RxLockProvider>
      <Note />
    </RxFormProvider>
  );
}

async function open(scope: Whole) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = (locked: boolean) => (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <Visit scope={scope} locked={locked} />
      </TooltipProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(view(false));
  // The history on the chart has loaded, so it takes its share of a template.
  if (scope === "visit_full" || scope === "subjective_full") {
    await screen.findByTestId("problem-oriented-medical");
  }
  return { lockNote: () => act(async () => rerender(view(true))) };
}

async function apply(scope: Whole, over: Partial<DoctorRxTemplate> = {}) {
  picked.template = { ...WHOLE_VISIT, ...over, scope };
  await act(async () => fireEvent.click(screen.getByTestId(TRIGGER[scope])));
  await act(async () => fireEvent.click(screen.getByTestId("apply-it")));
}
const line = (scope: Whole) => screen.getByTestId(`template-notice-${scope}`);
const undoButton = (scope: Whole) =>
  screen.queryByTestId(`template-undo-${scope}`);
async function undo(scope: Whole) {
  await act(async () =>
    fireEvent.click(await screen.findByTestId(`template-undo-${scope}`))
  );
}

const alertSpy = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  vi.spyOn(window, "alert").mockImplementation(alertSpy);
  const row = (
    id: string,
    condition: string,
    over: Partial<ChartRow> = {}
  ): ChartRow => ({
    id,
    condition,
    status: "active",
    note: null,
    ...over,
  });
  chart.rows = [row("cond-old", "Dummy old illness")];
  api.listRxTemplates.mockResolvedValue({ data: { templates: [] } });
  api.listPatientConditions.mockImplementation(async () => ({
    data: { conditions: [...chart.rows] },
  }));
  api.getPatientMedicalBackground.mockImplementation(async () => ({
    data: {
      medicalBackground: {
        conditions: chart.rows.map((r) => ({ ...r, medications: [] })),
        unlinkedMedications: [],
        links: [],
        notes: null,
      },
    },
  }));
  api.createPatientCondition.mockImplementation(
    async (_t: string, _p: string, { condition }: { condition: string }) => {
      const made = row(`new-${condition}`, condition);
      chart.rows = [made, ...chart.rows];
      return { data: { condition: made } };
    }
  );
  api.updatePatientCondition.mockImplementation(
    async (_t: string, _p: string, id: string, patch: Partial<ChartRow>) => {
      chart.rows = chart.rows.map((r) =>
        r.id === id ? { ...r, ...patch } : r
      );
      return { data: { condition: chart.rows.find((r) => r.id === id) } };
    }
  );
  api.archivePatientCondition.mockImplementation(
    async (_t: string, _p: string, id: string) => {
      chart.rows = chart.rows.filter((r) => r.id !== id);
      return { data: {} };
    }
  );
});

const BEFORE = {
  complaints: [],
  tests: [],
  diagnoses: [],
  medicines: ["Dummycillin"],
  advice: "",
};

describe("Undo for a whole tab", () => {
  it.each([
    [
      "subjective_full",
      { complaints: ["Dummy ache"] },
      ["Dummy old illness", "Dummy past illness"],
    ],
    ["objective_full", { tests: ["Dummy level"] }, ["Dummy old illness"]],
    [
      "assessment_full",
      { diagnoses: ["Dummy syndrome"] },
      ["Dummy disease", "Dummy old illness"],
    ],
    [
      "plan_full",
      { medicines: ["Placebol", "Dummycillin"], advice: "Plenty of fluids" },
      ["Dummy old illness"],
    ],
  ] as const)(
    "%s: takes off all that it added, and nothing else",
    async (scope, added, onChart) => {
      await open(scope);
      const before = note();
      const rowsBefore = rowIds;
      await apply(scope);
      await waitFor(() =>
        expect(line(scope)).toHaveTextContent("Added “Zebra visit”")
      );
      expect(note()).toMatchObject(added);
      expect(chartNames()).toEqual(onChart);

      await undo(scope);
      expect(note()).toEqual(before);
      expect(rowIds).toEqual(rowsBefore);
      await waitFor(() => expect(chartNames()).toEqual(["Dummy old illness"]));
      expect(line(scope)).toBeEmptyDOMElement();
      expect(alertSpy).not.toHaveBeenCalled();
    }
  );

  it("says so when there is nothing to add, and keeps the Undo from before", async () => {
    await open("subjective_full");
    await apply("subjective_full");
    await waitFor(() =>
      expect(line("subjective_full")).toHaveTextContent("Added")
    );
    await apply("subjective_full");
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        "Everything in “Zebra visit” is already here"
      )
    );
    await undo("subjective_full");
    expect(note().complaints).toEqual([]);
  });

  it("says so when part of it could not be saved to the chart", async () => {
    api.createPatientCondition.mockRejectedValue(new Error("offline"));
    await open("assessment_full");
    await apply("assessment_full");
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        "Added “Zebra visit” · 1 could not be added"
      )
    );
    await undo("assessment_full");
    expect(note().diagnoses).toEqual([]);
  });

  it("leaves a condition whose note the doctor was still typing", async () => {
    await open("assessment_full");
    await apply("assessment_full");
    await waitFor(() =>
      expect(undoButton("assessment_full")).toBeInTheDocument()
    );
    const card = screen.getByTestId("ongoing-problem-new-Dummy disease");
    await act(async () =>
      fireEvent.click(within(card).getByText("Dummy disease"))
    );
    const box = within(card).getByLabelText("Note for Dummy disease");
    // Clicking Undo is what takes them out of the box, so both come at once.
    await act(async () => {
      fireEvent.change(box, { target: { value: "Since childhood" } });
    });
    await act(async () => {
      fireEvent.blur(box);
      fireEvent.click(undoButton("assessment_full")!);
    });
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        expect.stringContaining("Dummy disease")
      )
    );
    expect(chartNames()).toEqual(["Dummy disease", "Dummy old illness"]);
    expect(note().diagnoses).toEqual([]);
  });
});

describe("Undo for the whole visit", () => {
  it("takes off every part at once, with its rows on the chart", async () => {
    await open("visit_full");
    expect(note()).toEqual(BEFORE);
    await apply("visit_full");
    await waitFor(() =>
      expect(line("visit_full")).toHaveTextContent("Added “Zebra visit”")
    );
    expect(note()).toEqual({
      complaints: ["Dummy ache"],
      tests: ["Dummy level"],
      diagnoses: ["Dummy syndrome"],
      medicines: ["Placebol", "Dummycillin"],
      advice: "Plenty of fluids",
    });
    expect(chartNames()).toEqual([
      "Dummy disease",
      "Dummy old illness",
      "Dummy past illness",
    ]);

    await undo("visit_full");
    expect(note()).toEqual(BEFORE);
    expect(rowIds).toEqual(["row-0"]);
    await waitFor(() => expect(chartNames()).toEqual(["Dummy old illness"]));
    expect(line("visit_full")).toBeEmptyDOMElement();
  });

  it("offers no Undo once the doctor changes what was added", async () => {
    await open("visit_full");
    await apply("visit_full");
    await waitFor(() => expect(undoButton("visit_full")).toBeInTheDocument());
    await act(async () =>
      form.setField("advice", "Plenty of fluids, and rest")
    );
    expect(line("visit_full")).toBeEmptyDOMElement();
    expect(note().complaints).toEqual(["Dummy ache"]);
  });

  it("leaves a known condition the doctor has just written on in Patient background", async () => {
    await open("visit_full");
    await apply("visit_full");
    await waitFor(() => expect(undoButton("visit_full")).toBeInTheDocument());
    const card = screen.getByTestId("condition-card-new-Dummy disease");
    await act(async () =>
      fireEvent.click(within(card).getByText("Dummy disease"))
    );
    // Shown at once, but saved only after a short pause.
    const box = within(card).getByPlaceholderText("Additional notes");
    await act(async () => {
      fireEvent.change(box, { target: { value: "Since childhood" } });
      fireEvent.blur(box);
    });
    expect(api.updatePatientCondition).not.toHaveBeenCalled();

    await undo("visit_full");
    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        expect.stringContaining("Dummy disease")
      )
    );
    expect(chartNames()).toEqual(["Dummy disease", "Dummy old illness"]);
  });

  it("leaves a past illness the doctor has just renamed in Known conditions", async () => {
    await open("visit_full");
    await apply("visit_full");
    await waitFor(() => expect(undoButton("visit_full")).toBeInTheDocument());
    const card = await screen.findByTestId(
      "ongoing-problem-new-Dummy past illness"
    );
    await act(async () =>
      fireEvent.click(within(card).getByText("Dummy past illness"))
    );
    const name = within(card).getByLabelText("Rename Dummy past illness");
    await act(async () => {
      fireEvent.change(name, { target: { value: "Dummy old fever" } });
    });
    await act(async () => {
      fireEvent.blur(name);
      fireEvent.click(undoButton("visit_full")!);
    });
    await waitFor(() => expect(alertSpy).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(chartNames()).toEqual(["Dummy old fever", "Dummy old illness"])
    );
    expect(note()).toEqual(BEFORE);
  });

  it("offers no Undo once the note is locked", async () => {
    const { lockNote } = await open("visit_full");
    await apply("visit_full");
    await waitFor(() => expect(undoButton("visit_full")).toBeInTheDocument());
    await lockNote();
    expect(undoButton("visit_full")).not.toBeInTheDocument();
    expect(note().complaints).toEqual(["Dummy ache"]);
  });

  it("leaves a chart row the doctor has changed since, and says so", async () => {
    await open("visit_full");
    await apply("visit_full");
    await waitFor(() => expect(undoButton("visit_full")).toBeInTheDocument());
    const card = screen.getByTestId("ongoing-problem-new-Dummy disease");
    await act(async () =>
      fireEvent.click(within(card).getByText("Dummy disease"))
    );
    const name = within(card).getByLabelText("Rename Dummy disease");
    await act(async () =>
      fireEvent.change(name, {
        target: { value: "Dummy disease, since childhood" },
      })
    );
    await act(async () => fireEvent.blur(name));
    await waitFor(() =>
      expect(chartNames()).toContain("Dummy disease, since childhood")
    );

    await undo("visit_full");
    await waitFor(() => expect(alertSpy).toHaveBeenCalledTimes(1));
    expect(alertSpy).toHaveBeenCalledWith(
      expect.stringContaining("Dummy disease, since childhood")
    );
    expect(chartNames()).toEqual([
      "Dummy disease, since childhood",
      "Dummy old illness",
    ]);
    expect(note()).toEqual(BEFORE);
  });
});
