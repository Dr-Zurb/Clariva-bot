/**
 * obj-13 — objective custom sections: add/edit/remove, per-doctor default
 * persistence (custom_block ids never persisted to order).
 * pad-10 — they are saved in their own column (migration 299), no longer added
 * to `examination_findings`, and come back when a saved draft is reopened.
 */

import type { ReactElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  RxFormProvider,
  buildRxPayload,
  rxFormFieldsFromPrescription,
  createEmptyRxFormFields,
  rxFormReducer,
  useRxForm,
  type ExamSystemFinding,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import { ObjectiveSection } from "@/components/cockpit/rx/sections/ObjectiveSection";
import { EXAM_DELIMITER } from "@/lib/cockpit/exam-findings";
import { createEmptyCustomSubsection } from "@/lib/cockpit/custom-subsections";
import type { Prescription } from "@/types/prescription";
import type { ObjectiveSectionId } from "@/lib/cockpit/objective-section-order";

// vit-10..12 gave VitalsGrid doctor-scoped trend/demographics queries (needs a
// QueryClient); these tests cover custom objective sections, not vitals internals.
vi.mock("@/components/cockpit/rx/inputs/VitalsGrid", () => ({
  VitalsGrid: () => <div data-testid="vitals-grid-stub" />,
}));

const mockGetDoctorSettings = vi.fn();
const mockPatchDoctorSettings = vi.fn();

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    getDoctorSettings: (...args: unknown[]) => mockGetDoctorSettings(...args),
    patchDoctorSettings: (...args: unknown[]) => mockPatchDoctorSettings(...args),
    getAppointmentById: vi.fn().mockResolvedValue({
      data: { appointment: { consultation_type: null } },
    }),
    updatePrescription: vi.fn(),
    createPrescription: vi.fn(),
  };
});

const prescriptionIdRef = { current: "rx-1" as string | null };

beforeEach(() => {
  mockGetDoctorSettings.mockReset();
  mockPatchDoctorSettings.mockReset();
  mockGetDoctorSettings.mockResolvedValue({ data: { settings: {} } });
  mockPatchDoctorSettings.mockResolvedValue({ data: { settings: {} } });
});

function DerivedExamProbe() {
  const { state } = useRxForm();
  return (
    <pre data-testid="derived-exam">{buildRxPayload(state.fields).examinationFindings ?? ""}</pre>
  );
}

function renderObjective(initialFields: RxFormFields = createEmptyRxFormFields()) {
  return render(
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
      <ObjectiveSection />
      <DerivedExamProbe />
    </RxFormProvider>,
  );
}

function renderWithProbe(ui: ReactElement, initialFields: RxFormFields) {
  return render(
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
      {ui}
    </RxFormProvider>,
  );
}

function readDerived(): string {
  return screen.getByTestId("derived-exam").textContent ?? "";
}

function renderedSectionOrder(container: HTMLElement): ObjectiveSectionId[] {
  const root = container.querySelector('[aria-label="Objective"]')!;
  return Array.from(root.querySelectorAll("[data-objective-section-id]")).map(
    (el) => el.getAttribute("data-objective-section-id") as ObjectiveSectionId,
  );
}

// ---------------------------------------------------------------------------
// OBJ-D2 derived-text mapping (pure buildRxPayload)
// ---------------------------------------------------------------------------

describe("pad-10 · Objective custom sections are saved on their own", () => {
  it("leaves a legacy exam text byte-identical", () => {
    const legacy = `Alert, no distress${EXAM_DELIMITER}Chest clear`;
    const fields = createEmptyRxFormFields();
    fields.examinationFindings = legacy;
    expect(buildRxPayload(fields).examinationFindings).toBe(legacy);
    expect(buildRxPayload(fields).objectiveCustomSections).toEqual([]);
  });

  it("empty fields with no custom sections derive null", () => {
    expect(buildRxPayload(createEmptyRxFormFields()).examinationFindings).toBeNull();
  });

  it("does not add custom content to the exam text, and sends it as its own field", () => {
    const fields = createEmptyRxFormFields();
    fields.examinationFindings = "Alert, oriented";
    fields.objectiveCustomSections = [
      { id: "a", title: "ROM", body: "Knee 0-120", children: [] },
    ];
    const payload = buildRxPayload(fields);
    expect(payload.examinationFindings).toBe("Alert, oriented");
    expect(payload.objectiveCustomSections).toEqual([
      { id: "a", title: "ROM", body: "Knee 0-120", children: [] },
    ]);
  });

  it("keeps a structured exam's text to the exam alone", () => {
    const fields = createEmptyRxFormFields();
    fields.examFindings = [
      { systemId: "general", status: "normal", findings: [], notes: null },
    ] satisfies ExamSystemFinding[];
    fields.objectiveCustomSections = [
      { id: "a", title: "MSE", body: "Mood euthymic", children: [] },
    ];
    expect(buildRxPayload(fields).examinationFindings).toBe("General: Normal");
  });

  it("drops an untitled empty section from the payload, as the other groups do", () => {
    const fields = createEmptyRxFormFields();
    fields.objectiveCustomSections = [createEmptyCustomSubsection("a")];
    expect(buildRxPayload(fields).objectiveCustomSections).toEqual([]);
  });

  it("comes back from the saved row when a draft is reopened", () => {
    const fields = rxFormFieldsFromPrescription({
      objective_custom_sections: [{ id: "a", title: "Gait", body: "Dummy gait", children: [] }],
    } as unknown as Prescription);
    expect(fields.objectiveCustomSections).toEqual([
      { id: "a", title: "Gait", body: "Dummy gait", children: [] },
    ]);
  });
});

// ---------------------------------------------------------------------------
// Add / edit / remove + ordering + default persistence (component)
// ---------------------------------------------------------------------------

describe("obj-13 · custom objective sections (component)", () => {
  it("adds a custom section from the empty add panel and renders an editable block", async () => {
    const { container } = renderObjective();

    fireEvent.click(screen.getByTestId("objective-custom-sections-add-first"));

    await waitFor(() => {
      expect(
        container.querySelector('[data-objective-section-id^="custom_block:"]'),
      ).not.toBeNull();
    });
    // New custom block lands right after test_results (ahead of the legacy blocks).
    const order = renderedSectionOrder(container);
    const customIdx = order.findIndex((id) => id.startsWith("custom_block:"));
    expect(customIdx).toBe(order.indexOf("test_results") + 1);
  });

  it("removes a custom section from form state", () => {
    const fields = createEmptyRxFormFields();
    fields.objectiveCustomSections = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        title: "P/V",
        body: "x",
        children: [],
      },
    ];
    const state = rxFormReducer(
      {
        fields,
        isDirty: false,
        isSaving: false,
        isSubmitting: false,
        lastSavedAt: null,
        submitError: null,
      },
      { type: "REMOVE_OBJECTIVE_CUSTOM_SECTION", index: 0 },
    );
    expect(state.fields.objectiveCustomSections).toEqual([]);
  });

  it("keeps typed custom content out of examination_findings (pad-10)", async () => {
    const { container } = renderObjective();
    fireEvent.click(screen.getByTestId("objective-custom-sections-add-first"));

    const titleInput = await waitFor(() => {
      const el = container.querySelector<HTMLInputElement>(
        '[data-testid^="objective-custom-section-title-"]',
      );
      expect(el).not.toBeNull();
      return el!;
    });
    const bodyInput = container.querySelector<HTMLTextAreaElement>(
      '[data-testid^="objective-custom-section-body-"]',
    )!;

    fireEvent.change(titleInput, { target: { value: "P/V" } });
    fireEvent.change(bodyInput, { target: { value: "No CMT" } });

    await waitFor(() => expect(bodyInput.value).toBe("No CMT"));
    expect(readDerived()).toBe("");
  });

  it("autosaves the per-doctor default (titles only) but never writes custom_block ids to the order", async () => {
    const { container } = renderObjective();
    fireEvent.click(screen.getByTestId("objective-custom-sections-add-first"));

    const titleInput = await waitFor(() => {
      const el = container.querySelector<HTMLInputElement>(
        '[data-testid^="objective-custom-section-title-"]',
      );
      expect(el).not.toBeNull();
      return el!;
    });
    fireEvent.change(titleInput, { target: { value: "P/V" } });

    await waitFor(() => {
      const defaultCall = mockPatchDoctorSettings.mock.calls.find(
        (c) => c[1] && "objective_custom_sections" in c[1],
      );
      expect(defaultCall).toBeDefined();
      expect(defaultCall![1].objective_custom_sections[0].title).toBe("P/V");
      // Template strips visit bodies.
      expect(defaultCall![1].objective_custom_sections[0].body).toBeNull();
    });

    // No order patch ever carries a custom_block id (§3.3 re-mint exclusion).
    const orderCalls = mockPatchDoctorSettings.mock.calls.filter(
      (c) => c[1] && "objective_section_order" in c[1],
    );
    for (const call of orderCalls) {
      for (const id of call[1].objective_section_order as string[]) {
        expect(id.startsWith("custom_block:")).toBe(false);
      }
    }
  });

  it("keeps a row saved before migration 299 as it was: its text stays in the exam", () => {
    // Rows saved before pad-10 carry their custom text inside
    // examination_findings and nothing in objective_custom_sections.
    const fields = createEmptyRxFormFields();
    fields.examinationFindings = "P/V\nNo CMT";
    expect(fields.objectiveCustomSections).toEqual([]);
    expect(buildRxPayload(fields).examinationFindings).toBe("P/V\nNo CMT");

    renderWithProbe(<DerivedExamProbe />, fields);
    expect(readDerived()).toBe("P/V\nNo CMT");
  });
});
