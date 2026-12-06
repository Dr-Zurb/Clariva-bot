import { describe, expect, it } from "vitest";
import {
  computeRxSafetyStripVisible,
  withCatalogRows,
} from "@/lib/ehr/use-rx-safety-surface";
import type { DrugMasterRow } from "@/types/drug-master";
import { ackKeyForAllergyMatch } from "@/components/ehr/AllergyClashBanner";
import { ackKeyForDdi } from "@/components/ehr/InteractionChips";

describe("computeRxSafetyStripVisible", () => {
  it("returns not visible when no matches and no DDIs", () => {
    expect(
      computeRxSafetyStripVisible({
        formAllergyMatches: [],
        medicineInstanceIds: ["m-1"],
        ddiInteractions: [],
        isAcked: () => false,
      }),
    ).toEqual({
      visible: false,
      clashesCount: 0,
      ddiCount: 0,
      deskAllergyCount: 0,
    });
  });

  it("counts unacked allergy clashes", () => {
    const result = computeRxSafetyStripVisible({
      formAllergyMatches: [
        {
          medicineIndex: 0,
          medicineName: "Penicillin",
          allergyId: "al-1",
          allergenMatched: "Penicillin",
          severity: "severe",
          reaction: null,
        },
      ],
      medicineInstanceIds: ["m-1"],
      ddiInteractions: [],
      isAcked: () => false,
    });
    expect(result.visible).toBe(true);
    expect(result.clashesCount).toBe(1);
  });

  it("hides acked clashes", () => {
    const result = computeRxSafetyStripVisible({
      formAllergyMatches: [
        {
          medicineIndex: 0,
          medicineName: "Penicillin",
          allergyId: "al-1",
          allergenMatched: "Penicillin",
          severity: "severe",
          reaction: null,
        },
      ],
      medicineInstanceIds: ["m-1"],
      ddiInteractions: [],
      isAcked: (key) => key === ackKeyForAllergyMatch("m-1", "al-1"),
    });
    expect(result.visible).toBe(false);
  });

  it("counts unacked DDIs", () => {
    const result = computeRxSafetyStripVisible({
      formAllergyMatches: [],
      medicineInstanceIds: ["m-1"],
      ddiInteractions: [
        {
          id: "ddi-1",
          drug_a_id: "a",
          drug_b_id: "b",
          severity: "major",
          description: "x",
          recommendation: "y",
          source: null,
          source_url: null,
        },
      ],
      isAcked: (key) => key === ackKeyForDdi("ddi-1"),
    });
    expect(result.visible).toBe(false);
    expect(result.ddiCount).toBe(0);
  });

  it("does not surface sidecar allergies after write-through", () => {
    const result = computeRxSafetyStripVisible({
      formAllergyMatches: [],
      medicineInstanceIds: ["m-1"],
      ddiInteractions: [],
      unacceptedDeskAllergies: [{ id: "desk:sub:0" }],
      isAcked: () => false,
    });
    expect(result.visible).toBe(false);
    expect(result.deskAllergyCount).toBe(0);
  });
});

describe("withCatalogRows", () => {
  const row = (id: string, name: string): DrugMasterRow => ({
    id,
    generic_name: name,
    brand_names: [],
    strength: null,
    form: null,
    route_default: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  });
  const catalog = [row("w", "Warfarin"), row("a", "Aspirin"), row("p", "Paracetamol")];

  it("adds the catalog rows the index lacks, and only those", () => {
    const index = new Map([["a", row("a", "Aspirin")]]);
    const next = withCatalogRows(index, catalog, ["a", "w"]);
    expect(next).not.toBe(index);
    expect(next.get("w")?.generic_name).toBe("Warfarin");
    expect(next.has("p")).toBe(false);
  });

  it("returns the same map when nothing is missing or found", () => {
    const index = new Map([["a", row("a", "Aspirin")]]);
    expect(withCatalogRows(index, catalog, ["a"])).toBe(index);
    expect(withCatalogRows(index, catalog, ["gone"])).toBe(index);
  });
});
