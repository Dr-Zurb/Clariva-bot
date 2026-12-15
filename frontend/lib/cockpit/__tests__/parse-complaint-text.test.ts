import { describe, expect, it } from "vitest";
import {
  lateralityForComplaint,
  parseComplaintText,
  readTitleDetails,
} from "@/lib/cockpit/parse-complaint-text";

describe("parseComplaintText", () => {
  it("returns the typed name with no patch for a plain complaint", () => {
    const { name, patch } = parseComplaintText("Chest pain");
    expect(name).toBe("Chest pain");
    expect(patch).toEqual({});
  });

  describe("the title keeps every typed word; only the time leaves it", () => {
    it.each([
      ["pain in leg", "Pain in leg"],
      ["pain in left leg", "Pain in left leg"],
      ["right leg pain", "Right leg pain"],
      ["severe chest pain", "Severe chest pain"],
      ["throbbing headache", "Throbbing headache"],
      ["sudden onset headache", "Sudden onset headache"],
      ["headache both sides", "Headache both sides"],
      ["night cough", "Night cough"],
      ["cough at night", "Cough at night"],
      ["fever 102", "Fever 102"],
      ["knee pain 7/10", "Knee pain 7/10"],
      ["stomach pain upper left", "Stomach pain upper left"],
      ["rash over both forearms", "Rash over both forearms"],
      ["chest pain radiating to left arm", "Chest pain radiating to left arm"],
      ["chest pain worse on exertion", "Chest pain worse on exertion"],
      ["headache associated with nausea", "Headache associated with nausea"],
      ["baye ghutne me dard raat ko", "Baye ghutne me dard raat ko"],
      ["बाएं घुटने में दर्द", "बाएं घुटने में दर्द"],
      ["BP check", "BP check"],
    ])("%s", (typed, title) => {
      expect(parseComplaintText(typed).name).toBe(title);
    });

    it.each([
      ["chest pain 3 days", "Chest pain", "3 days"],
      ["fever 2d", "Fever", "2 days"],
      ["fever x 3 days", "Fever", "3 days"],
      ["headache today", "Headache", "Today"],
      ["severe chest pain radiating to arm 3 days", "Severe chest pain radiating to arm", "3 days"],
      ["tummy pain around the navel for 2 days", "Tummy pain around the navel", "2 days"],
      ["2-3 din se bukhar", "Bukhar", "2-3 days"],
    ])("%s → %s + %s", (typed, title, duration) => {
      const { name, patch } = parseComplaintText(typed);
      expect(name).toBe(title);
      expect(patch.duration).toBe(duration);
    });

    it("never returns an empty name", () => {
      expect(parseComplaintText("3 days").name).toBe("3 days");
    });
  });

  it("extracts severity synonyms", () => {
    expect(parseComplaintText("severe chest pain").patch.severity).toBe("severe");
    expect(parseComplaintText("slight headache").patch.severity).toBe("mild");
  });

  it("maps the strongest words / 'very severe' to the top band, and minimal to mild", () => {
    expect(parseComplaintText("very severe chest pain").patch.severity).toBe("very_severe");
    expect(parseComplaintText("worst headache of my life").patch.severity).toBe("very_severe");
    expect(parseComplaintText("excruciating back pain").patch.severity).toBe("very_severe");
    // `minimal` is no longer a UI band → folded into mild.
    expect(parseComplaintText("minimal chest pain").patch.severity).toBe("mild");
  });

  it("reads a numeric pain score (N/10) into painScore + band on pain cards", () => {
    const a = parseComplaintText("knee pain 7/10");
    expect(a.patch.painScore).toBe(7);
    expect(a.patch.severity).toBe("severe");

    const b = parseComplaintText("headache rated 9 out of 10");
    expect(b.patch.painScore).toBe(9);
    expect(b.patch.severity).toBe("very_severe");

    // Non-pain cards have no 0–10 scale.
    expect(parseComplaintText("fever 8/10").patch.painScore).toBeUndefined();
  });

  it("extracts fever temperature on fever cards", () => {
    const a = parseComplaintText("fever 102");
    expect(a.patch.temperature).toBe(102);
    expect(a.patch.temperatureUnit).toBe("F");
    expect(a.patch.feverGrade).toBe("moderate");

    const b = parseComplaintText("high fever 38.5C");
    expect(b.patch.temperature).toBe(38.5);
    expect(b.patch.temperatureUnit).toBe("C");
    expect(b.patch.feverGrade).toBe("moderate");

    const c = parseComplaintText("fever 101F for 2 days");
    expect(c.patch.temperature).toBe(101);
    expect(c.patch.duration).toBe("2 days");

    expect(parseComplaintText("fever, 102").patch.temperature).toBe(102);
    expect(parseComplaintText("fever, max 103").patch.temperature).toBe(103);
  });

  it("puts a severity word on a fever card into its grade, which is the box it has", () => {
    expect(parseComplaintText("mild fever").patch).toEqual({ feverGrade: "mild" });
    expect(parseComplaintText("severe fever").patch).toEqual({ feverGrade: "high" });
    expect(parseComplaintText("tez bukhar").patch).toEqual({ feverGrade: "high" });
  });

  it("extracts patient-language fever pattern from free text", () => {
    expect(parseComplaintText("intermittent fever").patch.timing).toBe("Comes and goes");
    expect(parseComplaintText("continuous fever").patch.timing).toBe("Constant");
    expect(parseComplaintText("fever that comes and goes").patch.timing).toBe("Comes and goes");
    expect(parseComplaintText("fever on and off").patch.timing).toBe("Comes and goes");
  });

  it("extracts radiation to the end of the phrase", () => {
    expect(parseComplaintText("chest pain radiating to left arm").patch.radiation).toBe("Left arm");
    expect(parseComplaintText("back pain going down to left leg").patch.radiation).toBe("left leg");
  });

  it("handles a combined phrase: severity + name + radiation + duration", () => {
    expect(parseComplaintText("severe chest pain radiating to arm 3 days").patch).toMatchObject({
      severity: "severe",
      radiation: "arm",
      duration: "3 days",
    });
  });

  it("extracts onset (mode) distinct from duration", () => {
    const { patch } = parseComplaintText("sudden onset headache 2 days");
    expect(patch.onset).toBe("Sudden");
    expect(patch.duration).toBe("2 days");
  });

  it("extracts character", () => {
    expect(parseComplaintText("throbbing headache").patch.character).toBe("Throbbing");
  });

  it("fills nothing the card has no box for", () => {
    // General details have no "how it feels"; a cough card has no severity.
    expect(parseComplaintText("burning in feet").patch).toEqual({});
    expect(parseComplaintText("severe cough").patch).toEqual({});
  });

  it("returns an empty associated list when none is present", () => {
    expect(parseComplaintText("Chest pain").associated).toEqual([]);
  });

  describe("laterality (schema-aware)", () => {
    it.each([
      ["Right leg pain", "Right"],
      ["pain in left leg", "Left"],
      ["pain in right shoulder", "Right"],
      ["b/l knee pain", "Both"],
      ["headache both sides", "Both sides"],
      ["left side chest pain", "Left side"],
      ["swelling in left foot", "Left"],
      ["lower back pain", "Lower"],
      ["left lower back pain", "Left"],
      ["stomach pain in upper region", "Upper middle"],
      ["stomach pain upper left", "Upper left"],
      ["tummy pain around the navel", "Around navel"],
      ["RIF pain", "Lower right"],
      ["pain in right iliac fossa", "Lower right"],
      ["pet ke neeche dard", "Lower middle"],
      ["baye ghutne me dard", "Left"],
    ])("%s → %s", (typed, expected) => {
      expect(parseComplaintText(typed).patch.laterality).toBe(expected);
    });

    it.each([
      "upper respiratory infection",
      "chest pain radiating to left arm",
      "headache with left eye watering",
      "pain in left knee and right shoulder",
      "left medicine, now fever",
    ])("sets no side from: %s", (typed) => {
      expect(parseComplaintText(typed).patch.laterality).toBeUndefined();
    });
  });

  describe("associated symptoms", () => {
    it("extracts a single associated symptom", () => {
      expect(parseComplaintText("headache associated with nausea").associated).toEqual(["nausea"]);
    });

    it("splits a list on commas / 'and'", () => {
      const { associated } = parseComplaintText(
        "fever along with chills, body ache and headache",
      );
      expect(associated).toEqual(["chills", "body ache", "headache"]);
    });

    it("keeps them as typed, and out of this card's own boxes", () => {
      const { associated, patch } = parseComplaintText(
        "chest pain associated with left arm ka dard",
      );
      expect(associated).toEqual(["left arm ka dard"]);
      expect(patch).toEqual({});
    });

    it("stops where other details start again", () => {
      const { associated, patch } = parseComplaintText(
        "back pain associated with nausea radiating to left leg",
      );
      expect(associated).toEqual(["nausea"]);
      expect(patch.radiation).toBe("left leg");
    });
  });

  describe("schema-driven chip fields (timing / colour / frequency / location / character)", () => {
    it.each([
      ["cough at night 3 days", "timing", "night"],
      ["night cough", "timing", "night"],
      ["raat ko khansi", "timing", "night"],
      ["cough with yellow sputum", "color", "yellow"],
      // A hyphenated choice typed with a space
      ["cough with blood streaked sputum", "color", "blood-streaked"],
      ["urination with increased frequency", "frequency", "increased"],
      ["frontal headache 2 days", "location", "Forehead"],
      ["headache at night", "timing", "Night"],
      ["constant headache", "timing", "Constant"],
      ["watery loose motions", "character", "watery"],
      ["sukhi khansi", "character", "dry"],
      ["red rash on arm", "character", "red"],
      ["chest pain pressure type", "character", "Pressure / heaviness"],
      ["acidity after meals", "timing", "after meals"],
      ["vomiting after food", "timing", "after meals"],
      ["seene me jalan khane ke baad", "timing", "after meals"],
      ["cough with expectoration", "character", "productive"],
      ["tatti me khoon", "color", "blood"],
      ["rash all over body at night", "location", "body"],
      ["rash over both forearms", "location", "both forearms"],
    ] as const)("%s → %s: %s", (typed, key, expected) => {
      expect(parseComplaintText(typed).patch[key]).toBe(expected);
    });

    it("does not set answer-style chips like 'none' / 'normal' from free text", () => {
      expect(parseComplaintText("cough no sputum").patch.color).toBeUndefined();
      expect(parseComplaintText("itching normal urine").patch.color).toBeUndefined();
    });
  });

  describe("aggravating / relieving (cue-gated)", () => {
    it("extracts both factors from a pain sentence", () => {
      const { patch } = parseComplaintText("chest pain worse on exertion relieved by rest");
      expect(patch.aggravating).toBe("Exertion");
      expect(patch.relieving).toBe("Rest");
    });

    it.each([
      ["headache aggravated by light", "light"],
      ["knee pain on walking", "walking"],
      ["chalne par ghutne me dard", "walking"],
      ["stomach pain after food", "after food"],
      ["khane ke baad pet me dard", "after food"],
      // The card's own choice, not a second one beside it
      ["dizziness on standing", "standing up"],
    ])("%s → worse: %s", (typed, expected) => {
      expect(parseComplaintText(typed).patch.aggravating).toBe(expected);
    });

    it("does not treat a bare adjective as relieving (needs a cue)", () => {
      expect(parseComplaintText("headache better").patch.relieving).toBeUndefined();
    });

    it("does not fill a reused aggravating field that isn't an aggravating factor", () => {
      // "wound" → injury schema, where the `aggravating` key is labelled
      // "Tetanus cover" — must NOT be set from "worse on movement".
      const { patch } = parseComplaintText("wound worse on movement");
      expect(patch.aggravating).toBeUndefined();
    });
  });

  it("parses the full free-typed sentence into every field", () => {
    const { name, patch, associated } = parseComplaintText(
      "pain in stomach in upper region for 5 days burning in nature also associated with nausea",
    );
    expect(name).toBe(
      "Pain in stomach in upper region burning in nature also associated with nausea",
    );
    expect(patch).toMatchObject({
      laterality: "Upper middle",
      duration: "5 days",
      character: "burning",
    });
    expect(associated).toEqual(["nausea"]);
  });
});

describe("lateralityForComplaint", () => {
  it.each([
    ["Knee pain", "left", "Left"],
    ["Knee pain", "Left side", "Left"],
    ["Chest pain", "Left", "Left side"],
    ["Chest pain", "behind breastbone", "Behind breastbone"],
    ["Headache", "Both", "Both sides"],
    ["Stomach pain", "right", "Right side"],
    ["Stomach pain", "Lower right", "Lower right"],
    ["Swelling", "Right", "Right"],
    // No such choice on the card
    ["Knee pain", "Lower right", undefined],
    ["Stomach pain", "Both", undefined],
    ["Knee pain", "", undefined],
  ])("%s, %j → %j", (name, value, expected) => {
    expect(lateralityForComplaint(name, undefined, value)).toBe(expected);
  });
});

describe("readTitleDetails", () => {
  it("reads the boxes of the type the doctor picked by hand", () => {
    expect(readTitleDetails("Severe itching on left arm").patch).toEqual({
      severity: "severe",
      laterality: "Left",
    });
    expect(readTitleDetails("Night itching", "cough").patch).toEqual({ timing: "night" });
  });

  it("gives nothing for an empty title", () => {
    expect(readTitleDetails("  ")).toEqual({ patch: {}, associated: [] });
  });
});
