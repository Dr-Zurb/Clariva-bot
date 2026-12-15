import { describe, expect, it } from "vitest";
import { COMPLAINT_CATALOG } from "@/lib/cockpit/complaint-catalog";
import {
  detailsForLabel,
  isAlreadySaid,
  isDetailsKindChosen,
  isPlainListName,
  readDetailWords,
  understandComplaint,
} from "@/lib/cockpit/complaint-meaning";

function read(title: string): [string | null, string, string | null] {
  const { listName, category, side } = understandComplaint(title);
  return [listName, category, side];
}

describe("understandComplaint", () => {
  it("reads every name in the complaint list, and its other words, as itself", () => {
    const misread = COMPLAINT_CATALOG.flatMap((row) =>
      [row.name, ...row.synonyms]
        .filter((phrase) => {
          const meaning = understandComplaint(phrase);
          return meaning.listName !== row.name || meaning.category !== row.category;
        })
        .map((phrase) => `${phrase} → ${understandComplaint(phrase).listName}`),
    );
    expect(misread).toEqual([]);
  });

  it.each<[string, string | null, string, string | null]>([
    // The same complaint, however it is typed
    ["Pain in leg", "Leg pain", "pain", null],
    ["Pain in left leg", "Leg pain", "pain", "Left"],
    ["Lt leg pain", "Leg pain", "pain", "Left"],
    ["Baye pair me dard", "Leg pain", "pain", "Left"],
    ["R shoulder pain", "Shoulder pain", "pain", "Right"],
    ["B/l knee pain", "Knee pain", "pain", "Both"],
    ["Dono ghutno me dard", "Knee pain", "pain", "Both"],
    ["Left and right knee pain", "Knee pain", "pain", "Both"],
    ["Pet me dard", "Stomach pain", "pain", null],
    ["Pain abdomen", "Stomach pain", "pain", null],
    ["Headache left side", "Headache", "pain", "Left"],
    ["Pain in left side", "Side pain", "pain", "Left"],
    ["Hedache", "Headache", "pain", null],
    // Other complaints, in Hindi and short forms
    ["Bukhar", "Fever", "fever", null],
    ["Bukhar nahi utar raha", "Fever", "fever", null],
    ["Sukhi khansi", "Dry cough", "cough", null],
    ["Ulti", "Vomiting", "git", null],
    ["Dast", "Loose stools", "git", null],
    ["SOB", "Shortness of breath", "respiratory", null],
    ["Peshab me jalan", "Burning urination", "urinary", null],
    ["Neend nahi aati", "Difficulty sleeping", "mental", null],
    ["Kutte ne kaata", "Dog bite", "trauma", null],
    // Hindi letters
    ["पेट में दर्द", "Stomach pain", "pain", null],
    ["बाएं घुटने में दर्द", "Knee pain", "pain", "Left"],
    ["खाँसी", "Cough", "cough", null],
    ["खांसी", "Cough", "cough", null],
    ["ज़ुकाम", "Cold", "ent", null],
  ])("%s", (title, listName, category, side) => {
    expect(read(title)).toEqual([listName, category, side]);
  });

  it.each<[string, string | null, string]>([
    // Looks like one complaint, is another (or none)
    ["Foul smelling urine", null, "urinary"],
    ["Fatty liver", null, "default"],
    ["Cold hands and feet", null, "default"],
    ["Pet dog bite", "Dog bite", "trauma"],
    ["Pet scan report", null, "default"],
    ["Fit for duty certificate", null, "default"],
    ["Rash driving accident", null, "trauma"],
    ["Burning in feet", null, "default"],
    ["Cough with dry mouth", "Cough", "cough"],
    ["Knee swelling and back pain", "Back pain", "pain"],
    ["Fever no cough", "Fever", "fever"],
    ["Bukhar nahi hai bas khansi", "Cough", "cough"],
    // It says what was typed, never more
    ["UTI", null, "urinary"],
    ["Pain", null, "pain"],
    ["Cheek", null, "default"],
    ["Follow up", null, "default"],
    ["", null, "default"],
  ])("does not guess: %s", (title, listName, category) => {
    const meaning = understandComplaint(title);
    expect([meaning.listName, meaning.category]).toEqual([listName, category]);
  });

  it.each([
    "Right now having fever",
    "Left medicine, now fever",
    "Pain left knee and right shoulder",
    "Headache with left eye watering",
    "All right but weak",
  ])("takes no side from: %s", (title) => {
    expect(understandComplaint(title).side).toBeNull();
  });

  // What is typed first is the main complaint, unless the place is for both.
  it.each<[string, string | null, string]>([
    ["weakness with severe body ache", "Weakness", "default"],
    ["rash with red eyes", "Rash", "derm"],
    ["burning throat with cough", null, "ent"],
    ["swelling with pain in left knee", "Knee pain", "pain"],
    ["no severe pain but knee stiffness", "Stiffness", "default"],
    ["khansi, sujan absent", "Cough", "cough"],
  ])("%s → %s / %s", (title, listName, category) => {
    expect(understandComplaint(title)).toMatchObject({ listName, category });
  });

  it("does not let the spread change the complaint", () => {
    expect(read("Chest pain radiating to left arm")).toEqual(["Chest pain", "pain", null]);
    expect(read("Back pain going down to right leg")).toEqual(["Back pain", "pain", null]);
  });
});

describe("readDetailWords", () => {
  it.each([
    ["raat ko khansi", "at night khansi"],
    ["chalne par ghutne me dard", "worse on walking ghutne me dard"],
    ["knee pain on walking", "knee pain worse on walking"],
    ["back pain better on lying down", "back pain better on lying down"],
    ["back pain relieved on sitting", "back pain relieved on sitting"],
    ["lt leg pain", "left leg pain"],
    ["achanak sir dard", "sudden sir dard"],
    ["back pain going down to left leg", "back pain radiating to left leg"],
    ["fever going to 102", "fever going to 102"],
  ])("%s → %s", (typed, expected) => {
    expect(readDetailWords(typed)).toBe(expected);
  });
});

describe("details for …", () => {
  it("names the complaint, or the kind when the list has no such name", () => {
    expect(detailsForLabel("Pain in leg", null)).toBe("Leg pain");
    expect(detailsForLabel("UTI", null)).toBe("Urine");
    expect(detailsForLabel("Follow up", null)).toBe("General");
  });

  it("lets a type picked by hand win", () => {
    expect(isDetailsKindChosen("Pain in leg", "pain")).toBe(false);
    expect(isDetailsKindChosen("Pain in leg", null)).toBe(false);
    expect(isDetailsKindChosen("Pain in leg", "derm")).toBe(true);
    expect(detailsForLabel("Pain in leg", "derm")).toBe("Skin");
  });
});

describe("isAlreadySaid — the same complaint twice", () => {
  it.each([
    ["fever", "Fever"],
    ["bukhar", "Fever"],
    ["leg pain", "Pain in left leg"],
    ["baye pair me dard", "Left leg pain"],
    ["cough", "Dry cough at night"],
    ["लेग पेन", "लेग पेन"],
  ])("%s is already in %s", (typed, existing) => {
    expect(isAlreadySaid(typed, existing)).toBe(true);
  });

  it.each([
    ["left knee pain", "Right knee pain"],
    ["left knee pain", "Knee pain"],
    ["knee pain after fall", "Knee pain"],
    ["leg swelling", "Leg pain"],
    ["cough", "Fever with cough"],
    ["left arm pain", "Chest pain radiating to left arm"],
    ["follow up", "Report"],
  ])("%s is new next to %s", (typed, existing) => {
    expect(isAlreadySaid(typed, existing)).toBe(false);
  });
});

describe("isPlainListName", () => {
  it.each([
    ["left knee pain", true],
    ["cough and cold", true],
    ["knee pain after fall", false],
    ["follow up", false],
  ])("%s → %s", (title, expected) => {
    expect(isPlainListName(title)).toBe(expected);
  });
});
