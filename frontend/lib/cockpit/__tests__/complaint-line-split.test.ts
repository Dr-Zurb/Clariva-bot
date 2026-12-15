import { describe, expect, it } from "vitest";
import { splitComplaintLine } from "@/lib/cockpit/complaint-line-split";

/** "Fever [3 days] | Cough" */
function cards(line: string, options?: { isAssociated?: boolean }): string {
  return splitComplaintLine(line, options)
    .map(({ title, duration }) => (duration ? `${title} [${duration}]` : title))
    .join(" | ");
}

describe("splitComplaintLine", () => {
  it.each([
    ["fever, cough, cold 3 days", "Fever [3 days] | Cough [3 days] | Cold [3 days]"],
    ["fever cough cold 3 days", "Fever [3 days] | Cough [3 days] | Cold [3 days]"],
    ["3 din se bukhar, khansi, jukam", "Bukhar [3 days] | Khansi [3 days] | Jukam [3 days]"],
    ["बुखार, खांसी 3 दिन से", "बुखार [3 days] | खांसी [3 days]"],
    ["fever 3 days, cough 2 days", "Fever [3 days] | Cough [2 days]"],
    ["fever 3 days cough 2 days", "Fever [3 days] | Cough [2 days]"],
    ["fever 3 days, cough", "Fever [3 days] | Cough"],
    ["fever and cough", "Fever | Cough"],
    ["fever + cough", "Fever | Cough"],
    ["nausea/vomiting", "Nausea | Vomiting"],
    ["pet dard aur ulti", "Pet dard | Ulti"],
    ["fever, cough and cold 3 days", "Fever [3 days] | Cough and cold [3 days]"],
    ["weakness, leg pain", "Weakness | Leg pain"],
    ["headache left side vomiting", "Headache left side | Vomiting"],
    ["fever/cough/cold 3 days", "Fever [3 days] | Cough [3 days] | Cold [3 days]"],
    ["fever. cough. cold", "Fever | Cough | Cold"],
    ["leg pain, itching", "Leg pain | Itching"],
    ["fever, headache, itching", "Fever | Headache | Itching"],
    ["bukhar, raat ko khansi, jukam", "Bukhar | Raat ko khansi | Jukam"],
    ["fever, bhookh nahi lagti, kamzori", "Fever | Bhookh nahi lagti | Kamzori"],
    ["no appetite and weakness", "No appetite | Weakness"],
    // What follows "associated with" belongs to the complaint before it.
    [
      "cough, headache associated with nausea, vomiting 3 days",
      "Cough [3 days] | Headache associated with nausea, vomiting [3 days]",
    ],
  ])("%s → %s", (line, expected) => {
    expect(cards(line)).toBe(expected);
  });

  // A part that only says more stays with the complaint before it, as typed.
  it.each([
    ["fever, chills, headache 3 days", "Fever, chills [3 days] | Headache [3 days]"],
    ["fever + chills + headache", "Fever + chills | Headache"],
    ["fever, chills and rigors, headache", "Fever, chills and rigors | Headache"],
    ["fever, high grade, cough, cold", "Fever, high grade | Cough | Cold"],
    ["fever, temp 102, cough", "Fever, temp 102 | Cough"],
    ["fever, no cough, headache", "Fever, no cough | Headache"],
    ["cough, yellow sputum, fever", "Cough, yellow sputum | Fever"],
    ["knee pain, worse at night, fever", "Knee pain, worse at night | Fever"],
    ["ghutne me dard, chalne par zyada, bukhar", "Ghutne me dard, chalne par zyada | Bukhar"],
    ["bukhar, sujan nahi, sir dard", "Bukhar, sujan nahi | Sir dard"],
    ["headache, left side, vomiting, 3 times", "Headache, left side | Vomiting, 3 times"],
    ["fever, 3 days, cough, 2 days", "Fever [3 days] | Cough [2 days]"],
    ["fever, left knee pain, swelling", "Fever | Left knee pain, swelling"],
    ["knee pain 3 days, swelling 1 day", "Knee pain [3 days] | Swelling [1 day]"],
  ])("%s → %s", (line, expected) => {
    expect(cards(line)).toBe(expected);
  });

  it.each([
    "Pain in left leg",
    "Cold and cough",
    "Cough/cold",
    "Fever with chills",
    "Fever with cough and cold",
    "Pain and swelling in left knee",
    "Pain, swelling in left knee",
    "Weakness and numbness in left leg",
    "Rash and itching on left arm",
    "Neck and shoulder pain",
    "Left and right knee pain",
    "Fever, high grade",
    "Fever, no cough",
    "Knee pain, worse at night",
    "Knee pain, chalne par zyada",
    "Cold feet pain",
    "Vomiting blood",
    "Headache associated with nausea, vomiting",
    "Fever a/w cough + cold",
    "Associated with nausea, vomiting",
    "Pain ++ swelling",
    "Left knee pain, swelling, stiffness",
    "Back pain, radiating to left leg, numbness",
    "Rash over face and arms, red, itchy",
    "Weakness, numbness, left leg",
    "Severe back pain h/o fall",
    "Cough, no fever and cold",
    // One part is not clear, so nothing is split
    "Fever, cough, xyz",
  ])("keeps one complaint on one card: %s", (line) => {
    expect(cards(line)).toBe(line);
  });

  // Nothing but symptoms is typed there, so a word it does not know is one too.
  it.each([
    ["halki sujan, jalan", "Halki sujan | Jalan"],
    ["redness, photophobia, xyz 2 days", "Redness [2 days] | Photophobia [2 days] | Xyz [2 days]"],
    ["nausea, vomiting and sweating", "Nausea | Vomiting | Sweating"],
    ["fever, 102, vomiting, 3 times", "Fever, 102 | Vomiting, 3 times"],
    ["nausea vomiting", "Nausea | Vomiting"],
    ["blood in stool", "Blood in stool"],
  ])("every comma starts a new associated symptom: %s", (line, expected) => {
    expect(cards(line, { isAssociated: true })).toBe(expected);
  });

  it("keeps a lone time on its own card", () => {
    expect(cards("knee pain 5 years, more since 1 week")).toBe(
      "Knee pain [5 years, more since 1 week]",
    );
  });
});
