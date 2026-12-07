/**
 * prescribe-pad · pad-04 — the Prescribe page.
 * Dummy data only. The visit form (RxWorkspace) is stubbed: Plan placement
 * through the form is covered in placement/__tests__/SectionPlacementAllTabs.
 */

import type { ReactElement } from "react";
import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/api";
import {
  RxFormProvider,
  createEmptyRxFormFields,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import { RxLockProvider } from "@/components/cockpit/rx/useRxLock";
import PrescribePane from "@/components/cockpit/rx/prescribe/PrescribePane";
import {
  resetRxHiddenSourcesForTests,
  showHiddenTarget,
  useRxHiddenTargets,
} from "@/components/cockpit/rx/command-bar/rx-hidden-set";
import type { Appointment } from "@/types/appointment";

const workspaceProps = vi.hoisted(() => ({
  last: null as null | Record<string, unknown>,
}));

vi.mock("@/components/consultation/cockpit/RxWorkspace", () => ({
  default: (props: Record<string, unknown>) => {
    workspaceProps.last = props;
    return <div data-testid="rx-workspace-stub" />;
  },
}));
vi.mock("@/components/clinical-ai/ClinicalAiRecordBar", () => ({
  ClinicalAiRecordBar: () => <div data-testid="clinical-ai-record-bar" />,
}));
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
vi.mock("@/lib/api/diagnosis-catalog", () => ({
  searchDiagnoses: vi.fn().mockResolvedValue({
    success: true,
    data: { results: [] },
    meta: { timestamp: "", requestId: "" },
  }),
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
    listPatientConditions: vi.fn().mockResolvedValue({
      success: true,
      data: { conditions: [] },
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
          assessment_section_order: [],
          assessment_section_collapsed: {},
          assessment_section_hidden: ["__show_all__"],
        },
      },
    }),
    patchDoctorSettings: vi.fn(),
  };
});

const prescriptionIdRef = { current: "rx-1" as string | null };

function dummyAppointment(patientId: string | null): Appointment {
  return {
    id: "appt-dummy-1",
    patient_id: patientId,
    consultation_type: "in_clinic",
    status: "in_progress",
  } as unknown as Appointment;
}

function renderPage(
  options: {
    patientId?: string | null;
    fields?: RxFormFields;
    noteClosed?: boolean;
  } = {},
) {
  const patientId = options.patientId === undefined ? "pat-dummy-1" : options.patientId;
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const ui: ReactElement = (
    <QueryClientProvider client={queryClient}>
      <RxLockProvider cockpitState="live" noteClosed={options.noteClosed ?? false}>
        <RxFormProvider
          appointmentId="appt-dummy-1"
          patientId={patientId}
          token="test-token"
          entryMode="structured"
          initialFields={options.fields ?? createEmptyRxFormFields()}
          autosaveEnabled={false}
          prescriptionIdRef={prescriptionIdRef}
          onPrescriptionCreated={() => {}}
        >
          <PrescribePane
            appointment={dummyAppointment(patientId)}
            token="test-token"
            state="live"
          />
        </RxFormProvider>
      </RxLockProvider>
    </QueryClientProvider>
  );
  return render(ui);
}

/** The grip in each slot, top to bottom, by the section it moves. */
function gripNames(): string[] {
  const page = screen.getByTestId("prescribe-page-sections");
  return Array.from(page.querySelectorAll<HTMLElement>("[data-prescribe-slot]"))
    .filter((slot) => slot.querySelector('[data-testid$="section-drag-handle"]'))
    .map((slot) => slot.dataset.prescribeSlot ?? "");
}

function gripFor(name: string): HTMLElement {
  const slot = document.querySelector(`[data-prescribe-slot="${name}"]`) as HTMLElement;
  return within(slot).getAllByRole("button", { name: /^Reorder / })[0];
}

function slotOrder(): string[] {
  const page = screen.getByTestId("prescribe-page-sections");
  return Array.from(page.querySelectorAll("[data-placement-slot]")).map(
    (el) => el.getAttribute("data-placement-slot") ?? "",
  );
}

const WITH_CHART = [
  "objective:vitals",
  "subjective:patient_background",
  "subjective:allergies",
  "subjective:chief_complaints",
  "objective:exam",
  "objective:test_results",
  "assessment:diagnoses",
  "plan:investigations",
  "plan:medications",
  "plan:advice",
  "plan:follow_up",
];

const NOT_PLAN = WITH_CHART.filter((name) => !name.startsWith("plan:"));

describe("PrescribePane (pad-04)", () => {
  it("lays out the eleven sections in the PP-3 order for a patient with a chart", async () => {
    renderPage();
    expect(slotOrder()).toEqual(WITH_CHART);
    expect(workspaceProps.last?.planPlacedSectionIds).toEqual([
      "investigations",
      "medications",
      "advice",
      "follow_up",
    ]);
    // Placed sections from Subjective, Objective and Assessment land in their slots.
    await waitFor(() => {
      expect(
        document.querySelector('[data-placement-slot="assessment:diagnoses"] [data-assessment-section-id="diagnoses"]'),
      ).not.toBeNull();
    });
    expect(
      document.querySelector('[data-placement-slot="objective:vitals"] [data-testid="vitals-grid-stub"]'),
    ).not.toBeNull();
    expect(
      document.querySelector('[data-placement-slot="subjective:chief_complaints"] [data-subjective-section-id="chief_complaints"]'),
    ).not.toBeNull();
  });

  it("without a chart, puts Past surgical history where Patient background and Allergies were", () => {
    renderPage({ patientId: null });
    expect(slotOrder()).toEqual([
      "objective:vitals",
      "subjective:past_surgical",
      "subjective:chief_complaints",
      "objective:exam",
      "objective:test_results",
      "assessment:diagnoses",
      "plan:investigations",
      "plan:medications",
      "plan:advice",
      "plan:follow_up",
    ]);
  });

  it("shows no tab heading, tab chrome or reorder handle, and shows the AI record bar", async () => {
    renderPage();
    await waitFor(() => {
      expect(
        document.querySelector('[data-subjective-section-id="chief_complaints"]'),
      ).not.toBeNull();
    });
    expect(screen.getByTestId("clinical-ai-record-bar")).toBeInTheDocument();
    expect(screen.queryByTestId("soap-tab-chrome")).not.toBeInTheDocument();
    for (const heading of ["Subjective", "Objective", "Assessment", "Plan"]) {
      expect(screen.queryByRole("heading", { name: heading })).not.toBeInTheDocument();
    }
    // pad-08: the page's own grip, one per section, in place of the tabs'.
    // (Plan's come through the visit form, stubbed here; see SectionPlacementAllTabs.)
    await waitFor(() => expect(gripNames()).toEqual(NOT_PLAN));
  });

  it("shows a section outside the eleven when it holds something for this visit, below the eleven", async () => {
    renderPage({
      fields: {
        ...createEmptyRxFormFields(),
        hopi: "Dummy note for testing",
        referral: "Dummy referral text",
      } as RxFormFields,
    });
    expect(slotOrder()).toEqual([
      ...WITH_CHART,
      "subjective:free_text_notes",
      "plan:referral",
    ]);
    expect(workspaceProps.last?.planPlacedSectionIds).toEqual([
      "investigations",
      "medications",
      "advice",
      "follow_up",
      "referral",
    ]);
    expect(await screen.findByDisplayValue("Dummy note for testing")).toBeInTheDocument();
  });

  it("does not show an empty section outside the eleven", () => {
    renderPage();
    expect(slotOrder()).not.toContain("subjective:free_text_notes");
    expect(slotOrder()).not.toContain("plan:referral");
    expect(slotOrder()).not.toContain("objective:notes");
  });

  it("is read-only when the visit can no longer be edited", async () => {
    renderPage({
      noteClosed: true,
      fields: { ...createEmptyRxFormFields(), hopi: "Dummy closed note" } as RxFormFields,
    });
    const notes = await screen.findByDisplayValue("Dummy closed note");
    expect(notes).toBeDisabled();
  });
});

describe("PrescribePane — moving a section (pad-08)", () => {
  const patch = vi.mocked(api.patchDoctorSettings);

  beforeEach(() => {
    patch.mockReset();
    patch.mockImplementation(async (_token, body) => ({
      success: true,
      data: { settings: body },
      meta: { timestamp: "", requestId: "" },
    }) as never);
  });

  async function settle() {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 450));
    });
  }

  it("moves a section down from the keyboard, says where it went, keeps focus, and saves only the page order", async () => {
    renderPage();
    await waitFor(() => expect(gripNames()).toEqual(NOT_PLAN));
    const grip = gripFor("objective:vitals");
    grip.focus();
    fireEvent.keyDown(grip, { key: "ArrowDown" });
    expect(slotOrder().slice(0, 2)).toEqual(["subjective:patient_background", "objective:vitals"]);
    expect(screen.getByTestId("prescribe-page-announcer")).toHaveTextContent(
      "Vitals moved to place 2 of 11.",
    );
    await waitFor(() => expect(document.activeElement).toBe(gripFor("objective:vitals")));
    await settle();
    expect(patch).toHaveBeenCalledTimes(1);
    const body = patch.mock.calls[0][1] as Record<string, unknown>;
    // PA-7: the page's keys only, never a SOAP tab's.
    expect(Object.keys(body).sort()).toEqual(["prescribe_section_hidden", "prescribe_section_order"]);
    expect((body.prescribe_section_order as string[]).slice(0, 2)).toEqual([
      "subjective:patient_background",
      "objective:vitals",
    ]);
  });

  it("drops a section from one group between sections of another", async () => {
    renderPage();
    await waitFor(() => expect(gripNames()).toEqual(NOT_PLAN));
    fireEvent.dragStart(gripFor("assessment:diagnoses"), {
      dataTransfer: { setData: vi.fn(), effectAllowed: "" },
    });
    // jsdom has no layout: every drop lands "before" the slot under the pointer.
    const target = document.querySelector('[data-prescribe-slot="objective:vitals"]')!;
    fireEvent.dragOver(target, { clientY: 0 });
    fireEvent.drop(target, { clientY: 0 });
    expect(slotOrder().slice(0, 2)).toEqual(["assessment:diagnoses", "objective:vitals"]);
    await settle();
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it("keeps the new order and says it was not saved when saving fails", async () => {
    patch.mockRejectedValueOnce(new Error("Request failed"));
    renderPage();
    await waitFor(() => expect(gripNames()).toEqual(NOT_PLAN));
    fireEvent.keyDown(gripFor("assessment:diagnoses"), { key: "ArrowUp" });
    await settle();
    expect(await screen.findByTestId("prescribe-page-order-save-failed")).toHaveTextContent(
      "not saved to your account",
    );
    expect(slotOrder().slice(5, 7)).toEqual(["assessment:diagnoses", "objective:test_results"]);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() =>
      expect(screen.queryByTestId("prescribe-page-order-save-failed")).not.toBeInTheDocument(),
    );
  });

  it("moves a section shown only for its content, and keeps it hidden for visits where it is empty", async () => {
    renderPage({
      fields: { ...createEmptyRxFormFields(), hopi: "Dummy note for testing" } as RxFormFields,
    });
    await waitFor(() => expect(gripNames()).toContain("subjective:free_text_notes"));
    fireEvent.keyDown(gripFor("subjective:free_text_notes"), { key: "ArrowUp" });
    expect(slotOrder().slice(-2)).toEqual(["subjective:free_text_notes", "plan:follow_up"]);
    // 3.3: nothing typed is lost by the move.
    expect(await screen.findByDisplayValue("Dummy note for testing")).toBeInTheDocument();
    await settle();
    const body = patch.mock.calls[0][1] as Record<string, string[]>;
    expect(body.prescribe_section_hidden).toEqual(["subjective:free_text_notes"]);
  });

  it("shows no grips when the visit can no longer be edited", async () => {
    renderPage({ noteClosed: true });
    await waitFor(() =>
      expect(
        document.querySelector('[data-placement-slot="subjective:chief_complaints"] [data-subjective-section-id]'),
      ).not.toBeNull(),
    );
    expect(gripNames()).toEqual([]);
  });
});

describe("PrescribePane — Manage sections (pad-09)", () => {
  const patch = vi.mocked(api.patchDoctorSettings);

  beforeEach(() => {
    patch.mockReset();
    patch.mockImplementation(async (_token, body) => ({
      success: true,
      data: { settings: body },
      meta: { timestamp: "", requestId: "" },
    }) as never);
  });

  async function settle() {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 450));
    });
  }

  async function openMenu() {
    fireEvent.click(await screen.findByTestId("prescribe-section-manager-trigger"));
    return screen.findByTestId("prescribe-section-manager");
  }

  function lastBody(): Record<string, string[]> {
    return patch.mock.calls[patch.mock.calls.length - 1][1] as Record<string, string[]>;
  }

  it("lists the page's sections in page order, then the rest, by title only", async () => {
    renderPage();
    const menu = await openMenu();
    const rows = Array.from(
      menu.querySelectorAll<HTMLElement>('[data-testid^="prescribe-section-manager-row-"]'),
    ).map((row) => row.dataset.testid!.replace("prescribe-section-manager-row-", ""));
    expect(rows.slice(0, 11)).toEqual(WITH_CHART);
    expect(rows.slice(11)).toEqual([
      "subjective:family_history",
      "subjective:social_history",
      "subjective:free_text_notes",
      "objective:notes",
      "assessment:known_conditions",
      "assessment:assessment_notes",
      "plan:referral",
      "plan:clinical_notes",
    ]);
    // Titles only: no SOAP group is named.
    for (const group of ["Subjective", "Objective", "Assessment", "Plan"]) {
      expect(within(menu).queryByText(group)).not.toBeInTheDocument();
    }
  });

  it("hides a section, brings in two from other groups at the bottom, and saves only the page's lists", async () => {
    renderPage();
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole("button", { name: "Hide Advice & education" }));
    expect(slotOrder()).not.toContain("plan:advice");
    fireEvent.click(within(menu).getByRole("button", { name: "Show Family history" }));
    fireEvent.click(within(menu).getByRole("button", { name: "Show Referral" }));
    expect(slotOrder().slice(-2)).toEqual(["subjective:family_history", "plan:referral"]);
    await settle();
    const body = lastBody();
    expect(Object.keys(body).sort()).toEqual(["prescribe_section_hidden", "prescribe_section_order"]);
    expect(body.prescribe_section_hidden).toEqual(["plan:advice"]);
    expect(body.prescribe_section_order.slice(-2)).toEqual([
      "subjective:family_history",
      "plan:referral",
    ]);
  });

  it("keeps a section with something written on the page when it is hidden, and says why", async () => {
    renderPage({
      fields: { ...createEmptyRxFormFields(), hopi: "Dummy note for testing" } as RxFormFields,
    });
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole("button", { name: "Hide Additional Notes" }));
    expect(slotOrder()).toContain("subjective:free_text_notes");
    expect(
      within(screen.getByTestId("prescribe-section-manager-row-subjective:free_text_notes")).getByText(
        /Stays on this visit's page because it has something written/,
      ),
    ).toBeInTheDocument();
    expect(await screen.findByDisplayValue("Dummy note for testing")).toBeInTheDocument();
  });

  it("resets to the default page only after a confirm", async () => {
    renderPage();
    let menu = await openMenu();
    fireEvent.click(within(menu).getByRole("button", { name: "Hide Vitals" }));
    fireEvent.click(within(menu).getByRole("button", { name: "Show Family history" }));
    fireEvent.click(within(menu).getByTestId("prescribe-section-manager-reset"));
    expect(slotOrder()).not.toContain("objective:vitals");
    menu = screen.getByTestId("prescribe-section-manager");
    fireEvent.click(within(menu).getByTestId("prescribe-section-manager-reset-confirm-button"));
    expect(slotOrder()).toEqual(WITH_CHART);
    await settle();
    expect(lastBody()).toEqual({ prescribe_section_order: [], prescribe_section_hidden: [] });
  });

  it("without a chart lists Past surgical history and not Patient background or Allergies", async () => {
    renderPage({ patientId: null });
    const menu = await openMenu();
    expect(within(menu).getByText("Past surgical history")).toBeInTheDocument();
    expect(within(menu).queryByText("Patient background")).not.toBeInTheDocument();
    expect(within(menu).queryByText("Allergies")).not.toBeInTheDocument();
  });

  it("says so when every section is hidden, and points at the menu", async () => {
    renderPage();
    const menu = await openMenu();
    for (const row of Array.from(
      menu.querySelectorAll<HTMLButtonElement>('button[aria-label^="Hide "]'),
    )) {
      fireEvent.click(row);
    }
    expect(slotOrder()).toEqual([]);
    expect(screen.getByTestId("prescribe-page-all-hidden")).toHaveTextContent("Every section is hidden.");
  });

  it("is not offered when the visit can no longer be edited", async () => {
    renderPage({ noteClosed: true });
    await waitFor(() =>
      expect(
        document.querySelector('[data-placement-slot="subjective:chief_complaints"] [data-subjective-section-id]'),
      ).not.toBeNull(),
    );
    expect(screen.queryByTestId("prescribe-section-manager-trigger")).not.toBeInTheDocument();
  });
});

describe("PrescribePane — custom sections (pad-10)", () => {
  const patch = vi.mocked(api.patchDoctorSettings);
  const S = "00000000-0000-4000-8000-0000000000a1";
  const O = "00000000-0000-4000-8000-0000000000b1";
  const A = "00000000-0000-4000-8000-0000000000c1";
  const P = "00000000-0000-4000-8000-0000000000d1";
  const block = (id: string, title: string, body = "") => ({ id, title, body, children: [] });

  beforeEach(() => {
    patch.mockReset();
    patch.mockImplementation(async (_token, body) => ({
      success: true,
      data: { settings: body },
      meta: { timestamp: "", requestId: "" },
    }) as never);
  });

  function customFields(over: Partial<RxFormFields> = {}): RxFormFields {
    return {
      ...createEmptyRxFormFields(),
      customSubsections: [block(S, "Notes")],
      objectiveCustomSections: [block(O, "Gait")],
      assessmentCustomSections: [block(A, "Risk")],
      planCustomSections: [block(P, "notes")],
      ...over,
    } as RxFormFields;
  }

  async function openMenu() {
    fireEvent.click(await screen.findByTestId("prescribe-section-manager-trigger"));
    return screen.findByTestId("prescribe-section-manager");
  }

  it("lists every custom section of each kind in Manage sections, marked Custom, off the page", async () => {
    renderPage({ fields: customFields() });
    const menu = await openMenu();
    for (const name of [
      `subjective:custom_block:${S}`,
      `objective:custom_block:${O}`,
      `assessment:custom_block:${A}`,
      `plan:custom_block:${P}`,
    ]) {
      expect(within(menu).getByTestId(`prescribe-section-manager-row-${name}`)).toBeInTheDocument();
      expect(slotOrder()).not.toContain(name);
    }
    expect(within(menu).getByText("Gait").parentElement).toHaveTextContent("GaitCustom");
  });

  it("tells two custom sections of different kinds with the same title apart (3.4)", async () => {
    renderPage({ fields: customFields() });
    const menu = await openMenu();
    expect(within(menu).getByRole("button", { name: "Show Notes (Subjective)" })).toBeInTheDocument();
    expect(within(menu).getByRole("button", { name: "Show notes (Plan)" })).toBeInTheDocument();
    expect(within(menu).getByText("Custom · Subjective")).toBeInTheDocument();
    expect(within(menu).getByRole("button", { name: "Show Gait" })).toBeInTheDocument();
  });

  it("brings one onto the page at the bottom, where it can be edited, moved and hidden", async () => {
    renderPage({ fields: customFields() });
    const name = `objective:custom_block:${O}`;
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole("button", { name: "Show Gait" }));
    expect(slotOrder().at(-1)).toBe(name);
    const slot = document.querySelector(`[data-prescribe-slot="${name}"]`) as HTMLElement;
    const body = await within(slot).findByTestId(`objective-custom-section-body-${O}`);
    fireEvent.change(body, { target: { value: "Dummy gait note" } });
    expect(await within(slot).findByDisplayValue("Dummy gait note")).toBeInTheDocument();

    fireEvent.keyDown(gripFor(name), { key: "ArrowUp" });
    expect(slotOrder().at(-2)).toBe(name);

    // Written in, it stays on this visit's page when hidden (PA-3).
    const reopened = screen.queryByTestId("prescribe-section-manager") ?? (await openMenu());
    fireEvent.click(within(reopened).getByRole("button", { name: "Hide Gait" }));
    expect(slotOrder()).toContain(name);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 450));
    });
    const last = patch.mock.calls[patch.mock.calls.length - 1][1] as Record<string, string[]>;
    expect(last.prescribe_section_order).toContain(name);
    expect(last.prescribe_section_hidden).toEqual([name]);
  });

  it("shows a custom section that holds something for this visit, below the rest (PA-3)", async () => {
    renderPage({
      fields: customFields({ assessmentCustomSections: [block(A, "Risk", "Dummy risk note")] }),
    });
    await waitFor(() => expect(slotOrder().at(-1)).toBe(`assessment:custom_block:${A}`));
    expect(await screen.findByDisplayValue("Dummy risk note")).toBeInTheDocument();
  });
});

describe("PrescribePane — a new custom section from the page (pad-10 §4)", () => {
  const patch = vi.mocked(api.patchDoctorSettings);

  beforeEach(() => {
    window.localStorage.removeItem("axolem.prescribe.newCustomSectionGroup");
    patch.mockReset();
    patch.mockImplementation(async (_token, body) => ({
      success: true,
      data: { settings: body },
      meta: { timestamp: "", requestId: "" },
    }) as never);
  });

  async function openPicker() {
    fireEvent.click(await screen.findByTestId("prescribe-new-custom-section-trigger"));
    return screen.findByTestId("prescribe-new-custom-section");
  }

  it("offers the four groups by full SOAP name with the meaning in brackets, Plan first time", async () => {
    renderPage();
    const picker = await openPicker();
    const radios = within(picker).getAllByRole("radio");
    expect(radios.map((r) => r.closest("label")?.textContent)).toEqual([
      "Subjective (History)",
      "Objective (Examination)",
      "Assessment (Diagnosis)",
      "Plan (Treatment)",
    ]);
    expect(within(picker).getByRole("radio", { name: "Plan (Treatment)" })).toBeChecked();
  });

  it("creates one in the chosen group, at the bottom of the page, with the cursor in its title", async () => {
    renderPage();
    const picker = await openPicker();
    fireEvent.click(within(picker).getByRole("radio", { name: "Objective (Examination)" }));
    fireEvent.click(within(picker).getByTestId("prescribe-new-custom-section-create"));

    await waitFor(() => expect(slotOrder().at(-1)).toMatch(/^objective:custom_block:/));
    const name = slotOrder().at(-1)!;
    const slot = document.querySelector(`[data-prescribe-slot="${name}"]`) as HTMLElement;
    await waitFor(() =>
      expect(document.activeElement).toBe(
        slot.querySelector('[data-testid^="objective-custom-section-title-"]'),
      ),
    );
    expect(screen.getByTestId("prescribe-page-announcer")).toHaveTextContent(
      "New Objective (Examination) section added at the bottom of the page.",
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 450));
    });
    const last = patch.mock.calls[patch.mock.calls.length - 1][1] as Record<string, string[]>;
    expect(last.prescribe_section_order.at(-1)).toBe(name);
  });

  it("puts the cursor in the title of a Subjective or Assessment section too", async () => {
    for (const [group, tab] of [
      ["Subjective (History)", "subjective"],
      ["Assessment (Diagnosis)", "assessment"],
    ] as const) {
      const { unmount } = renderPage();
      const picker = await openPicker();
      fireEvent.click(within(picker).getByRole("radio", { name: group }));
      fireEvent.click(within(picker).getByTestId("prescribe-new-custom-section-create"));
      await waitFor(() => expect(slotOrder().at(-1)).toMatch(new RegExp(`^${tab}:custom_block:`)));
      const slot = document.querySelector(
        `[data-prescribe-slot="${slotOrder().at(-1)}"]`,
      ) as HTMLElement;
      await waitFor(() =>
        expect(document.activeElement).toBe(slot.querySelector('input[aria-label="Section title"]')),
      );
      unmount();
    }
  });

  it("opens on the doctor's last choice next time", async () => {
    renderPage();
    let picker = await openPicker();
    fireEvent.click(within(picker).getByRole("radio", { name: "Assessment (Diagnosis)" }));
    fireEvent.click(within(picker).getByTestId("prescribe-new-custom-section-create"));
    await waitFor(() => expect(slotOrder().at(-1)).toMatch(/^assessment:custom_block:/));
    picker = await openPicker();
    expect(within(picker).getByRole("radio", { name: "Assessment (Diagnosis)" })).toBeChecked();
  });

  it("removes one made on the page, as its SOAP tab does", async () => {
    renderPage();
    const picker = await openPicker();
    fireEvent.click(within(picker).getByRole("radio", { name: "Objective (Examination)" }));
    fireEvent.click(within(picker).getByTestId("prescribe-new-custom-section-create"));
    await waitFor(() => expect(slotOrder().at(-1)).toMatch(/^objective:custom_block:/));
    const name = slotOrder().at(-1)!;
    const slot = document.querySelector(`[data-prescribe-slot="${name}"]`) as HTMLElement;
    fireEvent.click(await within(slot).findByRole("button", { name: /^Remove / }));
    await waitFor(() => expect(slotOrder()).not.toContain(name));
  });

  it("is not offered when the visit can no longer be edited", async () => {
    renderPage({ noteClosed: true });
    await waitFor(() =>
      expect(
        document.querySelector('[data-placement-slot="subjective:chief_complaints"] [data-subjective-section-id]'),
      ).not.toBeNull(),
    );
    expect(screen.queryByTestId("prescribe-new-custom-section-trigger")).not.toBeInTheDocument();
  });
});


describe("PrescribePane — the `/` bar and jumps (pad-12)", () => {
  const patch = vi.mocked(api.patchDoctorSettings);

  beforeEach(() => {
    resetRxHiddenSourcesForTests();
    patch.mockReset();
    patch.mockImplementation(async (_token, body) => ({
      success: true,
      data: { settings: body },
      meta: { timestamp: "", requestId: "" },
    }) as never);
  });

  function hiddenNow() {
    const { result, unmount } = renderHook(() => useRxHiddenTargets());
    const list = result.current;
    unmount();
    return list;
  }

  it("offers each built-in section that is off the page, by its title, under its own group", async () => {
    renderPage();
    await waitFor(() =>
      expect(hiddenNow().some((t) => t.section === "family_history")).toBe(true),
    );
    const family = hiddenNow().find((t) => t.section === "family_history");
    expect(family).toEqual({
      kind: "section",
      pane: "subjective",
      section: "family_history",
      label: "Family history",
    });
    // Sections already on the page are not offered.
    expect(hiddenNow().some((t) => t.section === "chief_complaints")).toBe(false);
  });

  it("shows a section through the page's own lists only, at the bottom", async () => {
    renderPage();
    await waitFor(() =>
      expect(hiddenNow().some((t) => t.section === "family_history")).toBe(true),
    );
    let shown = false;
    act(() => {
      shown = showHiddenTarget({
        kind: "section",
        pane: "subjective",
        section: "family_history",
        label: "Family history",
      });
    });
    expect(shown).toBe(true);
    expect(slotOrder().at(-1)).toBe("subjective:family_history");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 450));
    });
    const body = patch.mock.calls[patch.mock.calls.length - 1][1] as Record<string, string[]>;
    expect(Object.keys(body).sort()).toEqual(["prescribe_section_hidden", "prescribe_section_order"]);
    expect(body.prescribe_section_order.at(-1)).toBe("subjective:family_history");
  });

  it("does not answer for a section it cannot show, or for a vital", async () => {
    renderPage({ patientId: null });
    await waitFor(() => expect(hiddenNow().length).toBeGreaterThan(0));
    let shown = true;
    act(() => {
      // No chart: Patient background cannot be on this visit's page.
      shown = showHiddenTarget({
        kind: "section",
        pane: "subjective",
        section: "patient_background",
        label: "Patient background",
      });
    });
    expect(shown).toBe(false);
    expect(
      showHiddenTarget({ kind: "vital", pane: "objective", section: "vitals", field: "vitalsSpo2", label: "SpO2" }),
    ).toBe(false);
    expect(patch).not.toHaveBeenCalled();
  });

  it("offers nothing when the visit can no longer be edited", async () => {
    renderPage({ noteClosed: true });
    await waitFor(() =>
      expect(
        document.querySelector('[data-placement-slot="subjective:chief_complaints"] [data-subjective-section-id]'),
      ).not.toBeNull(),
    );
    expect(hiddenNow()).toEqual([]);
  });

  it("stops offering when the page closes", async () => {
    const view = renderPage();
    await waitFor(() => expect(hiddenNow().length).toBeGreaterThan(0));
    view.unmount();
    expect(hiddenNow()).toEqual([]);
  });
});

describe("PrescribePane — phones and the keyboard (pad-13)", () => {
  const patch = vi.mocked(api.patchDoctorSettings);

  beforeEach(() => {
    patch.mockReset();
    patch.mockImplementation(async (_token, body) => ({
      success: true,
      data: { settings: body },
      meta: { timestamp: "", requestId: "" },
    }) as never);
  });

  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /** Slots in the order the Tab key reaches them, each listed once. */
  function tabOrderBySlot(): string[] {
    const page = screen.getByTestId("prescribe-page-sections");
    const seen: string[] = [];
    for (const el of Array.from(page.querySelectorAll<HTMLElement>(FOCUSABLE))) {
      if (el.closest("[inert]")) continue;
      const slot = el.closest<HTMLElement>("[data-placement-slot]")?.dataset.placementSlot;
      if (!slot) continue;
      if (seen[seen.length - 1] !== slot) seen.push(slot);
    }
    return seen;
  }

  async function sectionsDrawn() {
    await waitFor(() =>
      expect(
        document.querySelector('[data-placement-slot="assessment:diagnoses"] [data-assessment-section-id="diagnoses"]'),
      ).not.toBeNull(),
    );
  }

  it("names each section for a screen reader by its title, and every control has a name", async () => {
    renderPage();
    await sectionsDrawn();
    const page = screen.getByTestId("prescribe-page-sections");
    const named = Array.from(page.querySelectorAll<HTMLElement>("[data-prescribe-slot]")).map(
      (slot) => [slot.dataset.prescribeSlot, slot.getAttribute("role"), slot.getAttribute("aria-label")],
    );
    expect(named).toContainEqual(["objective:vitals", "group", "Vitals"]);
    expect(named).toContainEqual(["assessment:diagnoses", "group", "Diagnoses"]);
    expect(named).toContainEqual(["plan:follow_up", "group", "Follow-up"]);
    for (const [, role, label] of named) {
      expect(role).toBe("group");
      expect(label).toBeTruthy();
    }
    expect(within(page).getByRole("group", { name: "Chief complaints" })).toBeInTheDocument();

    const controls = Array.from(
      page.querySelectorAll<HTMLElement>("button, input, select, textarea, [role='combobox']"),
    ).filter((el) => !el.closest("[inert]"));
    expect(controls.length).toBeGreaterThan(0);
    const unnamed = controls.filter((el) => {
      const labels = (el as HTMLInputElement).labels;
      return !(
        el.getAttribute("aria-label") ||
        el.getAttribute("aria-labelledby") ||
        (labels && labels.length > 0) ||
        el.textContent?.trim() ||
        el.getAttribute("title") ||
        el.getAttribute("placeholder")
      );
    });
    expect(unnamed.map((el) => el.outerHTML.slice(0, 80))).toEqual([]);
    // Nothing jumps the Tab order.
    expect(page.querySelectorAll('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])')).toHaveLength(0);
  });

  it("moves the Tab key through sections from different tabs in page order (PF-5)", async () => {
    renderPage();
    await sectionsDrawn();
    // The page mixes Objective, Subjective and Assessment sections; Tab follows the page.
    expect(tabOrderBySlot()).toEqual(slotOrder().filter((name) => tabOrderBySlot().includes(name)));
    expect(tabOrderBySlot().slice(0, 4)).toEqual([
      "objective:vitals",
      "subjective:patient_background",
      "subjective:allergies",
      "subjective:chief_complaints",
    ]);

    // After a move the Tab order follows the new place.
    const grip = gripFor("objective:vitals");
    grip.focus();
    fireEvent.keyDown(grip, { key: "ArrowDown" });
    fireEvent.keyDown(gripFor("objective:vitals"), { key: "ArrowDown" });
    expect(tabOrderBySlot().slice(0, 3)).toEqual([
      "subjective:patient_background",
      "subjective:allergies",
      "objective:vitals",
    ]);
  });

  it("keeps Manage sections open and focus on the arrow after a move, so a section can be moved again", async () => {
    renderPage();
    fireEvent.click(await screen.findByTestId("prescribe-section-manager-trigger"));
    const menu = await screen.findByTestId("prescribe-section-manager");
    const down = within(menu).getByRole("button", { name: "Move Vitals down" });
    down.focus();
    fireEvent.click(down);
    expect(slotOrder().slice(0, 2)).toEqual(["subjective:patient_background", "objective:vitals"]);
    expect(screen.getByTestId("prescribe-section-manager")).toBeInTheDocument();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(screen.getByTestId("prescribe-section-manager")).getByRole("button", {
          name: "Move Vitals down",
        }),
      ),
    );
    // A second tap moves it one more place.
    fireEvent.click(
      within(screen.getByTestId("prescribe-section-manager")).getByRole("button", {
        name: "Move Vitals down",
      }),
    );
    expect(slotOrder().slice(0, 3)).toEqual([
      "subjective:patient_background",
      "subjective:allergies",
      "objective:vitals",
    ]);
  });
});
