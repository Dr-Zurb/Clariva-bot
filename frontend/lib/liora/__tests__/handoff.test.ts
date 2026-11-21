import { describe, expect, it } from "vitest";

import { assertHaloSenseHandoff, buildHaloSenseSummary } from "@/lib/liora/handoff";

describe("Halo Sense page handoff", () => {
  it("builds a summary only from the fields the page lists", () => {
    const summary = buildHaloSenseSummary({ Caption: "hours" });
    expect(summary).toBe("Caption: hours");
    expect(summary).not.toContain("patient");
  });

  it("refuses a patient-list page and a one-patient page", () => {
    expect(() => assertHaloSenseHandoff("patient-list", { summary: "x" })).toThrow(/cannot take a summary/);
    expect(() => assertHaloSenseHandoff("one-patient", { fieldLabel: "Caption" })).toThrow(/cannot take a summary/);
    expect(() => assertHaloSenseHandoff("content", { summary: "Caption: hours" })).not.toThrow();
  });
});
