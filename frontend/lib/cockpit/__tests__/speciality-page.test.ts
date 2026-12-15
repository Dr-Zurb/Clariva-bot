import { describe, expect, it } from "vitest";
import { ALL_EXAM_CARDS } from "@/lib/cockpit/exam-cards-page";
import { EXAM_CORE_SYSTEM_ORDER } from "@/lib/cockpit/exam-schema";
import {
  specialityPage,
  startingExamCards,
  type SpecialityPage,
} from "@/lib/cockpit/speciality-page";
import { MEDICAL_SPECIALTIES } from "@/lib/medical-specialties";

describe("the page a speciality starts with", () => {
  it("sorts all 112 the way the owner's plan does", () => {
    const counts: Partial<Record<SpecialityPage, number>> = {};
    for (const name of MEDICAL_SPECIALTIES) {
      const page = specialityPage(name);
      counts[page] = (counts[page] ?? 0) + 1;
    }
    expect(MEDICAL_SPECIALTIES).toHaveLength(112);
    expect(counts).toEqual({
      general: 65,
      gynae: 4,
      skin: 1,
      ent: 1,
      bones: 5,
      children: 13,
      surgery: 18,
      psychiatry: 5,
    });
  });

  it("puts newborn care with children, not with pregnancy", () => {
    expect(specialityPage("Neonatology")).toBe("children");
  });

  it.each(["Skin and hair clinic", "Dermatologist", "", "  ", null, undefined])(
    "gives %s the general page",
    (typed) => {
      expect(specialityPage(typed)).toBe("general");
      expect(startingExamCards(typed)).toEqual([...EXAM_CORE_SYSTEM_ORDER]);
    },
  );

  it("does not mind capitals or spaces", () => {
    expect(specialityPage(" dermatology ")).toBe("skin");
  });
});

describe("the exam cards a speciality starts with", () => {
  it.each([
    ["General Physician", ["general", "cvs", "resp", "abd", "cns"]],
    ["Pediatrics", ["general", "cvs", "resp", "abd", "cns"]],
    ["Dermatology", ["skin", "general"]],
    ["Otolaryngology (ENT)", ["ent", "general"]],
    ["Orthopedics", ["joints", "general", "cns"]],
    ["Rheumatology", ["joints", "skin", "general", "cvs", "resp", "abd", "cns"]],
    ["Obstetrics and Gynaecology", ["general", "abd"]],
    ["Psychiatry", ["cns", "general"]],
    ["Cardiology", ["cvs", "general", "resp", "abd", "cns"]],
    ["Pulmonology", ["resp", "general", "cvs", "abd", "cns"]],
    ["General Surgery", ["abd", "general", "cvs", "resp", "cns"]],
    ["Neurology", ["cns", "general", "cvs", "resp", "abd"]],
  ])("%s: %j", (speciality, cards) => {
    expect(startingExamCards(speciality)).toEqual(cards);
  });

  it("gives every speciality real cards, General among them, and none twice", () => {
    const known = ALL_EXAM_CARDS.map((card) => card.systemId);
    for (const name of MEDICAL_SPECIALTIES) {
      const cards = startingExamCards(name);
      expect(cards, name).toContain("general");
      expect(new Set(cards).size, name).toBe(cards.length);
      for (const card of cards) expect(known, `${name}: ${card}`).toContain(card);
    }
  });

  it("knows every name it lists", () => {
    const sorted = MEDICAL_SPECIALTIES.filter((name) => {
      const cards = startingExamCards(name);
      return cards.join() !== EXAM_CORE_SYSTEM_ORDER.join();
    });
    // 4 gynae, 1 skin, 1 ENT, 5 bones, 5 psychiatry, and 24 with their organ first.
    expect(sorted).toHaveLength(40);
  });
});
