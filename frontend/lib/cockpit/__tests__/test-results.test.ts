import { describe, it, expect } from "vitest";
import {
  deriveTestResults,
  formatTestResultRefRange,
  normalizeTestResults,
  parseTestResultRefRange,
} from "@/lib/cockpit/test-results";
import type { TestResultRow } from "@/types/prescription";

const HBA1C: TestResultRow = {
  id: "r1",
  source: "patient_report",
  name: "HbA1c",
  value: "7.8",
  unit: "%",
  date: "2026-06-10",
  interpretation: "high",
  notes: "fasting",
};

const RBS: TestResultRow = {
  id: "r2",
  source: "in_clinic_poc",
  name: "RBS",
  value: "180",
  unit: "mg/dL",
};

describe("normalizeTestResults (obj-20)", () => {
  it("drops rows with empty name or bad source and collapses empty strings to null", () => {
    const result = normalizeTestResults([
      { id: "a", source: "patient_report", name: "  " },
      { id: "b", source: "bogus", name: "X" } as unknown as TestResultRow,
      {
        id: " r1 ",
        source: "in_clinic_poc",
        name: " RBS ",
        value: " 180 ",
        unit: "",
        date: "  ",
        interpretation: "weird" as unknown as TestResultRow["interpretation"],
        notes: "  high  ",
      },
    ]);
    expect(result).toEqual([
      {
        id: "r1",
        source: "in_clinic_poc",
        name: "RBS",
        value: "180",
        unit: null,
        date: null,
        interpretation: null,
        notes: "high",
        reportId: null,
        refLow: null,
        refHigh: null,
        refText: null,
        method: null,
      },
    ]);
  });

  it("preserves reportId + reference-range fields (rpt-02/03)", () => {
    const result = normalizeTestResults([
      {
        id: "r1",
        source: "patient_report",
        name: "Hb",
        value: "9.5",
        unit: "g/dL",
        reportId: "rep-1",
        refLow: 12,
        refHigh: 16,
        refText: "12–16",
      },
    ]);
    expect(result[0]).toMatchObject({
      reportId: "rep-1",
      refLow: 12,
      refHigh: 16,
      refText: "12–16",
    });
  });

  it("returns [] for non-array input", () => {
    expect(normalizeTestResults(null)).toEqual([]);
    expect(normalizeTestResults(undefined)).toEqual([]);
  });

  it("preserves row order", () => {
    const result = normalizeTestResults([RBS, HBA1C]);
    expect(result.map((r) => r.id)).toEqual(["r2", "r1"]);
  });

  it("preserves method", () => {
    const result = normalizeTestResults([
      { id: "r1", source: "patient_report", name: "HbA1c", method: "  HPLC  " },
    ]);
    expect(result[0]?.method).toBe("HPLC");
  });
});

describe("deriveTestResults (OBJ-D2)", () => {
  it("renders rows in array order with name/value/unit/interpretation/date/notes", () => {
    expect(deriveTestResults([HBA1C, RBS])).toBe(
      ["HbA1c: 7.8 % (High) [2026-06-10] — fasting", "RBS: 180 mg/dL"].join(
        "\n"
      )
    );
  });

  it("renders a name-only row when no measurement is present", () => {
    expect(
      deriveTestResults([
        { id: "x", source: "in_clinic_poc", name: "Urine dipstick" },
      ])
    ).toBe("Urine dipstick");
  });

  it("leaves out tests that are not filled in yet", () => {
    const blank = { ...RBS, value: null };
    expect(deriveTestResults([blank, HBA1C])).toBe(
      "HbA1c: 7.8 % (High) [2026-06-10] — fasting"
    );
    expect(deriveTestResults([{ ...blank, unit: null, refText: "Negative" }])).toBe("");
    // A flag or a remark is a result, and a unit needs a value beside it.
    expect(deriveTestResults([{ ...blank, interpretation: "normal" }])).toBe("RBS (Normal)");
  });

  it("does not leak method into derived text", () => {
    expect(deriveTestResults([{ ...HBA1C, method: "HPLC" }])).toBe(
      "HbA1c: 7.8 % (High) [2026-06-10] — fasting"
    );
  });

  it("returns an empty string for an empty / all-dropped list", () => {
    expect(deriveTestResults([])).toBe("");
    expect(
      deriveTestResults([
        { id: "x", source: "bogus", name: "X" } as unknown as TestResultRow,
      ])
    ).toBe("");
  });
});

describe("format / parse TestResultRefRange", () => {
  it("formats numeric bounds and printed text", () => {
    expect(
      formatTestResultRefRange({ refLow: 12, refHigh: 17, refText: null })
    ).toBe("12–17");
    expect(
      formatTestResultRefRange({ refLow: 12, refHigh: null, refText: null })
    ).toBe("≥ 12");
    expect(
      formatTestResultRefRange({ refLow: 12, refHigh: 17, refText: "Negative" })
    ).toBe("Negative");
  });

  it("parses spans, inequalities, and printed text", () => {
    expect(parseTestResultRefRange("12-17")).toEqual({
      refLow: 12,
      refHigh: 17,
      refText: null,
    });
    expect(parseTestResultRefRange("≥ 12")).toEqual({
      refLow: 12,
      refHigh: null,
      refText: null,
    });
    expect(parseTestResultRefRange("Negative")).toEqual({
      refLow: null,
      refHigh: null,
      refText: "Negative",
    });
    expect(parseTestResultRefRange("")).toEqual({
      refLow: null,
      refHigh: null,
      refText: null,
    });
  });
});
