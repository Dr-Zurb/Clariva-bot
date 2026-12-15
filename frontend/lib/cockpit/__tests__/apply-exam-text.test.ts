import { describe, expect, it } from "vitest";
import { applyExamText } from "@/lib/cockpit/apply-exam-text";
import type { ExamSystemFinding } from "@/types/prescription";

function add(...lines: string[]) {
  let current: ExamSystemFinding[] = [];
  let result = applyExamText(current, "");
  for (const line of lines) {
    result = applyExamText(current, line);
    current = result.examFindings;
  }
  return {
    ...result,
    rows: Object.fromEntries(
      current.map((row) => [
        row.systemId,
        {
          status: row.status,
          findings: (row.findings ?? []).map((f) => f.findingId),
          notes: row.notes ?? null,
        },
      ]),
    ),
  };
}

describe("putting a typed examination on the cards", () => {
  it("fills each card and marks the rest normal", () => {
    const { rows, changes } = add(
      "pallor+, chest b/l wheeze, P/A soft tender RIF, left breast lump, rest normal",
    );
    expect(rows).toEqual({
      general: { status: "abnormal", findings: ["pallor"], notes: null },
      resp: { status: "abnormal", findings: ["wheeze"], notes: null },
      abd: { status: "abnormal", findings: ["tenderness"], notes: "soft" },
      additional_notes: { status: "abnormal", findings: [], notes: "left breast lump" },
      cvs: { status: "normal", findings: [], notes: null },
      cns: { status: "normal", findings: [], notes: null },
    });
    expect(changes.map((change) => change.label)).toEqual([
      "General",
      "Respiratory",
      "Abdomen",
      "Additional notes",
      "Cardiovascular, CNS / Neuro",
    ]);
  });

  it("keeps a system normal when the words only say normal things", () => {
    expect(add("chest clear, no added sounds").rows.resp).toEqual({
      status: "normal",
      findings: [],
      notes: "chest clear, no added sounds",
    });
    expect(add("no pallor, icterus, edema").rows.general!.status).toBe("normal");
    expect(add("pallor improved").rows.general!.status).toBe("abnormal");
  });

  it("adds to what is there and changes nothing already written", () => {
    const { examFindings, rows } = add("wheeze left", "creps b/l", "wheeze right", "wheeze left");
    expect(rows.resp).toEqual({
      status: "abnormal",
      findings: ["wheeze", "crackles"],
      notes: "wheeze right",
    });
    expect(examFindings[0]!.findings![0]!.attributes).toEqual({ site: "Left" });
  });

  it("fills an empty detail of a finding that is already ticked", () => {
    const { examFindings } = add("pallor", "mild pallor");
    expect(examFindings[0]!.findings).toEqual([
      { findingId: "pallor", attributes: { severity: "Mild" } },
    ]);
  });

  it("adds a second place to edema", () => {
    const { examFindings } = add("b/l pedal edema", "sacral edema");
    expect(JSON.parse(examFindings[0]!.findings![0]!.attributes!.sitesJson!)).toEqual([
      { site: "pedal", laterality: "Bilateral" },
      { site: "sacral" },
    ]);
  });

  it("does not write the same words twice", () => {
    expect(add("chest clear", "Chest clear").rows.resp!.notes).toBe("chest clear");
  });

  it("never marks a system normal over something written", () => {
    const { rows } = add("wheeze", "pallor improved", "rest normal");
    expect(rows.resp!.status).toBe("abnormal");
    expect(rows.general!.status).toBe("abnormal");
    expect(rows.cvs!.status).toBe("normal");
  });

  it("has nothing to add when every system is filled", () => {
    const { changes } = add("rest normal", "rest normal");
    expect(changes).toEqual([]);
  });

  it.each([
    [["wheeze", "chest clear"], "Wheeze", "chest clear"],
    [["wheeze b/l", "no wheeze"], "Wheeze", "no wheeze"],
    [["no pallor, icterus", "pallor +"], "Pallor", "no pallor, icterus"],
  ])("says so when a card has two opposite things: %s", (lines, finding, words) => {
    const { checks } = add(...lines);
    expect(checks).toHaveLength(1);
    expect(checks[0]).toContain(finding);
    expect(checks[0]).toContain(`“${words}”`);
  });

  it("does not see a clash where there is none", () => {
    expect(add("wheeze, no creps").checks).toEqual([]);
    expect(add("pallor +, no icterus, edema").checks).toEqual([]);
    expect(add("P/A soft, tender RIF, no guarding").checks).toEqual([]);
  });

  describe("a joint", () => {
    const joints = (...lines: string[]) =>
      add(...lines)
        .examFindings.find((row) => row.systemId === "joints")!
        .findings!.map(({ findingId, attributes }) => ({ findingId, ...attributes }));

    it("takes more details for the same side, and a new row for the other", () => {
      expect(joints("rt knee swelling", "rt knee tender, ROM 0-90", "lt knee crepitus")).toEqual([
        { findingId: "knee", side: "Right", look: "Swelling", feel: "Tender", range: "0-90" },
        { findingId: "knee", side: "Left", feel: "Crepitus" },
      ]);
    });

    it("does not mix up two joints of one hand", () => {
      const { rows, examFindings } = add("rt hand: MCP swelling", "rt hand: DIP nodules +");
      expect(examFindings[0]!.findings).toEqual([
        { findingId: "hand", attributes: { side: "Right", part: "Knuckles", look: "Swelling" } },
      ]);
      expect(rows.joints!.notes).toContain("DIP nodules");
    });

    it("says so when a line goes against the card", () => {
      expect(add("rt knee swelling", "no swelling rt knee").checks).toHaveLength(1);
      expect(add("rt knee swelling", "no swelling lt knee").checks).toEqual([]);
      expect(add("rt knee swelling", "rt knee: no warmth").checks).toEqual([]);
    });
  });

  describe("“normal” on a page with the doctor's own cards", () => {
    const normalOn = (cards: string[], text: string) =>
      applyExamText([], text, cards)
        .examFindings.filter((row) => row.status === "normal")
        .map((row) => row.systemId);

    it.each(["rest normal", "everything else normal", "examination normal"])(
      "%s is the cards on the page and no others",
      (text) => {
        expect(normalOn(["skin", "general"], text)).toEqual(["skin", "general"]);
        expect(normalOn(["general", "cvs", "resp", "abd", "cns"], text)).toHaveLength(5);
      },
    );

    it("systemic normal is the four systems it names, on the page or not", () => {
      const four = ["cvs", "resp", "abd", "cns"];
      expect(normalOn(["skin", "general"], "systemic exam normal")).toEqual(four);
      expect(normalOn(["skin", "general"], "systemic exam normal, rest normal")).toEqual([
        "skin",
        "general",
        ...four,
      ]);
    });
  });

  it("adds nothing when a card would go over its limit", () => {
    const before = add(`breast ${"red ".repeat(200)}`);
    const result = applyExamText(before.examFindings, `breast ${"hot ".repeat(100)}`);
    expect(result.tooLong).toBe(true);
    expect(result.examFindings).toEqual(before.examFindings);
  });
});
