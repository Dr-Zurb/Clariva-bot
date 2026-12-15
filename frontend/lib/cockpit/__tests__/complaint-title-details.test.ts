import { describe, expect, it } from "vitest";
import {
  finishTitle,
  followTitle,
  isNamedInTitle,
  isSaidInTitle,
  pickTitle,
  titleMismatches,
} from "@/lib/cockpit/complaint-title-details";
import type { Complaint } from "@/types/prescription";

function card(name: string, more: Partial<Complaint> = {}): Complaint {
  return { id: "c1", name, ...more };
}

describe("followTitle", () => {
  it("moves a box that still holds what the old title said", () => {
    expect(
      followTitle(card("Pain in left leg", { laterality: "Left", category: "pain" }), {
        name: "Pain in right leg",
      }),
    ).toEqual({ name: "Pain in right leg", laterality: "Right" });
  });

  it("empties the box when the new title no longer says it", () => {
    expect(
      followTitle(card("Severe headache", { severity: "severe", category: "pain" }), {
        name: "Headache",
      }),
    ).toEqual({ name: "Headache", severity: null });
  });

  it("leaves a box the doctor changed by hand", () => {
    expect(
      followTitle(card("Pain in left leg", { laterality: "Both", category: "pain" }), {
        name: "Pain in right leg",
      }),
    ).toEqual({ name: "Pain in right leg" });
  });

  it("does not fill a box again that the doctor emptied", () => {
    expect(
      followTitle(card("Severe headache", { severity: null, category: "pain" }), {
        name: "Severe headache daily",
      }),
    ).toEqual({ name: "Severe headache daily" });
  });

  it("keeps the saved type in step with the title", () => {
    expect(followTitle(card("Fever", { category: "fever" }), { name: "Cough" })).toEqual({
      name: "Cough",
      category: "cough",
    });
    expect(followTitle(card("Fever", { category: "fever" }), { name: "Xyz" })).toEqual({
      name: "Xyz",
      category: undefined,
    });
  });

  it("keeps a type the doctor picked by hand", () => {
    expect(
      followTitle(card("Knee problem", { category: "derm" }), { name: "Knee problem now" }),
    ).toEqual({ name: "Knee problem now" });
  });

  it("goes back to the understood type", () => {
    expect(followTitle(card("Knee pain", { category: "derm" }), { category: null })).toEqual({
      category: "pain",
    });
  });
});

describe("pickTitle", () => {
  it("keeps what the typed words had filled", () => {
    const typed = card("Severe left chest pa 3 days", { severity: "severe", laterality: "Left" });
    expect(pickTitle(typed, "Chest pain", "pain")).toEqual({
      name: "Chest pain",
      category: "pain",
      duration: "3 days",
      laterality: "Left side",
    });
  });

  it("fills only empty boxes from the new name", () => {
    expect(pickTitle(card("dry"), "Dry cough", "cough")).toMatchObject({ character: "dry" });
    expect(
      pickTitle(card("dry", { character: "barking", duration: "1 day" }), "Dry cough", "cough"),
    ).toEqual({ name: "Dry cough", category: "cough" });
  });
});

describe("finishTitle", () => {
  it("moves the days to an empty Duration", () => {
    expect(finishTitle(card("headache for 3 days"))).toEqual({
      name: "Headache",
      duration: "3 days",
    });
  });

  it("takes the same days out of the title", () => {
    expect(finishTitle(card("Headache for 3 days", { duration: "3d" }))).toEqual({
      name: "Headache",
    });
  });

  it("leaves different days where they are", () => {
    expect(finishTitle(card("Headache for 3 days", { duration: "2 days" }))).toEqual({});
  });

  it("tidies the spaces and the first letter, nothing else", () => {
    expect(finishTitle(card("pain in LEFT leg "))).toEqual({ name: "Pain in LEFT leg" });
    expect(finishTitle(card("Pain in leg"))).toEqual({});
  });
});

describe("isSaidInTitle", () => {
  it.each([
    ["Pain in left leg", { laterality: "Left" }, "laterality", true],
    ["Severe headache", { severity: "severe" }, "severity", true],
    ["Headache both sides", { laterality: "Both sides" }, "laterality", true],
    ["Fever 102F", { temperature: 102 }, "temperature", true],
    ["Dry cough", { character: "dry" }, "character", true],
    // In Hindi or shortened: the plain word still helps whoever reads it.
    ["Baye pair me dard", { laterality: "Left" }, "laterality", false],
    ["b/l knee pain", { laterality: "Both" }, "laterality", false],
    // Chosen by hand, or different.
    ["Leg pain", { laterality: "Left" }, "laterality", false],
    ["Pain in left leg", { laterality: "Right" }, "laterality", false],
    ["Pain in left leg after right hip surgery", { laterality: "Right" }, "laterality", false],
    ["Headache", {}, "severity", false],
  ] as const)("%s, %j → %s: %s", (name, more, key, expected) => {
    expect(isSaidInTitle(card(name, more as Partial<Complaint>), key)).toBe(expected);
  });

  it("reads a plain yes by the name of its box", () => {
    const fever = card("Fever, chills", { aggravating: "yes" });
    expect(isSaidInTitle(fever, "aggravating", "Chills")).toBe(true);
    expect(isSaidInTitle(card("Fever", { aggravating: "yes" }), "aggravating", "Chills")).toBe(false);
  });

  it("knows an associated symptom the title already names", () => {
    const headache = card("Headache associated with nausea");
    expect(isNamedInTitle(headache, "Nausea")).toBe(true);
    expect(isNamedInTitle(headache, "Vomiting")).toBe(false);
  });
});

describe("titleMismatches", () => {
  it("warns when the side differs", () => {
    expect(titleMismatches(card("Pain in left leg", { laterality: "Right" }))).toEqual([
      "Title says left, side box says right",
    ]);
    expect(titleMismatches(card("Baye pair me dard", { laterality: "Right" }))).toEqual([
      "Title says left, side box says right",
    ]);
    expect(titleMismatches(card("Both knees pain", { laterality: "Left" }))).toEqual([
      "Title says both, side box says left",
    ]);
  });

  it("warns when the days differ", () => {
    expect(titleMismatches(card("Headache for 3 days", { duration: "2 days" }))).toEqual([
      "Title says 3 days, duration says 2 days",
    ]);
  });

  it("stays quiet when they agree or one of them says nothing", () => {
    expect(titleMismatches(card("Pain in left leg", { laterality: "Left" }))).toEqual([]);
    expect(titleMismatches(card("Pain in left leg"))).toEqual([]);
    expect(titleMismatches(card("Leg pain", { laterality: "Left" }))).toEqual([]);
    expect(titleMismatches(card("Left lower back pain", { laterality: "Lower" }))).toEqual([]);
    expect(titleMismatches(card("Stomach pain left side", { laterality: "Upper left" }))).toEqual([]);
    expect(titleMismatches(card("Headache for 3 days", { duration: "3d" }))).toEqual([]);
  });
});
