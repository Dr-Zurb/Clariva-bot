/**
 * prescribe-pad pad-12 (PF-2): in Prescribe mode, results never name a SOAP
 * tab the doctor cannot see.
 */
import { describe, expect, it } from "vitest";

import { searchRxFields } from "@/lib/search/rx-fields";

const VISIT = "/dashboard/appointments/appt-1";

describe("searchRxFields wording (PF-2)", () => {
  it("names the Prescribe page for sections and vitals in Prescribe mode", () => {
    const family = searchRxFields("family", VISIT, { prescribePage: true }).find(
      (h) => h.id === "subjective.family_history",
    );
    expect(family?.subtitle).toBe("Rx pad");

    const spo2 = searchRxFields("spo2", VISIT, { prescribePage: true }).find(
      (h) => h.id === "objective.vitals.vitalsSpo2",
    );
    expect(spo2?.subtitle).toBe("Rx pad · Vitals");
  });

  it("no Prescribe-mode result names a SOAP tab", () => {
    for (const q of ["history", "exam", "diagnosis", "plan", "advice", "bp", "pulse"]) {
      for (const hit of searchRxFields(q, VISIT, { prescribePage: true })) {
        expect(hit.subtitle).not.toMatch(/Subjective|Objective|Assessment|\bPlan\b/);
      }
    }
  });

  it("SOAP mode keeps the SOAP tab names (PF-3)", () => {
    expect(
      searchRxFields("family", VISIT).find((h) => h.id === "subjective.family_history")
        ?.subtitle,
    ).toBe("Subjective");
    expect(
      searchRxFields("spo2", VISIT, { prescribePage: false }).find(
        (h) => h.id === "objective.vitals.vitalsSpo2",
      )?.subtitle,
    ).toBe("Objective · Vitals");
  });

  it("the jump target is the same in both modes", () => {
    const soap = searchRxFields("spo2", VISIT).map((h) => h.routedTo);
    const page = searchRxFields("spo2", VISIT, { prescribePage: true }).map((h) => h.routedTo);
    expect(page).toEqual(soap);
  });
});
