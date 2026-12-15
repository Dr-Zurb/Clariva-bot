import { describe, expect, it } from "vitest";
import { applyExamText } from "@/lib/cockpit/apply-exam-text";
import { ENT_CHIP_WORDS, ENT_RULES } from "@/lib/cockpit/exam-text-ent-words";
import { renderExamSystemFindingBody } from "@/lib/cockpit/exam-finding-utils";
import { ENT_EXAM_CARD } from "@/lib/cockpit/extra-exam-cards";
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

describe("ear, nose and throat findings in a typed examination", () => {
  it.each([
    // Ear
    ["wax rt ear", "Wax (Right)"],
    ["impacted wax both ears", "Wax (Both sides, Blocking)"],
    ["rt ear wax+", "Wax (Right)"],
    ["R ear wax", "Wax (Right)"],
    ["mucoid discharge lt ear, foul smelling", "Ear discharge (Left, Mucoid, Foul smell)"],
    ["pus in rt ear", "Ear discharge (Right, Pus)"],
    ["EAC edematous and narrow b/l", "Ear canal (Both sides, Swollen, Narrow)"],
    ["TM red and bulging rt", "Eardrum (Right, Red, Bulging)"],
    ["lt TM retracted", "Eardrum (Left, Pulled in)"],
    ["fluid behind rt TM", "Eardrum (Right, Fluid behind)"],
    ["rt TM central perforation, small, dry", "Hole in eardrum (Right, Central, Small, Dry)"],
    ["TM perforated with discharge lt", "Hole in eardrum (Left, Discharging)"],
    ["tragal tenderness rt", "Ear tenderness (Right, Tragus)"],
    ["tenderness on pulling pinna lt", "Ear tenderness (Left, On pulling the ear)"],
    ["mastoid tenderness rt", "Ear tenderness (Right, Behind the ear)"],
    ["FB left ear", "Foreign body in ear (Left)"],
    ["hearing reduced rt, Rinne negative rt, Weber to rt", "Hearing tests (Right, Hearing reduced, Rinne negative, Weber to right)"],
    ["hearing loss left ear, conductive", "Hearing tests (Left, Hearing reduced, conductive)"],
    // Nose
    ["watery nasal discharge, b/l", "Nasal discharge (Both sides, Watery)"],
    ["turbinates pale and boggy b/l", "Swollen turbinates (Both sides, Pale)"],
    ["DNS to left", "Bent septum (Left)"],
    ["deviated nasal septum to rt with spur", "Bent septum (Right, with spur)"],
    ["b/l nasal polyps, multiple", "Nasal polyp (Both sides, Many)"],
    ["bleeding point in Little's area lt", "Nasal bleeding point (Left, Little's area)"],
    ["maxillary sinus tenderness left", "Sinus tenderness (Left, Cheek)"],
    ["frontal and ethmoid sinus tenderness", "Sinus tenderness (Forehead, Between the eyes)"],
    ["foreign body in rt nostril", "Foreign body in nose (Right)"],
    // Mouth and throat
    ["throat mildly congested", "Throat congested (Mild)"],
    ["congested throat", "Throat congested"],
    ["posterior pharyngeal wall congested, granular", "Throat congested (Granular, posterior pharyngeal wall)"],
    ["tonsils grade 2 b/l with pus spots", "Tonsils enlarged (Grade 2, Both sides, Pus spots)"],
    ["b/l tonsils hypertrophied grade III", "Tonsils enlarged (Grade 3, Both sides)"],
    ["tonsils enlarged, pus +", "Tonsils enlarged (Pus spots)"],
    ["peritonsillar swelling rt with uvula pushed to left", "Swelling beside tonsil (Right, uvula pushed to left)"],
    ["post nasal drip +", "Post-nasal drip"],
    ["ulcer on left buccal mucosa, 1x1 cm, tender", "Mouth ulcer (Cheek, Left, Tender, 1x1 cm)"],
    ["ulcer on left lateral border of tongue", "Mouth ulcer (Tongue, left lateral border)"],
    ["multiple aphthous ulcers", "Mouth ulcer (Many, aphthous)"],
    ["white patches on tongue, not wipeable", "White patches (Tongue, Does not wipe off)"],
    ["tongue coated", "Tongue (Coated)"],
    ["dental caries, gums swollen", "Gums and teeth (Swollen gums, Decayed tooth)"],
    ["gums swollen and bleeding", "Gums and teeth (Swollen gums, Bleeding gums)"],
    ["hoarseness of voice +", "Hoarse voice"],
    // Several at once
    ["throat congested and tonsils enlarged", "Throat congested; Tonsils enlarged"],
    ["tonsils enlarged and throat congested", "Throat congested; Tonsils enlarged"],
    ["Throat is congested and tonsils are enlarged", "Throat congested; Tonsils enlarged"],
  ])("%s", (text, ent) => {
    expect(cards(text)).toEqual({ ent });
  });

  it("finds both of any two findings, whichever is typed first", () => {
    const phrases = [
      "wax rt ear", "ear discharge lt", "canal red", "TM dull", "TM perforated", "tragal tenderness rt",
      "FB left ear", "hearing reduced rt", "nasal discharge +", "turbinates hypertrophied", "DNS left",
      "nasal polyp rt", "nasal bleeding point lt", "maxillary sinus tenderness", "throat congested",
      "congested throat", "tonsils enlarged b/l", "tonsils grade 2", "post nasal drip +", "ulcer on tongue",
      "white patches on tongue", "tongue coated", "gums swollen", "hoarse voice",
    ];
    const findings = (text: string) =>
      (applyExamText([], text).examFindings.find((row) => row.systemId === "ent")?.findings ?? [])
        .map((entry) => JSON.stringify(entry))
        .sort();
    const idOf = (text: string) => JSON.parse(findings(text)[0]!).findingId as string;
    const wrong: string[] = [];
    for (const a of phrases) {
      for (const b of phrases) {
        if (idOf(a) === idOf(b)) continue;
        for (const text of [`${a}, ${b}`, `${a}. ${b}`, `${a} and ${b}`]) {
          const want = [...findings(a), ...findings(b)].sort();
          if (findings(text).join() !== want.join()) wrong.push(`${text} → ${findings(text).join(" ")}`);
        }
      }
    }
    expect(wrong.join("\n")).toBe("");
  });

  it("understands every button by its own name", () => {
    const wrong: string[] = [];
    const say: Record<string, string> = {
      wax: "wax", ear_discharge: "ear discharge", ear_canal: "ear canal", eardrum: "eardrum",
      eardrum_hole: "eardrum perforation", ear_tenderness: "ear tenderness",
      hearing_tests: "hearing reduced", nasal_discharge: "nasal discharge",
      swollen_turbinates: "swollen turbinates", nasal_polyp: "nasal polyp",
      nose_bleeding_point: "nasal bleeding point", sinus_tenderness: "sinus tenderness",
      throat_congested: "throat congested", tonsils_enlarged: "tonsils enlarged",
      peritonsillar_swelling: "peritonsillar swelling", mouth_ulcer: "mouth ulcer",
      white_patches: "white patches in mouth", tongue_changes: "tongue",
    };
    for (const def of ENT_EXAM_CARD.findings) {
      for (const field of def.fields) {
        for (const chip of field.chips ?? []) {
          for (const word of [chip, ...(ENT_CHIP_WORDS[chip] ?? [])]) {
            if (!say[def.findingId] || field.key === "side" || field.key === "site") continue;
            if (def.findingId === "hearing_tests") continue;
            const text = `${say[def.findingId]} ${word}`;
            const found = applyExamText([], text).examFindings.find((row) => row.systemId === "ent");
            const value = found?.findings?.find((f) => f.findingId === def.findingId)?.attributes?.[field.key];
            if (value !== chip) wrong.push(`${text} → ${value}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("names only findings and details that are on the card", () => {
    const ids = new Set(ENT_EXAM_CARD.findings.map((def) => def.findingId));
    expect(ENT_RULES.filter((rule) => !ids.has(rule.findingId))).toEqual([]);
    const chips = new Set(
      ENT_EXAM_CARD.findings.flatMap((def) => def.fields.flatMap((field) => field.chips ?? [])),
    );
    expect(Object.keys(ENT_CHIP_WORDS).filter((chip) => !chips.has(chip))).toEqual([]);
  });

  it("carries a named ear over the commas", () => {
    expect(cards("Rt ear: wax, TM dull, itching +. Lt ear: TM intact")).toEqual({
      ent: "Wax (Right); Eardrum (Right, Dull) | Rt ear: itching +, Lt ear: TM intact",
    });
    expect(cards("Ear - Rt: wax, Lt: TM dull, popping +")).toEqual({
      ent: "Wax (Right); Eardrum (Left, Dull) | Ear Lt: popping +",
    });
    expect(cards("Nose: discharge +, DNS to right. Throat: congested")).toEqual({
      ent: "Nasal discharge; Bent septum (Right); Throat congested",
    });
    // Without a ":" the side is only for what it was typed with.
    expect(cards("rt ear wax, discharge +")).toEqual({ ent: "Wax (Right); Ear discharge" });
  });

  it("knows one ear from the other", () => {
    expect(cards("wax rt ear, wax lt ear")).toEqual({ ent: "Wax (Both sides)" });
    expect(cards("Rt TM red, lt TM dull")).toEqual({ ent: "Eardrum (Right, Red) | lt TM dull" });
    expect(cards("TM normal rt, perforated lt")).toEqual({
      ent: "Hole in eardrum (Left) | TM normal rt",
    });
    const { checks } = applyExamText([], "TM normal rt, TM perforated lt, no wax lt ear, wax rt ear");
    expect(checks).toEqual([]);
  });

  it("marks the card normal only when the doctor says so", () => {
    for (const text of ["ENT NAD", "ENT: normal", "ENT clear"]) {
      expect(cards(text)).toEqual({ ent: "Normal" });
    }
    for (const text of [
      "throat clear",
      "ears, nose, throat normal",
      "both TMs intact and mobile",
      "Rinne +ve b/l, Weber central",
      "TM intact, no discharge, no tenderness",
      "oral hygiene good",
    ]) {
      expect(cards(text)).toEqual({ ent: `Normal: ${text}` });
    }
    expect(cards("rest normal")).not.toHaveProperty("ent");
    expect(cards("throat congested, rest normal").ent).toBe("Throat congested");
  });
});

describe("a detail that is not there", () => {
  it.each([
    ["tonsils enlarged, pus -", "Tonsils enlarged (pus -)"],
    ["tonsils enlarged, no exudate", "Tonsils enlarged (no exudate)"],
    ["throat congested without exudate", "Throat congested (without exudate)"],
    ["TM perforated rt, discharge -", "Hole in eardrum (Right) | discharge -"],
    ["TM - perforated rt, discharge -", "Hole in eardrum (Right) | TM: discharge -"],
    ["TM red, not bulging", "Eardrum (Red, not bulging)"],
    ["tongue coated, not dry", "Tongue (Coated, not dry)"],
    ["tonsils enlarged, no pus, congested", "Tonsils enlarged (no pus, congested)"],
    ["tonsils enlarged, no pus, throat congested", "Throat congested; Tonsils enlarged (no pus)"],
    ["Lt ear: TM intact. Tonsils enlarged, pus -", "Tonsils enlarged (pus -) | Lt ear: TM intact"],
    ["polyp rt nose, no bleeding", "Nasal polyp (Right, no bleeding)"],
    ["wax rt ear, no wax lt ear", "Wax (Right) | no wax lt ear"],
    ["tonsils enlarged not congested", "tonsils enlarged not congested"],
    ["nasal discharge not foul smelling", "nasal discharge not foul smelling"],
    ["TM intact but dull", "TM intact, dull"],
    ["sinus tenderness maxillary -, frontal +", "sinus tenderness maxillary -, frontal +"],
    ["hearing normal rt, reduced lt", "hearing normal rt, reduced lt"],
  ])("never makes the card normal: %s", (text, ent) => {
    expect(cards(text)).toEqual({ ent });
  });

  it("gives no reminder when only one look is denied", () => {
    expect(applyExamText([], "tongue not dry, coated").checks).toEqual([]);
    expect(applyExamText([], "gums bleeding -, caries +").checks).toEqual([]);
  });
});

describe("ENT words that tick nothing", () => {
  it.each([
    "tonsils congested",
    "throat and tonsils congested",
    "turbinates congested",
    "turbinates pale",
    "tonsils +",
    "TM not visualised due to wax",
    "no wax in rt ear, wax in lt ear",
    "no wax, red TM",
    "?TM perforation rt",
    "h/o ear discharge rt",
    "mother has ear discharge",
    "ear discharge improved",
    "oral thrush +",
    "CSOM rt ear with TM perforation",
    "uvula deviated to left",
    "two ulcers on tongue",
    "throat exam deferred",
    "nose blocked b/l",
    "oral hygiene poor",
  ])("stays on the card as typed: %s", (text) => {
    expect(cards(text)).toEqual({ ent: text });
  });

  it.each([
    "tonsils not enlarged, throat not congested",
    "no wax, ear discharge and nasal polyp",
    "no throat congestion and tonsillar enlargement",
    "wax and ear discharge absent",
    "no wax, discharge",
    "no DNS, polyp, discharge",
    "no tonsillar enlargement",
    "no sinus tenderness",
    "no hearing loss",
    "no hoarseness",
  ])("says that it is not there: %s", (text) => {
    expect(cards(text)).toEqual({ ent: `Normal: ${text}` });
  });

  it.each(["sinus tachycardia", "pilonidal sinus", "PND +", "no congestion", "aphthous ulcers over vulva"])(
    "is not ENT: %s",
    (text) => {
      expect(cards(text)).toEqual({ additional_notes: text });
    },
  );
});

describe("ENT next to the other cards", () => {
  it("is not denied by a list that began with no", () => {
    expect(cards("G/E: no pallor, icterus, throat congested, tonsils enlarged")).toEqual({
      general: "Normal: no pallor, icterus",
      ent: "Throat congested; Tonsils enlarged",
    });
    expect(cards("no icterus, ulcer on tongue")).toEqual({ general: "no icterus, ulcer on tongue" });
  });

  it("goes where each word belongs", () => {
    expect(cards("chest clear throat congested")).toEqual({
      resp: "Normal: chest clear",
      ent: "Throat congested",
    });
    expect(cards("rash over ears")).toEqual({ skin: "Rash (ears)" });
    expect(cards("boil in rt ear")).toEqual({ skin: "Boil (rt ear)" });
    expect(cards("boil in rt ear canal")).toEqual({ ent: "Ear canal (Right, Boil)" });
    expect(cards("ulcer on lip")).toEqual({ skin: "Ulcer (lip)" });
    expect(cards("ENT: ulcer on lip")).toEqual({ ent: "Mouth ulcer (Lips)" });
    expect(cards("ENT NAD, rash over trunk")).toEqual({ ent: "Normal", skin: "Rash (Trunk)" });
    expect(cards("pale tongue")).toEqual({ general: "Pallor (Tongue)" });
    expect(cards("CNS: conscious, tongue midline")).toEqual({ cns: "Normal: conscious, tongue midline" });
    expect(cards("CNS: hearing loss")).toEqual({ cns: "Hearing loss" });
    expect(cards("nasal flaring +")).toEqual({ resp: "nasal flaring +" });
    expect(cards("tongue coated, soft, non tender, BS+")).toEqual({
      ent: "Tongue (Coated)",
      additional_notes: "soft, non tender, BS+",
    });
  });

  it("tells the doctor when the card says two things", () => {
    const first = applyExamText([], "wax rt ear");
    expect(applyExamText(first.examFindings, "throat clear").checks).toEqual([]);
    expect(applyExamText(first.examFindings, "ears normal").checks).toEqual([
      "Ear, nose and throat says both Wax (Right) and “ears normal”",
    ]);
  });

  it("adds to a finding that is already there", () => {
    const { examFindings } = applyExamText([], "TM red rt");
    expect(cards("rt TM bulging", examFindings)).toEqual({ ent: "Eardrum (Right, Red, Bulging)" });
    expect(cards("lt TM bulging", examFindings)).toEqual({
      ent: "Eardrum (Right, Red) | lt TM bulging",
    });
  });
});

describe("thyroid swelling, on General", () => {
  it.each([
    ["thyroid swelling, diffuse, firm", "Thyroid swelling (Diffuse, Firm)"],
    ["thyroid enlarged rt", "Thyroid swelling (Right)"],
    ["goitre +", "Thyroid swelling"],
    ["multinodular goitre", "Thyroid swelling (Many nodules)"],
    ["thyroid nodule rt, hard", "Thyroid swelling (Nodule, Right, Hard)"],
    ["no thyroid swelling", "Normal: no thyroid swelling"],
    ["thyroid not palpable", "Normal: thyroid not palpable"],
    ["thyroid normal", "Normal: thyroid normal"],
    ["? goitre", "? goitre"],
  ])("%s", (text, general) => {
    expect(cards(text)).toEqual({ general });
  });
});
