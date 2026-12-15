/**
 * What each word of a typed examination means, and which details each finding's
 * card can hold. Built once from the exam cards' own labels plus the extra
 * words in `exam-text-words.ts`, so a new chip is understood by its name.
 */

import {
  ABD_EXAM_SUBSECTIONS,
  listAbdSubsectionChips,
  resolveAbdExamFinding,
} from "@/lib/cockpit/abd-exam-finding-schema";
import {
  CNS_EXAM_SUBSECTIONS,
  listCnsSubsectionChips,
  resolveCnsExamFinding,
} from "@/lib/cockpit/cns-exam-finding-schema";
import {
  CVS_EXAM_SUBSECTIONS,
  listCvsSubsectionChips,
  resolveCvsExamFinding,
} from "@/lib/cockpit/cvs-exam-finding-schema";
import {
  EDEMA_CONTEXT_CHIPS,
  EDEMA_GRADE_CHIPS,
  EDEMA_SEVERITY_CHIPS,
  EDEMA_SITE_CATALOG,
} from "@/lib/cockpit/edema-sites";
import { chipLabelToFindingId } from "@/lib/cockpit/exam-finding-utils";
import { tokensOf, type Token } from "@/lib/cockpit/exam-text-tokens";
import {
  ENT_CHIP_WORDS,
  ENT_DESCRIPTIONS,
  ENT_FINE_WORDS,
  ENT_PARTS,
  ENT_PARTS_KEPT,
  ENT_PARTS_SAID,
  ENT_PLACES,
  ENT_RULES,
  ENT_SIDE_WORDS,
  type EntPart,
  type EntPartId,
} from "@/lib/cockpit/exam-text-ent-words";
import { SKIN_DESCRIPTIONS, SKIN_PLACES } from "@/lib/cockpit/exam-text-skin-words";
import {
  CHIP_WORDS,
  EXAM_DESCRIPTIONS,
  EXAM_FINDING_WORDS,
  EXAM_HEADINGS,
  EXAM_SMALL_WORDS,
  EXAM_TOPICS,
  LABEL_IS_NOT_A_FINDING,
  NEEDS_A_PLUS,
  OTHER_BODY_WORDS,
  SAYS_ITS_RESULT,
  SIDE_WORDS,
  type ExamTextSystemId,
  type ExamTopicWords,
} from "@/lib/cockpit/exam-text-words";
import {
  ENT_EXAM_CARD,
  resolveExtraExamFinding,
  SKIN_EXAM_CARD,
} from "@/lib/cockpit/extra-exam-cards";
import { GENERAL_EXAM_FINDINGS } from "@/lib/cockpit/general-exam-finding-schema";
import { LYMPH_CHARACTER_CHIPS, LYMPH_SITE_CATALOG } from "@/lib/cockpit/lymphadenopathy-sites";
import {
  listRespSubsectionChips,
  RESP_EXAM_SUBSECTIONS,
  resolveRespExamFinding,
} from "@/lib/cockpit/resp-exam-finding-schema";

export interface FindingWords {
  system: ExamTextSystemId;
  findings: readonly { findingId: string; attributes?: Readonly<Record<string, string>> }[];
  needsPlus: boolean;
  needsSkinWord?: boolean;
  /**
   * ENT: "throat congested" is a fact, so "no pallor" before it does not deny
   * it. "Congested throat" after a "no" could be either, so it is unclear.
   */
  says?: "fact" | "unclear";
}

export type Meaning =
  | { kind: "finding"; finding: FindingWords }
  | { kind: "topic"; topic: ExamTopicWords }
  | {
      kind: "heading";
      system: ExamTextSystemId | "other" | "systemic" | "exam";
      keepWord: boolean;
      isLocal: boolean;
    }
  | { kind: "description"; system: ExamTextSystemId; clears: boolean }
  | { kind: "normal" | "present" | "fine" | "noBefore" | "not" | "noAfter" | "unsure" | "and" | "but" | "filler" }
  | { kind: "side" }
  | { kind: "otherBody" };

interface BookEntry<T> {
  keys: string[];
  value: T;
}

/** Looks up the longest run of words that means something. */
export class WordBook<T> {
  private readonly byFirst = new Map<string, BookEntry<T>[]>();

  add(phrase: string, value: T): void {
    const keys = tokensOf(phrase).map((token) => token.key);
    const first = keys[0];
    if (first === undefined) return;
    const list = this.byFirst.get(first) ?? [];
    // What was added first wins, so the order of adding is the order of trust.
    if (list.some((entry) => entry.keys.join(" ") === keys.join(" "))) return;
    list.push({ keys, value });
    list.sort((a, b) => b.keys.length - a.keys.length);
    this.byFirst.set(first, list);
  }

  find(tokens: readonly Token[], at: number): { value: T; length: number } | null {
    const list = this.byFirst.get(tokens[at]?.key ?? "");
    if (!list) return null;
    for (const entry of list) {
      if (entry.keys.every((key, i) => tokens[at + i]?.key === key)) {
        return { value: entry.value, length: entry.keys.length };
      }
    }
    return null;
  }
}

function buildMeanings(): WordBook<Meaning> {
  const book = new WordBook<Meaning>();
  const saysResult = new Set(
    SAYS_ITS_RESULT.map((phrase) => tokensOf(phrase).map((t) => t.key).join(" ")),
  );
  const addFinding = (phrase: string, finding: Omit<FindingWords, "needsPlus">) => {
    const key = tokensOf(phrase).map((t) => t.key).join(" ");
    const needsPlus =
      finding.findings.some((f) => NEEDS_A_PLUS.has(f.findingId)) && !saysResult.has(key);
    book.add(phrase, { kind: "finding", finding: { ...finding, needsPlus } });
  };
  /** "Extensor plantar (Babinski)" is also typed without the brackets. */
  const addLabel = (system: ExamTextSystemId, label: string, findingId: string) => {
    if (LABEL_IS_NOT_A_FINDING.has(findingId)) return;
    addFinding(label.replace(/\s*\(.*\)\s*/, " "), { system, findings: [{ findingId }] });
  };

  for (const row of EXAM_FINDING_WORDS) {
    for (const phrase of row.words) addFinding(phrase, row);
  }
  for (const def of SKIN_EXAM_CARD.findings) {
    const { findingId } = def;
    const types = def.namedByType ? def.fields.find((field) => field.key === "type")?.chips : null;
    for (const type of types ?? []) {
      addFinding(type, { system: "skin", findings: [{ findingId, attributes: { type } }] });
    }
    // "Scar" and "nail changes" are too general to be read by their name alone.
    if (!types && findingId !== "skin_scar" && findingId !== "nail_changes") {
      addLabel("skin", def.label, findingId);
    }
  }
  for (const def of GENERAL_EXAM_FINDINGS) addLabel("general", def.label, def.findingId);
  const addSubsections = (
    system: ExamTextSystemId,
    subsections: readonly { chips: readonly string[]; structured: readonly (string | undefined)[][] }[],
  ) => {
    for (const { chips, structured } of subsections) {
      for (const chip of chips) addLabel(system, chip, chipLabelToFindingId(chip));
      for (const [label, findingId] of structured) {
        if (label && findingId) addLabel(system, label, findingId);
      }
    }
  };
  addSubsections(
    "cvs",
    CVS_EXAM_SUBSECTIONS.map((s) => ({
      chips: listCvsSubsectionChips(s),
      structured: s.structuredFindingIds.map((id) => [resolveCvsExamFinding(id)?.label, id]),
    })),
  );
  addSubsections(
    "resp",
    RESP_EXAM_SUBSECTIONS.map((s) => ({
      chips: listRespSubsectionChips(s),
      structured: s.structuredFindingIds.map((id) => [resolveRespExamFinding(id)?.label, id]),
    })),
  );
  addSubsections(
    "abd",
    ABD_EXAM_SUBSECTIONS.map((s) => ({
      chips: listAbdSubsectionChips(s),
      structured: s.structuredFindingIds.map((id) => [resolveAbdExamFinding(id)?.label, id]),
    })),
  );
  addSubsections(
    "cns",
    CNS_EXAM_SUBSECTIONS.map((s) => ({
      chips: listCnsSubsectionChips(s),
      structured: s.structuredFindingIds.map((id) => [resolveCnsExamFinding(id)?.label, id]),
    })),
  );

  for (const topic of EXAM_TOPICS) {
    for (const phrase of topic.words) book.add(phrase, { kind: "topic", topic });
  }
  for (const row of EXAM_DESCRIPTIONS) {
    for (const phrase of row.words) {
      book.add(phrase, { kind: "description", system: row.system, clears: row.clears ?? false });
    }
  }
  for (const heading of EXAM_HEADINGS) {
    for (const phrase of heading.words) {
      book.add(phrase, {
        kind: "heading",
        system: heading.system,
        keepWord: heading.keepWord ?? false,
        isLocal: heading.isLocal ?? false,
      });
    }
  }
  for (const [kind, phrases] of Object.entries(EXAM_SMALL_WORDS)) {
    for (const phrase of phrases) {
      book.add(phrase, { kind: kind as keyof typeof EXAM_SMALL_WORDS });
    }
  }
  for (const phrases of Object.values(SIDE_WORDS)) {
    for (const phrase of phrases) book.add(phrase, { kind: "side" });
  }
  for (const phrase of OTHER_BODY_WORDS) book.add(phrase, { kind: "otherBody" });
  return book;
}

let meanings: WordBook<Meaning> | null = null;
export function meaningBook(): WordBook<Meaning> {
  meanings ??= buildMeanings();
  return meanings;
}

// ---------------------------------------------------------------------------
// Details of one finding
// ---------------------------------------------------------------------------

export interface Detail {
  field: string;
  value: string;
  multi: boolean;
}

export interface FindingDetails {
  book: WordBook<Detail>;
  hasNotes: boolean;
  hasSite: boolean;
  hasSize?: boolean;
  /** Skin and ENT: words that may stay beside the finding as typed ("left thigh"). */
  kept?: WordBook<{ isPlace: boolean }>;
  /** ENT: words the finding's own name already says ("TM" beside "Hole in eardrum"). */
  own?: WordBook<true>;
}

export const SIDE_FIELDS: ReadonlySet<string> = new Set(["side", "site", "laterality"]);
export const SIDE_VALUES: ReadonlySet<string> = new Set([...Object.keys(SIDE_WORDS), "Both sides"]);

let skinWords: WordBook<{ isPlace: boolean }> | null = null;
/** Places on the skin, and the words that describe a spot. */
export function skinWordBook(): WordBook<{ isPlace: boolean }> {
  if (skinWords) return skinWords;
  const book = new WordBook<{ isPlace: boolean }>();
  for (const place of SKIN_PLACES) book.add(place, { isPlace: true });
  for (const word of SKIN_DESCRIPTIONS) book.add(word, { isPlace: false });
  for (const def of SKIN_EXAM_CARD.findings) {
    for (const field of def.fields) {
      if (field.key === "side" || field.key === "type") continue;
      for (const chip of field.chips ?? []) {
        for (const phrase of [chip, ...(CHIP_WORDS[chip] ?? [])]) {
          book.add(phrase, { isPlace: field.key === "site" });
        }
      }
    }
  }
  skinWords = book;
  return book;
}

// ---------------------------------------------------------------------------
// Ear, nose and throat
// ---------------------------------------------------------------------------

interface EntBooks {
  /** In the order of `ENT_RULES`. */
  rules: { adjectives: WordBook<true>; nouns: WordBook<true> }[];
  weakParts: WordBook<EntPartId>;
  fine: WordBook<true>;
  places: WordBook<true>;
  /** Every word that describes something on the card. */
  vocabulary: WordBook<true>;
}

const bookOf = (...lists: (readonly string[] | undefined)[]): WordBook<true> => {
  const book = new WordBook<true>();
  for (const list of lists) for (const phrase of list ?? []) book.add(phrase, true);
  return book;
};

let entWords: EntBooks | null = null;
export function entBooks(): EntBooks {
  if (entWords) return entWords;
  const weakParts = new WordBook<EntPartId>();
  for (const [id, part] of Object.entries(ENT_PARTS) as [EntPartId, EntPart][]) {
    for (const word of part.weakWords ?? []) weakParts.add(word, id);
  }
  const chips = ENT_EXAM_CARD.findings
    .flatMap((def) => def.fields)
    .filter((field) => field.key !== "side" && field.key !== "feel" && field.key !== "site")
    .flatMap((field) => field.chips ?? [])
    .flatMap((chip) => [chip, ...(ENT_CHIP_WORDS[chip] ?? [])]);
  entWords = {
    rules: ENT_RULES.map((rule) => ({
      adjectives: bookOf(rule.adjectives),
      nouns: bookOf(rule.nouns),
    })),
    weakParts,
    fine: bookOf(ENT_FINE_WORDS),
    places: bookOf(ENT_PLACES),
    vocabulary: bookOf(
      chips,
      ENT_DESCRIPTIONS,
      ENT_PLACES,
      ...ENT_RULES.flatMap((rule) => [rule.adjectives, rule.nouns]),
    ),
  };
  return entWords;
}

function buildEntDetails(findingId: string): FindingDetails | null {
  const def = resolveExtraExamFinding("ent", findingId);
  if (!def) return null;
  const book = new WordBook<Detail>();
  for (const field of def.fields) {
    for (const chip of field.chips ?? []) {
      const words =
        field.key === "side"
          ? [...(CHIP_WORDS[chip] ?? []), ...(ENT_SIDE_WORDS[chip as "Left"] ?? [])]
          : (ENT_CHIP_WORDS[chip] ?? []);
      for (const phrase of [chip, ...words]) {
        book.add(phrase, { field: field.key, value: chip, multi: field.multi ?? false });
      }
    }
  }

  const keptParts = ENT_PARTS_KEPT[findingId] ?? [];
  const kept = new WordBook<{ isPlace: boolean }>();
  for (const part of keptParts) {
    for (const word of ENT_PARTS[part].words) kept.add(word, { isPlace: true });
  }
  for (const place of ENT_PLACES) kept.add(place, { isPlace: true });
  for (const word of ENT_DESCRIPTIONS) kept.add(word, { isPlace: false });

  const rules = ENT_RULES.filter((rule) => rule.findingId === findingId);
  const group = def.subsectionId as "ear" | "nose" | "throat";
  const parts = new Set<EntPartId>([
    group,
    ...rules.flatMap((rule) => rule.parts),
    ...(ENT_PARTS_SAID[findingId] ?? []),
  ]);
  const own = bookOf(
    ["from"],
    ...Array.from(parts)
      .filter((part) => !keptParts.includes(part))
      .flatMap((part) => [ENT_PARTS[part].words, ENT_PARTS[part].weakWords]),
    ...rules.flatMap((rule) => [rule.adjectives, rule.nouns]),
  );
  return {
    book,
    hasNotes: true,
    hasSite: false,
    hasSize: def.fields.some((field) => field.key === "size"),
    kept,
    own,
  };
}

function addChip(book: WordBook<Detail>, chip: string, detail: Omit<Detail, "value">): void {
  const value = { ...detail, value: chip };
  for (const phrase of [chip, ...(CHIP_WORDS[chip] ?? [])]) book.add(phrase, value);
}

const detailsByFinding = new Map<string, FindingDetails | null>();

/** The details a finding's card can hold, or null when it is a plain chip. */
export function detailsOf(system: ExamTextSystemId, findingId: string): FindingDetails | null {
  const cacheKey = `${system}:${findingId}`;
  const known = detailsByFinding.get(cacheKey);
  if (known !== undefined) return known;
  const built = buildDetails(system, findingId);
  detailsByFinding.set(cacheKey, built);
  return built;
}

function buildDetails(system: ExamTextSystemId, findingId: string): FindingDetails | null {
  if (system === "ent") return buildEntDetails(findingId);
  const book = new WordBook<Detail>();
  if (findingId === "edema") {
    for (const { label } of EDEMA_SITE_CATALOG) addChip(book, label, { field: "site", multi: false });
    for (const side of Object.keys(SIDE_WORDS)) addChip(book, side, { field: "laterality", multi: false });
    for (const chip of EDEMA_GRADE_CHIPS) addChip(book, chip, { field: "grade", multi: false });
    for (const chip of EDEMA_SEVERITY_CHIPS) addChip(book, chip, { field: "severity", multi: false });
    for (const chip of EDEMA_CONTEXT_CHIPS) addChip(book, chip, { field: "context", multi: true });
    return { book, hasNotes: true, hasSite: true };
  }
  if (findingId === "lymphadenopathy") {
    for (const { label } of LYMPH_SITE_CATALOG) addChip(book, label, { field: "site", multi: false });
    for (const side of Object.keys(SIDE_WORDS)) addChip(book, side, { field: "laterality", multi: false });
    for (const chip of LYMPH_CHARACTER_CHIPS) addChip(book, chip, { field: "character", multi: true });
    return { book, hasNotes: true, hasSite: true };
  }
  const def =
    system === "general"
      ? GENERAL_EXAM_FINDINGS.find((f) => f.findingId === findingId)
      : system === "cvs"
        ? resolveCvsExamFinding(findingId)
        : system === "resp"
          ? resolveRespExamFinding(findingId)
          : system === "abd"
            ? resolveAbdExamFinding(findingId)
            : system === "cns"
              ? resolveCnsExamFinding(findingId)
              : resolveExtraExamFinding(system, findingId);
  if (!def) return null;
  for (const group of def.fieldGroups ?? []) {
    for (const chip of group.chips) addChip(book, chip, { field: group.attributeKey, multi: true });
  }
  for (const field of def.fields) {
    // "Vesicles and blisters" are two names, not a blister with a detail.
    if (system === "skin" && field.key === "type") continue;
    for (const chip of field.chips ?? []) {
      addChip(book, chip, { field: field.key, multi: field.multi ?? false });
    }
  }
  return {
    book,
    hasNotes: def.fields.some((field) => field.key === "notes"),
    hasSite: false,
    hasSize: def.fields.some((field) => field.key === "size"),
    kept: system === "skin" ? skinWordBook() : undefined,
  };
}
