/**
 * The allergy search filters `{ value, label }` options. Typing an allergen
 * that is not a catalogue label used to crash the visit screen (the filter
 * read search terms the bare options do not carry). Found in the prescribe-pad
 * close gate (pad-15); the section is shared by both writing modes.
 */
import { describe, expect, it } from "vitest";
import {
  COMMON_ALLERGEN_CATALOG,
  filterCommonAllergenOptions,
} from "@/lib/cockpit/common-allergens";

const OPTIONS = COMMON_ALLERGEN_CATALOG.map((def) => ({ value: def.value, label: def.label }));

describe("filterCommonAllergenOptions", () => {
  it("does not throw for a name that is not a catalogue label", () => {
    expect(() => filterCommonAllergenOptions(OPTIONS, "Amoxicillin")).not.toThrow();
  });

  it("matches on a catalogue search term, not only the label", () => {
    const hits = filterCommonAllergenOptions(OPTIONS, "ibuprofen").map((o) => o.value);
    expect(hits).toContain("nsaids");
  });

  it("matches on the label", () => {
    const hits = filterCommonAllergenOptions(OPTIONS, "penic").map((o) => o.value);
    expect(hits).toEqual(["penicillin"]);
  });

  it("matches an option missing from the catalogue on its label", () => {
    const hits = filterCommonAllergenOptions([{ value: "x-custom", label: "Latex gloves" }], "latex");
    expect(hits.map((o) => o.value)).toEqual(["x-custom"]);
  });

  it("returns every option, sorted, for an empty query", () => {
    const all = filterCommonAllergenOptions(OPTIONS, "  ");
    expect(all).toHaveLength(OPTIONS.length);
    const labels = all.map((o) => o.label);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })));
  });
});
