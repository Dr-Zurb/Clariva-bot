import { describe, expect, it } from "vitest";
import { namingWordsOf } from "@/lib/cockpit/complaint-own-words";
import { parseComplaintText } from "@/lib/cockpit/parse-complaint-text";

/** "severity=severe, laterality=Left": the boxes a typed complaint fills. */
function boxes(typed: string): string {
  return Object.entries(parseComplaintText(typed).patch)
    .filter(([key, value]) => value != null && key !== "temperatureUnit" && key !== "feverGrade")
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join(", ");
}

describe("a word fills a box only when it is about the card's own complaint", () => {
  it.each([
    "fever with severe headache",
    "fever severe headache",
    "fever with severe body ache",
    "bukhar ke sath severe sir dard",
    "loose motions with severe weakness",
    "weakness with severe body ache",
    "knee pain with severe swelling",
    "knee pain with severe knee swelling",
    "knee pain, left shoulder problem",
    "back pain left leg numbness",
    "chest pain left arm heaviness",
    "pain abdomen with burning urine",
    "headache with burning eyes",
    "headache, burning xyz",
    "cough with dry mouth",
    "rash with red eyes",
  ])("%s → nothing", (typed) => {
    expect(boxes(typed)).toBe("");
  });

  it.each([
    ["right ear pain with left ear discharge", "laterality=Right"],
    ["ear pain left with mild fever", "laterality=Left"],
    ["headache severe with vomiting", "severity=severe"],
    ["severe swelling and pain in left knee", "laterality=Left"],
    ["knee pain after a fall, severe", "severity=severe"],
    ["knee and ankle pain severe", "severity=severe"],
    ["weakness and numbness in left arm", "laterality=Left"],
    ["pain in left armpit", "laterality=Left"],
    ["cold with yellow nasal discharge", "color=yellow"],
    ["cough with yellow sputum", "character=productive, color=yellow"],
    ["headache, left sided, throbbing, with nausea", "character=Throbbing, laterality=Left"],
    ["knee pain, severe, worse on walking", "aggravating=walking, severity=severe"],
    ["rash over face and arms, red, itchy", "character=red, location=face and arms"],
  ])("%s → %s", (typed, expected) => {
    expect(boxes(typed)).toBe(expected);
  });
});

describe("what is denied never fills a box", () => {
  it.each([
    "loose motions without blood",
    "loose motions, no blood or mucus",
    "vomiting no blood",
    "cough without yellow sputum",
    "headache not at night",
    "chest pain not on exertion",
    "fever not constant",
    "dizziness not spinning",
    "knee pain not so severe",
    "knee pain less severe now",
    "back pain not radiating to leg",
    "knee pain not worse on walking",
    "knee pain not relieved by rest",
    "knee pain no relief with rest",
    "ghutne me dard raat ko nahi",
    "dard severe nahi hai ghutne me",
  ])("%s → nothing", (typed) => {
    expect(boxes(typed)).toBe("");
  });

  it.each([
    ["burning urination no blood", "character=burning"],
    ["headache not throbbing, dull", "character=Dull"],
    ["knee pain not left, right", "laterality=Right"],
    ["pain is not severe in left knee", "laterality=Left"],
    ["headache not only at night", "timing=Night"],
    ["bukhar 102 utar nahi raha", "temperature=102"],
  ])("%s → %s", (typed, expected) => {
    expect(boxes(typed)).toBe(expected);
  });
});

describe("what helps is not what makes it worse", () => {
  it.each([
    ["chest pain relieved at rest", "relieving=Rest"],
    [
      "chest pain worse with exertion relieved by rest",
      "aggravating=Exertion, relieving=Rest, timing=On exertion",
    ],
    ["headache subsides after sleep", "relieving=sleep"],
    ["knee pain less at night", ""],
    ["ghutne me dard raat ko kam", ""],
  ])("%s → %s", (typed, expected) => {
    expect(boxes(typed)).toBe(expected);
  });
});

describe("two answers for one box leave it empty", () => {
  it.each([
    ["knee pain mild to moderate", ""],
    ["left knee pain mild, right knee pain severe", ""],
    ["pain in left knee and right shoulder", ""],
    ["pain in left and right knee", "laterality=Both"],
    ["pain in both knees, left more", "laterality=Both"],
  ])("%s → %s", (typed, expected) => {
    expect(boxes(typed)).toBe(expected);
  });
});

describe("namingWordsOf", () => {
  it.each([
    ["severe at night", []],
    ["5 times, watery", []],
    ["yellow sputum", ["sputum"]],
    ["severe knee pain on walking", ["knee", "pain"]],
  ])("%s", (text, expected) => {
    expect(namingWordsOf(text)).toEqual(expected);
  });
});
