import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  RxFormProvider,
  createEmptyComplaint,
  createEmptyRxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import { ComplaintCard } from "@/components/cockpit/rx/subjective/ComplaintCard";
import { PrescriptionFormShellProvider } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import type { Complaint } from "@/types/prescription";

vi.mock("@/hooks/useNoteFavorites", () => ({
  useNoteFavorites: () => ({
    favorites: [],
    applyFavorite: vi.fn(),
    saveFavorite: vi.fn(),
    canSaveMore: true,
  }),
}));

const baseComplaint: Complaint = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Headache",
  duration: "2d",
  severity: "severe",
};

const priorComplaint: Complaint = {
  id: "prior-1",
  name: "Headache",
  duration: "2d",
  severity: "moderate",
  character: "throbbing",
  category: "pain",
};

function renderCard(
  value: Complaint,
  options: {
    onPatch?: (index: number, patch: Partial<Complaint>) => void;
    prior?: Complaint[];
  } = {}
) {
  const fields = createEmptyRxFormFields();
  fields.complaints = [options.prior ?? priorComplaint, value];

  return render(
    <RxFormProvider
      appointmentId="appt-1"
      patientId="pat-1"
      token="test-token"
      entryMode="structured"
      initialFields={fields}
      autosaveEnabled={false}
      prescriptionIdRef={{ current: "rx-1" }}
      onPrescriptionCreated={() => {}}
    >
      <ComplaintCard
        index={1}
        value={value}
        onPatch={options.onPatch ?? vi.fn()}
        onRemove={vi.fn()}
        isEditing
        token="test-token"
      />
    </RxFormProvider>
  );
}

describe("ComplaintCard schema wiring", () => {
  it("renders headache-specific fields for headache complaints", () => {
    render(
      <ComplaintCard
        index={0}
        value={baseComplaint}
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        isEditing
      />
    );

    expect(screen.getByText("Side")).toBeInTheDocument();
    expect(screen.getByLabelText("Where on head")).toBeInTheDocument();
    expect(screen.getByText("Worsened by")).toBeInTheDocument();
    expect(screen.getByLabelText("Radiates to")).toBeInTheDocument();
  });

  it("re-resolves fields when the name changes without clearing shared values", () => {
    const onPatch = vi.fn();
    const { rerender } = render(
      <ComplaintCard
        index={0}
        value={baseComplaint}
        onPatch={onPatch}
        onRemove={vi.fn()}
        isEditing
      />
    );

    expect(screen.getByLabelText("Where on head")).toBeInTheDocument();

    rerender(
      <ComplaintCard
        index={0}
        value={{ ...baseComplaint, name: "Fever" }}
        onPatch={onPatch}
        onRemove={vi.fn()}
        isEditing
      />
    );

    expect(screen.getByText("Temperature")).toBeInTheDocument();
    expect(screen.getByText("Pattern")).toBeInTheDocument();
    expect(onPatch).not.toHaveBeenCalled();

    rerender(
      <ComplaintCard
        index={0}
        value={{ ...baseComplaint, name: "Fever" }}
        onPatch={onPatch}
        onRemove={vi.fn()}
        isEditing={false}
      />
    );
    expect(screen.getByLabelText("Duration")).toHaveValue("2 Days");
  });

  it("keeps duration in the header and severity in the expanded body", () => {
    render(
      <ComplaintCard
        index={0}
        value={{
          ...createEmptyComplaint(),
          name: "Chest pain",
          duration: "4 days",
          severity: "mild",
        }}
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        isEditing
      />
    );

    expect(screen.getByLabelText("Duration")).toHaveValue("4 Days");
    expect(
      screen.queryByRole("button", { name: "Severity" })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mild" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByText("Where in chest")).toBeInTheDocument();
  });

  it("shows a second-line detail summary on the collapsed card", () => {
    render(
      <ComplaintCard
        index={0}
        value={{
          ...createEmptyComplaint(),
          name: "Chest pain",
          duration: "4 days",
          severity: "mild",
          laterality: "Behind breastbone",
          character: "Sharp / stabbing",
          onset: "Sudden",
          radiation: "Left arm",
          timing: "Constant",
          aggravating: "Movement",
          relieving: "Rest",
        }}
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        isEditing={false}
      />
    );

    expect(
      screen.getByTestId("complaint-card-detail-summary")
    ).toHaveTextContent(
      "Mild · Behind breastbone · Sudden · Sharp / stabbing · → Left arm · Constant · ↑ Movement · ↓ Rest"
    );
    expect(screen.getByLabelText("Duration")).toHaveValue("4 Days");
    expect(
      screen.queryByRole("button", { name: "Severity" })
    ).not.toBeInTheDocument();
  });

  it("shows a short note as text, not in the summary line", () => {
    render(
      <ComplaintCard
        index={0}
        value={{
          ...createEmptyComplaint(),
          name: "Chest pain",
          character: "Sharp / stabbing",
          notes: "its chronically present",
        }}
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        isEditing={false}
      />
    );

    expect(screen.getByTestId("complaint-card-note-text")).toHaveTextContent(
      "its chronically present"
    );
    expect(
      screen.queryByTestId("complaint-card-note-trigger")
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("complaint-card-detail-summary")
    ).toHaveTextContent("Sharp / stabbing");
    expect(
      screen.getByTestId("complaint-card-detail-summary")
    ).not.toHaveTextContent("its chronically present");
  });

  it("shows a short note on row 2 when only notes are filled", () => {
    render(
      <ComplaintCard
        index={0}
        value={{
          ...createEmptyComplaint(),
          name: "Chest pain",
          notes: "worse at night",
        }}
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        isEditing={false}
      />
    );

    expect(
      screen.queryByTestId("complaint-card-detail-summary")
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("complaint-card-note-text")).toHaveTextContent(
      "worse at night"
    );
  });

  it("falls back to the page icon when the note is too long", () => {
    const longNote =
      "Patient reports this has been going on for several weeks with night worsening and poor sleep.";
    render(
      <ComplaintCard
        index={0}
        value={{
          ...createEmptyComplaint(),
          name: "Chest pain",
          notes: longNote,
        }}
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        isEditing={false}
      />
    );

    expect(
      screen.queryByTestId("complaint-card-note-text")
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("complaint-card-note-trigger")
    ).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("complaint-card-note-trigger"));
    expect(screen.getByText(longNote)).toBeInTheDocument();
  });

  it("omits the detail summary line when no SOCRATES fields are filled", () => {
    render(
      <ComplaintCard
        index={0}
        value={{ ...createEmptyComplaint(), name: "Chest pain" }}
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        isEditing={false}
      />
    );

    expect(
      screen.queryByTestId("complaint-card-detail-summary")
    ).not.toBeInTheDocument();
  });

  it("patches duration from collapsed inline control", () => {
    const onPatch = vi.fn();
    render(
      <ComplaintCard
        index={0}
        value={{ ...createEmptyComplaint(), name: "Chest pain" }}
        onPatch={onPatch}
        onRemove={vi.fn()}
        isEditing={false}
      />
    );

    const duration = screen.getByLabelText("Duration");
    fireEvent.focus(duration);
    fireEvent.change(duration, { target: { value: "3" } });
    fireEvent.mouseDown(screen.getByRole("option", { name: "3 Days" }));
    expect(onPatch).toHaveBeenCalledWith(0, { duration: "3 days" });
  });

  it("shows promote control on nested associated cards", () => {
    const onPromote = vi.fn();
    render(
      <ComplaintCard
        index={0}
        value={{
          ...createEmptyComplaint(),
          name: "Breathlessness",
          duration: "2 days",
        }}
        depth={1}
        parentName="Chest pain"
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        onPromote={onPromote}
        isEditing={false}
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Move Breathlessness to main complaints",
      })
    );
    expect(onPromote).toHaveBeenCalledWith(0);
  });

  it("patches severity from the expanded body, linking the pain score on a pain card", () => {
    const onPatch = vi.fn();
    render(
      <ComplaintCard
        index={0}
        value={{ ...createEmptyComplaint(), name: "Chest pain" }}
        onPatch={onPatch}
        onRemove={vi.fn()}
        isEditing
      />
    );

    // On a pain card the severity chips + 0–10 scale are one linked control:
    // tapping "Mild" also seeds a representative score (2) when none is set.
    fireEvent.click(screen.getByRole("button", { name: "Mild" }));
    expect(onPatch).toHaveBeenCalledWith(0, { severity: "mild", painScore: 2 });
  });

  it("uses an explicit category when provided", () => {
    // A non-override name so explicit category routing is what's exercised
    // (bespoke name overrides like "Headache" intentionally beat the category).
    render(
      <ComplaintCard
        index={0}
        value={{ ...baseComplaint, name: "Fatigue" }}
        category="cough"
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        isEditing
      />
    );

    expect(screen.getByText("Type")).toBeInTheDocument();
    expect(screen.getByText("Sputum")).toBeInTheDocument();
    expect(screen.queryByText("Site")).not.toBeInTheDocument();
  });
});

/** A card that keeps its changes, like in the note. */
function EditableCard({ initial, open = true }: { initial: Partial<Complaint>; open?: boolean }) {
  const [value, setValue] = useState<Complaint>({ id: "c-1", name: "", ...initial });
  return (
    <ComplaintCard
      index={0}
      value={value}
      onPatch={(_index, patch) => setValue((current) => ({ ...current, ...patch }))}
      onRemove={vi.fn()}
      isEditing={open}
    />
  );
}

const nameBox = () => screen.getByLabelText("Complaint name");
const typeName = (name: string) => fireEvent.change(nameBox(), { target: { value: name } });
const isPressed = (name: string) =>
  screen.getByRole("button", { name }).getAttribute("aria-pressed") === "true";

describe("ComplaintCard title", () => {
  it("keeps the words while they are typed, spaces included", () => {
    render(<EditableCard initial={{ name: "Pain" }} />);
    typeName("pain ");
    expect(nameBox()).toHaveValue("Pain ");
    typeName("Pain in leg");
    expect(nameBox()).toHaveValue("Pain in leg");
    expect(screen.getByLabelText("Details for")).toHaveDisplayValue("Leg pain");
  });

  it("lets the side follow the title", () => {
    render(<EditableCard initial={{ name: "Pain in leg" }} />);
    typeName("Pain in left leg");
    expect(isPressed("Left")).toBe(true);
    typeName("Pain in right leg");
    expect(isPressed("Right")).toBe(true);
    expect(isPressed("Left")).toBe(false);
  });

  it("moves the days to Duration only after the name is finished", () => {
    render(<EditableCard initial={{ name: "Headache" }} />);
    typeName("Headache for 3 days");
    expect(nameBox()).toHaveValue("Headache for 3 days");
    expect(screen.getByLabelText("Duration")).toHaveValue("");
    fireEvent.blur(nameBox());
    expect(nameBox()).toHaveValue("Headache");
    expect(screen.getByLabelText("Duration")).toHaveValue("3 Days");
  });

  it("says so when the title and the side box disagree, and changes neither", () => {
    render(<EditableCard initial={{ name: "Pain in left knee", laterality: "Left" }} />);
    expect(screen.queryByTestId("complaint-card-mismatch")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Right" }));
    expect(screen.getByTestId("complaint-card-mismatch")).toHaveTextContent(
      "Title says left, side box says right"
    );
    expect(nameBox()).toHaveValue("Pain in left knee");
    expect(isPressed("Right")).toBe(true);
  });

  it("leaves an old note alone when it is opened", () => {
    const onPatch = vi.fn();
    render(
      <ComplaintCard
        index={0}
        value={{ id: "old", name: "Severe left knee pain 3 days" }}
        onPatch={onPatch}
        onRemove={vi.fn()}
        isEditing
      />
    );
    expect(onPatch).not.toHaveBeenCalled();
  });

  it("does not repeat on the closed card what the title says", () => {
    render(
      <EditableCard
        open={false}
        initial={{
          name: "Severe headache with nausea",
          severity: "severe",
          timing: "Night",
          associatedComplaints: [
            { id: "a-1", name: "Nausea" },
            { id: "a-2", name: "Vomiting" },
          ],
        }}
      />
    );
    expect(screen.getByTestId("complaint-card-detail-summary")).toHaveTextContent(/^Night$/i);
    const row = screen.getByRole("button", { name: /tap to edit/i });
    expect(row).toHaveAccessibleName("Complaint 1: Severe headache with nausea · Vomiting — tap to edit");
  });
});

describe("ComplaintCard details for", () => {
  it("shows what was understood and lets the doctor change it", () => {
    render(<EditableCard initial={{ name: "Ghutne me dard" }} />);
    const picker = screen.getByLabelText("Details for");
    expect(picker).toHaveDisplayValue("Knee pain");

    fireEvent.change(picker, { target: { value: "derm" } });
    expect(picker).toHaveDisplayValue("Skin");
    // The doctor's choice stays when the title is edited.
    typeName("Ghutne me dard aur daane");
    expect(picker).toHaveDisplayValue("Skin");

    fireEvent.change(picker, { target: { value: "" } });
    expect(picker).not.toHaveDisplayValue("Skin");
    expect(nameBox()).toHaveValue("Ghutne me dard aur daane");
  });
});

describe("ComplaintCard duration box", () => {
  const box = () => screen.getByLabelText("Duration");
  const typeDuration = (text: string) => {
    fireEvent.focus(box());
    fireEvent.change(box(), { target: { value: text } });
  };

  it.each([
    ["3", "3 Days"],
    ["2-3", "2-3 Days"],
    ["1.5", "1.5 Days"],
    ["10+", "10+ Days"],
    ["3 w", "3 Weeks"],
    ["3 din", "3 Days"],
    ["since morning", "Since morning"],
    ["since marriage", "since marriage"],
  ])("keeps %s when the doctor leaves the box", (typed, shown) => {
    render(<EditableCard open={false} initial={{ name: "Fever" }} />);
    typeDuration(typed);
    fireEvent.blur(box());
    expect(box()).toHaveValue(shown);
  });

  it("offers the units for a number", () => {
    render(<EditableCard open={false} initial={{ name: "Fever" }} />);
    typeDuration("2-3");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "2-3 Days",
      "2-3 Weeks",
      "2-3 Months",
      "2-3 Years",
      "2-3 Hours",
    ]);
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    fireEvent.blur(box());
    expect(box()).toHaveValue("2-3 Weeks");
  });

  it("draws the list outside the card, which would cut it off", () => {
    const { container } = render(<EditableCard open={false} initial={{ name: "Fever" }} />);
    typeDuration("3");
    const list = screen.getByRole("listbox");
    expect(container).not.toContainElement(list);
    expect(list).toHaveStyle({ position: "fixed" });
    expect(list.style.top).not.toBe("");

    fireEvent.mouseDown(screen.getByRole("option", { name: "3 Weeks" }));
    expect(box()).toHaveValue("3 Weeks");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("leaves the box after a pick, so a second thought starts clean", () => {
    render(<EditableCard open={false} initial={{ name: "Fever" }} />);
    act(() => box().focus());
    fireEvent.change(box(), { target: { value: "4" } });
    fireEvent.mouseDown(screen.getByRole("option", { name: "4 Months" }));
    expect(box()).toHaveValue("4 Months");
    expect(box()).not.toHaveFocus();

    act(() => box().focus());
    expect(box()).toHaveValue("4");
    fireEvent.change(box(), { target: { value: "5" } });
    act(() => box().blur());
    expect(box()).toHaveValue("5 Months");
  });

  it("opens the list upwards when there is no room below", () => {
    render(<EditableCard open={false} initial={{ name: "Fever" }} />);
    box().getBoundingClientRect = () =>
      ({ left: 10, width: 104, top: window.innerHeight - 40, bottom: window.innerHeight - 12 }) as DOMRect;
    typeDuration("3");
    expect(screen.getByRole("listbox")).toHaveStyle({ bottom: "42px" });
  });

  it("keeps the unit when only the number is changed", () => {
    render(<EditableCard open={false} initial={{ name: "Fever", duration: "2 weeks" }} />);
    typeDuration("3");
    fireEvent.blur(box());
    expect(box()).toHaveValue("3 Weeks");
  });

  it("can be emptied, and Escape brings the old value back", () => {
    render(<EditableCard open={false} initial={{ name: "Fever", duration: "2 weeks" }} />);
    typeDuration("5");
    fireEvent.keyDown(box(), { key: "Escape" });
    fireEvent.blur(box());
    expect(box()).toHaveValue("2 Weeks");
    typeDuration("");
    fireEvent.blur(box());
    expect(box()).toHaveValue("");
  });

  it("saves nothing when the doctor only looks", () => {
    const onPatch = vi.fn();
    render(
      <ComplaintCard
        index={0}
        value={{ id: "c-1", name: "Fever", duration: "2d" }}
        onPatch={onPatch}
        onRemove={vi.fn()}
        isEditing={false}
      />
    );
    fireEvent.focus(box());
    fireEvent.blur(box());
    expect(box()).toHaveValue("2 Days");
    expect(onPatch).not.toHaveBeenCalled();
  });
});

describe("ComplaintCard smart-confirm defaults", () => {
  it("does not show the prior-charting apply banner", () => {
    const emptyCard = createEmptyComplaint();
    emptyCard.name = "Headache";

    renderCard(emptyCard);

    expect(
      screen.queryByTestId("complaint-suggestion-banner")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Apply from history" })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Prior charting:/)).not.toBeInTheDocument();
  });

  it("explicit character edit still patches the field", () => {
    const onPatch = vi.fn();
    const emptyCard = createEmptyComplaint();
    emptyCard.name = "Headache";

    renderCard(emptyCard, { onPatch });

    fireEvent.click(screen.getByRole("button", { name: "Dull" }));

    expect(onPatch).toHaveBeenCalledWith(1, { character: "Dull" });
  });

  it("renders measured before temperature on fever cards", () => {
    const feverCard = createEmptyComplaint();
    feverCard.name = "Fever";

    const { container } = renderCard(feverCard);

    const labels = Array.from(container.querySelectorAll("label, span")).map(
      (el) => el.textContent?.trim()
    );
    const measuredIdx = labels.indexOf("Measured");
    const temperatureIdx = labels.indexOf("Temperature");
    expect(measuredIdx).toBeGreaterThan(-1);
    expect(temperatureIdx).toBeGreaterThan(-1);
    expect(measuredIdx).toBeLessThan(temperatureIdx);
  });

  it("felt only keeps grade but clears exact temperature", () => {
    const onPatch = vi.fn();
    const feverCard = createEmptyComplaint();
    feverCard.name = "Fever";
    feverCard.temperature = 105;
    feverCard.temperatureUnit = "F";
    feverCard.feverGrade = "very_high";

    const { rerender } = render(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={{
          ...createEmptyRxFormFields(),
          complaints: [priorComplaint, feverCard],
        }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <ComplaintCard
          index={1}
          value={feverCard}
          onPatch={onPatch}
          onRemove={vi.fn()}
          isEditing
          token="test-token"
        />
      </RxFormProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Felt only" }));
    expect(onPatch).toHaveBeenCalledWith(1, {
      measuredBy: "Felt only",
      temperature: null,
    });

    const feltOnlyCard = {
      ...feverCard,
      measuredBy: "Felt only",
      temperature: null,
      feverGrade: null,
    };
    rerender(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={{
          ...createEmptyRxFormFields(),
          complaints: [priorComplaint, feltOnlyCard],
        }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <ComplaintCard
          index={1}
          value={feltOnlyCard}
          onPatch={onPatch}
          onRemove={vi.fn()}
          isEditing
          token="test-token"
        />
      </RxFormProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Very high" }));
    expect(onPatch).toHaveBeenLastCalledWith(1, {
      feverGrade: "very_high",
      temperature: null,
    });
    expect(
      screen.queryByLabelText("Temperature in degrees Fahrenheit")
    ).not.toBeInTheDocument();
  });

  it("shows reported by only when felt only is selected", () => {
    const onPatch = vi.fn();
    const feverCard = createEmptyComplaint();
    feverCard.name = "Fever";

    const { rerender } = renderCard(feverCard, { onPatch });

    expect(screen.queryByText("Reported by")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Felt only" }));
    const feltOnlyCard = { ...feverCard, measuredBy: "Felt only" };
    rerender(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={{
          ...createEmptyRxFormFields(),
          complaints: [priorComplaint, feltOnlyCard],
        }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <ComplaintCard
          index={1}
          value={feltOnlyCard}
          onPatch={onPatch}
          onRemove={vi.fn()}
          isEditing
          token="test-token"
        />
      </RxFormProvider>
    );

    expect(screen.getByText("Reported by")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Patient" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Attendant" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Clinician" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Attendant" }));
    expect(onPatch).toHaveBeenLastCalledWith(1, {
      reportedBy: "Attendant",
      temperature: null,
    });
  });

  it("does not blur-collapse when temperature input loses focus to an in-card button", () => {
    const onRequestCollapse = vi.fn();
    const feverCard = createEmptyComplaint();
    feverCard.name = "Fever";
    feverCard.measuredBy = "Home";
    feverCard.temperature = 101;
    feverCard.temperatureUnit = "F";
    feverCard.feverGrade = "moderate";

    render(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={{
          ...createEmptyRxFormFields(),
          complaints: [priorComplaint, feverCard],
        }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <ComplaintCard
          index={1}
          value={feverCard}
          onPatch={vi.fn()}
          onRemove={vi.fn()}
          onRequestCollapse={onRequestCollapse}
          isEditing
          token="test-token"
        />
      </RxFormProvider>
    );

    vi.useFakeTimers();
    const input = screen.getByLabelText("Temperature in degrees Fahrenheit");

    fireEvent.focus(input);
    fireEvent.blur(input, { relatedTarget: null });
    act(() => {
      vi.runAllTimers();
    });
    expect(onRequestCollapse).not.toHaveBeenCalled();

    fireEvent.focus(input);
    fireEvent.blur(input, { relatedTarget: document.body });
    act(() => {
      vi.runAllTimers();
    });
    expect(onRequestCollapse).not.toHaveBeenCalled();

    fireEvent.focus(input);
    fireEvent.click(screen.getByRole("button", { name: "Celsius" }));
    act(() => {
      vi.runAllTimers();
    });
    expect(onRequestCollapse).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("does not blur-collapse when a chip field input blurs to null (Safari chips)", () => {
    const onRequestCollapse = vi.fn();
    const feverCard = createEmptyComplaint();
    feverCard.name = "Fever";
    feverCard.measuredBy = "Home";

    render(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={{
          ...createEmptyRxFormFields(),
          complaints: [priorComplaint, feverCard],
        }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <ComplaintCard
          index={1}
          value={feverCard}
          onPatch={vi.fn()}
          onRemove={vi.fn()}
          onRequestCollapse={onRequestCollapse}
          isEditing
          token="test-token"
        />
      </RxFormProvider>
    );

    vi.useFakeTimers();
    const customMeasured = screen.getByLabelText("Measured");
    fireEvent.focus(customMeasured);
    fireEvent.click(screen.getByRole("button", { name: "At clinic" }));
    fireEvent.blur(customMeasured, { relatedTarget: null });
    act(() => {
      vi.runAllTimers();
    });
    expect(onRequestCollapse).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("does not blur-collapse when clicking a fever pattern chip", () => {
    const onRequestCollapse = vi.fn();
    const feverCard = createEmptyComplaint();
    feverCard.name = "Fever";
    feverCard.measuredBy = "Home";

    render(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={{
          ...createEmptyRxFormFields(),
          complaints: [priorComplaint, feverCard],
        }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <ComplaintCard
          index={1}
          value={feverCard}
          onPatch={vi.fn()}
          onRemove={vi.fn()}
          onRequestCollapse={onRequestCollapse}
          isEditing
          token="test-token"
        />
      </RxFormProvider>
    );

    vi.useFakeTimers();
    const input = screen.getByLabelText("Temperature in degrees Fahrenheit");
    fireEvent.focus(input);
    fireEvent.click(screen.getByRole("button", { name: "Comes and goes" }));
    act(() => {
      vi.runAllTimers();
    });
    expect(onRequestCollapse).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  // Permanent contract: the card never auto-collapses from focus/blur. Clicking
  // any focusable control outside the card (e.g. the "Free-text notes" section
  // header, another complaint's header) must leave the open card untouched.
  // Collapse happens only via explicit affordances (chevron / name / lip /
  // Escape) or accordion switching, which ComplaintList owns.
  it("does not collapse when focus leaves the card to an outside control", () => {
    const onRequestCollapse = vi.fn();
    const feverCard = createEmptyComplaint();
    feverCard.name = "Fever";
    feverCard.measuredBy = "Home";

    render(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={{
          ...createEmptyRxFormFields(),
          complaints: [priorComplaint, feverCard],
        }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <ComplaintCard
          index={1}
          value={feverCard}
          onPatch={vi.fn()}
          onRemove={vi.fn()}
          onRequestCollapse={onRequestCollapse}
          isEditing
          token="test-token"
        />
      </RxFormProvider>
    );

    const outside = document.createElement("button");
    outside.setAttribute("aria-label", "Toggle free-text notes");
    document.body.appendChild(outside);

    vi.useFakeTimers();
    const input = screen.getByLabelText("Temperature in degrees Fahrenheit");
    fireEvent.focus(input);
    fireEvent.blur(input, { relatedTarget: outside });
    act(() => {
      vi.runAllTimers();
    });
    expect(onRequestCollapse).not.toHaveBeenCalled();

    outside.remove();
    vi.useRealTimers();
  });

  it("steps fever temperature with increment and decrement arrows", () => {
    const onPatch = vi.fn();
    const feverCard = createEmptyComplaint();
    feverCard.name = "Fever";
    feverCard.measuredBy = "Home";
    feverCard.temperature = 38.5;
    feverCard.temperatureUnit = "C";
    feverCard.feverGrade = "moderate";

    const { rerender } = renderCard(feverCard, { onPatch });

    fireEvent.click(
      screen.getByRole("button", { name: "Increase temperature" })
    );
    expect(onPatch).toHaveBeenCalledWith(1, {
      temperature: 38.6,
      temperatureUnit: "C",
      feverGrade: "moderate",
    });

    const steppedCard = { ...feverCard, temperature: 38.6 };
    rerender(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={{
          ...createEmptyRxFormFields(),
          complaints: [priorComplaint, steppedCard],
        }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <ComplaintCard
          index={1}
          value={steppedCard}
          onPatch={onPatch}
          onRemove={vi.fn()}
          isEditing
          token="test-token"
        />
      </RxFormProvider>
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Decrease temperature" })
    );
    expect(onPatch).toHaveBeenLastCalledWith(1, {
      temperature: 38.5,
      temperatureUnit: "C",
      feverGrade: "moderate",
    });
  });

  it("commits fever temperature on blur without clamping mid-keystroke", () => {
    const onPatch = vi.fn();
    const feverCard = createEmptyComplaint();
    feverCard.name = "Fever";

    renderCard(feverCard, { onPatch });

    const input = screen.getByLabelText("Temperature in degrees Fahrenheit");
    fireEvent.change(input, { target: { value: "1" } });
    fireEvent.change(input, { target: { value: "10" } });
    fireEvent.change(input, { target: { value: "101" } });
    expect(onPatch).not.toHaveBeenCalled();

    fireEvent.blur(input);

    expect(onPatch).toHaveBeenCalledTimes(1);
    expect(onPatch).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        temperature: 101,
        temperatureUnit: "F",
        feverGrade: "moderate",
      })
    );
  });
});

describe("ComplaintCard per-complaint photos (sdp-03)", () => {
  it("renders a compact Photos affordance filtered to this complaint", () => {
    const fields = createEmptyRxFormFields();
    const complaint = createEmptyComplaint();
    complaint.name = "Rash";
    fields.complaints = [complaint];

    const shellAttachments = [
      {
        id: "c-photo",
        prescription_id: "rx-1",
        file_path: `doc-1/rx-1/subjective/${complaint.id}/uuid-rash.jpg`,
        file_type: "image/jpeg",
        caption: null,
        uploaded_at: "2026-06-25T00:00:00Z",
      },
      {
        id: "other-photo",
        prescription_id: "rx-1",
        file_path: "doc-1/rx-1/subjective/other-cmp/uuid-other.jpg",
        file_type: "image/jpeg",
        caption: null,
        uploaded_at: "2026-06-25T00:00:00Z",
      },
    ];

    const prescriptionIdRef = { current: "rx-1" as string | null };
    const shell = {
      loading: false,
      initialFields: fields,
      entryMode: "structured" as const,
      setEntryMode: vi.fn(),
      prescription: null,
      setPrescription: vi.fn(),
      prescriptionIdRef,
      attachments: shellAttachments,
      setAttachments: vi.fn(),
      setInitialFields: vi.fn(),
      generateInstanceIds: (n: number) =>
        Array.from({ length: n }, (_, i) => `m-${i}`),
      instanceIdSeqRef: { current: 0 },
      medicineInstanceIds: ["m-0"],
      setMedicineInstanceIds: vi.fn(),
      subjectiveSectionOrder: [],
      setSubjectiveSectionOrder: vi.fn(),
      subjectiveSectionCollapsed: {},
      setSubjectiveSectionCollapsed: vi.fn(),
      subjectiveSectionHidden: [],
      setSubjectiveSectionHidden: vi.fn(),
      objectiveDefaults: null,
      setObjectiveDefaults: vi.fn(),
      planDefaults: null,
      setPlanDefaults: vi.fn(),
      assessmentDefaults: null,
      setAssessmentDefaults: vi.fn(),
      providerProps: {
        key: "test",
        appointmentId: "appt-1",
        patientId: "pat-1",
        token: "test-token",
        entryMode: "structured" as const,
        initialFields: fields,
        autosaveEnabled: false,
        prescriptionIdRef,
        onPrescriptionCreated: vi.fn(),
      },
    };

    render(
      <RxFormProvider
        appointmentId="appt-1"
        patientId="pat-1"
        token="test-token"
        entryMode="structured"
        initialFields={fields}
        autosaveEnabled={false}
        prescriptionIdRef={prescriptionIdRef}
        onPrescriptionCreated={() => {}}
      >
        <PrescriptionFormShellProvider value={shell as never}>
          <ComplaintCard
            index={0}
            value={complaint}
            onPatch={vi.fn()}
            onRemove={vi.fn()}
            isEditing
            token="test-token"
          />
        </PrescriptionFormShellProvider>
      </RxFormProvider>
    );

    const strip = screen.getByTestId(`complaint-photos-${complaint.id}`);
    expect(strip).toBeInTheDocument();
    expect(screen.getByText("Photos")).toBeInTheDocument();
    expect(
      screen.getAllByTestId(`complaint-photos-${complaint.id}-item`)
    ).toHaveLength(1);
  });
});

describe("ComplaintCard Refine with AI", () => {
  it("calls onRefine from the header button and does not toggle the card", () => {
    const onRefine = vi.fn();
    const onRequestEdit = vi.fn();
    render(
      <ComplaintCard
        index={0}
        value={baseComplaint}
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        isEditing={false}
        onRequestEdit={onRequestEdit}
        onRefine={onRefine}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Refine complaint 1 with AI/i })
    );
    expect(onRefine).toHaveBeenCalledWith(0);
    expect(onRequestEdit).not.toHaveBeenCalled();
  });
});
