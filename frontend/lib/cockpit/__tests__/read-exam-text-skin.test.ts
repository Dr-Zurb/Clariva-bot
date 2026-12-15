import { describe, expect, it } from "vitest";
import { applyExamText } from "@/lib/cockpit/apply-exam-text";
import { EXAM_FINDING_WORDS } from "@/lib/cockpit/exam-text-words";
import { renderExamSystemFindingBody } from "@/lib/cockpit/exam-finding-utils";
import { resolveExtraExamFinding } from "@/lib/cockpit/extra-exam-cards";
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

describe("skin findings in a typed examination", () => {
  it.each([
    ["rash over trunk", "Rash (Trunk)"],
    ["scaly plaque on both elbows", "Plaque (Elbows, Both sides, Scaly)"],
    ["erythematous papules on face", "Papule (Face, Red)"],
    ["generalised rash", "Rash (Widespread)"],
    ["maculopapular rash over trunk", "Rash (Trunk, maculopapular)"],
    ["annular scaly plaque with central clearing over groin, itchy", "Plaque (Groin, Scaly, Ring-shaped, central clearing, itchy)"],
    ["hypopigmented patch left arm with reduced sensation", "Patch (Arms, Left, Light, Reduced sensation)"],
    ["hypopigmented patch left arm, sensation absent", "Patch (Arms, Left, Light, sensation absent)"],
    ["macules and patches over trunk", "Macule and patch (Trunk)"],
    ["papules and plaques over elbows", "Papule (Elbows); Plaque (Elbows)"],
    ["few papules and pustules over face", "Papule (Face, Few); Pustule (Face)"],
    ["itchy papules between finger webs, wrists and groin", "Papule (Groin, itchy, between finger webs, wrists)"],
    ["comedones open and closed on face", "Comedones (Open, Closed, Face)"],
    ["blackheads on nose", "Comedones (Open, nose)"],
    ["urticarial wheals all over body", "Wheal (Widespread)"],
    ["palpable purpura over legs", "Purpura (Legs, palpable)"],
    ["abscess right buttock 3x3 cm, tender", "Abscess (Tender, 3x3 cm, right buttock)"],
    ["tender nodule left leg", "Nodule (Legs, Left, Tender)"],
    ["scratch marks +", "Scratch marks"],
    ["keloid over chest", "Scar (Keloid, chest)"],
    ["patchy hair loss", "Hair loss (Patchy)"],
    ["hair loss with scaly scalp", "Hair loss (Scaly scalp)"],
    ["dandruff +", "Dandruff"],
    ["lice and nits", "Lice and nits"],
    ["thick discoloured toenails", "Nail changes (Thick, Discoloured, Toes)"],
    ["nails: pitting, ridging", "Nail changes (Pitting, Ridges)"],
    ["koilonychia", "Nail changes (Spoon-shaped)"],
    ["paronychia right thumb", "Paronychia (right thumb)"],
  ])("%s", (text, skin) => {
    expect(cards(text)).toEqual({ skin });
  });

  it("reads an ulcer with its floor, edge and size", () => {
    const ulcer = "Ulcer (Feet, Left, Slough, Sloping edge, Redness around, 3x2 cm)";
    for (const start of ["", "L/E: "]) {
      expect(
        cards(`${start}ulcer 3x2 cm left foot, floor: slough+, edge sloping, surrounding redness`),
      ).toEqual({ skin: ulcer });
    }
    expect(cards("Ulcer left foot. Floor sloughy. Pulses felt")).toEqual({
      skin: "Ulcer (Feet, Left) | Floor sloughy",
      cvs: "Normal: Pulses felt",
    });
  });

  it("reads a chest or belly rash as skin, and the rest as the chest", () => {
    expect(cards("multiple vesicles rt side of chest")).toEqual({
      skin: "Vesicle (Many, rt side of chest)",
    });
    expect(cards("chest: rash")).toEqual({ skin: "Rash (chest)" });
    expect(cards("rash over back, chest and abdomen")).toEqual({
      skin: "Rash (Back, chest and abdomen)",
    });
    expect(cards("rash over trunk, chest clear, P/A soft")).toEqual({
      skin: "Rash (Trunk)",
      resp: "Normal: chest clear",
      abd: "Normal: soft",
    });
    expect(cards("rash+ chest b/l wheeze")).toEqual({ skin: "Rash", resp: "Wheeze (Bilateral)" });
    for (const text of ["rash, chest, abdomen NAD", "rash, chest and abdomen NAD"]) {
      expect(cards(text)).toEqual({ skin: "Rash", resp: "Normal", abd: "Normal" });
    }
  });

  it("sorts a long line with everything in it", () => {
    expect(
      cards(
        "pallor+, ulcer 3x2 cm left foot, floor: slough+, edge sloping, nails: pitting, " +
          "no itching, left breast lump, throat congested, chest clear, rest normal",
      ),
    ).toEqual({
      general: "Pallor",
      skin: "Ulcer (Feet, Left, Slough, Sloping edge, 3x2 cm); Nail changes (Pitting) | no itching",
      resp: "Normal: chest clear",
      ent: "Throat congested",
      additional_notes: "left breast lump",
      cvs: "Normal",
      abd: "Normal",
      cns: "Normal",
    });
  });

  it("does not give one side to several places", () => {
    expect(cards("rash over face and left arm")).toEqual({ skin: "Rash (face and left arm)" });
    expect(cards("rash over both arms and legs")).toEqual({
      skin: "Rash (Arms, Legs, Both sides)",
    });
  });

  it("marks the skin normal only when the doctor says so", () => {
    for (const text of ["skin normal", "skin: NAD"]) expect(cards(text)).toEqual({ skin: "Normal" });
    expect(cards("chest clear skin normal")).toEqual({
      resp: "Normal: chest clear",
      skin: "Normal",
    });
    const five = { general: "Normal", cvs: "Normal", resp: "Normal", abd: "Normal", cns: "Normal" };
    for (const text of ["rest normal", "O/E normal", "all normal"]) {
      expect(cards(text)).toEqual(five);
    }
    expect(cards("rash over trunk, rest normal")).toEqual({ ...five, skin: "Rash (Trunk)" });
  });
});

describe("skin words that are not ticked", () => {
  it.each([
    ["no rash", "Normal: no rash"],
    ["no skin lesions", "Normal: no skin lesions"],
    ["neck: no rash", "Normal: neck: no rash"],
    ["rash absent", "Normal: rash absent"],
    ["?tinea", "?tinea"],
    ["h/o rash", "h/o rash"],
    ["rash improved", "rash improved"],
    ["rash not itchy", "rash not itchy"],
    ["no rash, papules on face", "no rash, papules on face"],
    ["no rash, vesicles over trunk", "no rash, vesicles over trunk"],
    ["3 nodules left leg", "3 nodules left leg"],
    ["tinea corporis over groin", "tinea corporis over groin"],
    ["skin: dry, face red, hands dry", "dry, face red, hands dry"],
  ])("%s", (text, skin) => {
    expect(cards(text)).toEqual({ skin });
  });

  it("ticks the rash and keeps what it is not", () => {
    expect(cards("rash, not itchy")).toEqual({ skin: "Rash | not itchy" });
    expect(cards("rash, no itching, pustules")).toEqual({ skin: "Rash | no itching, pustules" });
  });
});

describe("words that are not about the skin", () => {
  it.each([
    "corneal ulcer",
    "peptic ulcer",
    "breast ulcer left",
    "patch",
    "patch on xray right lower zone",
    "LSCS scar healthy",
    "wound healthy",
  ])("go to Additional notes as typed: %s", (text) => {
    expect(cards(text)).toEqual({ additional_notes: text });
  });

  it("stay with the system they were typed for", () => {
    expect(cards("oral ulcer")).toEqual({ ent: "Mouth ulcer" });
    expect(cards("thyroid nodule")).toEqual({ general: "Thyroid swelling (Nodule)" });
    expect(cards("throat congested, ulcer +")).toEqual({ ent: "Throat congested | ulcer +" });
    expect(cards("palatal petechiae")).toEqual({ ent: "palatal petechiae" });
    expect(cards("liver abscess")).toEqual({ abd: "liver abscess" });
    expect(cards("lung abscess")).toEqual({ resp: "lung abscess" });
    expect(cards("P/A: wound healthy")).toEqual({ abd: "wound healthy" });
    expect(cards("P/A: soft, rash +")).toEqual({ abd: "soft, rash +" });
    expect(cards("scar over abdomen")).toEqual({ abd: "Scars" });
    expect(cards("P/A: soft, scar+")).toEqual({ abd: "Scars | soft" });
    expect(cards("scar over left knee")).toEqual({ skin: "Scar (left knee)" });
    expect(cards("skin pale")).toEqual({ general: "Pallor" });
    expect(cards("skin turgor reduced")).toEqual({ general: "skin turgor reduced" });
  });
});

describe("the same skin finding in two places", () => {
  it("is one finding when both look the same", () => {
    expect(cards("rash over trunk, rash over arms")).toEqual({ skin: "Rash (Trunk, Arms)" });
    const { examFindings } = applyExamText([], "rash over trunk");
    expect(cards("rash on left thigh", examFindings)).toEqual({ skin: "Rash (Trunk, left thigh)" });
  });

  it("keeps the second as typed when they differ", () => {
    expect(cards("rash over trunk, red rash over arms")).toEqual({
      skin: "Rash (Trunk) | red rash over arms",
    });
    expect(cards("macules over face, patches over trunk")).toEqual({
      skin: "Macule (Face) | patches over trunk",
    });
    expect(cards("rash over left arm, rash over right leg")).toEqual({
      skin: "Rash (Arms, Left) | rash over right leg",
    });
  });

  it("tells the doctor when the card says both", () => {
    const { examFindings } = applyExamText([], "rash over trunk");
    expect(applyExamText(examFindings, "no rash").checks).toHaveLength(1);
  });
});

it("sets only details that are on the card", () => {
  for (const row of EXAM_FINDING_WORDS.filter(({ system }) => system === "skin")) {
    for (const { findingId, attributes } of row.findings) {
      const def = resolveExtraExamFinding("skin", findingId)!;
      for (const [key, value] of Object.entries(attributes ?? {})) {
        expect(def.fields.find((field) => field.key === key)?.chips).toContain(value);
      }
    }
  }
});
