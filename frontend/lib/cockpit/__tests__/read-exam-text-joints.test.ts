import { describe, expect, it } from "vitest";
import { applyExamText } from "@/lib/cockpit/apply-exam-text";
import { renderExamSystemFindingBody } from "@/lib/cockpit/exam-finding-utils";
import {
  ANY_JOINT_WORDS,
  JOINT_FINE_WORDS,
  JOINT_KEPT_WORDS,
  JOINT_PLACES,
  JOINT_TICKS,
  JOINT_TOPIC_WORDS,
  MOVEMENT_AMOUNTS,
  MOVEMENT_DIRECTIONS,
  MOVEMENT_WORDS,
  NOT_ABOUT_A_JOINT,
  TENDER_WHERE,
} from "@/lib/cockpit/exam-text-joint-words";
import { JOINTS_EXAM_CARD } from "@/lib/cockpit/extra-exam-cards";
import { readExamText } from "@/lib/cockpit/read-exam-text";
import type { ExamSystemFinding } from "@/types/prescription";

/** Each card as the prescription will read it: "ticked findings | own words". */
function cards(text: string, current: ExamSystemFinding[] = []): Record<string, string> {
  return Object.fromEntries(
    applyExamText(current, text).examFindings.map((row) => {
      const ticked = row.findings?.length ? renderExamSystemFindingBody(row) : "";
      const said = [ticked, row.notes].filter(Boolean).join(" | ");
      return [row.systemId, row.status === "normal" ? `Normal${said && `: ${said}`}` : said];
    }),
  );
}

describe("the joint words", () => {
  const findingOf = (id: string) => JOINTS_EXAM_CARD.findings.find((f) => f.findingId === id);
  const choicesOf = (id: string, key: string) => {
    const field = findingOf(id)?.fields.find((each) => each.key === key);
    return field?.chips ?? [];
  };

  it("name only joints and buttons that are on the card", () => {
    const wrong: string[] = [];
    for (const place of JOINT_PLACES) {
      if (!findingOf(place.id)) wrong.push(place.id);
      if (place.part && !choicesOf(place.id, "part").includes(place.part)) {
        wrong.push(`${place.id}: ${place.part}`);
      }
      if (place.tenderAt && !choicesOf(place.id, "tenderAt").includes(place.tenderAt)) {
        wrong.push(`${place.id}: tender ${place.tenderAt}`);
      }
    }
    const isOnSome = (key: string, value: string) =>
      JOINTS_EXAM_CARD.findings.some((f) => choicesOf(f.findingId, key).includes(value));
    for (const tick of JOINT_TICKS) {
      const isThere = tick.place
        ? choicesOf(tick.place.id, tick.field).includes(tick.value)
        : isOnSome(tick.field, tick.value);
      if (!isThere) wrong.push(`${tick.field}: ${tick.value}`);
    }
    for (const value of Object.keys(TENDER_WHERE)) {
      if (!isOnSome("tenderAt", value)) wrong.push(`tenderAt: ${value}`);
    }
    for (const value of Object.keys(MOVEMENT_AMOUNTS)) {
      if (!isOnSome("movement", value)) wrong.push(`movement: ${value}`);
    }
    for (const { worse } of MOVEMENT_DIRECTIONS) {
      if (worse && !isOnSome("worse", worse)) wrong.push(`worse: ${worse}`);
    }
    expect(wrong).toEqual([]);
  });
});

describe("joints in a typed examination", () => {
  it.each([
    ["rt knee swelling", "Right knee (Swelling)"],
    ["knee swelling R", "Right knee (Swelling)"],
    ["swelling both ankles", "Both ankles (Swelling)"],
    ["B/L knee crepitus", "Both knees (Crepitus)"],
    ["knee crepts +", "Knee (Crepitus)"],
    ["Swelling present over right knee joint", "Right knee (Swelling)"],
    ["rt knee swelling tender warm", "Right knee (Swelling, Tender, Warm)"],
    ["Rt knee: swelling, warm, fluid +, ROM painful 0-90", "Right knee (Swelling, Warm, Fluid, Movement painful, 0-90)"],
    ["Rt knee -\nswelling +\ntender +", "Right knee (Swelling, Tender)"],
    ["Rt knee swollen. Warm and tender. ROM reduced.", "Right knee (Swelling, Tender, Warm, Movement reduced)"],
    ["rt knee ROM 0-120", "Right knee (Movement 0-120)"],
    ["Rt knee: medial joint line tenderness +, McMurray +", "Right knee (Tender inner side, McMurray +)"],
    ["Rt lateral epicondyle tender", "Right elbow (Tender outer side)"],
    ["tender lateral malleolus rt", "Right ankle (Tender outer side)"],
    ["tender rt heel", "Right foot (Heel, Tender)"],
    ["rt big toe red swollen tender", "Right foot (Big toe, Swelling, Redness, Tender)"],
    ["swelling rt 2nd MCP", "Right hand (Knuckles, Swelling, 2nd MCP)"],
    ["both hands: MCP and PIP swollen and tender", "Both hands (Knuckles, Middle joints, Swelling, Tender)"],
    ["Rt hand: MCP, PIP swelling +, tender", "Right hand (Knuckles, Middle joints, Swelling, Tender)"],
    ["Phalen +ve rt, Tinel +", "Right wrist (Phalen +, Tinel +)"],
    ["calf tenderness lt", "Left calf (Tender)"],
    ["SI joint tender", "Sacroiliac joint (Tender)"],
    ["flat feet", "Foot (Flat foot)"],
    ["genu varum", "Knee (Bow legs)"],
    ["tender L4-5", "Lower back (L4-5, Tender)"],
    ["neck movements restricted", "Neck (Movement reduced)"],
    ["C-spine: loss of lordosis, ROM restricted", "Neck (Straightened, Movement reduced)"],
    ["LS spine: flexion painful, extension painful, paraspinal spasm +", "Lower back (Muscle spasm, Painful on bending forward and bending back)"],
  ])("%s", (text, joints) => {
    expect(cards(text)).toEqual({ joints });
  });

  it.each([
    ["Rt knee: swelling. Lt knee: crepitus", "Right knee (Swelling); Left knee (Crepitus)"],
    ["rt knee swollen and lt ankle tender", "Right knee (Swelling); Left ankle (Tender)"],
    ["tender rt knee and lt ankle", "Right knee (Tender); Left ankle (Tender)"],
    ["1. Rt knee swelling\n2. Lt ankle tender", "Right knee (Swelling); Left ankle (Tender)"],
    ["Both knees: crepitus +, rt swelling +", "Right knee (Swelling); Both knees (Crepitus)"],
    ["swelling of both wrists, MCPs, PIPs", "Both wrists (Swelling); Both hands (Knuckles, Middle joints, Swelling)"],
  ])("gives each joint its own row: %s", (text, joints) => {
    const sort = (line: string) => line.split("; ").sort();
    const said = cards(text);
    expect(Object.keys(said)).toEqual(["joints"]);
    expect(sort(said.joints!)).toEqual(sort(joints));
  });

  it("keeps the side with words that have no button", () => {
    expect(cards("Rt hand: swelling, PIP tender")).toEqual({
      joints: "Right hand (Swelling) | Rt hand: PIP tender",
    });
    expect(cards("Rt shoulder: abduction restricted, painful arc +")).toEqual({
      joints: "Right shoulder (abduction restricted, Painful arc)",
    });
  });

  it("splits a pair when the two sides differ", () => {
    expect(cards("Knees: rt swelling +, lt normal")).toEqual({
      joints: "Right knee (Swelling) | Knees: lt normal",
    });
  });

  it("keeps a side that the card has no room for", () => {
    expect(cards("tenderness left lower back")).toEqual({ joints: "Lower back (Tender, left)" });
    expect(cards("rt neck tender")).toEqual({ joints: "Neck (Tender, rt)" });
    expect(cards("left: ankle 0-90")).toEqual({ joints: "left: ankle 0-90" });
    expect(cards("rt knee swelling, lt also")).toEqual({ joints: "rt knee swelling, lt also" });
  });

  it("stays as typed when one of the joints has no such button", () => {
    const text = "ankle and lateral epicondyle swollen";
    expect(cards(text)).toEqual({ joints: text });
    expect(cards("lt: hip tender and knee")).toEqual({ joints: "lt: hip tender and knee" });
    expect(cards("lt: hip tender and knee swollen")).toEqual({
      joints: "Left hip (Tender); Left knee (Swelling)",
    });
  });

  it("keeps all the words when three pieces follow each other", () => {
    expect(cards("back of knee - full, fourth mcp kyphosis rt, third mcp joint")).toEqual({
      joints: "back of knee - full, back of knee: fourth mcp kyphosis rt, third mcp joint",
    });
  });

  it("does not say the same thing twice", () => {
    expect(cards("mild swelling rt knee")).toEqual({ joints: "Right knee (mild swelling)" });
    expect(cards("Rt wrist: dinner fork deformity, tender").joints).toMatch(
      /^Right wrist \(Tender, dinner fork deformity\)$/,
    );
  });
});

describe("what is not there", () => {
  it.each([
    "knee NAD",
    "Knees, hips, ankles normal",
    "no joint swelling",
    "no swelling rt knee",
    "Rt knee: no swelling, no warmth, ROM full",
    "no knee swelling, tenderness or effusion",
    "rt knee not swollen, not tender",
    "no swelling of knee, pallor, wheeze",
    "joints: no swelling, no tenderness",
    "spine: no deformity, no tenderness",
    "No calf tenderness",
    "no spinal tenderness",
    "rt knee: full ROM, no effusion",
  ])("is kept in the doctor's words and ticks nothing: %s", (text) => {
    expect(cards(text)).toEqual({ joints: `Normal: ${text}` });
  });

  it.each([
    "?fracture rt wrist",
    "osteoarthritis knee",
    "rt knee swelling?",
    "rt knee swelling, resolved",
    "rt knee swelling improved",
    "swelling rt knee since 2 days",
    "rt knee not swollen, tender or warm",
    "knee pain rt",
  ])("is left for the doctor when it is not plain: %s", (text) => {
    expect(cards(text)).toEqual({ joints: text });
  });

  it("is never ticked beside something that is there", () => {
    expect(cards("Rt knee: swelling +, no warmth, tenderness")).toEqual({
      joints: "Right knee (Swelling, no warmth, tenderness)",
    });
    expect(cards("Rt knee: swelling +, tenderness -, effusion -")).toEqual({
      joints: "Right knee (Swelling, tenderness -, effusion -)",
    });
    expect(cards("rt knee swelling, ?effusion")).toEqual({
      joints: "Right knee (Swelling, ?effusion)",
    });
    expect(Object.keys(cards("no pallor, knee swelling, edema"))).toEqual(["general", "joints"]);
    expect(cards("no pallor, knee swelling, edema").joints).toBe("knee swelling, edema");
  });

  it("is said on the card for the whole heading", () => {
    expect(cards("MSK NAD")).toEqual({ joints: "Normal" });
  });

  it("does not make the card normal with the rest", () => {
    expect(cards("pallor +, rest normal")).not.toHaveProperty("joints");
  });
});

describe("what belongs to another card", () => {
  it.each<[string, string[]]>([
    ["ankle edema b/l", ["general"]],
    ["pedal edema", ["general"]],
    ["muscle wasting rt thigh", ["cns"]],
    ["limping gait", ["cns"]],
    ["neck stiffness", ["cns"]],
    ["neck stiffness, tenderness +", ["cns", "additional_notes"]],
    ["knee jerk absent", ["cns"]],
    ["Rt foot drop", ["cns"]],
    ["power rt knee 4/5", ["cns"]],
    ["rash on knee", ["skin"]],
    ["ulcer lt foot", ["skin"]],
    ["nodules over elbows", ["skin"]],
    ["nodules over elbows, tenderness +", ["skin"]],
    ["scar over left knee", ["skin"]],
    ["swelling neck", ["additional_notes"]],
    ["tenderness +", ["additional_notes"]],
    ["hands dry and scaly, eyes red", ["additional_notes"]],
  ])("stays there: %s", (text, ids) => {
    expect(Object.keys(cards(text)).sort()).toEqual([...ids].sort());
  });

  it("is sorted out of one line", () => {
    expect(cards("LS spine: tender L4-5, SLR +ve rt")).toEqual({
      cns: "SLR +ve rt",
      joints: "Lower back (L4-5, Tender)",
    });
    expect(cards("Rt shoulder: swelling, power 4/5")).toEqual({
      cns: "Rt shoulder: power 4/5",
      joints: "Right shoulder (Swelling)",
    });
    expect(cards("P/A soft, rt knee swelling, tenderness RIF")).toEqual({
      abd: "Tenderness (Right iliac) | soft",
      joints: "Right knee (Swelling)",
    });
    expect(cards("psoriatic plaques over knees, knees swollen")).toMatchObject({
      joints: "Both knees (Swelling)",
    });
  });
});

describe("any line about joints", () => {
  // The same lines on every run.
  let seed = 11;
  const below = (n: number) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
  const pick = <T,>(list: readonly T[]) => list[below(list.length)]!;

  const places = JOINT_PLACES.flatMap((place) => place.words);
  const ticks = JOINT_TICKS.flatMap((tick) => tick.words);
  const known = [
    ...places,
    ...ticks,
    ...ANY_JOINT_WORDS,
    ...MOVEMENT_WORDS,
    ...Object.values(MOVEMENT_AMOUNTS).flat(),
    ...MOVEMENT_DIRECTIONS.flatMap((direction) => direction.words),
    ...Object.values(TENDER_WHERE).flat(),
    ...JOINT_KEPT_WORDS,
    ...JOINT_FINE_WORDS,
    ...JOINT_TOPIC_WORDS,
    ...NOT_ABOUT_A_JOINT,
  ];
  const small = "rt|lt|both|b/l|right|left|no|not|+|-|++|?|and|with|of|over|mild|normal|0-90|L4-5|SLR +ve|rash|pallor|power 4/5|edema|absent".split("|");
  const joins = [" ", " ", " ", ", ", ", ", ". ", ": ", "\n", "; ", " and ", " - "];
  const line = (extra: readonly string[] = []) => {
    let text = "";
    for (let n = 2 + below(7); n > 0; n -= 1) {
      text += (text && pick(joins)) + pick([places, ticks, small, small, known, ...(extra.length ? [extra] : [])].map(pick));
    }
    return text;
  };
  /** A stray ", of" says nothing, and a "normal" of its own is for the rest. */
  const JOINERS = new Set(["and", "with", "of", "over", "normal"]);
  const wordsIn = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

  /** Everything that was kept of a line, in the doctor's own words. */
  const keptOf = (text: string) => {
    const reading = readExamText(text);
    return [
      ...reading.systems.flatMap((system) => [
        ...system.findings.map((finding) => finding.typed),
        ...system.words.map((piece) => piece.text),
        system.markedNormal ?? "",
      ]),
      ...reading.otherNotes,
      ...reading.restNormal,
    ].join(" ");
  };

  it("never loses a typed word", () => {
    const lost: string[] = [];
    for (let i = 0; i < 6000; i += 1) {
      const text = line();
      const kept = new Set(wordsIn(keptOf(text)));
      const gone = wordsIn(text).filter((word) => !kept.has(word) && !JOINERS.has(word));
      if (gone.length > 0) lost.push(`${text} -> ${gone.join(" ")}`);
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("prints every joint, side and finding that was typed", () => {
    type Piece = { words: string; isIn: (print: string, ids: string[]) => boolean };
    const place = (): Piece => {
      const { id, words } = pick(JOINT_PLACES);
      // "Spine" is the lower back once "L4-5" is said.
      const isRow = (row: string) =>
        row === id || (/spin|vertebr|back/.test(words.join()) && /neck|back/.test(row));
      return { words: pick(words), isIn: (_, ids) => ids.some(isRow) };
    };
    const side = (): Piece => {
      const [words, name] = pick([["rt", "Right"], ["lt", "Left"], ["both", "Both"], ["b/l", "Both"]] as const);
      return { words, isIn: (print) => new RegExp(`${name}|both|b/l`, "i").test(print) };
    };
    const tick = (): Piece => {
      const { words, value } = pick(
        JOINT_TICKS.filter((row) => !row.needsPlus && !row.isOnlyWithPlace && !row.isShared),
      );
      const start = value.replace(" +", "").toLowerCase().slice(0, 6);
      return { words: pick(words), isIn: (print) => print.toLowerCase().includes(start) };
    };
    const other = (): Piece => ({
      words: pick(["+", "0-90", "L4-5", "no", "not", "mild", "?", "zorp"]),
      isIn: (print) => print.length > 0,
    });

    const lost: string[] = [];
    for (let i = 0; i < 12_000; i += 1) {
      const pieces = Array.from({ length: 2 + below(6) }, () => pick([place, side, tick, tick, other])());
      const text = pieces.reduce((all, { words }) => (all ? all + pick(joins) + words : words), "");
      const { examFindings } = applyExamText([], text);
      const print = examFindings
        .map((row) => `${renderExamSystemFindingBody(row)} ${row.notes ?? ""}`)
        .join(" ");
      const ids = examFindings.flatMap((row) => (row.findings ?? []).map((found) => found.findingId));
      const gone = pieces.filter(
        (piece) => !print.toLowerCase().includes(piece.words.toLowerCase()) && !piece.isIn(print, ids),
      );
      if (gone.length > 0) {
        lost.push(`${text} -> ${gone.map((piece) => piece.words).join("; ")} | ${print}`);
      }
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("always prints a word it does not know", () => {
    const lost: string[] = [];
    for (let i = 0; i < 6000; i += 1) {
      const text = line(["zorp", "blick 3 cm", "quax"]);
      const { examFindings } = applyExamText([], text);
      const print = examFindings
        .map((row) => `${renderExamSystemFindingBody(row)} ${row.notes ?? ""}`)
        .join(" ");
      const gone = ["zorp", "blick", "quax"].filter(
        (word) => text.includes(word) && !print.includes(word),
      );
      if (gone.length > 0) lost.push(`${text} -> ${gone.join(" ")} | ${print}`);
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("is read at every letter, and every word alone", () => {
    const texts = [
      "Rt knee: swelling +, warm, ROM painful 0-90. Lt knee: crepitus; both hands: MCP, PIP swollen and tender",
      "LS spine: tender L4-5, no deformity, SLR +ve rt\nneck - ROM restricted, rest normal",
    ].flatMap((text) => Array.from(text, (_, end) => text.slice(0, end + 1)));
    for (const word of known) texts.push(word, `${word}:`, `rt knee ${word}`, `no ${word}`);
    for (const text of texts) expect(() => applyExamText([], text)).not.toThrow();
  }, 60_000);
});
