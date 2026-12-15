import { describe, expect, it } from "vitest";
import {
  aiDetailsToAdd,
  associatedCards,
  captureAiComplaints,
  captureChanges,
  captureComplaints,
  type ComplaintCapturePayload,
} from "@/lib/cockpit/complaint-capture";
import type { Complaint } from "@/types/prescription";

function card(name: string, more: Partial<Complaint> = {}): Complaint {
  return { id: `card-${name}`, name, ...more };
}

/** "Fever [3 days]" for each new card. */
function addedBy(payload: ComplaintCapturePayload, existing: Complaint[] = []): string[] {
  return captureComplaints(payload, existing).added.map(
    ({ name, duration }) => `${name}${duration ? ` [${duration}]` : ""}`,
  );
}

describe("captureComplaints: typed lines", () => {
  it("keeps the typed title and moves only the time", () => {
    const { added, matched, note } = captureComplaints(
      { name: "severe pain in left leg 3 days" },
      [],
    );
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({
      name: "Severe pain in left leg",
      duration: "3 days",
      laterality: "Left",
      severity: "severe",
      category: "pain",
    });
    expect(matched).toEqual([]);
    expect(note).toBeNull();
  });

  it("adds one card per complaint, in the order typed", () => {
    expect(addedBy({ name: "fever, cough, cold 3 days" })).toEqual([
      "Fever [3 days]",
      "Cough [3 days]",
      "Cold [3 days]",
    ]);
  });

  it("keeps the line as one card on Shift+Enter", () => {
    expect(addedBy({ name: "fever, cough, cold 3 days", oneCard: true })).toEqual([
      "Fever, cough, cold [3 days]",
    ]);
  });

  it("saves the type only when the title is a known complaint", () => {
    const [known] = captureComplaints({ name: "baye ghutne me dard" }, []).added;
    expect(known).toMatchObject({ name: "Baye ghutne me dard", category: "pain" });
    const [unknown] = captureComplaints({ name: "Feels odd lately" }, []).added;
    expect(unknown?.name).toBe("Feels odd lately");
    expect(unknown).not.toHaveProperty("category");
  });

  it("makes small cards for the associated symptoms", () => {
    const [parent] = captureComplaints(
      { name: "headache associated with nausea, left eye pain 2 days and headache" },
      [],
    ).added;
    expect(parent?.associatedComplaints?.map((child) => child.name)).toEqual([
      "Nausea",
      "Left eye pain",
    ]);
  });

  it.each([",", "  ", "--", "/"])("adds nothing for %j", (name) => {
    expect(captureComplaints({ name }, [])).toEqual({ added: [], matched: [], note: null });
  });
});

describe("captureComplaints: a complaint that is already there", () => {
  it.each([
    ["fever", "Fever"],
    ["bukhar", "Fever"],
    ["बुखार", "Fever"],
    ["leg pain", "Pain in left leg"],
    ["pain in leg", "Leg pain"],
  ])("does not add %s next to %s", (typed, existing) => {
    const result = captureComplaints({ name: typed }, [card("Cough"), card(existing)]);
    expect(result.added).toEqual([]);
    expect(result.matched).toEqual([{ index: 1, patch: {} }]);
    expect(result.note).toBe(`Already added: ${existing}.`);
  });

  it.each([
    ["right knee pain", "Left knee pain"],
    ["knee pain after fall", "Knee pain"],
    ["severe headache", "Headache"],
    ["cold", "Cough and cold"],
  ])("adds %s next to %s, so no typed word is lost", (typed, existing) => {
    expect(addedBy({ name: typed }, [card(existing)])).toHaveLength(1);
  });

  it("counts a side that was chosen only in its box", () => {
    const left = card("Knee pain", { laterality: "Left" });
    expect(addedBy({ name: "left knee pain" }, [left])).toEqual([]);
    expect(addedBy({ name: "right knee pain" }, [left])).toEqual(["Right knee pain"]);
  });

  it("fills an empty Duration with the new days", () => {
    const { matched, note } = captureComplaints({ name: "bukhar 3 din se" }, [card("Fever")]);
    expect(matched).toEqual([{ index: 0, patch: { duration: "3 days" } }]);
    expect(note).toBe("Already added: Fever. Duration filled in: 3 days.");
  });

  it("never overwrites different days, and says so", () => {
    const existing = [card("Fever", { duration: "2 days" })];
    const { matched, note } = captureComplaints({ name: "fever 3 days" }, existing);
    expect(matched).toEqual([{ index: 0, patch: {} }]);
    expect(note).toBe("Already added: Fever. Its duration stays 2 days, not 3 days.");
  });

  it("adds the rest of a line when one complaint is already there", () => {
    const { added, note } = captureComplaints({ name: "fever, cough, cold" }, [card("Cough")]);
    expect(added.map(({ name }) => name)).toEqual(["Fever", "Cold"]);
    expect(note).toBe("Already added: Cough.");
  });

  it("does not add the same complaint twice from one line", () => {
    expect(addedBy({ name: "fever, bukhar 3 days" })).toEqual(["Fever [3 days]"]);
  });
});

describe("captureComplaints: a tapped suggestion", () => {
  it("uses the tapped name and reads what was typed for details", () => {
    const { added } = captureComplaints(
      { name: "Knee pain", category: "pain", rawText: "severe left knee pa 3 days" },
      [],
    );
    expect(added[0]).toMatchObject({
      name: "Knee pain",
      category: "pain",
      severity: "severe",
      laterality: "Left",
      duration: "3 days",
    });
  });

  it("drops a detail the card has no box for", () => {
    const { added } = captureComplaints(
      { name: "Cough", category: "cough", rawText: "severe cou" },
      [],
    );
    expect(added[0]).not.toHaveProperty("severity");
  });

  it.each([
    ["Swelling", "default", "swelling in left foot", "Left"],
    ["Chest pain", "pain", "left side chest pa", "Left side"],
    ["Headache", "pain", "both side head", "Both sides"],
  ] as const)("never loses the side: %s", (name, category, rawText, laterality) => {
    const { added } = captureComplaints({ name, category, rawText }, []);
    expect(added[0]).toMatchObject({ name, laterality });
  });

  it("adds what was typed before it as separate cards", () => {
    expect(
      addedBy({ name: "Cough", category: "cough", rawText: "cou", typedBefore: "fever 2 days," }),
    ).toEqual(["Fever [2 days]", "Cough"]);
  });

  it("does not add it twice, unless it is the other side", () => {
    const tapped = { name: "Knee pain", category: "pain" as const };
    const left = card("Left knee pain", { laterality: "Left" });
    expect(addedBy({ ...tapped, rawText: "knee" }, [left])).toEqual([]);
    expect(addedBy({ ...tapped, rawText: "right knee" }, [left])).toEqual(["Knee pain"]);
  });
});

describe("captureComplaints: a usual version", () => {
  const combo = {
    complaintName: "Headache",
    category: "pain",
    severityBand: "moderate",
    laterality: "Not a real side",
    character: null,
    associatedNames: ["photophobia", "nausea", "Headache"],
  };

  it("fills its details and associated symptoms", () => {
    const { added } = captureComplaints({ name: "Headache", combo }, []);
    expect(added[0]).toMatchObject({ name: "Headache", category: "pain", severity: "moderate" });
    expect(added[0]).not.toHaveProperty("laterality");
    expect(added[0]?.associatedComplaints?.map((child) => child.name)).toEqual([
      "Photophobia",
      "Nausea",
    ]);
  });

  it("keeps what was typed before it", () => {
    expect(addedBy({ name: "Headache", combo, typedBefore: "fever 2 days," })).toEqual([
      "Fever [2 days]",
      "Headache",
    ]);
  });

  it("fills only the empty boxes of a card that is already there", () => {
    const existing = [card("Sir dard", { severity: "severe" })];
    expect(captureComplaints({ name: "Headache", combo }, existing)).toMatchObject({
      added: [],
      matched: [{ index: 0, patch: {} }],
    });
  });
});

describe("complaints AxoAid read", () => {
  it("become cards by the same rules: typed words stay, the days move", () => {
    const { added } = captureAiComplaints(
      [
        { name: "baye pair me dard 3 din se", patch: { severity: "severe" }, associated: ["Nausea"] },
        { name: "fever", patch: { duration: "2 din se", severity: "severe" }, associated: [] },
        { name: "  ", patch: {}, associated: [] },
      ],
      [],
    );
    expect(added).toHaveLength(2);
    expect(added[0]).toMatchObject({
      name: "Baye pair me dard",
      duration: "3 days",
      laterality: "Left",
      severity: "severe",
      category: "pain",
    });
    expect(added[0]?.associatedComplaints?.map(({ name }) => name)).toEqual(["Nausea"]);
    // A fever card has a grade instead of a severity.
    expect(added[1]).toMatchObject({ name: "Fever", duration: "2 days", feverGrade: "high" });
    expect(added[1]).not.toHaveProperty("severity");
  });

  it("what the title says wins over AxoAid's reading of it", () => {
    const [read] = captureAiComplaints(
      [{ name: "pain in left leg", patch: { laterality: "Right" }, associated: [] }],
      [],
    ).added;
    expect(read?.laterality).toBe("Left");
  });

  it("are not added twice, and never overwrite a filled box", () => {
    const existing = [card("Fever", { duration: "5 days" })];
    const result = captureAiComplaints(
      [
        { name: "bukhar", patch: { duration: "3 days", timing: "Night" }, associated: [] },
        { name: "Cough", patch: {}, associated: [] },
      ],
      existing,
    );
    expect(result.added.map(({ name }) => name)).toEqual(["Cough"]);
    expect(result.matched.map(({ index }) => index)).toEqual([0]);
    expect(result.matched[0]?.patch).not.toHaveProperty("duration");
  });

  it("add only what a card does not have yet, and never a title", () => {
    const existing = card("No fever but cough", {
      duration: "2 days",
      associatedComplaints: [card("Ulti")],
    });
    const patch = aiDetailsToAdd(existing, {
      name: "Cough",
      patch: { duration: "5 days", timing: "Night" },
      associated: ["Vomiting", "Nausea", "no fever but cough"],
    });
    expect(patch).toMatchObject({ timing: "Night" });
    expect(patch).not.toHaveProperty("name");
    expect(patch).not.toHaveProperty("duration");
    expect(patch.associatedComplaints?.map(({ name }) => name)).toEqual(["Nausea", "Ulti"]);

    expect(
      aiDetailsToAdd(existing, { name: "Cough", patch: {}, associated: ["vomiting"] }),
    ).toEqual({});
  });
});

describe("captureChanges", () => {
  it("fills cards first, then adds so that the typed order shows from the top", () => {
    const changes = captureChanges(
      captureComplaints({ name: "bukhar, cough, vomiting 5 days" }, [card("Fever")]),
    );
    expect(
      changes.map((change) =>
        change.type === "ADD_COMPLAINT"
          ? change.complaint.name
          : [change.index, change.patch],
      ),
    ).toEqual([[0, { duration: "5 days" }], "Vomiting", "Cough"]);
  });

  it("is empty when nothing is new", () => {
    expect(captureChanges(captureComplaints({ name: "fever" }, [card("Fever")]))).toEqual([]);
  });
});

describe("associated symptoms", () => {
  it("become one small card each, known or not", () => {
    const { added } = captureComplaints({ name: "halki sujan, jalan 2 din se" }, [], "Knee pain");
    expect(added.map(({ name, duration }) => `${name} [${duration}]`)).toEqual([
      "Halki sujan [2 days]",
      "Jalan [2 days]",
    ]);
  });

  it("does not add the main complaint under itself", () => {
    const result = captureComplaints({ name: "bukhar" }, [], "Fever");
    expect(result.added).toEqual([]);
    expect(result.note).toBe("Fever is the main complaint here.");
  });

  it("can repeat a word from the main title as its own symptom", () => {
    const { added } = captureComplaints({ name: "chills" }, [], "Fever with chills");
    expect(added.map(({ name }) => name)).toEqual(["Chills"]);
  });

  it("does not nest a third level", () => {
    const { added } = captureComplaints({ name: "nausea with vomiting" }, [], "Headache");
    expect(added).toHaveLength(1);
    expect(added[0]).not.toHaveProperty("associatedComplaints");
  });

  it("drops repeats", () => {
    expect(
      associatedCards(["nausea", "Nausea", "headache", "ulti 2 din"], "Headache").map(
        ({ name, duration }) => [name, duration],
      ),
    ).toEqual([
      ["Nausea", undefined],
      ["Ulti", "2 days"],
    ]);
  });
});
