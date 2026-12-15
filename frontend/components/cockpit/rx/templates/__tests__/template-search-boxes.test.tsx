/**
 * TPL-D1 — every section's search box offers that section's saved templates and
 * treats them the same way: Enter keeps what was typed, a click or an arrow key
 * picks, picking only adds, and Undo takes it back. Dummy values only.
 */

import type { ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  RxFormProvider,
  createEmptyRxFormFields,
  useRxForm,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import { DiagnosisRowsList } from "@/components/cockpit/rx/inputs/DiagnosisRowsList";
import { ExamCaptureBar } from "@/components/cockpit/rx/inputs/ExamCaptureBar";
import { MedicineCaptureBar } from "@/components/cockpit/rx/inputs/MedicineCaptureBar";
import { OngoingProblemsZone } from "@/components/cockpit/rx/inputs/OngoingProblemsZone";
import { TestResultsList } from "@/components/cockpit/rx/objective/TestResultsList";
import { ComplaintList } from "@/components/cockpit/rx/subjective/ComplaintList";
import { FamilyHistoryField } from "@/components/cockpit/rx/subjective/FamilyHistoryField";
import { PastSurgicalHistoryField } from "@/components/cockpit/rx/subjective/PastSurgicalHistoryField";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { DoctorRxTemplate } from "@/types/rx-template";

const api = vi.hoisted(() => ({
  archivePatientCondition: vi.fn(),
  createPatientCondition: vi.fn(),
  listPatientConditions: vi.fn(),
  listRxTemplates: vi.fn(),
  recordRxTemplateUse: vi.fn(),
  searchDrugs: vi.fn(),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  ...api,
}));
vi.mock("@/lib/api/diagnosis-catalog", () => ({
  searchDiagnoses: vi.fn().mockResolvedValue({ success: true, data: { results: [] } }),
}));
vi.mock("@/lib/api/diagnosis-parse", () => ({
  resolveDiagnosisWithAI: vi.fn().mockResolvedValue({ success: true, data: { suggestions: [] } }),
}));

const NAME = "Zebra set";

function template(overrides: Partial<DoctorRxTemplate>): DoctorRxTemplate {
  return {
    id: `tpl-${overrides.scope}`,
    doctor_id: "doc-1",
    name: NAME,
    medicines_json: [],
    subjective_json: {},
    objective_json: {},
    plan_json: {},
    assessment_json: {},
    pmh_json: {},
    allergies_json: {},
    ...overrides,
  } as DoctorRxTemplate;
}

const TEMPLATES: DoctorRxTemplate[] = [
  template({
    scope: "medicines",
    medicines_json: [{ medicineName: "Dummycillin" }, { medicineName: "Placebol" }],
  }),
  template({
    scope: "chief_complaints",
    subjective_json: {
      complaints: [{ id: "t-1", name: "Dummy ache", duration: "3 days", severity: "high" }],
    },
  }),
  template({
    scope: "exam_systemic",
    objective_json: {
      examinationJson: [{ systemId: "cvs", status: "normal", findings: [], notes: null }],
    },
  }),
  template({
    scope: "diagnoses",
    assessment_json: {
      diagnoses: [
        {
          id: "t-1",
          label: "Dummy syndrome",
          kind: "primary",
          certainty: "provisional",
          status: "new",
          note: null,
          acuity: null,
          conditionId: null,
          code: null,
          codeTitle: null,
        },
      ],
    },
  }),
  template({
    scope: "test_results",
    objective_json: {
      testResultsJson: [
        {
          id: "t-1",
          source: "patient_report",
          name: "Dummy level",
          value: "1",
          unit: null,
          date: null,
          interpretation: null,
          notes: null,
        },
      ],
    },
  }),
  template({
    scope: "past_surgical",
    subjective_json: {
      pastSurgicalHistoryStructured: { procedures: [{ id: "t-1", procedure: "appendectomy" }] },
    },
  }),
  template({
    scope: "family_history",
    subjective_json: {
      familyHistoryStructured: { relatives: { mother: [{ id: "t-1", condition: "dm" }] } },
    },
  }),
  template({
    scope: "known_conditions",
    assessment_json: { knownConditions: [{ condition: "Dummy disease" }] },
  }),
];

let fields: RxFormFields;

function Note() {
  fields = useRxForm().state.fields;
  return null;
}

function renderBox(box: ReactNode, initialFields = createEmptyRxFormFields()) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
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
          {box}
          <Note />
        </RxFormProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

function FamilyHistory() {
  const { state, dispatch } = useRxForm();
  return (
    <FamilyHistoryField
      sectionOpen
      value={state.fields.familyHistoryStructured}
      onChange={(structured) => dispatch({ type: "SET_FAMILY_HISTORY_STRUCTURED", structured })}
    />
  );
}

function PastSurgicalHistory() {
  const { state, dispatch } = useRxForm();
  return (
    <PastSurgicalHistoryField
      sectionOpen
      value={state.fields.pastSurgicalHistoryStructured}
      onChange={(structured) =>
        dispatch({ type: "SET_PAST_SURGICAL_HISTORY_STRUCTURED", structured })
      }
    />
  );
}

const onPickMedicines = vi.fn();
const onAddMedicines = vi.fn();

interface Box {
  box: ReactNode;
  scope: string;
  input: () => HTMLElement | Promise<HTMLElement>;
  before?: () => void;
  /** Names on the note, read after each step. */
  onNote: () => string[];
  adds: string[];
}

const placeholder = (text: string | RegExp) => () => screen.findByPlaceholderText(text);

const BOXES: Record<string, Box> = {
  "Chief complaints": {
    box: <ComplaintList sectionOpen />,
    scope: "chief_complaints",
    input: placeholder("Type a complaint, press Enter"),
    onNote: () => fields.complaints.map((c) => c.name),
    adds: ["Dummy ache"],
  },
  Examination: {
    box: <ExamCaptureBar onOpenSystem={() => {}} />,
    scope: "exam_systemic",
    input: () => screen.getByTestId("exam-capture-input"),
    onNote: () => fields.examFindings.map((f) => f.systemId),
    adds: ["cvs"],
  },
  Diagnosis: {
    box: <DiagnosisRowsList />,
    scope: "diagnoses",
    input: placeholder(/^Add diagnosis/),
    onNote: () => fields.diagnoses.map((d) => d.label),
    adds: ["Dummy syndrome"],
  },
  Reports: {
    box: <TestResultsList />,
    scope: "test_results",
    input: placeholder("Search a test or panel…"),
    onNote: () => fields.testResultsStructured.map((r) => r.name),
    adds: ["Dummy level"],
  },
  "Past surgical history": {
    box: <PastSurgicalHistory />,
    scope: "past_surgical",
    input: placeholder("Search or select procedure…"),
    onNote: () =>
      (fields.pastSurgicalHistoryStructured.procedures ?? []).map((p) => p.procedure),
    adds: ["appendectomy"],
  },
  "Family history": {
    box: <FamilyHistory />,
    scope: "family_history",
    before: () => fireEvent.click(screen.getByTestId("family-history-add-father")),
    input: placeholder("Search or select condition…"),
    onNote: () =>
      (fields.familyHistoryStructured.relatives?.mother ?? []).map((entry) => entry.condition),
    adds: ["dm"],
  },
};

/** A saved template's row, whichever dropdown the box uses. */
const findTemplateRow = () => screen.findByRole("option", { name: /Template ·/ });

/** Boxes that highlight a row themselves keep templates above it. */
async function moveToTemplate(input: HTMLElement) {
  for (const key of ["ArrowUp", "ArrowDown", "ArrowDown", "ArrowDown"]) {
    const row = screen.getByRole("option", { name: /Template ·/ });
    if (row.getAttribute("aria-selected") === "true") return;
    await act(async () => fireEvent.keyDown(input, { key }));
  }
}

/** A whole mouse press: some rows take it on the way down, some on the way up. */
async function press(row: HTMLElement) {
  await act(async () => {
    fireEvent.mouseDown(row);
    fireEvent.mouseUp(row);
    if (row.isConnected) fireEvent.click(row);
  });
}

async function type(input: HTMLElement, text: string) {
  await act(async () => {
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: text } });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  api.listRxTemplates.mockResolvedValue({ data: { templates: TEMPLATES } });
  api.recordRxTemplateUse.mockResolvedValue({});
  api.listPatientConditions.mockResolvedValue({ data: { conditions: [] } });
  api.searchDrugs.mockResolvedValue({ data: { results: [] } });
  window.sessionStorage.clear();
});

describe.each(Object.entries(BOXES))("%s search box", (_name, { box, scope, input, before, onNote, adds }) => {
  async function open(text: string) {
    renderBox(box);
    before?.();
    const el = await input();
    await type(el, text);
    return el;
  }

  it("offers only its own section's template, and a click adds it", async () => {
    await open("zeb");
    const row = await findTemplateRow();
    expect(row).toHaveTextContent(NAME);
    expect(row).toHaveTextContent("Template · 1");

    await press(row);
    expect(onNote()).toEqual(adds);
    expect(screen.getByTestId(`template-notice-${scope}`)).toHaveTextContent(`from “${NAME}”`);
    expect(api.recordRxTemplateUse).toHaveBeenCalledWith("test-token", `tpl-${scope}`);
  });

  it("takes the template back with Undo", async () => {
    await open("zeb");
    await press(await findTemplateRow());
    await act(async () => fireEvent.click(screen.getByTestId(`template-undo-${scope}`)));
    expect(onNote()).toEqual([]);
    expect(screen.queryByTestId(`template-undo-${scope}`)).not.toBeInTheDocument();
  });

  it("never takes the template on Enter alone", async () => {
    const el = await open("zebra set");
    await findTemplateRow();
    await act(async () => fireEvent.keyDown(el, { key: "Enter" }));
    expect(onNote()).not.toEqual(expect.arrayContaining(adds));
    expect(api.recordRxTemplateUse).not.toHaveBeenCalled();
  });

  it("picks it with the arrow key and Enter", async () => {
    const el = await open("zeb");
    await findTemplateRow();
    await moveToTemplate(el);
    await act(async () => fireEvent.keyDown(el, { key: "Enter" }));
    expect(onNote()).toEqual(adds);
  });
});

describe("Medications search box", () => {
  const box = (
    <MedicineCaptureBar
      token="test-token"
      onAddMedicines={onAddMedicines}
      onPickTemplate={onPickMedicines}
    />
  );

  it("hands the picked template to the list", async () => {
    renderBox(box);
    await type(await screen.findByPlaceholderText(/^Add medicine/), "zeb");
    const row = await findTemplateRow();
    await press(row);
    expect(onPickMedicines).toHaveBeenCalledWith(expect.objectContaining({ scope: "medicines" }));
    expect(onAddMedicines).not.toHaveBeenCalled();
  });

  it("adds what was typed on Enter", async () => {
    renderBox(box);
    const el = await screen.findByPlaceholderText(/^Add medicine/);
    await type(el, "zebra set");
    await findTemplateRow();
    await act(async () => fireEvent.keyDown(el, { key: "Enter" }));
    await waitFor(() => expect(onAddMedicines).toHaveBeenCalledTimes(1));
    expect(onAddMedicines.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({ medicineName: expect.stringMatching(/zebra/i) }),
    ]);
    expect(onPickMedicines).not.toHaveBeenCalled();
  });
});

describe("Known conditions search box", () => {
  it("saves to the chart, and Undo archives only what the template made", async () => {
    const saved = { id: "cond-new", condition: "Dummy disease", status: "active" };
    api.createPatientCondition.mockImplementation(async () => {
      api.listPatientConditions.mockResolvedValue({ data: { conditions: [saved] } });
      return { data: { condition: saved } };
    });
    api.archivePatientCondition.mockResolvedValue({});
    renderBox(<OngoingProblemsZone />);
    await type(await screen.findByPlaceholderText(/condition/i), "zeb");
    await press(await findTemplateRow());

    await waitFor(() =>
      expect(api.createPatientCondition).toHaveBeenCalledWith(
        "test-token",
        "pat-1",
        expect.objectContaining({ condition: "Dummy disease" }),
      ),
    );
    await act(async () =>
      fireEvent.click(await screen.findByTestId("template-undo-known_conditions")),
    );
    expect(api.archivePatientCondition).toHaveBeenCalledTimes(1);
    expect(api.archivePatientCondition).toHaveBeenCalledWith("test-token", "pat-1", "cond-new");
  });
});

describe("after a template is added", () => {
  it("leaves the complaint's duration and severity blank, and keeps text before a comma", async () => {
    renderBox(<ComplaintList sectionOpen />);
    const el = (await screen.findByPlaceholderText(
      "Type a complaint, press Enter",
    )) as HTMLInputElement;
    await type(el, "fever 3 days, zeb");
    await press(await findTemplateRow());
    expect(fields.complaints.map((c) => c.name)).toEqual(["Dummy ache"]);
    expect(fields.complaints[0]?.duration).toBeUndefined();
    expect(fields.complaints[0]?.severity).toBeUndefined();
    expect(el.value).toContain("fever 3 days");
    expect(el.value).not.toContain("zeb");
  });

  it("puts a test under the date in the Date box, with its result left blank", async () => {
    renderBox(<TestResultsList />);
    await act(async () =>
      fireEvent.change(await screen.findByTestId("test-results-entry-date"), {
        target: { value: "2026-03-05" },
      }),
    );
    await type(await screen.findByPlaceholderText("Search a test or panel…"), "zeb");
    await press(await findTemplateRow());
    expect(fields.testResultsStructured).toEqual([
      expect.objectContaining({ name: "Dummy level", value: null, date: "2026-03-05" }),
    ]);
    expect(screen.getByDisplayValue("Dummy level")).toBeInTheDocument();
    expect(screen.getByTestId("template-notice-test_results")).toHaveTextContent("Added 1 test from");
  });

  it("drops Undo once the doctor changes what was added", async () => {
    renderBox(<PastSurgicalHistory />);
    await type(await screen.findByPlaceholderText("Search or select procedure…"), "zeb");
    await press(await findTemplateRow());
    expect(screen.getByTestId("template-undo-past_surgical")).toBeInTheDocument();

    await act(async () =>
      fireEvent.change(screen.getByPlaceholderText("—"), { target: { value: "4" } }),
    );
    expect(screen.queryByTestId("template-undo-past_surgical")).not.toBeInTheDocument();
    expect(fields.pastSurgicalHistoryStructured.procedures).toHaveLength(1);
  });
});
