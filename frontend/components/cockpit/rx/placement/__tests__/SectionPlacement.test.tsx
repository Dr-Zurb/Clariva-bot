import type { ReactElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import {
  RxFormProvider,
  createEmptyRxFormFields,
  useRxForm,
} from "@/components/cockpit/rx/RxFormContext";
import { ObjectiveSection } from "@/components/cockpit/rx/sections/ObjectiveSection";
import { SubjectiveSection } from "@/components/cockpit/rx/sections/SubjectiveSection";
import {
  SectionPlacementProvider,
  SectionSlot,
} from "@/components/cockpit/rx/placement/SectionPlacement";

// VitalsGrid pulls doctor-scoped trend queries (needs a QueryClient); these
// tests cover placement, not vitals internals.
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

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    updatePrescription: vi.fn().mockResolvedValue({ data: {} }),
    createPrescription: vi.fn(),
    getAppointmentById: vi.fn().mockResolvedValue({
      data: { appointment: { consultation_type: "in_clinic" } },
    }),
    getDoctorSettings: vi.fn().mockResolvedValue({
      data: {
        settings: {
          specialty: null,
          subjective_section_order: [],
          subjective_section_collapsed: {},
          subjective_section_hidden: ["__show_all__"],
          objective_section_order: [],
          objective_section_collapsed: {},
          objective_section_hidden: ["__show_all__"],
        },
      },
    }),
    patchDoctorSettings: vi.fn(),
  };
});

const prescriptionIdRef = { current: "rx-1" as string | null };

function FormProbe() {
  const { state } = useRxForm();
  const objectiveNotes =
    state.fields.examFindings.find((f) => f.systemId === "objective_notes")?.notes ?? "";
  return (
    <output data-testid="form-probe">
      {JSON.stringify({ hopi: state.fields.hopi, objectiveNotes })}
    </output>
  );
}

function readProbe(): { hopi: string; objectiveNotes: string } {
  return JSON.parse(screen.getByTestId("form-probe").textContent ?? "{}");
}

function renderPlaced(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
    <RxFormProvider
      appointmentId="appt-1"
      patientId="pat-1"
      token="test-token"
      entryMode="structured"
      initialFields={createEmptyRxFormFields()}
      autosaveEnabled={false}
      prescriptionIdRef={prescriptionIdRef}
      onPrescriptionCreated={() => {}}
    >
      <SectionPlacementProvider>
        {ui}
        <FormProbe />
      </SectionPlacementProvider>
    </RxFormProvider>
    </QueryClientProvider>,
  );
}

function readPlacedOrder(page: HTMLElement): string[] {
  return Array.from(
    page.querySelectorAll("[data-objective-section-id], [data-subjective-section-id]"),
  ).map(
    (el) =>
      el.getAttribute("data-objective-section-id") ??
      el.getAttribute("data-subjective-section-id") ??
      "",
  );
}

describe("Section placement (pad-02)", () => {
  it("shows sections from two tabs in the order the container chooses", async () => {
    renderPlaced(
      <>
        <div data-testid="mixed-page">
          <SectionSlot tab="objective" sectionId="vitals" />
          <SectionSlot tab="subjective" sectionId="chief_complaints" />
          <SectionSlot tab="objective" sectionId="exam" />
        </div>
        <SubjectiveSection heading={null} placedSectionIds={["chief_complaints"]} />
        <ObjectiveSection heading={null} placedSectionIds={["vitals", "exam"]} />
      </>,
    );

    const page = screen.getByTestId("mixed-page");
    await waitFor(() => {
      expect(readPlacedOrder(page)).toEqual(["vitals", "chief_complaints", "exam"]);
    });

    expect(screen.getByTestId("vitals-grid-stub")).toBeInTheDocument();
    expect(screen.getByTestId("exam-system-list")).toBeInTheDocument();
    expect(screen.getByLabelText("Chief complaints")).toBeInTheDocument();
  });

  it("leaves out tab chrome, headings, reorder grips and unrequested sections", async () => {
    renderPlaced(
      <>
        <div data-testid="mixed-page">
          <SectionSlot tab="objective" sectionId="vitals" />
          <SectionSlot tab="subjective" sectionId="free_text_notes" />
        </div>
        <SubjectiveSection placedSectionIds={["free_text_notes"]} />
        <ObjectiveSection placedSectionIds={["vitals"]} />
      </>,
    );

    const page = screen.getByTestId("mixed-page");
    await waitFor(() => {
      expect(readPlacedOrder(page)).toEqual(["vitals", "free_text_notes"]);
    });

    expect(screen.queryByTestId("soap-tab-chrome")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Objective" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Subjective" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("objective-section-drag-handle")).not.toBeInTheDocument();
    expect(screen.queryByTestId("subjective-section-drag-handle")).not.toBeInTheDocument();
    expect(screen.queryByTestId("objective-section-exam")).not.toBeInTheDocument();
    expect(screen.queryByText("Family history", { exact: true })).not.toBeInTheDocument();
  });

  it("sends what is typed in placed sections to the visit form, and keeps it across fold and open", async () => {
    renderPlaced(
      <>
        <div data-testid="mixed-page">
          <SectionSlot tab="objective" sectionId="notes" />
          <SectionSlot tab="subjective" sectionId="free_text_notes" />
        </div>
        <SubjectiveSection placedSectionIds={["free_text_notes"]} />
        <ObjectiveSection placedSectionIds={["notes"]} />
      </>,
    );

    const objectiveNotes = await screen.findByTestId("objective-notes-textarea");
    fireEvent.change(objectiveNotes, { target: { value: "Dummy objective note" } });

    const toggleNotes = screen.getByRole("button", { name: "Toggle additional notes" });
    if (!document.getElementById("hopi-fallback")) fireEvent.click(toggleNotes);
    const hopi = await waitFor(() => {
      const el = document.getElementById("hopi-fallback");
      expect(el).toBeTruthy();
      return el as HTMLTextAreaElement;
    });
    fireEvent.change(hopi, { target: { value: "Dummy history note" } });

    await waitFor(() => {
      expect(readProbe()).toEqual({
        hopi: "Dummy history note",
        objectiveNotes: "Dummy objective note",
      });
    });

    // Fold and reopen the Objective notes section: the value is still there.
    const toggleObjective = screen.getByRole("button", { name: "Toggle Notes" });
    fireEvent.click(toggleObjective);
    fireEvent.click(toggleObjective);
    await waitFor(() => {
      expect(screen.getByTestId("objective-notes-textarea")).toHaveValue(
        "Dummy objective note",
      );
    });
    expect(readProbe().objectiveNotes).toBe("Dummy objective note");
  });

  it("renders nothing for a section whose slot is not on the page", async () => {
    renderPlaced(
      <>
        <div data-testid="mixed-page">
          <SectionSlot tab="objective" sectionId="vitals" />
        </div>
        <ObjectiveSection placedSectionIds={["vitals", "test_results"]} />
      </>,
    );

    await screen.findByTestId("vitals-grid-stub");
    expect(screen.queryByTestId("objective-section-test_results")).not.toBeInTheDocument();
  });

  it("without a chart, places Past surgical history but not Patient background or Allergies", async () => {
    renderPlaced(
      <>
        <div data-testid="mixed-page">
          <SectionSlot tab="subjective" sectionId="patient_background" />
          <SectionSlot tab="subjective" sectionId="allergies" />
          <SectionSlot tab="subjective" sectionId="past_surgical" />
        </div>
        <SubjectiveSection
          placedSectionIds={["patient_background", "allergies", "past_surgical"]}
        />
      </>,
    );

    const page = screen.getByTestId("mixed-page");
    await waitFor(() => {
      expect(readPlacedOrder(page)).toEqual(["past_surgical"]);
    });
    expect(screen.queryByTestId("patient-background-zone")).not.toBeInTheDocument();
    expect(screen.queryByTestId("patient-allergies-zone")).not.toBeInTheDocument();
  });

  it("with a chart, places Patient background and Allergies", async () => {
    renderPlaced(
      <>
        <div data-testid="mixed-page">
          <SectionSlot tab="subjective" sectionId="allergies" />
          <SectionSlot tab="subjective" sectionId="patient_background" />
        </div>
        <SubjectiveSection
          patientId="pat-1"
          token="test-token"
          placedSectionIds={["patient_background", "allergies"]}
        />
      </>,
    );

    const page = screen.getByTestId("mixed-page");
    await waitFor(() => {
      expect(readPlacedOrder(page)).toEqual(["allergies", "patient_background"]);
    });
  });
});
