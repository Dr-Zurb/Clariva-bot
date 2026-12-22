import { describe, expect, it } from "vitest";
import type { DoctorMedicineCombo } from "@/lib/api/doctor-medicine-combos";
import {
  formatMedicineComboLine,
  rxMedicineFromComboLine,
} from "@/lib/cockpit/medicine-combo-line";
import { rxMedicineFromCombo } from "@/lib/cockpit/rx-medicine-from-capture";

const PARACETAMOL: DoctorMedicineCombo = {
  medicineName: "Paracetamol",
  nameKey: "paracetamol",
  dosage: "650 mg",
  doseQty: 1,
  doseUnit: "tab",
  frequencyCode: "TID",
  frequency: "1-1-1",
  durationValue: 5,
  durationUnit: "days",
  duration: "5 days",
  foodTiming: "after_food",
  routeCode: "oral",
  route: "Oral",
  form: "tablet",
  drugMasterId: "11111111-1111-1111-1111-111111111111",
  useCount: 9,
  lastUsedAt: "2026-12-01T00:00:00Z",
};

const with_ = (over: Partial<DoctorMedicineCombo>): DoctorMedicineCombo => ({
  ...PARACETAMOL,
  ...over,
});

describe("formatMedicineComboLine", () => {
  it("writes form, name, strength and the rest, with the timing once", () => {
    expect(formatMedicineComboLine(PARACETAMOL)).toBe(
      "Tab Paracetamol 650 mg 1 tab 1-1-1 5 days After food"
    );
    expect(formatMedicineComboLine(with_({ frequency: "" }))).toBe(
      "Tab Paracetamol 650 mg 1 tab TID 5 days After food"
    );
  });

  it("does not repeat a form the name already says", () => {
    expect(
      formatMedicineComboLine(with_({ medicineName: "Tab Dolo" }))
    ).toMatch(/^Tab Dolo 650 mg/);
  });

  it("shows a route that is not oral", () => {
    expect(
      formatMedicineComboLine(
        with_({
          medicineName: "Ceftriaxone",
          form: "injection",
          dosage: "1 g",
          doseQty: null,
          doseUnit: null,
          foodTiming: null,
          routeCode: "IM",
          route: "IM · Deltoid",
        })
      )
    ).toBe("Inj Ceftriaxone 1 g 1-1-1 5 days IM Deltoid");
  });
});

describe("rxMedicineFromComboLine", () => {
  it("shows a half dose in the timing and follows a changed dose", () => {
    const half = with_({ doseQty: 0.5, frequencyCode: "BID", frequency: "1-0-1" });
    const halfLine = formatMedicineComboLine(half);
    expect(halfLine).toContain("½ tab ½-0-½");
    expect(rxMedicineFromComboLine(half, `${halfLine} at 9`)).toMatchObject({
      doseQty: 0.5,
      doseSchedule: "1-0-1",
    });
    expect(
      rxMedicineFromComboLine(half, halfLine.replace("½ tab", "1 tab"))
    ).toMatchObject({ doseQty: 1, doseSchedule: "1-0-1", frequency: "1-0-1" });
    expect(
      rxMedicineFromComboLine(half, halfLine.replace("½-0-½", "0-0-½"))
    ).toMatchObject({ doseQty: 0.5, frequencyCode: "OD", doseSchedule: "0-0-1" });
  });

  const line = formatMedicineComboLine(PARACETAMOL);
  const habit = rxMedicineFromCombo(PARACETAMOL);

  it("adds the habit itself when the line is untouched", () => {
    expect(rxMedicineFromComboLine(PARACETAMOL, line)).toEqual(habit);
    expect(rxMedicineFromComboLine(PARACETAMOL, `${line} `)).toEqual(habit);
  });

  it("changes only the days when only the days were edited", () => {
    expect(
      rxMedicineFromComboLine(PARACETAMOL, line.replace("5 days", "3 days"))
    ).toEqual({ ...habit, durationValue: 3, duration: "3 days" });
  });

  it("changes the strength and keeps the catalog link", () => {
    const medicine = rxMedicineFromComboLine(
      PARACETAMOL,
      line.replace("650 mg", "500 mg")
    );
    expect(medicine).toEqual({ ...habit, dosage: "500 mg" });
  });

  it("leaves out what the doctor deleted", () => {
    expect(
      rxMedicineFromComboLine(PARACETAMOL, line.replace(" After food", ""))
    ).toEqual({ ...habit, foodTiming: null });
    expect(
      rxMedicineFromComboLine(PARACETAMOL, line.replace(" 5 days", ""))
        ?.durationValue
    ).toBeNull();
  });

  it("replaces the whole timing, not half of it", () => {
    const medicine = rxMedicineFromComboLine(
      PARACETAMOL,
      line.replace("1-1-1", "1-0-1")
    );
    expect(medicine).toMatchObject({
      frequencyCode: "BID",
      frequency: "1-0-1",
      doseSchedule: "1-0-1",
      durationValue: 5,
    });
  });

  it("keeps words added at the end as instructions", () => {
    expect(
      rxMedicineFromComboLine(PARACETAMOL, `${line} if fever`)
    ).toMatchObject({ dosage: "650 mg", instructions: "if fever" });
  });

  it("is an ordinary typed line once it names another medicine", () => {
    expect(
      rxMedicineFromComboLine(
        PARACETAMOL,
        line.replace("Paracetamol", "Ibuprofen")
      )
    ).toBeNull();
    expect(rxMedicineFromComboLine(PARACETAMOL, "")).toBeNull();
  });

  it.each([
    ["a paired strength", with_({ dosage: "500/125 mg" }), "500/125 mg"],
    ["a syrup", with_({ form: "syrup", dosage: "125mg/5ml", doseQty: 5, doseUnit: "ml" }), "125mg/5ml"],
    ["no unit", with_({ dosage: "650" }), "650"],
    ["an odd strength", with_({ dosage: "500 mg + 125 mg" }), "500 mg + 125 mg"],
  ])("keeps %s when nothing was changed", (_label, combo, dosage) => {
    expect(
      rxMedicineFromComboLine(combo, formatMedicineComboLine(combo))?.dosage
    ).toBe(dosage);
  });

  it("never keeps the old strength when an unreadable one was edited", () => {
    const combo = with_({ dosage: "500 mg + 125 mg" });
    const edited = formatMedicineComboLine(combo).replace("125 mg", "62.5 mg");
    const medicine = rxMedicineFromComboLine(combo, edited);
    expect(medicine?.dosage).not.toContain("125");
    expect(medicine?.instructions).toContain("62.5 mg");
  });

  it("lets the text decide when the timing was free text", () => {
    const combo = with_({ frequencyCode: "CUSTOM", frequency: "alternate days" });
    const medicine = rxMedicineFromComboLine(
      combo,
      formatMedicineComboLine(combo).replace("alternate days", "TID")
    );
    expect(medicine?.frequencyCode).toBe("TID");
    expect(medicine?.frequency).not.toContain("alternate");
  });
});
