import { describe, expect, it } from "vitest";
import {
  formatTitleWithDuration,
  readDurationText,
  takeComplaintDuration,
} from "@/lib/cockpit/complaint-time-text";

function take(line: string): [string, string | null] {
  const { title, duration } = takeComplaintDuration(line);
  return [title, duration];
}

describe("takeComplaintDuration — the days leave the title, nothing else does", () => {
  it.each<[string, string, string | null]>([
    // English
    ["pain in leg", "Pain in leg", null],
    ["pain in left leg 3 days", "Pain in left leg", "3 days"],
    ["fever x 3 days", "Fever", "3 days"],
    ["fever x3d", "Fever", "3 days"],
    ["3 days fever", "Fever", "3 days"],
    ["fever since 1 week", "Fever", "1 week"],
    ["fever (3 days)", "Fever", "3 days"],
    ["cough 2-3 weeks", "Cough", "2-3 weeks"],
    ["cough 2 3 days", "Cough", "2-3 days"],
    ["cough 10+ days", "Cough", "10+ days"],
    ["back pain more than 5 years", "Back pain", "More than 5 years"],
    ["knee pain 1.5 months", "Knee pain", "1.5 months"],
    ["knee pain 1 and half months", "Knee pain", "1.5 months"],
    ["knee pain 2 years 3 months", "Knee pain", "2 years 3 months"],
    ["fever since morning", "Fever", "Since morning"],
    ["fever since yesterday", "Fever", "Since yesterday"],
    ["knee pain since childhood", "Knee pain", "Since childhood"],
    ["cough few days", "Cough", "Few days"],
    ["headache today", "Headache", "Today"],
    ["vomiting 2 days back", "Vomiting", "2 days back"],
    // Hindi in English letters, and in its own
    ["bukhar 3 din se", "Bukhar", "3 days"],
    ["do din se khansi", "Khansi", "2 days"],
    ["10 12 din se khansi", "Khansi", "10-12 days"],
    ["dedh mahine se kamar dard", "Kamar dard", "1.5 months"],
    ["kal raat se ulti", "Ulti", "Since last night"],
    ["bachpan se khujli", "Khujli", "Since childhood"],
    ["बुखार 3 दिन से", "बुखार", "3 days"],
    ["बुखार ३ दिन से", "बुखार", "3 days"],
  ])("%s → %s / %s", (line, title, duration) => {
    expect(take(line)).toEqual([title, duration]);
  });

  it.each<[string, string, string | null]>([
    ["2 days back pain", "Back pain", "2 days"],
    ["2 hours back pain", "Back pain", "2 hours"],
    ["fever 102 3 days", "Fever 102", "3 days"],
    ["type 2 diabetes 5 years", "Type 2 diabetes", "5 years"],
    ["5 times a day 2 days loose motions", "5 times a day loose motions", "2 days"],
    ["child 3 years fever 2 days", "Child 3 years fever", "2 days"],
    ["knee pain 5 years, more since 1 week", "Knee pain", "5 years, more since 1 week"],
  ])("does not trip over: %s", (line, title, duration) => {
    expect(take(line)).toEqual([title, duration]);
  });

  it.each([
    "3 months pregnant with back pain",
    "Pain 2 hours after food",
    "Fever every 2 days",
    "Pain after surgery 2 months back",
    "Fall 3 days ago, pain in wrist",
    "Severe burning pain at night 8/10",
  ])("leaves a time that is not how long in the title: %s", (line) => {
    expect(take(line)).toEqual([line, null]);
  });

  it("drops only stray commas and full stops at the ends", () => {
    expect(take("fever,")).toEqual(["Fever", null]);
    expect(take(", fever.")).toEqual(["Fever", null]);
    expect(take("3 days")).toEqual(["3 days", null]);
  });
});

describe("readDurationText — the Duration box", () => {
  it.each<[string, string | null]>([
    ["2-3 days", "2-3 days"],
    ["2 to 3 din", "2-3 days"],
    ["1.5 months", "1.5 months"],
    ["10+ days", "10+ days"],
    ["3w", "3 weeks"],
    ["since morning", "Since morning"],
    ["subah se", "Since morning"],
    ["on and off since exams", null],
    ["", null],
  ])("%s → %s", (typed, expected) => {
    expect(readDurationText(typed)).toBe(expected);
  });
});

describe("formatTitleWithDuration — the printed line", () => {
  it.each<[string, string | null, string]>([
    ["Fever", "3 days", "Fever × 3 days"],
    ["Pain in left leg", "2-3 weeks", "Pain in left leg × 2-3 weeks"],
    ["Cough", "More than 5 days", "Cough × more than 5 days"],
    ["Fever", "Since morning", "Fever since morning"],
    ["Headache", "Today", "Headache today"],
    ["Pain abdomen, worse on walking", "Since morning", "Pain abdomen, worse on walking (since morning)"],
    ["Pain abdomen, worse on walking", "3 days", "Pain abdomen, worse on walking × 3 days"],
    ["Cough with blood", "2 days back", "Cough with blood, 2 days back"],
    ["Pain", "on and off", "Pain (on and off)"],
    // The quick picks and Hindi are printed in full.
    ["Fever", "2d", "Fever × 2 days"],
    ["Fever", "1wk", "Fever × 1 week"],
    ["Fever", ">1mo", "Fever × more than 1 month"],
    ["Bukhar", "3 din", "Bukhar × 3 days"],
    // An older visit can still have the days in its title.
    ["Fever 3 days", "3 days", "Fever 3 days"],
    ["Fever for 3 days", "3d", "Fever for 3 days"],
    ["Fever", null, "Fever"],
    ["Fever", "  ", "Fever"],
  ])("%s + %s → %s", (title, duration, expected) => {
    expect(formatTitleWithDuration(title, duration)).toBe(expected);
  });
});
