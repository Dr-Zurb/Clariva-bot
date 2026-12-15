import { describe, expect, it } from "vitest";
import type { DoctorInvestigationHabit } from "@/lib/api/doctor-investigation-habits";
import { parseInvestigationOrdersFromFlat } from "@/lib/cockpit/investigation-order-catalog";
import { matchInvestigationSuggestions } from "@/lib/cockpit/investigation-suggestions";
import type { DoctorRxTemplate } from "@/types/rx-template";

function habit(key: string, label: string, useCount = 1): DoctorInvestigationHabit {
  return {
    key,
    kind: key.split(":")[0] as DoctorInvestigationHabit["kind"],
    label,
    useCount,
    lastUsedAt: "2026-12-01T00:00:00Z",
  };
}

function template(name: string, investigations: string): DoctorRxTemplate {
  return { id: name, name, investigations } as DoctorRxTemplate;
}

const HABITS = [
  habit("panel:cbc", "CBC", 30),
  habit("panel:urine_routine", "Urine routine", 20),
  habit("custom:routine stool culture", "Routine stool culture", 2),
];
const TEMPLATES = [
  template("Routine test 2", "CBC; ESR; LFT; KFT; ECG"),
  template("CBC and fever", "CBC; LFT"),
];

function match(query: string, onRx = "", habits = HABITS, templates = TEMPLATES) {
  return matchInvestigationSuggestions({
    query,
    habits,
    templates,
    orders: parseInvestigationOrdersFromFlat(onRx),
  });
}

describe("matchInvestigationSuggestions", () => {
  it("waits for two letters, like medicines", () => {
    expect(match("c")).toEqual([]);
    expect(match("  ")).toEqual([]);
  });

  it("offers the doctor's tests and templates together, closest name first", () => {
    const rows = match("rout");
    expect(rows.map((r) => r.label)).toEqual([
      "Routine stool culture",
      "Routine test 2",
      "Urine routine",
    ]);
  });

  it("badges only the most used match, and only tests can be cleared", () => {
    const rows = match("rout");
    expect(rows.map((r) => r.badge)).toEqual([
      undefined,
      "Template · 5 tests",
      "Most frequent",
    ]);
    expect(rows.map((r) => r.clearable ?? false)).toEqual([true, false, true]);
  });

  it("shows what is inside a template", () => {
    expect(match("routine test")[0]?.detail).toBe("CBC, ESR, LFT, KFT / RFT, +1");
  });

  it("puts a full name match above a template that only starts with it", () => {
    expect(match("cbc").map((r) => r.label)).toEqual(["CBC", "CBC and fever"]);
  });

  it("finds a test by its other names but not by the word panel", () => {
    expect(match("hemogram").map((r) => r.label)).toEqual(["CBC"]);
    expect(match("panel")).toEqual([]);
  });

  it("does not offer a test already on the prescription", () => {
    expect(match("cbc", "CBC").map((r) => r.label)).toEqual(["CBC and fever"]);
  });

  it("shows at most three tests and three templates", () => {
    const many = Array.from({ length: 6 }, (_, i) => habit(`custom:fever ${i}`, `Fever ${i}`));
    const sets = Array.from({ length: 6 }, (_, i) => template(`Fever set ${i}`, "CBC"));
    expect(match("fever", "", many, sets)).toHaveLength(6);
  });
});
