import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExamSystemList } from "@/components/cockpit/rx/inputs/ExamSystemList";
import {
  buildRxPayload,
  createEmptyRxFormFields,
  RxFormProvider,
  useRxForm,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";

let fields: RxFormFields;

function Probe() {
  fields = useRxForm().state.fields;
  return null;
}

function renderList(initial: Partial<RxFormFields> = {}, disabled = false) {
  return render(
    <RxFormProvider
      appointmentId="appt-1"
      patientId="pat-1"
      token="test-token"
      entryMode="structured"
      initialFields={{ ...createEmptyRxFormFields(), ...initial }}
      autosaveEnabled={false}
      prescriptionIdRef={{ current: null }}
      onPrescriptionCreated={() => {}}
      consultationType="in_clinic"
    >
      <ExamSystemList disabled={disabled} />
      <Probe />
    </RxFormProvider>,
  );
}

// By id: looking up a label walks every field of every card, which takes seconds.
const box = () => screen.getByTestId("exam-capture-input") as HTMLTextAreaElement;
const hint = () => screen.getByTestId("exam-capture-hint");
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const enter = (init = {}) => fireEvent.keyDown(box(), { key: "Enter", ...init });
const printed = () => buildRxPayload(fields).examinationFindings;

beforeEach(() => {
  // jsdom has no layout, so scrolling a card into view does nothing here.
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

describe("the examination box", () => {
  it("shows where each finding will go, then adds them all on Enter", () => {
    renderList();
    expect(box()).toHaveAccessibleName("Type the examination");
    type("pallor+, chest b/l wheeze, left breast lump, rest normal");
    expect(hint()).toHaveTextContent("General: Pallor");
    expect(hint()).toHaveTextContent("Additional notes: left breast lump");
    expect(fields.examFindings).toEqual([]);

    enter();
    expect(box()).toHaveValue("");
    expect(printed()).toBe(
      [
        "General: Pallor",
        "Cardiovascular: Normal",
        "Respiratory: Wheeze (Bilateral)",
        "Abdomen: Normal",
        "CNS / Neuro: Normal",
        "Additional notes: left breast lump",
      ].join("\n"),
    );
    // The cards stay closed and show the result.
    expect(screen.getByTestId("exam-toggle-general")).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("exam-summary-resp")).toHaveTextContent("Wheeze");
  });

  it("prints the doctor's own words for a normal system", () => {
    renderList();
    type("chest clear");
    enter();
    expect(printed()).toBe("Respiratory: Chest clear");
    expect(screen.getByTestId("exam-summary-resp")).toHaveTextContent("chest clear");
  });

  it("opens the card of a finding that was added", () => {
    renderList();
    type("wheeze");
    enter();
    fireEvent.click(screen.getByTestId("exam-capture-open-resp"));
    expect(screen.getByTestId("exam-toggle-resp")).toHaveAttribute("aria-expanded", "true");
  });

  it("undoes the whole line and gives the text back", () => {
    renderList();
    type("wheeze");
    enter();
    type("pallor, throat congested");
    enter();
    fireEvent.click(screen.getByTestId("exam-capture-undo"));
    expect(fields.examFindings.map((row) => row.systemId)).toEqual(["resp"]);
    expect(box()).toHaveValue("pallor, throat congested");
    // Moving on must not add it again.
    fireEvent.blur(box());
    expect(fields.examFindings.map((row) => row.systemId)).toEqual(["resp"]);
  });

  it("takes Undo away once the cards are changed by hand", () => {
    renderList();
    type("wheeze");
    enter();
    expect(screen.getByTestId("exam-capture-undo")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("exam-clear-resp"));
    expect(screen.queryByTestId("exam-capture-undo")).toBeNull();
  });

  it("starts a new line on Shift+Enter and waits while composing", () => {
    renderList();
    type("wheeze");
    enter({ shiftKey: true });
    enter({ isComposing: true });
    expect(fields.examFindings).toEqual([]);
  });

  it("adds what was typed when the doctor moves on without Enter", () => {
    renderList();
    type("wheeze");
    act(() => box().focus());
    act(() => box().blur());
    expect(fields.examFindings.map((row) => row.systemId)).toEqual(["resp"]);
    expect(box()).toHaveValue("");
  });

  it("does not add when only the window lost focus", () => {
    renderList();
    type("whee");
    act(() => box().focus());
    fireEvent.blur(box());
    expect(fields.examFindings).toEqual([]);
    expect(box()).toHaveValue("whee");
  });

  it("warns before adding something that says the opposite", () => {
    renderList();
    type("wheeze");
    enter();
    type("chest clear");
    expect(within(hint()).getByTestId("exam-capture-check")).toHaveTextContent(
      "Respiratory says both Wheeze and “chest clear”",
    );
  });

  it("keeps an old visit's plain text when the first finding is added", () => {
    renderList({ examinationFindings: "Alert\n--- SYSTEMIC ---\nS1S2 normal" });
    type("wheeze");
    enter();
    expect(printed()).toBe("Respiratory: Wheeze\nAdditional notes: Alert\nS1S2 normal");
    fireEvent.click(screen.getByTestId("exam-capture-undo"));
    expect(printed()).toBe("Additional notes: Alert\nS1S2 normal");
  });

  it("is not there when the visit is locked", () => {
    renderList({}, true);
    expect(screen.queryByTestId("exam-capture-input")).toBeNull();
  });
});

describe("words on the cards", () => {
  it("lets the doctor change the words of a normal system", () => {
    renderList();
    type("chest clear");
    enter();
    fireEvent.click(screen.getByTestId("exam-toggle-resp"));
    const words = screen.getByTestId("exam-words-resp") as HTMLInputElement;
    fireEvent.focus(words);
    fireEvent.change(words, { target: { value: "" } });
    expect(printed()).toBe("Respiratory: Normal");
    fireEvent.change(screen.getByTestId("exam-words-resp"), { target: { value: "NVBS b/l" } });
    expect(printed()).toBe("Respiratory: NVBS b/l");
  });

  it.each(["additional_notes", "general", "cvs", "resp", "abd", "cns"])(
    "keeps the spaces typed in the notes of %s",
    (systemId) => {
      renderList();
      fireEvent.click(screen.getByTestId("exam-expand-all"));
      for (const key of "throat red") {
        const notes = screen.getByTestId(`exam-notes-${systemId}`) as HTMLInputElement;
        fireEvent.change(notes, { target: { value: notes.value + key } });
      }
      expect(screen.getByTestId(`exam-notes-${systemId}`)).toHaveValue("throat red");
    },
  );
});
