/**
 * rxd-02 — MedicineRow two-state rendering (summary + editor).
 */

import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import MedicineRow, {
  type MedicineRowValue,
} from "@/components/consultation/MedicineRow";

vi.mock("@/components/ehr/DrugAutocomplete", () => ({
  default: ({
    inputId,
    value,
    placeholder,
  }: {
    inputId?: string;
    value: string;
    placeholder?: string;
  }) => (
    <input
      id={inputId}
      aria-label={placeholder ?? "Medicine name"}
      value={value}
      readOnly
      onChange={() => undefined}
    />
  ),
}));

function emptyRow(overrides: Partial<MedicineRowValue> = {}): MedicineRowValue {
  return {
    medicineName: "",
    dosage: "",
    route: "",
    frequency: "",
    duration: "",
    instructions: "",
    drugMasterId: null,
    frequencyCode: null,
    durationValue: null,
    durationUnit: null,
    routeCode: null,
    doseQty: null,
    doseUnit: null,
    form: null,
    foodTiming: null,
    ...overrides,
  };
}

function completeRow(
  overrides: Partial<MedicineRowValue> = {}
): MedicineRowValue {
  return emptyRow({
    medicineName: "Paracetamol",
    dosage: "500mg",
    frequency: "Three times daily",
    duration: "5 days",
    frequencyCode: "TID",
    durationValue: 5,
    durationUnit: "days",
    ...overrides,
  });
}

type RowProps = Partial<ComponentProps<typeof MedicineRow>>;

function renderRow(
  valueOverrides: Partial<MedicineRowValue> = {},
  propOverrides: RowProps = {}
) {
  const value =
    propOverrides.value ??
    ("medicineName" in valueOverrides &&
    valueOverrides.medicineName === "" &&
    !("frequencyCode" in valueOverrides)
      ? emptyRow(valueOverrides)
      : valueOverrides.medicineName || valueOverrides.frequencyCode
        ? { ...emptyRow(), ...valueOverrides }
        : completeRow(valueOverrides));

  const onChange = vi.fn();
  const onPatch = vi.fn();
  const onRemove = vi.fn();
  const onRequestEdit = vi.fn();
  const onRequestCollapse = vi.fn();

  const view = render(
    <MedicineRow
      index={2}
      value={value}
      onChange={onChange}
      onPatch={onPatch}
      onRemove={onRemove}
      token="test-token"
      onRequestEdit={onRequestEdit}
      onRequestCollapse={onRequestCollapse}
      {...propOverrides}
    />
  );

  return {
    ...view,
    value,
    onChange,
    onPatch,
    onRemove,
    onRequestEdit,
    onRequestCollapse,
  };
}

describe("MedicineRow summary mode", () => {
  it("renders the compact line when isEditing is false and the row is named", () => {
    renderRow({}, { isEditing: false });

    expect(
      screen.getByRole("button", { name: "Paracetamol — expand medication" })
    ).toBeInTheDocument();
    expect(screen.getByText("Paracetamol")).toBeInTheDocument();
    expect(screen.getByText(/500mg · TID · 5 days/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Dosage")).not.toBeInTheDocument();
  });

  it("keeps the strength on the line once a dose is set, closed and open", () => {
    const value = completeRow({
      dosage: "650 mg",
      doseQty: 1,
      doseUnit: "tab",
    });
    const { unmount } = renderRow({}, { value, isEditing: false });
    expect(screen.getByTestId("medicine-row-summary-2")).toHaveTextContent(
      "Paracetamol · 650 mg · 1 tab · TID · 5 days"
    );
    unmount();

    renderRow({}, { value, isEditing: true });
    expect(
      screen.getByTestId("medicine-row-collapse-header-2")
    ).toHaveTextContent("650 mg · 1 tab · TID · 5 days");
  });

  it("calls onRefine from the summary sparkles button without expanding", () => {
    const onRefine = vi.fn();
    const { onRequestEdit } = renderRow({}, { isEditing: false, onRefine });

    fireEvent.click(screen.getByRole("button", { name: /Refine medicine 3 with AI/i }));
    expect(onRefine).toHaveBeenCalledWith(2);
    expect(onRequestEdit).not.toHaveBeenCalled();
  });
});

describe("MedicineRow editor mode", () => {
  it("renders the full editor when isEditing is true", () => {
    renderRow({}, { isEditing: true });

    expect(screen.getByLabelText("Dosage")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /expand medication/i })
    ).not.toBeInTheDocument();
  });

  it("renders summary for an incomplete named row when isEditing is false", () => {
    renderRow({ medicineName: "Paracetamol" }, { isEditing: false });

    expect(
      screen.getByRole("button", { name: "Paracetamol — expand medication" })
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Dosage")).not.toBeInTheDocument();
  });
});

describe("MedicineRow tap to edit", () => {
  it("fires onRequestEdit with the row index when the summary row is clicked", () => {
    const { onRequestEdit } = renderRow({}, { isEditing: false });

    fireEvent.click(
      screen.getByRole("button", { name: "Paracetamol — expand medication" })
    );

    expect(onRequestEdit).toHaveBeenCalledTimes(1);
    expect(onRequestEdit).toHaveBeenCalledWith(2);
  });
});

describe("MedicineRow delete from summary", () => {
  it("fires onRemove and does not fire onRequestEdit when Delete is clicked", () => {
    const { onRemove, onRequestEdit } = renderRow({}, { isEditing: false });

    fireEvent.click(
      screen.getByRole("button", { name: "Delete medicine row" })
    );

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith(2);
    expect(onRequestEdit).not.toHaveBeenCalled();
  });
});

describe("MedicineRow collapse scroll (subj/obj parity)", () => {
  it("scrolls nearest on expand and does not scroll on collapse", () => {
    const scrollSpy = vi
      .spyOn(HTMLElement.prototype, "scrollIntoView")
      .mockImplementation(() => {});

    const {
      rerender,
      onRequestEdit,
      onRequestCollapse,
      onChange,
      onPatch,
      onRemove,
      value,
    } = renderRow({}, { isEditing: false });

    expect(scrollSpy).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "Paracetamol — expand medication" })
    );
    expect(onRequestEdit).toHaveBeenCalled();

    rerender(
      <MedicineRow
        index={2}
        value={value}
        onChange={onChange}
        onPatch={onPatch}
        onRemove={onRemove}
        token="test-token"
        isEditing
        onRequestEdit={onRequestEdit}
        onRequestCollapse={onRequestCollapse}
      />
    );

    expect(scrollSpy).toHaveBeenCalledWith({
      block: "nearest",
      behavior: "smooth",
    });

    scrollSpy.mockClear();

    rerender(
      <MedicineRow
        index={2}
        value={value}
        onChange={onChange}
        onPatch={onPatch}
        onRemove={onRemove}
        token="test-token"
        isEditing={false}
        onRequestEdit={onRequestEdit}
        onRequestCollapse={onRequestCollapse}
      />
    );

    expect(scrollSpy).not.toHaveBeenCalled();
    scrollSpy.mockRestore();
  });
});

describe("MedicineRow Esc in editor", () => {
  it("fires onRequestCollapse when Escape is pressed on a named row", () => {
    const { onRequestCollapse } = renderRow({}, { isEditing: true });

    fireEvent.keyDown(screen.getByLabelText("Dosage"), { key: "Escape" });

    expect(onRequestCollapse).toHaveBeenCalledTimes(1);
    expect(onRequestCollapse).toHaveBeenCalledWith(2);
  });

  it("fires onRequestCollapse when Escape is pressed on an incomplete named row", () => {
    const { onRequestCollapse } = renderRow(
      { medicineName: "Paracetamol" },
      { isEditing: true }
    );

    fireEvent.keyDown(screen.getByLabelText("Dosage"), { key: "Escape" });

    expect(onRequestCollapse).toHaveBeenCalledTimes(1);
    expect(onRequestCollapse).toHaveBeenCalledWith(2);
  });
});

describe("MedicineRow blur to outside", () => {
  it("fires onRequestCollapse when focus leaves the editor entirely on a complete row", () => {
    const onRequestCollapse = vi.fn();
    render(
      <>
        <MedicineRow
          index={2}
          value={completeRow()}
          onChange={vi.fn()}
          onPatch={vi.fn()}
          onRemove={vi.fn()}
          token="test-token"
          isEditing={true}
          onRequestCollapse={onRequestCollapse}
        />
        <button type="button">Outside focus</button>
      </>
    );

    const dosageInput = screen.getByLabelText("Dosage");
    const outsideButton = screen.getByRole("button", { name: "Outside focus" });

    fireEvent.focus(dosageInput);
    fireEvent.blur(dosageInput, { relatedTarget: outsideButton });

    expect(onRequestCollapse).toHaveBeenCalledTimes(1);
    expect(onRequestCollapse).toHaveBeenCalledWith(2);
  });
});

describe("MedicineRow read-only summary", () => {
  it("renders summary without tap affordances when isReadOnly is true", () => {
    renderRow({}, { isReadOnly: true });

    expect(screen.getByLabelText("Medicine row 3")).toHaveAttribute(
      "data-readonly",
      "true"
    );
    expect(
      screen.queryByRole("button", { name: /expand medication/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete medicine row" })
    ).not.toBeInTheDocument();
    expect(screen.getByText("Paracetamol")).toBeInTheDocument();
  });
});

describe("MedicineRow default behavior", () => {
  it("renders the editor unchanged when isEditing and callbacks are omitted", () => {
    const value = completeRow();
    render(
      <MedicineRow
        index={0}
        value={value}
        onChange={vi.fn()}
        onPatch={vi.fn()}
        onRemove={vi.fn()}
        token="test-token"
      />
    );

    expect(screen.getByLabelText("Dosage")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /expand medication/i })
    ).not.toBeInTheDocument();
  });
});

describe("MedicineRow dose schedule", () => {
  it("shows the half dose in the schedule chips and still saves the times", () => {
    const { onPatch } = renderRow(
      {
        frequencyCode: "OD",
        frequency: "1-0-0",
        doseSchedule: "1-0-0",
        doseQty: 0.5,
        doseUnit: "tab",
      },
      { isEditing: true }
    );

    expect(screen.queryByRole("button", { name: "1-0-0" })).toBeNull();
    expect(screen.getByRole("button", { name: "½-0-0" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    fireEvent.click(screen.getByRole("button", { name: "0-0-½" }));
    expect(onPatch).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ doseSchedule: "0-0-1", frequency: "0-0-1" })
    );
  });

  it("drops an old amount from the schedule when the dose changes", () => {
    const { onPatch } = renderRow(
      {
        frequencyCode: "BID",
        frequency: "2-0-2",
        doseSchedule: "2-0-2",
        doseQty: 2,
        doseUnit: "tab",
      },
      { isEditing: true }
    );

    fireEvent.change(screen.getByLabelText("Dose quantity"), {
      target: { value: "0.5" },
    });
    expect(onPatch).toHaveBeenCalledWith(2, {
      doseQty: 0.5,
      doseSchedule: "1-0-1",
      frequency: "1-0-1",
    });
  });

  it("shows 1-0-0 / 0-1-0 / 0-0-1 chips when frequency is OD", () => {
    renderRow(
      { frequencyCode: "OD", frequency: "Once daily" },
      { isEditing: true }
    );

    expect(
      screen.getByRole("group", { name: "Dose schedule" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1-0-0" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "0-1-0" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "0-0-1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Any" })).toBeInTheDocument();
  });

  it("shows BID meal-slot patterns and patches the selected schedule", () => {
    const { onPatch } = renderRow(
      { frequencyCode: "BID", frequency: "Twice daily" },
      { isEditing: true }
    );

    expect(screen.getByRole("button", { name: "1-0-1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1-1-0" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "0-1-1" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "1-0-1" }));
    expect(onPatch).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ doseSchedule: "1-0-1", frequency: "1-0-1" })
    );
  });

  it("auto-selects 1-1-1 when TID is tapped", () => {
    const { onPatch } = renderRow(
      { frequencyCode: "OD", frequency: "Once daily" },
      { isEditing: true }
    );

    fireEvent.click(screen.getByRole("button", { name: "TID" }));
    expect(onPatch).toHaveBeenCalledWith(
      2,
      expect.objectContaining({
        frequencyCode: "TID",
        doseSchedule: "1-1-1",
        frequency: "1-1-1",
      })
    );
  });

  it("hides the schedule row for STAT / SOS", () => {
    renderRow(
      { frequencyCode: "STAT", frequency: "STAT" },
      { isEditing: true }
    );
    expect(
      screen.queryByRole("group", { name: "Dose schedule" })
    ).not.toBeInTheDocument();
  });
});

describe("MedicineRow summary drag handle", () => {
  it("forwards dragHandleProps to the summary drag handle", () => {
    const onPointerDown = vi.fn();
    renderRow({}, { isEditing: false, dragHandleProps: { onPointerDown } });

    const dragHandle = screen
      .getByRole("button", { name: "Paracetamol — expand medication" })
      .querySelector("[aria-hidden='true']");
    expect(dragHandle).toBeTruthy();
    fireEvent.pointerDown(dragHandle!);
    expect(onPointerDown).toHaveBeenCalledTimes(1);
  });
});
