/** Which saved templates a section's search box offers (TPL-D1). Dummy values only. */

import { describe, expect, it } from "vitest";
import {
  matchSectionTemplates,
  previewTemplateItems,
} from "@/lib/cockpit/section-template-suggestions";
import type { DoctorRxTemplate } from "@/types/rx-template";

function medicines(id: string, name: string, names: string[] = ["Dummy tab"]): DoctorRxTemplate {
  return {
    id,
    name,
    scope: "medicines",
    medicines_json: names.map((medicineName) => ({ medicineName })),
  } as unknown as DoctorRxTemplate;
}

const match = (query: string, templates: DoctorRxTemplate[]) =>
  matchSectionTemplates({ query, templates, scope: "medicines" });

describe("matchSectionTemplates", () => {
  it("waits for two letters", () => {
    const templates = [medicines("1", "Viral fever")];
    expect(match("v", templates)).toEqual([]);
    expect(match(" vi ", templates)).toHaveLength(1);
  });

  it("matches the template's name, not what is inside it", () => {
    expect(match("dummy", [medicines("1", "Viral fever")])).toEqual([]);
  });

  it("shows three at most, the closest name first", () => {
    const rows = match("fever", [
      medicines("1", "Viral fever"),
      medicines("2", "Fever with cough"),
      medicines("3", "Dengue fever"),
      medicines("4", "FEVER"),
    ]);
    expect(rows.map((row) => row.label)).toEqual(["FEVER", "Fever with cough", "Viral fever"]);
  });

  it("says it is a template, how much is inside and what", () => {
    const [row] = match("viral", [medicines("1", "Viral fever", ["A", "B", "C", "D", "E"])]);
    expect(row).toMatchObject({
      id: "template:1",
      badge: "Template · 5 medicines",
      detail: "A, B, C, D, +1",
      pickOnly: true,
    });
  });

  it("uses the singular for one", () => {
    expect(match("viral", [medicines("1", "Viral fever")])[0]?.badge).toBe(
      "Template · 1 medicine",
    );
  });

  it("names the exam systems and the family members", () => {
    const exam = {
      id: "e",
      name: "Normal exam",
      scope: "exam_systemic",
      objective_json: {
        examinationJson: [{ systemId: "cvs", status: "normal", findings: [], notes: null }],
      },
    } as unknown as DoctorRxTemplate;
    const [examRow] = matchSectionTemplates({
      query: "normal",
      templates: [exam],
      scope: "exam_systemic",
    });
    expect(examRow?.badge).toBe("Template · 1 system");
    expect(examRow?.detail).toBeTruthy();

    const family = {
      id: "f",
      name: "Diabetic family",
      scope: "family_history",
      subjective_json: {
        familyHistoryStructured: { relatives: { father: [{ id: "1", condition: "dm" }] } },
      },
    } as unknown as DoctorRxTemplate;
    const [familyRow] = matchSectionTemplates({
      query: "diab",
      templates: [family],
      scope: "family_history",
    });
    expect(familyRow?.detail).toMatch(/^Father: /);
  });
});

describe("previewTemplateItems", () => {
  it("shows four and counts the rest", () => {
    expect(previewTemplateItems(["A", "B"])).toBe("A, B");
    expect(previewTemplateItems(["A", "B", "C", "D", "E", "F"])).toBe("A, B, C, D, +2");
  });
});
