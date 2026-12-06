/**
 * pad-03 — sections from all four SOAP tabs placed in one mixed list.
 * Each tab is mounted once in placed mode; the container owns the order.
 * Dummy data only.
 */

import { useCallback, useRef, useState, type ReactNode } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import {
  RxFormProvider,
  createEmptyRxFormFields,
  useRxForm,
  type RxFormFields,
  type RxMedicine,
} from "@/components/cockpit/rx/RxFormContext";
import { PrescriptionFormShellProvider } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import type { RxFormProviderSetup } from "@/components/cockpit/rx/useRxFormProviderSetup";
import { SubjectiveSection } from "@/components/cockpit/rx/sections/SubjectiveSection";
import { ObjectiveSection } from "@/components/cockpit/rx/sections/ObjectiveSection";
import { AssessmentSection } from "@/components/cockpit/rx/sections/AssessmentSection";
import { PlanSection } from "@/components/cockpit/rx/sections/PlanSection";
import {
  SectionPlacementProvider,
  type PlacedSectionReorderLookup,
  SectionSlot,
} from "@/components/cockpit/rx/placement/SectionPlacement";
import { useRxSafetySurface } from "@/lib/ehr/use-rx-safety-surface";
import type { SubjectiveSectionId } from "@/lib/cockpit/subjective-section-order";
import type { ObjectiveSectionId } from "@/lib/cockpit/objective-section-order";
import type { AssessmentSectionId } from "@/lib/cockpit/assessment-section-order";
import type { PlanSectionId } from "@/lib/cockpit/plan-section-order";
import type { DrugMasterRow } from "@/types/drug-master";
import type { InteractionRow } from "@/lib/api/drug-interactions";

// Data-query heavy children: these tests cover placement, not their internals.
vi.mock("@/components/cockpit/rx/inputs/VitalsGrid", () => ({
  VitalsGrid: () => <div data-testid="vitals-grid-stub" />,
}));
vi.mock("@/components/cockpit/rx/objective/DeskVisitDocumentsStrip", () => ({
  DeskVisitDocumentsStrip: () => null,
}));
vi.mock("@/components/cockpit/rx/inputs/ExamSystemList", () => ({
  ExamSystemList: () => <div data-testid="exam-system-list" />,
}));
vi.mock("@/components/ehr/sections/ProblemOrientedMedicalSection", () => ({
  default: () => <div data-testid="problem-oriented-stub" />,
}));
vi.mock("@/components/ehr/sections/AllergiesSection", () => ({
  default: () => <div data-testid="allergies-stub" />,
}));
vi.mock("@/components/cockpit/rx/plan/AdviceHandoutsStrip", () => ({
  AdviceHandoutsStrip: () => <div data-testid="advice-handouts-strip" />,
}));
vi.mock("@/components/ehr/DrugAutocomplete", () => ({
  default: ({
    inputId,
    value,
    onChange,
    placeholder,
  }: {
    inputId?: string;
    value: string;
    onChange?: (v: string) => void;
    placeholder?: string;
  }) => (
    <input
      id={inputId}
      aria-label={placeholder ?? "Medicine name"}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
}));
vi.mock("@/lib/api/investigation-parse", () => ({
  resolveInvestigationWithAI: vi.fn(),
}));
vi.mock("@/lib/api/diagnosis-catalog", () => ({
  searchDiagnoses: vi.fn().mockResolvedValue({
    success: true,
    data: { results: [] },
    meta: { timestamp: "", requestId: "" },
  }),
}));
vi.mock("@/lib/api/diagnosis-parse", () => ({
  resolveDiagnosisWithAI: vi.fn().mockResolvedValue({
    success: true,
    data: { suggestions: [] },
    meta: { timestamp: "", requestId: "" },
  }),
}));

const { WARFARIN, KNOWN_PAIR, mockCheckDrugInteractions } = vi.hoisted(() => {
  const warfarin: DrugMasterRow = {
    id: "drug-warfarin",
    generic_name: "Warfarin",
    brand_names: [],
    strength: "5 mg",
    form: "tablet",
    route_default: "oral",
    created_at: "",
    updated_at: "",
  };
  const knownPair: InteractionRow = {
    id: "ddi-1",
    drug_a_id: "drug-aspirin",
    drug_b_id: "drug-warfarin",
    severity: "major",
    description: "Raised bleeding risk.",
    recommendation: "Avoid together unless indicated.",
    source: "Test fixture",
    source_url: null,
  };
  return {
    WARFARIN: warfarin,
    KNOWN_PAIR: knownPair,
    mockCheckDrugInteractions: vi.fn(),
  };
});

vi.mock("@/lib/api/drug-interactions", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api/drug-interactions")>();
  return {
    ...actual,
    checkDrugInteractions: (...args: unknown[]) =>
      mockCheckDrugInteractions(...args),
  };
});

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    updatePrescription: vi.fn().mockResolvedValue({ data: {} }),
    createPrescription: vi.fn(),
    getAppointmentById: vi.fn().mockResolvedValue({
      data: { appointment: { consultation_type: "in_clinic" } },
    }),
    listPatientConditions: vi.fn().mockResolvedValue({
      success: true,
      data: { conditions: [] },
    }),
    listRxTemplates: vi.fn().mockResolvedValue({
      success: true,
      data: { templates: [] },
    }),
    listPatientAllergies: vi.fn().mockResolvedValue({
      success: true,
      data: { allergies: [] },
    }),
    searchDrugs: vi.fn().mockResolvedValue({
      success: true,
      data: { results: [WARFARIN] },
    }),
    getDoctorSettings: vi.fn().mockResolvedValue({
      data: { settings: { specialty: null } },
    }),
    patchDoctorSettings: vi.fn().mockResolvedValue({ data: { settings: {} } }),
  };
});

const prescriptionIdRef = { current: "rx-1" as string | null };

const ASPIRIN: RxMedicine = {
  medicineName: "Aspirin",
  dosage: "75mg",
  route: "",
  frequency: "Once daily",
  duration: "30 days",
  instructions: "",
  drugMasterId: "drug-aspirin",
  frequencyCode: "OD",
  durationValue: 30,
  durationUnit: "days",
  routeCode: null,
  doseQty: null,
  doseUnit: null,
  form: null,
  foodTiming: null,
};

function FormProbe() {
  const { state } = useRxForm();
  const f = state.fields;
  return (
    <output data-testid="form-probe">
      {JSON.stringify({
        diagnoses: f.diagnoses.map((d) => d.label),
        custom: {
          subjective: f.customSubsections.map((c) => c.body ?? ""),
          objective: f.objectiveCustomSections.map((c) => c.body ?? ""),
          assessment: f.assessmentCustomSections.map((c) => c.body ?? ""),
          plan: f.planCustomSections.map((c) => c.body ?? ""),
        },
        medicines: f.medicines.map((m) => ({
          name: m.medicineName,
          drugMasterId: m.drugMasterId,
        })),
      })}
    </output>
  );
}

function readProbe(): {
  diagnoses: string[];
  custom: Record<"subjective" | "objective" | "assessment" | "plan", string[]>;
  medicines: { name: string; drugMasterId: string | null }[];
} {
  return JSON.parse(screen.getByTestId("form-probe").textContent ?? "{}");
}

/** Plan is fed by the form's own safety surface, as the visit form does. */
function PlacedPlan({
  medicineInstanceIds,
  setMedicineInstanceIds,
  generateInstanceIds,
  placedSectionIds = ["medications", "advice"],
}: {
  placedSectionIds?: readonly PlanSectionId[];
  medicineInstanceIds: string[];
  setMedicineInstanceIds: React.Dispatch<React.SetStateAction<string[]>>;
  generateInstanceIds: (count: number) => string[];
}) {
  const safety = useRxSafetySurface({ token: "test-token", patientId: "pat-1" });
  return (
    <PlanSection
      heading={null}
      token="test-token"
      medicineInstanceIds={medicineInstanceIds}
      setMedicineInstanceIds={setMedicineInstanceIds}
      generateInstanceIds={generateInstanceIds}
      drugMasterIndex={safety.drugMasterIndex}
      setDrugMasterIndex={safety.setDrugMasterIndex}
      allergies={[]}
      ddiInteractions={safety.ddiInteractions}
      isAcked={safety.isAcked}
      onAcknowledge={safety.onAcknowledge}
      onAckDdi={safety.onAckDdi}
      placedSectionIds={placedSectionIds}
    />
  );
}

type PlacedIds = {
  subjective: readonly SubjectiveSectionId[];
  objective: readonly ObjectiveSectionId[];
  assessment: readonly AssessmentSectionId[];
  plan: readonly PlanSectionId[];
};

const DEFAULT_PLACED: PlacedIds = {
  subjective: ["chief_complaints"],
  objective: ["vitals"],
  assessment: ["diagnoses"],
  plan: ["medications", "advice"],
};

function Harness({
  initialFields,
  initialInstanceIds,
  page,
  reorder = null,
  placed = DEFAULT_PLACED,
}: {
  initialFields: RxFormFields;
  initialInstanceIds: string[];
  page: ReactNode;
  reorder?: PlacedSectionReorderLookup | null;
  placed?: PlacedIds;
}) {
  // pad-10: a button swaps the page for the SOAP tabs, on the same visit form.
  const [soap, setSoap] = useState(false);
  const [medicineInstanceIds, setMedicineInstanceIds] =
    useState(initialInstanceIds);
  const nextIdRef = useRef(initialInstanceIds.length);
  const generateInstanceIds = useCallback(
    (count: number) =>
      Array.from({ length: count }, () => {
        nextIdRef.current += 1;
        return `instance-${nextIdRef.current}`;
      }),
    [],
  );
  const queryClient = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )[0];

  const shell = {
    loading: false,
    initialFields,
    entryMode: "structured" as const,
    setEntryMode: vi.fn(),
    prescription: null,
    setPrescription: vi.fn(),
    prescriptionIdRef,
    attachments: [],
    setAttachments: vi.fn(),
    setInitialFields: vi.fn(),
    generateInstanceIds,
    instanceIdSeqRef: nextIdRef,
    medicineInstanceIds,
    setMedicineInstanceIds,
    subjectiveSectionOrder: [],
    setSubjectiveSectionOrder: vi.fn(),
    subjectiveSectionCollapsed: {},
    setSubjectiveSectionCollapsed: vi.fn(),
    subjectiveSectionHidden: [],
    setSubjectiveSectionHidden: vi.fn(),
    objectiveDefaults: {
      sectionOrder: [],
      sectionCollapsed: {},
      sectionHidden: [],
      customSections: [],
    },
    setObjectiveDefaults: vi.fn(),
    planDefaults: {
      sectionOrder: [],
      sectionCollapsed: {},
      sectionHidden: ["__show_all__"],
    },
    setPlanDefaults: vi.fn(),
    assessmentDefaults: {
      sectionOrder: [],
      sectionCollapsed: {},
      sectionHidden: ["__show_all__"],
    },
    setAssessmentDefaults: vi.fn(),
    providerProps: {
      key: "test",
      appointmentId: "appt-1",
      patientId: "pat-1",
      token: "test-token",
      entryMode: "structured" as const,
      initialFields,
      autosaveEnabled: false,
      prescriptionIdRef,
      onPrescriptionCreated: vi.fn(),
    },
  } satisfies RxFormProviderSetup;

  return (
    <QueryClientProvider client={queryClient}>
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={initialFields}
        autosaveEnabled={false}
        prescriptionIdRef={prescriptionIdRef}
        onPrescriptionCreated={() => {}}
      >
        <PrescriptionFormShellProvider value={shell}>
          <SectionPlacementProvider reorder={reorder}>
            <button type="button" data-testid="show-soap-tabs" onClick={() => setSoap(true)}>
              SOAP
            </button>
            {soap ? (
              <div data-testid="soap-tabs">
                <SubjectiveSection heading={null} />
                <ObjectiveSection heading={null} />
                <AssessmentSection heading={null} />
              </div>
            ) : (
              <>
                {page}
                <SubjectiveSection heading={null} placedSectionIds={placed.subjective} />
                <ObjectiveSection heading={null} placedSectionIds={placed.objective} />
                <AssessmentSection heading={null} placedSectionIds={placed.assessment} />
                <PlacedPlan
                  placedSectionIds={placed.plan}
                  medicineInstanceIds={medicineInstanceIds}
                  setMedicineInstanceIds={setMedicineInstanceIds}
                  generateInstanceIds={generateInstanceIds}
                />
              </>
            )}
            <FormProbe />
          </SectionPlacementProvider>
        </PrescriptionFormShellProvider>
      </RxFormProvider>
    </QueryClientProvider>
  );
}

const SECTION_ATTRS = [
  "data-subjective-section-id",
  "data-objective-section-id",
  "data-assessment-section-id",
  "data-plan-section-id",
] as const;

function readPlacedOrder(page: HTMLElement): string[] {
  return Array.from(
    page.querySelectorAll(SECTION_ATTRS.map((a) => `[${a}]`).join(", ")),
  ).map((el) => {
    const attr = SECTION_ATTRS.find((a) => el.hasAttribute(a))!;
    return `${attr.split("-")[1]}:${el.getAttribute(attr)}`;
  });
}

function renderMixedPage(
  initialFields: RxFormFields,
  instanceIds: string[],
  reorder: PlacedSectionReorderLookup | null = null,
) {
  return render(
    <Harness
      initialFields={initialFields}
      initialInstanceIds={instanceIds}
      reorder={reorder}
      page={
        <div data-testid="mixed-page">
          <SectionSlot tab="subjective" sectionId="chief_complaints" />
          <SectionSlot tab="assessment" sectionId="diagnoses" />
          <SectionSlot tab="objective" sectionId="vitals" />
          <SectionSlot tab="plan" sectionId="medications" />
          <SectionSlot tab="plan" sectionId="advice" />
        </div>
      }
    />,
  );
}

describe("Section placement across all four tabs (pad-03)", () => {
  it("shows one section from each tab in the container's order, with no tab chrome", async () => {
    renderMixedPage(createEmptyRxFormFields(), []);
    const page = screen.getByTestId("mixed-page");

    await waitFor(() => {
      expect(readPlacedOrder(page)).toEqual([
        "subjective:chief_complaints",
        "assessment:diagnoses",
        "objective:vitals",
        "plan:medications",
        "plan:advice",
      ]);
    });

    expect(screen.queryByTestId("soap-tab-chrome")).not.toBeInTheDocument();
    expect(screen.queryByTestId("plan-scroll-top")).not.toBeInTheDocument();
    expect(screen.queryByTestId("assessment-scroll-top")).not.toBeInTheDocument();
    expect(screen.queryByTestId("plan-investigations-zone")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("assessment-known-conditions-zone"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Reorder / }),
    ).not.toBeInTheDocument();
  });

  it("shows the container's grip in each placed section's header, in every tab (pad-08)", async () => {
    const moves: string[] = [];
    const reorder: PlacedSectionReorderLookup = (key) => ({
      label: key,
      index: 1,
      count: 3,
      dragHandleProps: { draggable: true },
      onMoveUp: () => moves.push(`${key} up`),
      onMoveDown: () => moves.push(`${key} down`),
    });
    renderMixedPage(createEmptyRxFormFields(), [], reorder);
    const page = screen.getByTestId("mixed-page");
    for (const key of [
      "subjective:chief_complaints",
      "assessment:diagnoses",
      "objective:vitals",
      "plan:medications",
      "plan:advice",
    ]) {
      const grip = await within(page).findByRole("button", { name: `Reorder ${key}. Use arrow keys to move.` });
      expect(grip).toHaveAttribute("draggable", "true");
      fireEvent.keyDown(grip, { key: "ArrowDown" });
    }
    expect(moves).toEqual([
      "subjective:chief_complaints down",
      "assessment:diagnoses down",
      "objective:vitals down",
      "plan:medications down",
      "plan:advice down",
    ]);
  });

  it("adds and removes a diagnosis in a placed Diagnoses section between other tabs' sections", async () => {
    renderMixedPage(createEmptyRxFormFields(), []);
    const page = screen.getByTestId("mixed-page");
    await waitFor(() => {
      expect(readPlacedOrder(page)).toContain("assessment:diagnoses");
    });

    const dxSection = page.querySelector(
      '[data-assessment-section-id="diagnoses"]',
    ) as HTMLElement;
    const capture = within(dxSection).getByTestId("diagnosis-capture-input");
    fireEvent.change(capture, { target: { value: "Viral URI" } });
    fireEvent.keyDown(capture, { key: "Enter" });

    await waitFor(() => {
      expect(readProbe().diagnoses).toEqual(["Viral URI"]);
    });

    fireEvent.click(
      within(dxSection).getByRole("button", { name: /Remove Viral URI diagnosis/i }),
    );
    await waitFor(() => {
      expect(readProbe().diagnoses).toEqual([]);
    });
  });

  it("a medicine added in placed Medications reaches the form and raises the interaction warning", async () => {
    mockCheckDrugInteractions.mockResolvedValue({
      success: true,
      data: { results: [KNOWN_PAIR] },
    });
    renderMixedPage(
      { ...createEmptyRxFormFields([ASPIRIN]), medicines: [ASPIRIN] },
      ["instance-a"],
    );
    const page = screen.getByTestId("mixed-page");
    await waitFor(() => {
      expect(readPlacedOrder(page)).toContain("plan:medications");
    });

    const medsSection = page.querySelector(
      '[data-plan-section-id="medications"]',
    ) as HTMLElement;
    const input = within(medsSection).getByLabelText(/Add medicine/i);
    fireEvent.change(input, { target: { value: "warf 5 mg od" } });
    fireEvent.keyDown(input.parentElement!, { key: "Enter" });

    await waitFor(() => {
      expect(readProbe().medicines).toEqual([
        { name: "Warfarin", drugMasterId: "drug-warfarin" },
        { name: "Aspirin", drugMasterId: "drug-aspirin" },
      ]);
    });

    await waitFor(
      () => {
        expect(mockCheckDrugInteractions).toHaveBeenCalledWith("test-token", [
          "drug-aspirin",
          "drug-warfarin",
        ]);
      },
      { timeout: 2000 },
    );
    const chips = await within(medsSection).findByTestId("interaction-chips");
    expect(
      within(chips).getByRole("button", { name: /interaction: .*Warfarin|interaction: .*Aspirin/i }),
    ).toBeInTheDocument();
  });

  it("opens a section's templates from a placed section, including Advice, which the Plan tab hides by default", async () => {
    renderMixedPage(createEmptyRxFormFields(), []);
    const page = screen.getByTestId("mixed-page");
    await waitFor(() => {
      expect(readPlacedOrder(page)).toContain("plan:advice");
    });

    const advice = page.querySelector(
      '[data-plan-section-id="advice"]',
    ) as HTMLElement;
    fireEvent.click(within(advice).getByTestId("plan-section-template-advice"));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});

describe("Custom sections placed on a mixed page (pad-10)", () => {
  const block = (id: string, title: string, body = "") => ({ id, title, body, children: [] });

  function renderCustomPage(reorder: PlacedSectionReorderLookup | null = null) {
    const fields: RxFormFields = {
      ...createEmptyRxFormFields(),
      customSubsections: [block("00000000-0000-4000-8000-0000000000a1", "Sleep", "Dummy sleep note")],
      objectiveCustomSections: [block("00000000-0000-4000-8000-0000000000b1", "Gait", "Dummy gait note")],
      assessmentCustomSections: [block("00000000-0000-4000-8000-0000000000c1", "Risk", "Dummy risk note")],
      planCustomSections: [block("00000000-0000-4000-8000-0000000000d1", "Diet chart", "Dummy diet note")],
    };
    return render(
      <Harness
        initialFields={fields}
        initialInstanceIds={[]}
        reorder={reorder}
        placed={{
          subjective: ["custom_block:00000000-0000-4000-8000-0000000000a1"],
          objective: ["custom_block:00000000-0000-4000-8000-0000000000b1"],
          assessment: ["custom_block:00000000-0000-4000-8000-0000000000c1"],
          plan: ["custom_block:00000000-0000-4000-8000-0000000000d1"],
        }}
        page={
          <div data-testid="mixed-page">
            <SectionSlot tab="plan" sectionId="custom_block:00000000-0000-4000-8000-0000000000d1" />
            <SectionSlot tab="objective" sectionId="custom_block:00000000-0000-4000-8000-0000000000b1" />
            <SectionSlot tab="subjective" sectionId="custom_block:00000000-0000-4000-8000-0000000000a1" />
            <SectionSlot tab="assessment" sectionId="custom_block:00000000-0000-4000-8000-0000000000c1" />
          </div>
        }
      />,
    );
  }

  it("shows a custom section of each kind in the page's order, with its title and text", async () => {
    renderCustomPage();
    const page = screen.getByTestId("mixed-page");
    for (const text of ["Dummy diet note", "Dummy gait note", "Dummy sleep note", "Dummy risk note"]) {
      expect(await within(page).findByDisplayValue(text)).toBeInTheDocument();
    }
    const slots = Array.from(page.querySelectorAll("[data-placement-slot]"));
    const order = ["Dummy diet note", "Dummy gait note", "Dummy sleep note", "Dummy risk note"].map(
      (text) => slots.findIndex((slot) => within(slot as HTMLElement).queryByDisplayValue(text)),
    );
    expect(order).toEqual([0, 1, 2, 3]);
  });

  it("gives each placed custom section the page's grip", async () => {
    const moves: string[] = [];
    const reorder: PlacedSectionReorderLookup = (key) => ({
      label: key,
      index: 1,
      count: 4,
      dragHandleProps: { draggable: true },
      onMoveUp: () => moves.push(`${key} up`),
      onMoveDown: () => moves.push(`${key} down`),
    });
    renderCustomPage(reorder);
    const page = screen.getByTestId("mixed-page");
    for (const key of [
      "plan:custom_block:00000000-0000-4000-8000-0000000000d1",
      "objective:custom_block:00000000-0000-4000-8000-0000000000b1",
      "subjective:custom_block:00000000-0000-4000-8000-0000000000a1",
      "assessment:custom_block:00000000-0000-4000-8000-0000000000c1",
    ]) {
      const grip = await within(page).findByRole("button", {
        name: `Reorder ${key}. Use arrow keys to move.`,
      });
      fireEvent.keyDown(grip, { key: "ArrowUp" });
    }
    expect(moves).toEqual([
      "plan:custom_block:00000000-0000-4000-8000-0000000000d1 up",
      "objective:custom_block:00000000-0000-4000-8000-0000000000b1 up",
      "subjective:custom_block:00000000-0000-4000-8000-0000000000a1 up",
      "assessment:custom_block:00000000-0000-4000-8000-0000000000c1 up",
    ]);
  });

  it("an edit on the page is the visit's, and the SOAP tab shows the same text", async () => {
    renderCustomPage();
    const page = screen.getByTestId("mixed-page");
    const edits: [string, string][] = [
      ["Dummy sleep note", "Dummy sleep edited"],
      ["Dummy gait note", "Dummy gait edited"],
      ["Dummy risk note", "Dummy risk edited"],
      ["Dummy diet note", "Dummy diet edited"],
    ];
    for (const [from, to] of edits) {
      fireEvent.change(await within(page).findByDisplayValue(from), { target: { value: to } });
    }
    await waitFor(() =>
      expect(readProbe().custom).toEqual({
        subjective: ["Dummy sleep edited"],
        objective: ["Dummy gait edited"],
        assessment: ["Dummy risk edited"],
        plan: ["Dummy diet edited"],
      }),
    );
    fireEvent.click(screen.getByTestId("show-soap-tabs"));
    const tabs = await screen.findByTestId("soap-tabs");
    for (const text of ["Dummy sleep edited", "Dummy gait edited", "Dummy risk edited"]) {
      expect(await within(tabs).findByDisplayValue(text)).toBeInTheDocument();
    }
  });
});
