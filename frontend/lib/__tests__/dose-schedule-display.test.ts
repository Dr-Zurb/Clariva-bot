import { describe, expect, it } from "vitest";
import { doseScheduleTimes } from "@/lib/chart/chart-medication";
import { parseMedicineLine } from "@/lib/cockpit/medicine-line-parse";
import {
  mergeCatalogDrugIntoRxMedicine,
  rxMedicineFromDrugMaster,
  rxMedicineFromParsed,
} from "@/lib/cockpit/rx-medicine-from-capture";
import {
  doseScheduleForDisplay,
  formatDoseLabel,
  formatMedicineSigLine,
  formatMedicineSigWithStrength,
  strengthBesideDose,
} from "@/lib/medicineCodes";
import type { DrugMasterRow } from "@/types/drug-master";

describe("doseScheduleForDisplay", () => {
  it.each([
    ["1-0-0", 0.5, "tab", "½-0-0"],
    ["1-0-1", 0.25, "tab", "¼-0-¼"],
    ["1-1-1", 1.5, "tab", "1½-1½-1½"],
    ["1-0-1", 2, "cap", "2-0-2"],
    ["1-0-1", 1, "tab", "1-0-1"],
    ["1-0-1", "0.5", "tab", "½-0-½"],
    ["1-0-0", 0.5, null, "½-0-0"],
  ])("shows %s with dose %s %s as %s", (pattern, qty, unit, shown) => {
    expect(doseScheduleForDisplay(pattern, qty, unit)).toBe(shown);
  });

  it.each([
    ["1-0-1", 5, "ml"],
    ["1-0-1", 10, null],
    ["1-0-1", null, "tab"],
    ["2-0-1", 0.5, "tab"],
    ["Twice daily", 0.5, "tab"],
  ])("leaves %s with dose %s %s alone", (pattern, qty, unit) => {
    expect(doseScheduleForDisplay(pattern, qty, unit)).toBe(pattern);
  });

  it("reaches the sig line, except for readers that need the stored pattern", () => {
    const med = {
      doseQty: 0.5,
      doseUnit: "tab" as const,
      frequencyCode: "OD" as const,
      frequency: "1-0-0",
      doseSchedule: "1-0-0",
    };
    expect(formatMedicineSigLine(med)).toBe("½ tab · OD · ½-0-0");
    expect(formatMedicineSigLine(med, { storedSchedule: true })).toBe(
      "½ tab · OD · 1-0-0"
    );
  });
});

describe("typed schedules that carry the amount", () => {
  it.each(["½-0-½", "1/2-0-1/2", "0.5-0-0.5"])("reads %s as half, twice", (typed) => {
    expect(parseMedicineLine(`telma 40 ${typed}`)).toMatchObject({
      medicineName: "telma",
      dosage: "40",
      doseQty: 0.5,
      doseUnit: "tab",
      frequencyCode: "BID",
      doseSchedule: "1-0-1",
    });
  });

  it("does not reduce an uneven part dose to twice daily", () => {
    const parsed = parseMedicineLine("telma 40 mg 1-0-½");
    expect(parsed?.frequencyCode).toBeNull();
    expect(`${parsed?.medicineName} ${parsed?.instructions}`).toContain("1-0-½");
  });

  it("keeps a whole-number schedule that disagrees with the dose", () => {
    expect(parseMedicineLine("dolo 1 tab 2-0-2")).toMatchObject({
      doseQty: 1,
      doseSchedule: "2-0-2",
    });
  });
});

describe("doseScheduleTimes", () => {
  it("drops an even amount and keeps an uneven one", () => {
    expect(doseScheduleTimes("2-0-2")).toBe("1-0-1");
    expect(doseScheduleTimes("1-0-0")).toBe("1-0-0");
    expect(doseScheduleTimes("2-0-1")).toBe("2-0-1");
    expect(doseScheduleTimes(null)).toBeNull();
  });
});

describe("formatDoseLabel", () => {
  it.each([
    [0.5, "tab", "½ tab"],
    [1, "tab", "1 tab"],
    [1.5, "tab", "1½ tabs"],
    [2, "cap", "2 caps"],
    [0.5, "ml", "0.5 ml"],
  ])("writes %s %s as %s", (qty, unit, label) => {
    expect(formatDoseLabel(qty, unit)).toBe(label);
  });

  it("is read back by the line reader", () => {
    for (const [label, qty] of [["½ tab", 0.5], ["¼ tab", 0.25], ["1½ tabs", 1.5], ["2½ tabs", 2.5]] as const) {
      expect(parseMedicineLine(`telma 40 mg ${label} OD`)).toMatchObject({
        medicineName: "telma",
        doseQty: qty,
        doseUnit: "tab",
      });
    }
  });
});

describe("a catalogue strength that is really a dose", () => {
  const multivitamin = {
    id: "drug-1",
    generic_name: "Multivitamin",
    strength: "1tab",
    form: "tablet",
    route_default: "oral",
  } as DrugMasterRow;

  it("fills the dose, not the strength", () => {
    expect(rxMedicineFromDrugMaster(multivitamin)).toMatchObject({
      dosage: "",
      doseQty: 1,
      doseUnit: "tab",
    });
  });

  it("never replaces a typed dose or doses a syrup in tablets", () => {
    const merged = (line: string) =>
      mergeCatalogDrugIntoRxMedicine(
        rxMedicineFromParsed(parseMedicineLine(line)!),
        multivitamin
      );
    expect(merged("multivitamin ½ tab od")).toMatchObject({ dosage: "", doseQty: 0.5 });
    expect(merged("syp multivitamin od").doseQty).toBeNull();
  });

  it("is left out beside a real dose on already saved medicines", () => {
    expect(strengthBesideDose("1tab", 0.5, "tab")).toBe("");
    expect(strengthBesideDose("1 tablet", "0.5", "tab")).toBe("");
    expect(strengthBesideDose("1tab", null, "tab")).toBe("1tab");
    expect(strengthBesideDose("500 mg", 1, "tab")).toBe("500 mg");
    expect(
      formatMedicineSigWithStrength({ dosage: "1tab", doseQty: 0.5, doseUnit: "tab" })
    ).toBe("½ tab");
  });
});
