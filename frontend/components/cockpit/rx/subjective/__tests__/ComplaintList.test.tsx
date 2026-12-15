import type { ReactElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RxFormProvider,
  createEmptyComplaint,
  createEmptyRxFormFields,
  type Complaint,
} from "@/components/cockpit/rx/RxFormContext";
import { ComplaintList } from "@/components/cockpit/rx/subjective/ComplaintList";
import { SubjectiveSection } from "@/components/cockpit/rx/sections/SubjectiveSection";
import {
  DEPTH_TONE_RAIL_BY_FAMILY,
  SoapTabFamilyProvider,
} from "@/components/cockpit/rx/sections/section-chrome";
import { searchComplaints } from "@/lib/api/complaint-master";
import * as complaintCardScroll from "@/lib/cockpit/complaint-card-scroll";

const mockUpdatePrescription = vi.fn().mockResolvedValue({ data: {} });

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    updatePrescription: (...args: unknown[]) => mockUpdatePrescription(...args),
    createPrescription: vi.fn(),
  };
});

vi.mock("@/lib/api/complaint-master", () => ({
  searchComplaints: vi.fn(),
}));

const mockClearComplaintCombo = vi.fn();
const mockUseDoctorComplaintCombos = vi.fn(() => ({
  combos: [] as unknown[],
  isLoading: false,
  clearCombo: mockClearComplaintCombo,
}));

vi.mock("@/hooks/useDoctorComplaintCombos", () => ({
  useDoctorComplaintCombos: (...args: unknown[]) =>
    mockUseDoctorComplaintCombos(...args),
}));

const prescriptionIdRef = { current: "rx-1" as string | null };

function renderWithRxForm(
  ui: ReactElement,
  options: { autosaveEnabled?: boolean; initialComplaints?: Complaint[] } = {},
) {
  const fields = createEmptyRxFormFields();
  if (options.initialComplaints) {
    fields.complaints = options.initialComplaints;
  }

  return render(
    <RxFormProvider
      appointmentId="appt-1"
      patientId="pat-1"
      token="test-token"
      entryMode="structured"
      initialFields={fields}
      autosaveEnabled={options.autosaveEnabled ?? false}
      prescriptionIdRef={prescriptionIdRef}
      onPrescriptionCreated={() => {}}
    >
      {ui}
    </RxFormProvider>,
  );
}

function getCaptureInput() {
  return screen.getByRole("combobox", { name: /Add chief complaint/i });
}

function getChiefComplaintsSection() {
  return screen.getByLabelText("Chief complaints");
}

const SEARCH_CATALOG = [
  {
    id: "c-headache",
    name: "Headache",
    synonyms: [],
    category: "pain",
    created_at: "",
    updated_at: "",
  },
  {
    id: "c-heartburn",
    name: "Heartburn",
    synonyms: [],
    category: "default",
    created_at: "",
    updated_at: "",
  },
  {
    id: "c-body",
    name: "Body ache",
    synonyms: [],
    category: "pain",
    created_at: "",
    updated_at: "",
  },
  {
    id: "c-fever",
    name: "Fever",
    synonyms: [],
    category: "fever",
    created_at: "",
    updated_at: "",
  },
  {
    id: "c-chest",
    name: "Chest pain",
    synonyms: [],
    category: "pain",
    created_at: "",
    updated_at: "",
  },
  {
    id: "c-leg",
    name: "Leg pain",
    synonyms: [],
    category: "pain",
    created_at: "",
    updated_at: "",
  },
] as const;

function mockDefaultComplaintSearch() {
  vi.mocked(searchComplaints).mockImplementation(async (_token, query) => {
    const q = query.trim().toLowerCase();
    const exact = SEARCH_CATALOG.find((c) => c.name.toLowerCase() === q);
    const results = exact
      ? [exact]
      : SEARCH_CATALOG.filter((c) => c.name.toLowerCase().startsWith(q));
    return {
      success: true,
      data: { results: [...results] },
      meta: { timestamp: "", requestId: "" },
    };
  });
}

async function enterCaptureComplaint(name: string) {
  const capture = getCaptureInput();
  fireEvent.change(capture, { target: { value: name } });
  fireEvent.keyDown(capture, { key: "Enter" });
  await waitFor(() => {
    expect(screen.getByText(name)).toBeInTheDocument();
  });
  return capture;
}

describe("ComplaintList", () => {
  beforeEach(() => {
    sessionStorage.clear();
    mockUpdatePrescription.mockClear();
    mockClearComplaintCombo.mockClear();
    mockUseDoctorComplaintCombos.mockReturnValue({
      combos: [],
      isLoading: false,
      clearCombo: mockClearComplaintCombo,
    });
    prescriptionIdRef.current = "rx-1";
    mockDefaultComplaintSearch();
  });

  it("shows empty-state hint pointing at the capture bar", () => {
    renderWithRxForm(<ComplaintList />);
    expect(
      screen.getByText(/Type a complaint above and press Enter/i),
    ).toBeInTheDocument();
    expect(getChiefComplaintsSection()).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /\+ Add complaint/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Describe this visit")).not.toBeInTheDocument();
  });

  it("adds a collapsed complaint via Enter on the capture bar", async () => {
    renderWithRxForm(<ComplaintList />);
    const capture = await enterCaptureComplaint("Headache");

    expect(
      screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Complaint name")).not.toBeInTheDocument();
    expect(capture).toHaveValue("");
  });

  it("adds multiple complaints in sequence with focus retained on the bar", async () => {
    renderWithRxForm(<ComplaintList />);
    let capture = getCaptureInput();

    const names = ["Headache", "Heartburn", "Body ache", "Lethargy"];
    for (const name of names) {
      capture = await enterCaptureComplaint(name);
    }

    expect(screen.getByText("Headache")).toBeInTheDocument();
    expect(screen.getByText("Heartburn")).toBeInTheDocument();
    expect(screen.getByText("Body ache")).toBeInTheDocument();
    expect(screen.getByText("Lethargy")).toBeInTheDocument();
    expect(document.activeElement).toBe(capture);
    expect(capture).toHaveValue("");
  });

  it("commits the most-frequent complaint habit as a packed card", async () => {
    mockUseDoctorComplaintCombos.mockReturnValue({
      combos: [
        {
          complaintName: "Headache",
          nameKey: "headache",
          category: "pain",
          severityBand: "moderate",
          laterality: null,
          character: null,
          associatedNames: ["photophobia", "nausea"],
          useCount: 12,
          lastUsedAt: "2026-09-01T00:00:00Z",
        },
      ],
      isLoading: false,
      clearCombo: mockClearComplaintCombo,
    });

    renderWithRxForm(<ComplaintList />);
    const capture = getCaptureInput();
    fireEvent.change(capture, { target: { value: "he" } });

    await waitFor(() => {
      expect(screen.getByTestId("complaint-combo-option")).toBeInTheDocument();
    });
    expect(screen.getByTestId("complaint-combo-most-frequent")).toHaveTextContent(
      "Most frequent",
    );

    fireEvent.keyDown(capture, { key: "ArrowDown" });
    fireEvent.keyDown(capture, { key: "Enter" });

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: /Complaint 1: Headache.*Photophobia/i,
        }),
      ).toBeInTheDocument();
    });
    expect(screen.getByTestId("complaint-card-detail-summary")).toHaveTextContent(
      /Moderate/i,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Complaint 1: Headache/i }),
    );
    expect(
      screen.getAllByLabelText("Duration").every((el) => {
        return el instanceof HTMLInputElement && el.value === "";
      }),
    ).toBe(true);
    expect(
      screen.getByRole("button", {
        name: /Associated symptom 1 of Headache: Photophobia/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Associated symptom 2 of Headache: Nausea/i,
      }),
    ).toBeInTheDocument();
  });

  it("adds a suggestion with its type once it is picked", async () => {
    vi.mocked(searchComplaints).mockResolvedValue({
      success: true,
      data: {
        results: [
          {
            id: "c-fever",
            name: "Fever",
            synonyms: [],
            category: "fever",
            created_at: "",
            updated_at: "",
          },
        ],
      },
      meta: { timestamp: "", requestId: "" },
    });

    renderWithRxForm(<ComplaintList />);
    const capture = getCaptureInput();
    fireEvent.change(capture, { target: { value: "fe" } });
    fireEvent.focus(capture);

    await waitFor(() => {
      expect(screen.getByRole("option")).toBeInTheDocument();
    });

    fireEvent.keyDown(capture, { key: "ArrowDown" });
    fireEvent.keyDown(capture, { key: "Enter" });

    expect(
      screen.getByRole("button", { name: /Complaint 1: Fever — tap to edit/i }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Complaint 1: Fever — tap to edit/i }),
    );
    expect(screen.getByLabelText("Pattern")).toBeInTheDocument();
  });

  it("keeps the typed words as the title and moves only the days", async () => {
    vi.mocked(searchComplaints).mockResolvedValue({
      success: true,
      data: {
        results: [
          {
            id: "c-shoulder",
            name: "Shoulder pain",
            synonyms: [],
            category: "pain",
            created_at: "",
            updated_at: "",
          },
        ],
      },
      meta: { timestamp: "", requestId: "" },
    });

    renderWithRxForm(<ComplaintList />);
    const capture = getCaptureInput();
    fireEvent.change(capture, {
      target: { value: "severe pain in shoulder for 3 days" },
    });
    fireEvent.keyDown(capture, { key: "Enter" });

    const card = await screen.findByRole("button", {
      name: /Complaint 1: Severe pain in shoulder — tap to edit/i,
    });
    expect(screen.getByLabelText("Duration")).toHaveValue("3 Days");

    // "Severe" is filled in the details, and not repeated next to the title.
    expect(screen.queryByTestId("complaint-card-detail-summary")).not.toBeInTheDocument();
    fireEvent.click(card);
    expect(screen.getByRole("button", { name: "Severe" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByLabelText("Details for")).toHaveDisplayValue("Shoulder pain");
  });

  it("adds one card per complaint, in the order typed", async () => {
    renderWithRxForm(<ComplaintList />);
    const capture = getCaptureInput();
    fireEvent.change(capture, { target: { value: "fever, cough, cold 3 days" } });
    fireEvent.keyDown(capture, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getAllByLabelText(/Drag complaint/i)).toHaveLength(3);
    });
    expect(
      screen
        .getAllByRole("button", { name: /tap to edit/i })
        .map((card) => card.getAttribute("aria-label")),
    ).toEqual([
      "Complaint 1: Fever — tap to edit",
      "Complaint 2: Cough — tap to edit",
      "Complaint 3: Cold — tap to edit",
    ]);
    screen
      .getAllByLabelText("Duration")
      .forEach((box) => expect(box).toHaveValue("3 Days"));
  });

  it.each([1, 2, 3])("draws every card once when one is added to %i saved", async (count) => {
    const names = ["Fever", "Cough", "Headache"].slice(0, count);
    const initialComplaints = names.map((name, i) => ({
      ...createEmptyComplaint(`aaaa000${i}-0000-4000-8000-000000000000`),
      name,
    }));
    renderWithRxForm(<ComplaintList />, { initialComplaints });

    const capture = getCaptureInput();
    fireEvent.change(capture, { target: { value: "vomiting" } });
    fireEvent.keyDown(capture, { key: "Enter" });

    expect(
      screen
        .getAllByRole("button", { name: /tap to edit/i })
        .map((card) => card.getAttribute("aria-label")),
    ).toEqual(
      ["Vomiting", ...names].map((name, i) => `Complaint ${i + 1}: ${name} — tap to edit`),
    );
  });

  it("fills the days of a complaint that is already there, and says so", async () => {
    const initial = [
      { ...createEmptyComplaint("aaaa0001-0000-4000-8000-000000000001"), name: "Fever" },
      {
        ...createEmptyComplaint("aaaa0002-0000-4000-8000-000000000002"),
        name: "Cough",
        duration: "2 days",
      },
    ];
    renderWithRxForm(<ComplaintList />, { initialComplaints: initial });

    const capture = getCaptureInput();
    fireEvent.change(capture, { target: { value: "bukhar, cough, vomiting 5 days" } });
    fireEvent.keyDown(capture, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getAllByLabelText(/Drag complaint/i)).toHaveLength(3);
    });
    expect(
      screen.getByText(
        "Already added: Fever. Duration filled in: 5 days. Already added: Cough. Its duration stays 2 days, not 5 days.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByLabelText("Duration").map((box) => (box as HTMLInputElement).value),
    ).toEqual(["5 Days", "5 Days", "2 Days"]);
  });

  it("shows an auto-filled indicator listing the parsed fields on a freshly captured card", async () => {
    renderWithRxForm(<ComplaintList />);
    const capture = getCaptureInput();
    fireEvent.change(capture, { target: { value: "severe headache for 3 days" } });
    fireEvent.keyDown(capture, { key: "Enter" });

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Complaint 1: Severe headache — tap to edit/i }),
      ).toBeInTheDocument();
    });

    // Compact marker (no full-width strip); its accessible name lists the fields.
    const marker = screen.getByRole("button", { name: /Auto-filled from your text/i });
    expect(marker).toHaveAccessibleName(/Severity/i);
    expect(marker).toHaveAccessibleName(/Duration/i);
  });

  it("does not show an auto-filled indicator for hydrated (saved) cards", () => {
    const initial = [
      {
        ...createEmptyComplaint("aaaa0001-0000-4000-8000-000000000001"),
        name: "Headache",
        duration: "3 Days",
        severity: "severe" as const,
      },
    ];
    renderWithRxForm(<ComplaintList />, { initialComplaints: initial });

    expect(
      screen.queryByRole("button", { name: /Auto-filled from your text/i }),
    ).not.toBeInTheDocument();
  });

  it("moves days typed into a card's name to Duration when the name is finished", async () => {
    const initial = [
      { ...createEmptyComplaint("aaaa0001-0000-4000-8000-000000000001"), name: "Headache" },
    ];
    renderWithRxForm(<ComplaintList />, { initialComplaints: initial });

    fireEvent.click(
      screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
    );
    const nameInput = screen.getByLabelText("Complaint name");
    fireEvent.change(nameInput, { target: { value: "Headache for 3 days" } });
    fireEvent.keyDown(nameInput, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByLabelText("Duration")).toHaveValue("3 Days");
    });
    expect(nameInput).toHaveValue("Headache");
  });

  it("never overwrites a duration the doctor already set, and points out the difference", async () => {
    const initial = [
      {
        ...createEmptyComplaint("aaaa0001-0000-4000-8000-000000000001"),
        name: "Headache",
        duration: "2 Days",
      },
    ];
    renderWithRxForm(<ComplaintList />, { initialComplaints: initial });

    fireEvent.click(
      screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
    );
    const nameInput = screen.getByLabelText("Complaint name");
    fireEvent.change(nameInput, { target: { value: "Headache for 3 days" } });

    fireEvent.blur(nameInput);

    expect(nameInput).toHaveValue("Headache for 3 days");
    expect(screen.getByLabelText("Duration")).toHaveValue("2 Days");
    expect(screen.getByTestId("complaint-card-mismatch")).toHaveTextContent(
      "Title says 3 days, duration says 2 days",
    );
  });

  it("focuses existing card instead of adding a duplicate", async () => {
    const initial = [
      { ...createEmptyComplaint("aaaa0001-0000-4000-8000-000000000001"), name: "Headache" },
    ];
    renderWithRxForm(<ComplaintList />, { initialComplaints: initial });

    const capture = getCaptureInput();
    fireEvent.change(capture, { target: { value: "headache" } });
    fireEvent.keyDown(capture, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getAllByLabelText(/Drag complaint/i)).toHaveLength(1);
    });
    expect(screen.getByLabelText("Complaint name")).toHaveValue("Headache");
  });

  it("focuses existing card when reordered phrasing matches", async () => {
    const initial = [
      {
        ...createEmptyComplaint("aaaa0001-0000-4000-8000-000000000001"),
        name: "Shoulder pain",
      },
    ];
    vi.mocked(searchComplaints).mockResolvedValue({
      success: true,
      data: {
        results: [
          {
            id: "c-shoulder",
            name: "Shoulder pain",
            synonyms: [],
            category: "pain",
            created_at: "",
            updated_at: "",
          },
        ],
      },
      meta: { timestamp: "", requestId: "" },
    });

    renderWithRxForm(<ComplaintList />, { initialComplaints: initial });

    const capture = getCaptureInput();
    fireEvent.change(capture, { target: { value: "pain in shoulder" } });
    fireEvent.keyDown(capture, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getAllByLabelText(/Drag complaint/i)).toHaveLength(1);
    });
    expect(screen.getByLabelText("Complaint name")).toHaveValue("Shoulder pain");
  });

  it("adds three complaints, edits attributes, reorders, and removes", async () => {
    const initial = [
      { ...createEmptyComplaint("aaaa0001-0000-4000-8000-000000000001"), name: "Headache" },
      { ...createEmptyComplaint("aaaa0002-0000-4000-8000-000000000002"), name: "Leg pain" },
      { ...createEmptyComplaint("aaaa0003-0000-4000-8000-000000000003"), name: "Fever" },
    ];
    renderWithRxForm(<ComplaintList />, { initialComplaints: initial });

    expect(screen.getByText("Headache")).toBeInTheDocument();
    expect(screen.getByText("Leg pain")).toBeInTheDocument();
    expect(screen.getByText("Fever")).toBeInTheDocument();

    const durationInput = screen.getAllByLabelText("Duration")[0]!;
    fireEvent.focus(durationInput);
    fireEvent.change(durationInput, { target: { value: "2" } });
    fireEvent.mouseDown(screen.getByRole("option", { name: "2 Days" }));

    fireEvent.click(
      screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Severe" }));
    fireEvent.click(
      screen.getByRole("button", { name: /^Collapse complaint 1$/i }),
    );

    await waitFor(() => {
      expect(durationInput).toHaveValue("2 Days");
      expect(screen.getByTestId("complaint-card-detail-summary")).toHaveTextContent("Severe");
    });

    const dragHandles = screen.getAllByLabelText(/Drag complaint/i);
    const dataTransfer = {
      effectAllowed: "move",
      dropEffect: "move",
      setData: vi.fn(),
      getData: (type: string) =>
        type === "application/x-complaint-main-index" ? "2" : "2",
    };
    const dropTarget = dragHandles[0]!.parentElement!.parentElement!;
    dropTarget.getBoundingClientRect = () => ({
      top: 0,
      height: 100,
      left: 0,
      right: 0,
      bottom: 100,
      width: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent.dragStart(dragHandles[2]!, { dataTransfer });
    fireEvent.dragOver(dropTarget, { clientY: 5, dataTransfer });
    fireEvent.drop(dropTarget, { clientY: 5, dataTransfer });

    expect(screen.getByRole("button", { name: /Complaint 1: Fever/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Remove complaint 3/i }));
    expect(screen.queryByText("Leg pain")).not.toBeInTheDocument();
  });

  it("adds an associated symptom as a nested card when parent is expanded", () => {
    const initial = [
      {
        ...createEmptyComplaint("aaaa0001-0000-4000-8000-000000000001"),
        name: "Chest pain",
      },
    ];
    renderWithRxForm(<ComplaintList />, { initialComplaints: initial });

    fireEvent.click(
      screen.getByRole("button", { name: /Complaint 1: Chest pain — tap to edit/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add breathlessness" }));

    expect(
      screen.getByRole("button", {
        name: /Associated symptom 1 of Chest pain: breathlessness/i,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add breathlessness" })).not.toBeInTheDocument();
  });

  it("collapses an expanded card via the header toggle", async () => {
    renderWithRxForm(<ComplaintList />);
    await enterCaptureComplaint("Headache");

    fireEvent.click(
      screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
    );
    expect(screen.getByLabelText("Complaint name")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /^Collapse complaint 1$/i }),
    );

    // Header stays mounted (unified); wait for the deferred body unmount.
    await waitFor(() => {
      expect(screen.queryByLabelText("Complaint name")).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
    ).toBeInTheDocument();
  });

  describe("post-collapse scroll", () => {
    beforeEach(() => {
      vi.spyOn(complaintCardScroll, "scrollComplaintCardIntoView").mockImplementation(
        () => {},
      );
      vi.spyOn(complaintCardScroll, "scrollComplaintCaptureIntoView").mockImplementation(
        () => {},
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("scrolls the capture bar into view on a deliberate collapse (header)", async () => {
      renderWithRxForm(<ComplaintList />);
      await enterCaptureComplaint("Headache");

      fireEvent.click(
        screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
      );
      vi.mocked(complaintCardScroll.scrollComplaintCaptureIntoView).mockClear();

      fireEvent.click(screen.getByRole("button", { name: /^Collapse complaint 1$/i }));

      // Settles concurrently with the fold (fires at close start, not deferred) so
      // close reads as one motion; the live glide re-measures as the card shrinks.
      expect(complaintCardScroll.scrollComplaintCaptureIntoView).toHaveBeenCalledTimes(1);
    });

    it("scrolls the capture bar into view on a deliberate collapse (bottom lip)", async () => {
      renderWithRxForm(<ComplaintList />);
      await enterCaptureComplaint("Headache");

      fireEvent.click(
        screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
      );
      vi.mocked(complaintCardScroll.scrollComplaintCaptureIntoView).mockClear();

      fireEvent.click(
        screen.getByRole("button", { name: /^Finish and collapse complaint 1$/i }),
      );

      // Fires at close start (concurrent with the fold), not after it.
      expect(complaintCardScroll.scrollComplaintCaptureIntoView).toHaveBeenCalledTimes(1);
    });

    it("does not collapse or scroll when focus leaves the card (no blur-collapse)", async () => {
      renderWithRxForm(<ComplaintList />);
      await enterCaptureComplaint("Headache");

      fireEvent.click(
        screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
      );
      vi.mocked(complaintCardScroll.scrollComplaintCaptureIntoView).mockClear();

      const complaintName = screen.getByLabelText("Complaint name");
      const capture = screen.getByLabelText("Add chief complaint");
      // Focus leaving the card (capture bar, a section header like "Free-text
      // notes", another complaint, etc.) must NOT collapse the open card —
      // collapse is explicit-only (chevron / lip / Escape) or accordion switch.
      fireEvent.focus(complaintName);
      fireEvent.blur(complaintName, { relatedTarget: capture });

      expect(screen.getByLabelText("Complaint name")).toBeInTheDocument();
      expect(complaintCardScroll.scrollComplaintCaptureIntoView).not.toHaveBeenCalled();
    });
  });

  it("collapses an expanded card via the bottom lip", async () => {
    renderWithRxForm(<ComplaintList />);
    await enterCaptureComplaint("Headache");

    fireEvent.click(
      screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
    );
    expect(screen.getByLabelText("Complaint name")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /^Finish and collapse complaint 1$/i }),
    );

    // Body unmounts after the close fold (deferred unmount).
    await waitFor(() => {
      expect(screen.queryByLabelText("Complaint name")).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
    ).toBeInTheDocument();
  });

  it("adds an associated symptom from a category suggestion chip", () => {
    const initial = [
      {
        ...createEmptyComplaint("aaaa0002-0000-4000-8000-000000000002"),
        name: "Headache",
      },
    ];
    renderWithRxForm(<ComplaintList />, { initialComplaints: initial });

    fireEvent.click(
      screen.getByRole("button", { name: /Complaint 1: Headache — tap to edit/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add light hurts" }));

    expect(
      screen.getByRole("button", {
        name: /Associated symptom 1 of Headache: light hurts/i,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add light hurts" })).not.toBeInTheDocument();
  });

  it("fires autosave after capturing a complaint", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderWithRxForm(<ComplaintList />, { autosaveEnabled: true });

    const capture = getCaptureInput();
    fireEvent.change(capture, { target: { value: "Cough" } });
    fireEvent.keyDown(capture, { key: "Enter" });

    await vi.advanceTimersByTimeAsync(1600);

    await waitFor(() => {
      expect(mockUpdatePrescription).toHaveBeenCalled();
    });

    vi.useRealTimers();
  });

  it("applies depth-tone surfaces on the section and complaint cards", () => {
    const headache = createEmptyComplaint();
    headache.name = "Headache";

    renderWithRxForm(
      <SoapTabFamilyProvider family="subjective">
        <ComplaintList />
      </SoapTabFamilyProvider>,
      { initialComplaints: [headache] },
    );

    const section = getChiefComplaintsSection();
    expect(section.className).toContain("bg-card");

    const card = document.querySelector("[data-complaint-instance]");
    expect(card?.className).toContain("bg-card");
    expect(card?.className).toContain("shadow-sm");
    expect(card?.className).not.toContain(DEPTH_TONE_RAIL_BY_FAMILY.subjective);
  });
});

describe("SubjectiveSection", () => {
  it("renders complaint list and collapsed free-text fallback", async () => {
    renderWithRxForm(<SubjectiveSection heading={null} />);

    await waitFor(() => {
      expect(getChiefComplaintsSection()).toBeInTheDocument();
    });
    expect(screen.getByText("Additional Notes")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Additional Notes"));
    expect(screen.getByLabelText("Additional history notes")).toBeInTheDocument();
  });
});
