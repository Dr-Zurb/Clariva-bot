import { describe, expect, it } from "vitest";
import { applyExamText } from "@/lib/cockpit/apply-exam-text";
import { readExamText } from "@/lib/cockpit/read-exam-text";
import {
  EXAM_FINDING_WORDS,
  EXAM_HEADINGS,
  EXAM_TOPICS,
  LABEL_IS_NOT_A_FINDING,
  NEEDS_A_PLUS,
  NEEDS_ITS_SYSTEM,
  OTHER_BODY_WORDS,
  type ExamTextSystemId,
} from "@/lib/cockpit/exam-text-words";
import {
  ABD_EXAM_SUBSECTIONS,
  listAbdSubsectionChips,
} from "@/lib/cockpit/abd-exam-finding-schema";
import {
  CNS_EXAM_SUBSECTIONS,
  listCnsSubsectionChips,
} from "@/lib/cockpit/cns-exam-finding-schema";
import {
  CVS_EXAM_SUBSECTIONS,
  listCvsSubsectionChips,
} from "@/lib/cockpit/cvs-exam-finding-schema";
import {
  RESP_EXAM_SUBSECTIONS,
  listRespSubsectionChips,
} from "@/lib/cockpit/resp-exam-finding-schema";
import { ENT_EXAM_CARD, JOINTS_EXAM_CARD, SKIN_EXAM_CARD } from "@/lib/cockpit/extra-exam-cards";
import { GENERAL_EXAM_FINDINGS } from "@/lib/cockpit/general-exam-finding-schema";
import { chipLabelToFindingId } from "@/lib/cockpit/exam-finding-utils";

/** Short form of a reading: what is ticked, and what stays as words. */
function read(text: string) {
  const reading = readExamText(text);
  const ticked: Record<string, Record<string, string>> = {};
  const words: Record<string, string> = {};
  const normal: string[] = [];
  for (const system of reading.systems) {
    for (const { entry } of system.findings) ticked[entry.findingId] = entry.attributes ?? {};
    if (system.words.length > 0) {
      words[system.systemId] = system.words.map((piece) => piece.text).join(" | ");
    }
    if (system.markedNormal) normal.push(system.systemId);
  }
  return { ticked, words, normal, other: reading.otherNotes, rest: reading.restNormal };
}

const tickedIn = (text: string) => Object.keys(read(text).ticked);
const ALL = ["general", "cvs", "resp", "abd", "cns"];

describe("the word list", () => {
  const onCards: Record<ExamTextSystemId, Set<string>> = {
    general: new Set(GENERAL_EXAM_FINDINGS.map((f) => f.findingId)),
    cvs: new Set(
      CVS_EXAM_SUBSECTIONS.flatMap((s) => [
        ...s.structuredFindingIds,
        ...listCvsSubsectionChips(s).map(chipLabelToFindingId),
      ]),
    ),
    resp: new Set(
      RESP_EXAM_SUBSECTIONS.flatMap((s) => [
        ...s.structuredFindingIds,
        ...listRespSubsectionChips(s).map(chipLabelToFindingId),
      ]),
    ),
    abd: new Set(
      ABD_EXAM_SUBSECTIONS.flatMap((s) => [
        ...s.structuredFindingIds,
        ...listAbdSubsectionChips(s).map(chipLabelToFindingId),
      ]),
    ),
    cns: new Set(
      CNS_EXAM_SUBSECTIONS.flatMap((s) => [
        ...s.structuredFindingIds,
        ...listCnsSubsectionChips(s).map(chipLabelToFindingId),
      ]),
    ),
    skin: new Set(SKIN_EXAM_CARD.findings.map((f) => f.findingId)),
    ent: new Set(ENT_EXAM_CARD.findings.map((f) => f.findingId)),
    joints: new Set(JOINTS_EXAM_CARD.findings.map((f) => f.findingId)),
  };
  const everyId = new Set(Object.values(onCards).flatMap((ids) => [...Array.from(ids)]));

  it("names only findings that are on a card", () => {
    const missing = EXAM_FINDING_WORDS.flatMap((row) =>
      row.findings
        .filter((f) => !onCards[row.system].has(f.findingId))
        .map((f) => `${row.system}: ${f.findingId}`),
    );
    expect(missing).toEqual([]);
    for (const list of [LABEL_IS_NOT_A_FINDING, NEEDS_A_PLUS, NEEDS_ITS_SYSTEM]) {
      expect(Array.from(list).filter((id) => !everyId.has(id))).toEqual([]);
    }
  });
});

describe("reading a typed examination", () => {
  it("puts each part of one line where it belongs", () => {
    const reading = read(
      "pallor+, chest b/l wheeze, P/A soft tender RIF, left breast lump, rest normal",
    );
    expect(reading.ticked).toEqual({
      pallor: {},
      wheeze: { site: "Bilateral" },
      tenderness: { region: "Right iliac" },
    });
    expect(reading.words).toEqual({ abd: "soft" });
    expect(reading.other).toEqual(["left breast lump"]);
    expect(reading.rest).toEqual(ALL);
  });

  it.each<[string, Record<string, Record<string, string>>]>([
    ["wheeze and creps b/l", { wheeze: { site: "Bilateral" }, crackles: { site: "Bilateral" } }],
    ["wheeze b/l and creps left", { wheeze: { site: "Bilateral" }, crackles: { site: "Left" } }],
    ["pallor and mild icterus", { pallor: {}, icterus: { severity: "Mild" } }],
    ["pallor+icterus+", { pallor: {}, icterus: {} }],
    ["RS: fine creps b/l base", { crackles: { type: "Fine", site: "Bibasal" } }],
    ["wheeze right base", { wheeze: { notes: "right base" } }],
    ["tenderness RIF with guarding and rebound", { tenderness: { region: "Right iliac", signs: "Guarding, Rebound" } }],
    ["hepatomegaly, 3 cm, tender", { hepatomegaly: { tenderness: "Tender", notes: "3 cm" } }],
    ["systolic murmur 3/6 at mitral area", { murmur: { timing: "Systolic", grade: "3/6", area: "Mitral" } }],
    ["left hemiparesis power 3/5", { weakness: { distribution: "Hemiparesis", side: "Left", power: "3/5" } }],
    ["Murphy's +ve", { murphys_sign_positive: {} }],
    ["hepatosplenomegaly", { hepatomegaly: {}, splenomegaly: {} }],
    ["pallor yes", { pallor: {} }],
    ["1. pallor\n2. icterus", { pallor: {}, icterus: {} }],
  ])("ticks what is plainly there: %s", (text, ticked) => {
    expect(read(text)).toEqual({ ticked, words: {}, normal: [], other: [], rest: [] });
  });

  it("keeps the place of edema and lymph nodes", () => {
    expect(JSON.parse(read("b/l pedal oedema").ticked.edema!.sitesJson!)).toEqual([
      { site: "pedal", laterality: "Bilateral" },
    ]);
    expect(
      JSON.parse(read("tender cervical lymphadenopathy b/l").ticked.lymphadenopathy!.sitesJson!),
    ).toEqual([{ site: "cervical", laterality: "Bilateral", character: ["Tender"] }]);
    expect(
      JSON.parse(read("cervical lymph nodes +").ticked.lymphadenopathy!.sitesJson!),
    ).toEqual([{ site: "cervical" }]);
  });

  it.each([
    "no lymph nodes",
    "lymph nodes -",
    "lymph nodes +/-",
    "lymph nodes normal",
    "cervical lymph nodes not palpable",
    "no pallor, icterus, lymph nodes",
  ])("does not tick lymph nodes: %s", (text) => {
    expect(read(text).ticked).toEqual({});
  });

  it.each([
    ["chest clear", { resp: "chest clear" }],
    ["Chest - clear", { resp: "clear" }],
    ["P/A: soft, non tender, BS+", { abd: "soft, non tender, BS+" }],
    ["P/A: soft, uterus 20 weeks", { abd: "soft, uterus 20 weeks" }],
    ["CVS S1S2 normal, no murmur", { cvs: "S1S2 normal, no murmur" }],
    ["power 5/5 all limbs, tone normal", { cns: "power 5/5 all limbs, tone normal" }],
    ["reduced AE left base", { resp: "reduced AE left base" }],
    ["liver palpable 2 cm below RCM", { abd: "liver palpable 2 cm below RCM" }],
    ["edema left leg", { general: "edema left leg" }],
  ])("keeps the doctor's own words: %s", (text, words) => {
    expect(read(text)).toEqual({ ticked: {}, words, normal: [], other: [], rest: [] });
  });

  it.each([
    "Breast: lump 2x2 cm left, mobile, non tender",
    "BP 130/80, SpO2 98%",
    "tenderness +",
    "patient anxious",
  ])("sends what has no card to Additional notes, as typed: %s", (text) => {
    expect(read(text)).toEqual({ ticked: {}, words: {}, normal: [], other: [text], rest: [] });
  });

  it("reads several systems without commas", () => {
    const reading = read("chest clear soft abdomen cvs nad pallor+");
    expect(reading.words).toEqual({ resp: "chest clear", abd: "soft abdomen" });
    expect(reading.normal).toEqual(["cvs"]);
    expect(Object.keys(reading.ticked)).toEqual(["pallor"]);
  });

  it("marks systems normal", () => {
    expect(read("CVS, RS, CNS NAD").normal).toEqual(["cvs", "resp", "cns"]);
    expect(read("S/E NAD").rest).toEqual(["cvs", "resp", "abd", "cns"]);
    for (const text of ["rest normal", "baki normal", "otherwise normal", "NAD", "all normal"]) {
      expect(read(text)).toEqual({ ticked: {}, words: {}, normal: [], other: [], rest: ALL });
    }
  });
});

describe("while the doctor is still typing", () => {
  const read = (text: string) => JSON.stringify(applyExamText([], text).examFindings);

  it("reads a line at every letter", () => {
    for (const line of [
      "G/E: pallor+, no icterus; CVS: S1S2 normal. L/E: ulcer 3x2 cm left foot, floor: slough+",
      "P/R - normal, P/V: not done, MSK: knee swollen. Rt ear: wax, TM dull. Lt ear - normal",
      "Throat - congested, tonsils gr 2 b/l, pus -; thyroid: nodule rt, rest normal",
    ]) {
      for (let end = 1; end <= line.length; end += 1) {
        expect(() => read(line.slice(0, end))).not.toThrow();
      }
    }
  });

  it("reads every word it knows, alone, with a colon and after another", () => {
    const words = [
      ...EXAM_HEADINGS.flatMap((heading) => heading.words),
      ...EXAM_FINDING_WORDS.flatMap((entry) => entry.words),
      ...EXAM_TOPICS.flatMap((topic) => topic.words),
      ...OTHER_BODY_WORDS,
    ];
    for (const word of words) {
      for (const text of [word, `${word}:`, `${word} -`, `no ${word}`, `pallor, ${word}`]) {
        expect(() => read(text), text).not.toThrow();
      }
    }
  });

  it.each(["L/E", "P/V", "P/R:", "MSK:"])("keeps a heading with nothing after it: %s", (text) => {
    expect(applyExamText([], text).examFindings).toEqual([
      { systemId: "additional_notes", status: "abnormal", findings: [], notes: text },
    ]);
  });
});

describe("what is not there is never ticked", () => {
  const NAMES = [
    "pallor", "icterus", "cyanosis", "wheeze", "creps", "murmur", "pedal edema", "hepatomegaly",
    "rash", "vesicles", "ulcer", "hair loss", "wax", "nasal polyp", "ear discharge", "goitre",
  ];
  const lists = NAMES.flatMap((a, i) =>
    NAMES.slice(i + 1).flatMap((b, j) => [[a, b], [a, b, NAMES[(i + j + 3) % NAMES.length]!]]),
  ).concat(NAMES.map((name) => [name]));
  const ways: ((list: string) => string)[] = [
    (l) => `no ${l}`,
    (l) => `No ${l}.`,
    (l) => `nil ${l}`,
    (l) => `without ${l}`,
    (l) => `no e/o ${l}`,
    (l) => `no evidence of ${l}`,
    (l) => `no: ${l}`,
    (l) => `absent: ${l}`,
    (l) => `negative for ${l}`,
    (l) => `-ve: ${l}`,
    (l) => `not ${l}`,
    (l) => `${l} absent`,
    (l) => `${l} - absent`,
    (l) => `${l}: nil`,
    (l) => `${l} nil`,
    (l) => `${l} -ve`,
    (l) => `${l} -`,
    (l) => `${l} (-)`,
    (l) => `${l} not seen`,
    (l) => `${l}, not present`,
    (l) => `${l}: all absent`,
    (l) => `${l} nahi hai`,
    (l) => `${l} no`,
    (l) => `${l} resolved`,
    (l) => `? ${l}`,
    (l) => `h/o ${l}`,
    (l) => `r/o ${l}`,
  ];
  const separators = [", ", ",", "/", " / ", " or ", " and ", " "];

  it("in any common way of writing a list", () => {
    const wrong: string[] = [];
    for (const list of lists) {
      for (const way of ways) {
        for (const separator of separators) {
          for (const before of ["", "G/E: ", "pt conscious, "]) {
            const text = `${before}${way(list.join(separator))}`;
            if (tickedIn(text).length > 0) wrong.push(`${text} → ${tickedIn(text).join()}`);
          }
        }
      }
    }
    expect(wrong.slice(0, 20)).toEqual([]);
  }, 60_000);

  it.each([
    "pallor- icterus- edema-",
    "pallor - icterus -",
    "pallor (-), icterus (-)",
    "pallor nil icterus nil",
    "pallor no icterus no edema no",
    "pallor neg, icterus neg",
    "pallor x, icterus x",
    "no pallor, koilonychia, icterus, edema",
    "pallor, koilonychia, icterus absent",
    "pallor, icterus, skin changes absent",
    "no pallor, patient anxious, edema",
    "no pallor, icterus and mild edema",
    "no pallor; icterus; cyanosis",
    "P/A: tenderness, guarding, rigidity absent",
    "no creps/wheeze/rhonchi",
    "nopallor, icterus, cyanosis",
    "noo pallor, icterus, edema",
    "rest normalno pallor, icterus, edema",
    "mother has edema, clubbing",
    "murmur no longer heard",
    "wheeze less than before",
    "pallor improved",
    "mother has edema",
    "wheeze +/-",
    "chest clear except wheeze left base",
    "kernig's sign",
    "kernig's -ve",
  ])("%s", (text) => {
    expect(tickedIn(text)).toEqual([]);
  });

  it.each<[string, string[]]>([
    ["no icterus, pallor +", ["pallor"]],
    ["no icterus, mild pallor", ["pallor"]],
    ["no wheeze but creps +", ["crackles"]],
    ["pallor no icterus no edema", ["pallor"]],
    ["pallor (-), icterus (-), clubbing (+)", ["clubbing"]],
    ["No pallor, icterus, cyanosis. B/L pedal edema present", ["edema"]],
    ["Positive: pallor. Negative: icterus, cyanosis", ["pallor"]],
    ["pallor, not icteric", ["pallor"]],
    ["pallor improved, icterus", ["icterus"]],
    ["nodular goitre, pallor", ["thyroid_swelling", "pallor"]],
    ["no pallor, throat congested, edema", ["throat_congested"]],
    ["CVS: reduced air entry", []],
  ])("but what is there still is: %s", (text, ticked) => {
    expect(tickedIn(text)).toEqual(ticked);
  });
});

describe("nothing typed is lost", () => {
  it.each([
    "no pallor, throat congested, edema",
    "pallor improved, wheeze less than before, mother has TB",
    "P/A: soft, scar of LSCS healthy, uterus 20 weeks",
    "chest clear except wheeze left base, JVP not raised",
    "patient anxious, looks ill, tongue coated",
    "GC good, conscious, oriented, afebrile",
    "xyz abc, qwe 12/3, रोगी ठीक",
  ])("%s", (text) => {
    const reading = readExamText(text);
    const kept = [
      ...reading.otherNotes,
      ...reading.systems.flatMap((system) => [
        ...system.words.map((piece) => piece.text),
        ...system.findings.map((finding) => finding.typed),
      ]),
    ].join(" ");
    for (const word of text.replace(/P\/A:/, "").split(/[\s,]+/)) {
      if (word) expect(kept).toContain(word);
    }
  });
});
