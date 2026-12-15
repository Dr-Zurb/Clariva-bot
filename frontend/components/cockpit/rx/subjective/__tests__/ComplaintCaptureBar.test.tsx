import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ComplaintCaptureBar } from "@/components/cockpit/rx/subjective/ComplaintCaptureBar";
import { searchComplaints } from "@/lib/api/complaint-master";

vi.mock("@/lib/api/complaint-master", () => ({
  searchComplaints: vi.fn().mockResolvedValue({
    success: true,
    data: { results: [] },
    meta: { timestamp: "", requestId: "" },
  }),
}));

const mockClearCombo = vi.fn();
const mockUseDoctorComplaintCombos = vi.fn(() => ({
  combos: [] as unknown[],
  isLoading: false,
  clearCombo: mockClearCombo,
}));

vi.mock("@/hooks/useDoctorComplaintCombos", () => ({
  useDoctorComplaintCombos: (...args: unknown[]) =>
    mockUseDoctorComplaintCombos(...args),
}));

describe("ComplaintCaptureBar hint", () => {
  beforeEach(() => {
    mockClearCombo.mockClear();
    mockUseDoctorComplaintCombos.mockReturnValue({
      combos: [],
      isLoading: false,
      clearCombo: mockClearCombo,
    });
  });

  function renderBar() {
    return render(<ComplaintCaptureBar onCapture={vi.fn()} />);
  }

  function typeDraft(value: string) {
    fireEvent.change(screen.getByLabelText(/Add chief complaint/i), {
      target: { value },
    });
  }

  it("stays silent on a short name with no details", () => {
    renderBar();
    typeDraft("chest pain");
    expect(screen.queryByText(/↵/)).not.toBeInTheDocument();
  });

  it("previews parsed details on a structured line", () => {
    renderBar();
    typeDraft("severe headache for 3 days at night");
    const hint = screen.getByText(/3 days/i);
    expect(hint.textContent).toMatch(/Severe/i);
    expect(hint.textContent).toMatch(/Night|night/i);
    expect(screen.queryByText(/plain text|negation|vernacular|one complaint/i)).not.toBeInTheDocument();
  });

  it("keeps a line with a denied symptom as typed", () => {
    const onCapture = vi.fn();
    render(<ComplaintCaptureBar onCapture={onCapture} />);
    const input = screen.getByLabelText(/Add chief complaint/i);
    fireEvent.change(input, { target: { value: "no fever but cough" } });
    expect(screen.queryByText(/↵/)).not.toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCapture).toHaveBeenCalledWith(
      expect.objectContaining({ name: "no fever but cough" }),
    );
  });

  it("says how many cards a line will add", () => {
    renderBar();
    typeDraft("fever, cough, cold 3 days");
    expect(screen.getByText(/adds 3 cards/i).textContent).toBe(
      "↵ adds 3 cards: Fever × 3 days · Cough × 3 days · Cold × 3 days. Shift+↵ keeps one card",
    );
    typeDraft("fever cough loose motions body ache weakness");
    expect(screen.getByText(/adds 5 cards/i)).toBeInTheDocument();
  });

  it("asks for one card on Shift+Enter", () => {
    const onCapture = vi.fn();
    render(<ComplaintCaptureBar onCapture={onCapture} />);
    const input = screen.getByLabelText(/Add chief complaint/i);
    fireEvent.change(input, { target: { value: "fever, cough" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(onCapture).toHaveBeenCalledWith({ name: "fever, cough", oneCard: true });
  });

  it("shows the note about the last line until the doctor types again", () => {
    render(<ComplaintCaptureBar onCapture={vi.fn()} note="Already added: Fever." />);
    expect(screen.getByText("Already added: Fever.")).toBeInTheDocument();
    typeDraft("c");
    expect(screen.queryByText("Already added: Fever.")).not.toBeInTheDocument();
  });

  it("keeps what was typed before a tapped suggestion", async () => {
    vi.mocked(searchComplaints).mockResolvedValue({
      success: true,
      data: {
        results: [
          {
            id: "c-cough",
            name: "Cough",
            synonyms: [],
            category: "cough",
            created_at: "",
            updated_at: "",
          },
        ],
      },
      meta: { timestamp: "", requestId: "" },
    });
    const onCapture = vi.fn();
    render(<ComplaintCaptureBar token="test-token" onCapture={onCapture} />);
    const input = screen.getByLabelText(/Add chief complaint/i);
    fireEvent.change(input, { target: { value: "fever 2 days, cou" } });
    fireEvent.mouseDown(await screen.findByRole("option"));
    expect(vi.mocked(searchComplaints).mock.lastCall?.[1]).toBe("cou");
    expect(onCapture).toHaveBeenCalledWith({
      name: "Cough",
      category: "cough",
      rawText: "cou",
      typedBefore: "fever 2 days,",
    });
  });

  it("emits the usual version once it is picked", async () => {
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
      clearCombo: mockClearCombo,
    });

    const onCapture = vi.fn();
    render(<ComplaintCaptureBar token="test-token" onCapture={onCapture} />);
    const input = screen.getByLabelText(/Add chief complaint/i);
    fireEvent.change(input, { target: { value: "he" } });

    await waitFor(() => {
      expect(screen.getByTestId("complaint-combo-option")).toBeInTheDocument();
    });

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCapture).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Headache",
        combo: expect.objectContaining({
          severityBand: "moderate",
          associatedNames: ["photophobia", "nausea"],
        }),
      }),
    );
  });
});
