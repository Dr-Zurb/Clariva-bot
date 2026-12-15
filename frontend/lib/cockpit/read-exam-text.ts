/**
 * Reads a typed examination and says where each part of it belongs.
 *
 *   "pallor+, chest b/l wheeze, P/A soft tender RIF, knee swollen, rest normal"
 *
 * No network and no model, so it is instant. Three rules keep it safe:
 *
 * 1. A finding is ticked only when the words plainly say it is there and the
 *    card can hold everything that was typed about it. Otherwise the words go
 *    to that system as typed.
 * 2. "No", "absent", "?" and "h/o" never tick anything, and in a list they
 *    count for the whole list: "no pallor, icterus, edema".
 * 3. Nothing is dropped. What is not understood goes to Additional notes.
 */

import {
  detailsOf,
  meaningBook,
  SIDE_FIELDS,
  SIDE_VALUES,
  type Detail,
  type FindingDetails,
  type Meaning,
} from "@/lib/cockpit/exam-text-book";
import { resolveExtraExamFinding } from "@/lib/cockpit/extra-exam-cards";
import {
  EDEMA_SITES_JSON_KEY,
  serializeEdemaSites,
  type EdemaSiteEntry,
} from "@/lib/cockpit/edema-sites";
import { ENT_PARTS_OF_CNS } from "@/lib/cockpit/exam-text-ent-words";
import { tokensOf, type Token } from "@/lib/cockpit/exam-text-tokens";
import {
  cutAtAnd,
  deniedByEntParts,
  entPartOf,
  hasOneSide,
  isEntPartsNormal,
  isEntThing,
  isEntWord,
  isOnlyEntParts,
  readEnt,
  type EntContext,
  type EntPhrase,
} from "@/lib/cockpit/read-exam-ent";
import {
  asSkinFindings,
  asSkinWords,
  isOnSkin,
  isOtherPlace,
  isPlaceHeading,
  isSkinThing,
  isSkinWord,
  mayBeInside,
} from "@/lib/cockpit/read-exam-skin";
import { isAboutJoints, readJoints, type JointBlock, type JointWords } from "@/lib/cockpit/read-exam-joints";
import {
  ALL_NORMAL,
  EXAM_DETAIL_WORDS,
  EXAM_REST_SYSTEM_IDS,
  EXAM_TEXT_SYSTEM_IDS,
  NEEDS_ITS_SYSTEM,
  REST_NORMAL,
  type ExamTextSystemId,
} from "@/lib/cockpit/exam-text-words";
import {
  LYMPH_SITES_JSON_KEY,
  serializeLymphSites,
  type LymphSiteEntry,
} from "@/lib/cockpit/lymphadenopathy-sites";
import type { ExamFindingEntry } from "@/types/prescription";

/** "3x2 cm", "5 mm" */
const SIZE = /^\d[\d.\sx×*cm]*[cm]m$/i;

/** "Floor: slough", "edge sloping" */
const DETAIL_NAMES: ReadonlySet<string> = new Set([
  "floor",
  "base",
  "edge",
  "margin",
  "border",
  "surface",
  "size",
]);

/** The longest value the server keeps for one detail of a finding. */
const DETAIL_MAX_LENGTH = 200;

export interface ReadExamFinding {
  entry: ExamFindingEntry;
  /** The words it came from, for when the card already says something else. */
  typed: string;
}

export interface ReadExamWords {
  text: string;
  /** True when the words only say that things are normal or not there. */
  normal: boolean;
  /** Findings these words say are not there. */
  denies: string[];
  /** Says the whole system is fine ("chest clear"). */
  clears: boolean;
}

export interface ReadExamSystem {
  systemId: ExamTextSystemId;
  findings: ReadExamFinding[];
  words: ReadExamWords[];
  /** "CVS NAD": the same as tapping Normal, with the words kept in case. */
  markedNormal: string | null;
}

export interface ExamTextReading {
  systems: ReadExamSystem[];
  /** As typed, for Additional notes. */
  otherNotes: string[];
  /** "Rest normal": these become Normal if nothing is written for them. */
  restNormal: readonly ExamTextSystemId[];
  /** "Systemic exam normal" was said. */
  systemicNormal: boolean;
}

// ---------------------------------------------------------------------------
// One phrase
// ---------------------------------------------------------------------------

export interface Item {
  meaning:
    | Meaning
    | { kind: "word"; skin?: "place" | "detail"; ent?: boolean }
    | { kind: "number" | "plus" | "minus" | "dash" | "colon" };
  /** Positions in the line's token list. */
  from: number;
  to: number;
}

interface Phrase {
  items: Item[];
  /** "," or " " when it follows on from the phrase before, else "stop". */
  joined: "comma" | "space" | "stop";
  /** Comes after a ";", which some use between the items of one list. */
  afterSemicolon: boolean;
  /** Names something of the skin card, and means the skin. */
  onSkin: boolean;
  /** Is about the ear, nose or throat. */
  ent: EntPhrase | null;
  /** What is said about a joint, here or in a phrase before. */
  joints?: JointBlock[];
  /** "Rt shoulder:", typed before words that go to another card. */
  label?: string;
}

const isKind = (item: Item | undefined, ...kinds: string[]): boolean =>
  item !== undefined && kinds.includes(item.meaning.kind);

/** Says a thing is there or not there, so the next thing starts a new phrase. */
const isResult = (item: Item | undefined): boolean =>
  isKind(item, "plus", "minus", "present", "noAfter");

const isContent = (item: Item): boolean =>
  !isKind(item, "heading", "filler", "colon", "and", "but", "dash");

function itemsOf(tokens: readonly Token[], from: number, to: number): Item[] {
  const book = meaningBook();
  const items: Item[] = [];
  const within = tokens.slice(0, to);
  let at = from;
  while (at < to) {
    const token = tokens[at]!;
    const found = book.find(within, at);
    if (found) {
      const started = items.some((item) => isContent(item));
      // "Nil icterus" and "icterus nil" say the same, and so do "icterus
      // absent" and "absent: icterus".
      const meaning: Item["meaning"] =
        token.key === "nil" && started
          ? { kind: "noAfter" }
          : found.value.kind === "noAfter" && !started
            ? { kind: "noBefore" }
            : found.value;
      items.push({ meaning, from: at, to: at + found.length });
      at += found.length;
      continue;
    }
    const kind =
      token.kind === "slash"
        ? "and"
        : token.kind === "minus" && !items.some((item) => isContent(item))
          ? "noBefore" // "-ve: icterus"
          : token.kind === "number" ||
            token.kind === "plus" ||
            token.kind === "minus" ||
            token.kind === "dash" ||
            token.kind === "colon" ||
            token.kind === "unsure"
            ? token.kind
            : "word";
    items.push({ meaning: { kind } as Item["meaning"], from: at, to: at + 1 });
    at += 1;
  }
  return items;
}

/** "nopallor" is "no pallor" with the space missed. */
function splitJoinedNo(token: Token): Token[] {
  const book = meaningBook();
  if (token.kind !== "word" || !token.key.startsWith("no") || book.find([token], 0)) return [token];
  const name: Token = { ...token, key: token.key.slice(2), start: token.start + 2 };
  const named = book.find([name], 0)?.value.kind;
  if (named !== "finding" && named !== "topic") return [token];
  return [{ ...token, key: "no", end: token.start + 2 }, name];
}

/** "chest clear P/A soft pallor+ no icterus" is four phrases without a comma. */
function splitItems(items: readonly Item[], tokens: readonly Token[]): Item[][] {
  const phrases: Item[][] = [];
  let current: Item[] = [];
  const cut = () => {
    if (current.length > 0) phrases.push(current);
    current = [];
  };

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]!;
    if (item.meaning.kind === "but") {
      cut();
      continue;
    }
    const before = current[current.length - 1];
    const next = items[i + 1];
    if (item.meaning.kind === "heading" && current.length > 0) {
      const { system } = item.meaning;
      const started = current.some((it) =>
        isKind(it, "heading", "finding", "topic", "word", "number", "normal", "otherBody"),
      );
      const hasHeading = current.some((it) => isKind(it, "heading"));
      // One phrase: "crepts in chest", "soft abdomen", "mild abdominal distension".
      const insidePhrase =
        isKind(before, "filler") ||
        system === "other" ||
        (system === "skin" &&
          !hasHeading &&
          !isResult(before) &&
          !isKind(next, "colon", "dash", "normal", "finding", "topic", "noBefore", "not")) ||
        isPlaceOfRash(items, i, current) ||
        (!hasHeading && next === undefined) ||
        (isKind(next, "finding") && current.length === 1 && isKind(before, "word"));
      if (started && !insidePhrase) {
        // "chest clear soft abdomen": the word before belongs to the abdomen.
        const own: Item[] = [];
        while (
          current.length > 1 &&
          isKind(current[current.length - 1], "description", "side") &&
          ownsWord(current[current.length - 1]!, system) &&
          !current.some((it) => it.meaning.kind === "heading" && it.meaning.system === system)
        ) {
          own.unshift(current.pop()!);
        }
        cut();
        current = own;
      }
    } else if (
      isKind(item, "noBefore") &&
      current.some((it) => isContent(it)) &&
      !isKind(before, "and", "colon")
    ) {
      // "Murmur no radiation" is one phrase. "Pallor no icterus" is two.
      const then = items
        .slice(i + 1)
        .findIndex((it) => isKind(it, "finding", "topic", "heading", "otherBody", "noBefore"));
      const about = then === -1 ? items.slice(i + 1) : [];
      if (!current.some((it) => isKind(it, "finding")) || about.length === 0) cut();
    } else if (current.length > 1 && isKind(before, "normal") && saysOnlyNormal(current)) {
      // "cvs nad pallor+": the pallor is not about the heart.
      const then = items.slice(i).find((it) => isKind(it, "finding", "topic", "heading"));
      const about = current.find((it) => isKind(it, "heading"))!.meaning as Extract<
        Meaning,
        { kind: "heading" }
      >;
      if (
        (then?.meaning.kind === "finding" && then.meaning.finding.system !== about.system) ||
        (then?.meaning.kind === "topic" &&
          !then.meaning.topic.systems.some((system) => system === about.system))
      ) {
        cut();
      }
    } else if (
      isEntThing(item) &&
      isKind(before, "normal", "description", "plus", "present") &&
      current.some((it) => isKind(it, "heading", "finding", "topic")) &&
      !current.some((it) => isEntThing(it) || isEntHeading(it))
    ) {
      // "chest clear throat congested"
      cut();
    } else if (isResult(before) && current.some((it) => isKind(it, "finding", "topic"))) {
      // "pallor+ pedal edema-": "pedal" goes with the edema, not the pallor.
      const then = items
        .slice(i)
        .find((it) => isResult(it) || isKind(it, "finding", "topic", "heading", "noBefore"));
      if (!isResult(item) && isKind(then, "finding", "topic")) cut();
    }
    current.push(item);
  }
  cut();
  return phrases;

  /** "Rash chest and back" is one phrase. "Rash chest clear" is two. */
  function isPlaceOfRash(all: readonly Item[], at: number, before: readonly Item[]): boolean {
    if (!isPlaceHeading(all[at]!, tokens) || !before.some(isSkinThing)) return false;
    const then = all
      .slice(at + 1)
      .find((item) => !isKind(item, "side", "filler", "and") && !isPlaceHeading(item, tokens));
    if (!then) return true;
    return (
      isSkinThing(then) ||
      !isKind(then, "normal", "description", "finding", "topic", "not", "colon", "dash")
    );
  }
}

const isEntFinding = (item: Item): boolean => item.meaning.kind === "finding" && isEntThing(item);

const isEntHeading = ({ meaning }: Item): boolean =>
  meaning.kind === "heading" && meaning.system === "ent";

function saysOnlyNormal(items: readonly Item[]): boolean {
  return (
    items.some((item) => isKind(item, "heading")) &&
    items.filter(isContent).every((item) => isKind(item, "normal"))
  );
}

function ownsWord(item: Item, system: string): boolean {
  if (item.meaning.kind === "side") return system === "resp";
  return item.meaning.kind === "description" && item.meaning.system === system;
}

function phrasesOf(tokens: readonly Token[], text: string, inside?: ExamTextSystemId): Phrase[] {
  const phrases: Phrase[] = [];
  let from = 0;
  let joined: Phrase["joined"] = "stop";
  let afterSemicolon = false;
  /** The part of the ear, nose or throat that was named just before. */
  let about: EntContext | null = null;
  let underEnt = inside === "ent";
  const add = (to: number) => {
    const pieces = splitItems(itemsOf(tokens, from, to), tokens).flatMap((piece) =>
      // "No wax, ear discharge and polyp": after an "and" the list still goes on.
      cutAtAnd(piece, tokens).map((typed, i) => ({ typed, afterAnd: i > 0 })),
    );
    pieces.forEach(({ typed, afterAnd }, i) => {
      const join = i === 0 ? joined : afterAnd ? "comma" : "space";
      const heading = typed.find((item) => item.meaning.kind === "heading");
      if (heading) underEnt = isEntHeading(heading);
      const read = readEnt(typed, tokens, text, join === "stop" ? null : about, underEnt);
      about = read.after;
      const isEnt =
        read.items.some((item) => isEntThing(item) || isEntHeading(item)) || read.ent?.joins === true;
      const items = isEnt ? read.items : asSkinFindings(typed, tokens);
      const onSkin = !read.items.some((item) => isEntFinding(item)) && isOnSkin(items, tokens);
      phrases.push({
        items: onSkin ? asSkinWords(items, tokens) : read.ent ? read.items : [...items],
        onSkin,
        ent: onSkin ? null : read.ent,
        joined: join,
        afterSemicolon: i === 0 && afterSemicolon,
      });
    });
  };
  tokens.forEach((token, i) => {
    if (token.kind !== "comma" && token.kind !== "stop") return;
    if (i > from) {
      add(i);
      joined = token.kind;
    } else if (token.kind === "stop") joined = "stop";
    afterSemicolon = token.key === ";";
    from = i + 1;
  });
  if (tokens.length > from) add(tokens.length);

  const { blocks, labels } = readJoints(phrases, tokens, text, inside);
  for (const block of blocks) {
    for (const at of block.phrases) (phrases[at]!.joints ??= []).push(block);
  }
  labels.forEach((label, at) => {
    phrases[at]!.label = label;
  });
  return phrases;
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

/** Something the reader decided, in the order it was typed. */
type Part =
  | {
      kind: "finding";
      system: ExamTextSystemId;
      entries: ExamFindingEntry[];
      extraWords: ReadExamWords[];
      label: string | null;
      start: number;
      end: number;
      /** Nothing but the name: "icterus" may still be part of "…absent". */
      bare: boolean;
      phrase: number;
    }
  | {
      kind: "words";
      system: ExamTextSystemId | "other";
      start: number;
      end: number;
      normal: boolean;
      denies: string[];
      clears: boolean;
      bare: boolean;
      /** "Rt ear:", when that was typed before these words. */
      label: string | null;
      phrase: number;
    }
  | { kind: "normal"; system: ExamTextSystemId; start: number; end: number; phrase: number }
  | { kind: "heading"; system: ExamTextSystemId; start: number; end: number; phrase: number };

/** Still findings when the line is about another part of the body. */
const ALWAYS_THEIR_OWN: ReadonlySet<string> = new Set([
  "pallor",
  "icterus",
  "cyanosis",
  "clubbing",
  "lymphadenopathy",
  "wheeze",
  "crackles",
  "rhonchi",
  "murmur",
  "hepatomegaly",
  "splenomegaly",
  "ascites",
]);

const isSystem = (value: string | null | undefined): value is ExamTextSystemId =>
  EXAM_TEXT_SYSTEM_IDS.includes(value as ExamTextSystemId);

/**
 * @param inside Read the text as already being about this system. Used for
 *   words that are on a system's card.
 */
export function readExamText(text: string, inside?: ExamTextSystemId): ExamTextReading {
  const tokens = tokensOf(text).flatMap(splitJoinedNo);
  const phrases = joinDetails(phrasesOf(tokens, text, inside));
  const parts: Part[] = [];
  const rest = new Set<ExamTextSystemId>();
  let systemicNormal = false;

  /** The heading the line is under, and whether it was written with ":". */
  let under: ExamTextSystemId | "other" | null = inside ?? null;
  let underColon = false;
  /** The last system something was read for, when there is no heading. */
  let last: ExamTextSystemId | null = inside ?? null;
  /** The phrase that was last found to be about a part of the body with no card. */
  let lastOther = -1;
  /** "no pallor, …" and "h/o …" go on over the commas that follow. */
  let list: { part: Extract<Part, { kind: "words" }>; phrase: number } | null = null;
  const doneJoints = new Set<JointBlock>();

  const startOf = (item: { from: number }) => tokens[item.from]!.start;
  const endOf = (item: { to: number }) => tokens[item.to - 1]!.end;

  phrases.forEach((phrase, index) => {
    if (phrase.joined === "stop") {
      if (!phrase.afterSemicolon) list = null;
      underColon = false;
    }
    if (phrase.joints) {
      for (const block of phrase.joints) {
        if (!doneJoints.has(block)) pushJoint(block, index);
        doneJoints.add(block);
      }
      return;
    }
    const { ent } = phrase;
    // "Skin: face red, hands dry": everything up to the full stop is the skin.
    const inSkinList =
      under === "skin" && underColon && !ent && !phrase.items.some((item) => isKind(item, "heading"));
    const isUnderCns = phrase.items.some((item) => item.meaning.kind === "heading")
      ? phrase.items.some((item) => item.meaning.kind === "heading" && item.meaning.system === "cns")
      : under === "cns" && underColon;
    const items = inSkinList
      ? asSkinWords(asSkinFindings(phrase.items, tokens, true), tokens)
      : isUnderCns
        ? phrase.items.map(asCnsHearing)
        : phrase.items;

    const plain = items
      .filter((item) => !isKind(item, "colon", "dash"))
      .flatMap((item) => tokens.slice(item.from, item.to).map((t) => t.key))
      .join(" ");
    if (REST_NORMAL.test(plain) || (ALL_NORMAL.test(plain) && under === null && last === null)) {
      EXAM_REST_SYSTEM_IDS.forEach((id) => rest.add(id));
      list = null;
      return;
    }

    const heading = items.find((item) => item.meaning.kind === "heading");
    const typedHeading = heading?.meaning.kind === "heading" ? heading.meaning : null;
    // "L/E: ulcer left foot, floor sloughy" is an examination of the skin.
    const keepsPlace = keepsItsPlace(index);
    const headingMeaning =
      typedHeading?.isLocal && phrase.onSkin && keepsPlace
        ? { ...typedHeading, system: "skin" as const }
        : typedHeading?.isLocal && ent?.names
          ? { ...typedHeading, system: "ent" as const }
          : typedHeading;
    const content = items.filter(isContent);
    const start = startOf(items[0]!);
    const end = endOf(items[items.length - 1]!);
    /** Only names, so the line still says neither yes nor no about them. */
    let onlyNames = false;

    if (headingMeaning?.system === "systemic" || headingMeaning?.system === "exam") {
      if (content.length > 0 && content.every((item) => isKind(item, "normal"))) {
        EXAM_REST_SYSTEM_IDS.forEach((id) => {
          if (headingMeaning.system === "exam" || id !== "general") rest.add(id);
        });
        if (headingMeaning.system === "systemic") systemicNormal = true;
        list = null;
        return;
      }
      under = null;
      underColon = false;
      if (content.length === 0) return;
    } else if (headingMeaning) {
      under = headingMeaning.system;
      underColon = isKind(items[items.indexOf(heading!) + 1], "colon");
      if (isSystem(headingMeaning.system)) last = headingMeaning.system;
    }
    const here: ExamTextSystemId | null = isSystem(headingMeaning?.system)
      ? headingMeaning.system
      : null;

    if (content.length === 0) {
      if (here) parts.push({ kind: "heading", system: here, start, end, phrase: index });
      else if (headingMeaning?.system === "other") {
        pushWords("other", start, end, false);
      }
      return;
    }

    /** Headings such as "P/A:" are the card's own name, so they are left out. */
    const wordsStart = (() => {
      let i = 0;
      while (
        i < items.length &&
        (isKind(items[i], "colon", "dash") ||
          (items[i]!.meaning.kind === "heading" &&
            (isKind(items[i + 1], "colon", "dash") ||
              !(items[i]!.meaning as Extract<Meaning, { kind: "heading" }>).keepWord)))
      ) {
        i += 1;
      }
      return startOf(items[Math.min(i, items.length - 1)]!);
    })();

    // "CVS NAD", and "CVS, RS, CNS NAD" for the headings before it.
    if (content.every((item) => isKind(item, "normal"))) {
      const system = here ?? (isSystem(under) ? under : null);
      if (system) {
        const waiting: ExamTextSystemId[] = [];
        while (parts[parts.length - 1]?.kind === "heading") {
          waiting.unshift((parts.pop() as Extract<Part, { kind: "heading" }>).system);
        }
        for (const id of [...waiting, system]) {
          parts.push({ kind: "normal", system: id, start, end, phrase: index });
        }
        list = null;
        return;
      }
    }

    const named = content.filter(
      (item): item is Item & { meaning: Extract<Meaning, { kind: "finding" }> } =>
        item.meaning.kind === "finding",
    );
    // "tender lymph nodes": "tender" is about the nodes, not a finding itself.
    const findings = named.filter(
      (item) => isEntThing(item) || !isDetail(item, named.filter((other) => other !== item)),
    );
    const topics = content.filter(
      (item): item is Item & { meaning: Extract<Meaning, { kind: "topic" }> } =>
        item.meaning.kind === "topic",
    );
    // What the line names: findings and topics, or else the words themselves.
    const isNamed = (item: Item) =>
      findings.length + topics.length > 0
        ? isKind(item, "finding", "topic")
        : isKind(item, "word", "otherBody");
    const firstNamed = content.findIndex(isNamed);
    const lastNamed = content.length - 1 - [...content].reverse().findIndex(isNamed);
    const isAfter = (...kinds: string[]) =>
      firstNamed !== -1 && content.some((item, i) => i > lastNamed && isKind(item, ...kinds));
    const saysNoBefore = content.some((item) => isKind(item, "noBefore"));
    const saysNoAfter =
      content.some((item) => isKind(item, "noAfter", "minus")) ||
      isAfter("not") ||
      (isKind(items[items.length - 1], "dash") && items.length > 1);
    const saysNo = saysNoBefore || saysNoAfter || content.some((item) => isKind(item, "not"));
    // "Murmur no radiation": the no is about the radiation.
    const unsure =
      content.some((item) => isKind(item, "unsure")) || (findings.length > 0 && isAfter("noBefore"));
    const saysYes = content.some((item) => isKind(item, "plus"));
    onlyNames =
      firstNamed !== -1 &&
      content.filter((item) => isKind(item, "word")).length <= 2 &&
      // "Rash over trunk" and "throat congested" already say that it is there.
      !content.some((item) => isSkinWord(item)) &&
      !findings.some((item) => item.meaning.finding.says) &&
      content.every(
        (item) =>
          isKind(item, "finding", "word") ||
          (item.meaning.kind === "topic" && (item.meaning.topic.absentIsNormal ?? false)),
      );

    // --- Is it the skin? --------------------------------------------------------
    const placed =
      here === "skin" || under === "skin" || content.some((item) => isSkinWord(item));
    const namesSkin = [...findings, ...topics].some(isSkinThing);
    const inside = findings.length === 0 || mayBeInside(findings);
    const skinHere =
      namesSkin &&
      (phrase.onSkin || (inSkinList && !content.some((item) => isKind(item, "otherBody")))) &&
      keepsPlace &&
      // "MSK: ulcer on heel" is not the skin. "ENT normal, rash over trunk" is.
      ((!isOnlyPlace() && under !== "ent") || (findings.length > 0 && !inside) || (!underColon && placed)) &&
      // "P/A: soft, rash +": the rash is on the belly, so it stays there.
      !(!placed && !here && underColon && (under === "abd" || under === "resp")) &&
      // "throat congested, ulcer +"
      !(inside && !placed && phrase.joined === "comma" && lastOther === index - 1);

    // --- Is it the ear, nose or throat? ------------------------------------------
    const entHere =
      !skinHere &&
      (here === null || here === "ent") &&
      [...findings, ...topics].some(isEntThing) &&
      !content.some((item) => isOtherPlace(item, tokens));
    if (entHere || ent?.joins) lastOther = index;
    const oneSided = entHere && hasOneSide(items, tokens);

    // --- The list after "no …" ------------------------------------------------
    // "no pallor, icterus, edema" denies all three. Only words that plainly say
    // a thing is there ("+", "present", "mild") end the list. When it is not
    // clear the words are kept as typed, so nothing wrong is ticked.
    const listed = list;
    list = null;
    // "no pallor, throat congested": nobody would write that to say it is not.
    const isFact = findings.length > 0 && findings.every((item) => item.meaning.finding.says === "fact");
    if (listed && isFact && !phrase.afterSemicolon) list = listed;
    else if (listed && phrase.joined !== "space" && !headingMeaning && !saysNoBefore) {
      const known = findings.length + topics.length > 0;
      const following = listed.phrase === index - 1;
      const sameSystem = findings.every(
        (item) => item.meaning.finding.system === listed.part.system,
      );
      const goesOn = content.every(
        (item) =>
          isKind(item, "finding", "word", "side", "number", "minus", "noAfter") ||
          (item.meaning.kind === "topic" && (item.meaning.topic.absentIsNormal ?? false)),
      );
      const saysThere = !goesOn || findings.some((item) => hasSeverity(item, items));
      // "no pallor, icterus and mild edema": which of the two is there?
      const unclear =
        phrase.afterSemicolon ||
        saysThere ||
        findings.some((item) => item.meaning.finding.says === "unclear") ||
        // "no icterus, ulcer on tongue": a place says that it may well be there.
        content.some((item) => isEntWord(item) && saysDetail(item, findings)) ||
        content.some((item) => isKind(item, "side", "number") || isSkinWord(item));
      const isListed = saysThere
        ? following && findings.length > 1 && !saysNoAfter
        : known
          ? following || sameSystem
          : following &&
            !phrase.afterSemicolon &&
            content.filter((item) => isKind(item, "word")).length <= 2;
      if (isListed) {
        const normal = listed.part.normal && !unclear;
        const denies = normal ? idsOf(findings) : [];
        if (following) {
          listed.part.end = end;
          listed.part.phrase = index;
          listed.part.normal = normal;
          listed.part.denies.push(...denies);
          list = { part: listed.part, phrase: index };
        } else {
          pushWords(listed.part.system, start, end, normal, denies);
          startList();
        }
        return;
      }
      // "no pallor, throat congested, edema": the list may still go on.
      if (!known) list = listed;
    }

    // --- "… absent" at the end of a list ---------------------------------------
    // "pallor, icterus, koilonychia absent" is about all three.
    const endsList =
      content.every((item) => isKind(item, "noAfter", "minus", "noBefore", "not", "present", "side")) &&
      saysNo;
    if (
      phrase.joined !== "stop" &&
      (!headingMeaning || (headingMeaning.system === "other" && !underColon)) &&
      (endsList || (!saysNoBefore && !saysYes && (saysNoAfter || isAfter("unsure"))))
    ) {
      const before = takeNames(index, endsList);
      const first = before[0];
      if (first) {
        // With only two, "wheeze, creps absent" may mean that the wheeze is there.
        const clear =
          !unsure && before.every((part) => part.bare) && (endsList || before.length > 1);
        pushWords(
          first.system,
          first.start,
          end,
          clear,
          clear
            ? [
                ...before.flatMap((part) =>
                  part.kind === "finding" ? part.entries.map((entry) => entry.findingId) : [],
                ),
                ...idsOf(findings),
              ]
            : [],
        );
        return;
      }
    }

    // --- Words about the skin finding just before ---------------------------------
    const before = parts[parts.length - 1];
    if (
      before &&
      before.phrase === index - 1 &&
      before.system === "skin" &&
      !headingMeaning &&
      !isOnlyPlace() &&
      findings.length + topics.length === 0
    ) {
      const words = asSkinWords(items, tokens).filter(isContent);
      const [first, ...after] = words;
      // "rash, not itchy"
      const deniesDetail =
        phrase.joined === "comma" &&
        isKind(first, "noBefore", "not") &&
        after.length > 0 &&
        after.every((item) => isSkinWord(item, "detail"));
      // "Ulcer left foot. Floor sloughy."
      const describes =
        words.some((item) => isSkinWord(item, "detail")) &&
        words.every((item) => isSkinWord(item, "detail") || isKind(item, "side", "number", "plus", "present"));
      if (deniesDetail || describes) {
        pushWords("skin", start, end, deniesDetail);
        if (deniesDetail) startList();
        return;
      }
    }

    // --- Words about the ear, nose or throat just named ------------------------------
    // "throat congested, no pus" and "Rt ear: wax, itching +"
    const isLeft =
      findings.length + topics.length === 0 && !content.some((item) => isOtherPlace(item, tokens));
    if (ent && isLeft && !headingMeaning && (ent.follows || ent.label)) {
      const normal = ent.follows && !unsure && saysNo && !saysYes && !content.some(isEntSide);
      // "Tonsils enlarged, no pus": on its own the "no pus" could be about the ear.
      const isOfFinding = normal && !ent.label && phrase.joined !== "stop";
      if (isOfFinding && addNote(parts[parts.length - 1], start, end)) return;
      pushWords("ent", start, end, normal);
      if (saysNoBefore) startList();
      return;
    }

    // --- Not the skin after all ----------------------------------------------------
    if (namesSkin && !skinHere && !entHere && !isOnlyPlace()) {
      // "liver abscess", "ulcer on tongue", "P/A: wound healthy"
      const about = topics.find((item) => !isSkinThing(item))?.meaning.topic.systems[0];
      const isAfterEnt = phrase.joined === "comma" && lastOther === index - 1 && phrases[index - 1]?.ent;
      const target =
        here ?? about ?? (underColon && isSystem(under) ? under : null) ?? (isAfterEnt ? "ent" : null);
      if (!target) {
        under = null;
        last = null;
        lastOther = index;
      }
      pushWords(target ?? "other", target ? wordsStart : start, end, false);
      if (saysNoBefore) startList();
      return;
    }

    // --- Another part of the body ----------------------------------------------
    const others = findings.filter((item) => !isEntThing(item));
    // "Turbinates pale", "uvula edematous" and "palatal petechiae" are about the part.
    const describesEnt =
      entHere &&
      others.length === findings.length &&
      findings.length > 0 &&
      topics.some((item) => isEntThing(item) && !isDetail(item, findings));
    if (
      describesEnt &&
      others.every((item) =>
        item.meaning.finding.findings.every(
          (f) =>
            item.meaning.finding.system === "skin" ||
            f.findingId === "pallor" ||
            f.findingId === "edema" ||
            NEEDS_ITS_SYSTEM.has(f.findingId),
        ),
      )
    ) {
      pushWords("ent", wordsStart, end, false);
      if (saysNoBefore) startList();
      return;
    }
    const aboutOther =
      !skinHere &&
      (!entHere || describesEnt) &&
      (isOnlyPlace() ||
        (!here &&
          content.some(
            (item) =>
              (isKind(item, "otherBody") || entPartOf(item) !== null) && !isDetail(item, findings),
          )));
    if (aboutOther) {
      const ownFindings =
        findings.length > 0 &&
        findings.every((item) =>
          item.meaning.finding.findings.every((f) => ALWAYS_THEIR_OWN.has(f.findingId)),
        ) &&
        content.every((item) => !isKind(item, "otherBody") && entPartOf(item) === null);
      if (!ownFindings) {
        // "edema left leg" is still about the edema.
        const only = findings[0]?.meaning.finding.system;
        if (
          !isOnlyPlace() &&
          only &&
          only !== "ent" &&
          findings.every(
            ({ meaning: { finding } }) =>
              finding.system === only &&
              !finding.findings.some((f) => NEEDS_ITS_SYSTEM.has(f.findingId)),
          )
        ) {
          pushWords(only, start, end, saysNo && !unsure && !saysYes, saysNo ? idsOf(findings) : []);
          if (saysNoBefore) startList();
          return;
        }
        if (!isOnlyPlace()) {
          under = null;
          last = null;
        }
        lastOther = index;
        pushWords("other", start, end, false);
        return;
      }
    }

    // --- Findings ----------------------------------------------------------------
    if (findings.length > 0) {
      const system =
        skinHere && findings.every(isSkinThing) ? "skin" : systemOfFindings(findings, items, here);
      if (!system) {
        pushWords("other", start, end, saysNo);
        if (saysNoBefore) startList();
        return;
      }
      last = system;
      // "CVS: reduced air entry": that card has no such button, so keep the words.
      const isOffCard = findings.every((item) => item.meaning.finding.system !== system);

      // "Rash not itchy" and "tonsils enlarged not congested" do not deny the finding.
      const deniesWord =
        (system === "skin" || system === "ent") &&
        content.some((item, i) => i > lastNamed && isKind(item, "not") && i < content.length - 1);
      // "TM not visualised due to wax" does not say that there is no wax.
      const isAboutMore = system === "ent" && topics.length > 0;
      const mixed = (saysYes && saysNo) || deniesWord || isAboutMore;
      const brokenDash = items.some(
        (item, i) => isKind(item, "dash") && i > 0 && i < items.length - 1 && !dashIsPause(items, i),
      );
      const contradicted = content.some(
        (item) =>
          isKind(item, "normal") || (item.meaning.kind === "description" && item.meaning.clears),
      );
      if (unsure || saysNo || brokenDash || contradicted || isOffCard) {
        // "TM - perforated, discharge -": only the discharge is not there.
        const isPartDenied = system === "ent" && brokenDash;
        const denied = saysNo && !unsure && !mixed && !contradicted && !isPartDenied;
        // "No wax lt ear" says nothing about the right one, and "tongue not dry"
        // nothing about a coated one.
        const isOnlyOneLook =
          system === "ent" &&
          findings.some((item) => item.meaning.finding.findings.some((f) => f.attributes?.look));
        const deniesAll = denied && !oneSided && !isOnlyOneLook;
        // "TM red, not bulging"
        const isOfBefore = denied && entHere && !oneSided && !ent?.label && phrase.joined !== "stop";
        if (isOfBefore && addNote(parts[parts.length - 1], start, end, idsOf(findings))) return;
        pushWords(system, wordsStart, end, denied, deniesAll ? idsOf(findings) : []);
        if (saysNoBefore || isKind(content[0], "unsure", "not")) startList();
        return;
      }

      const read = readFindings(findings, items, saysYes);
      if (!read) {
        // "Peptic ulcer": a word not known, and nothing that says it is the skin.
        if (system === "skin" && inside && !placed) pushWords("other", start, end, false);
        else pushWords(system, wordsStart, end, false);
        // "noo pallor, icterus" or "mother has edema, clubbing": the word in
        // front may be about the whole list, so the rest stays as words too.
        const first = content.find((item) => isKind(item, "finding", "word"));
        if (isKind(first, "word") && !isEntWord(first!) && !isHarmless(first!.from, first!.to)) {
          startList();
        }
        return;
      }
      if (system === "ent" && ent?.side) {
        for (const entry of read.entries) addSide(entry, ent.side);
      }
      parts.push({
        kind: "finding",
        system,
        label: ent?.label ?? null,
        entries: read.entries,
        extraWords: read.descriptions.map((item) => ({
          text: text.slice(startOf(item), endOf(item)),
          normal: true,
          denies: [],
          clears: false,
        })),
        start: wordsStart,
        end,
        bare: onlyNames,
        phrase: index,
      });
      return;
    }

    // --- Things that belong to a system -------------------------------------------
    if (topics.length > 0) {
      const system = skinHere ? "skin" : (here ?? systemOfTopics(topics));
      if (!system) {
        pushWords("other", start, end, false);
        return;
      }
      last = system;
      const onlyKnown = content.every(
        (item) =>
          isKind(item, "topic", "normal", "present", "fine", "plus", "side", "description", "number", "noBefore", "not", "noAfter", "minus") ||
          isSkinWord(item, "place") ||
          isEntWord(item),
      );
      // "BS +" is normal. "Guarding +" and "tonsils +" are not.
      const thereIsFine = topics.every(
        (item) => !item.meaning.topic.absentIsNormal && !item.meaning.topic.entPart,
      );
      const saysFine =
        topics.every((item) => item.meaning.topic.normal) ||
        content.some(
          (item) =>
            isKind(item, "normal", "fine", "description") ||
            (thereIsFine && isKind(item, "plus", "present")),
        );
      const normal =
        !unsure &&
        onlyKnown &&
        (saysNo ? topics.every((item) => item.meaning.topic.absentIsNormal) : saysFine);
      const clears = normal && content.some((i) => isKind(i, "description"));
      pushWords(system, wordsStart, end, normal, normal ? deniedByEntParts(items, tokens) : [], clears);
      if (saysNoBefore) startList();
      return;
    }

    const descriptions = content.filter(
      (item): item is Item & { meaning: Extract<Meaning, { kind: "description" }> } =>
        item.meaning.kind === "description",
    );
    const firstDescription = descriptions[0];
    if (firstDescription) {
      const about = firstDescription.meaning.system;
      if (here === about || (!here && (under === about || (under === null && last === about)))) {
        last = about;
        const onlyKnown = content.every((item) =>
          isKind(item, "description", "side", "normal", "fine"),
        );
        const clears = descriptions.some((item) => item.meaning.clears);
        pushWords(about, wordsStart, end, onlyKnown && !unsure, [], onlyKnown && clears);
        return;
      }
    }

    // --- Not understood ---------------------------------------------------------------
    if (here) {
      pushWords(here, wordsStart, end, false);
    } else if (isSystem(under) && underColon) {
      pushWords(under, wordsStart, end, false);
    } else {
      pushWords("other", start, end, false);
    }
    if (saysNoBefore || isKind(content[0], "unsure", "not")) startList();

    // -----------------------------------------------------------------------------------

    function pushWords(
      wanted: ExamTextSystemId | "other",
      from: number,
      to: number,
      normal: boolean,
      denies: string[] = [],
      clears = false,
    ) {
      const system = wanted === "other" ? cardOfWords() : wanted;
      // A heading with nothing after it stays in front of the words it was for.
      let at = from;
      while (parts[parts.length - 1]?.kind === "heading") {
        const waiting = parts.pop()!;
        if (waiting.kind === "heading" && waiting.system !== system) at = waiting.start;
      }
      parts.push({
        kind: "words",
        system,
        start: at,
        end: to,
        normal,
        denies,
        clears,
        bare: onlyNames && list === null,
        label: system === "ent" ? (ent?.label ?? null) : (phrase.label ?? null),
        phrase: index,
      });
    }

    /** "OA rt knee" has nothing to tick, and still belongs with the joints. */
    function cardOfWords(): ExamTextSystemId | "other" {
      if (under === "joints") return "joints";
      const isPelvic = under === "other" && !typedHeading?.isLocal;
      if (isPelvic || !isAboutJoints(phrase, tokens, text)) return "other";
      return topics.some((item) => item.meaning.topic.systems[0] === "cns") ? "cns" : "joints";
    }

    /** Writes these words in the notes of the finding just before, if there is one. */
    function addNote(part: Part | undefined, from: number, to: number, only?: string[]): boolean {
      if (part?.kind !== "finding" || part.system !== "ent") return false;
      const entry = part.entries[part.entries.length - 1]!;
      if (only && !only.every((id) => id === entry.findingId)) return false;
      const notes = [entry.attributes?.notes, typedText(from, to)].filter(Boolean).join(", ");
      if (notes.length > DETAIL_MAX_LENGTH) return false;
      entry.attributes = { ...entry.attributes, notes };
      part.end = to;
      return true;
    }

    function startList() {
      const part = parts[parts.length - 1];
      if (part?.kind === "words") list = { part, phrase: index };
    }

    function systemOfTopics(found: typeof topics): ExamTextSystemId | null {
      const { systems, needsSystem, entPart } = found[0]!.meaning.topic;
      if (entPart && isUnderCns && ENT_PARTS_OF_CNS.has(entPart)) return "cns";
      if (isSystem(under) && systems.includes(under)) return under;
      if (last && systems.includes(last)) return last;
      return needsSystem ? null : systems[0]!;
    }

    function systemOfFindings(
      found: typeof findings,
      all: readonly Item[],
      named: ExamTextSystemId | null,
    ): ExamTextSystemId | null {
      const own = found[0]!.meaning.finding.system;
      // "P/A: wheeze" is odd, so it stays as words where the doctor put it.
      for (const item of found) {
        const { system, findings: named2 } = item.meaning.finding;
        if (!named2.some((f) => NEEDS_ITS_SYSTEM.has(f.findingId))) continue;
        const said =
          named === system ||
          (named === null && (under === system || (under === null && last === system)));
        if (!said && !hasPlace(item, all)) return null;
      }
      if (named && found.some((item) => item.meaning.finding.system !== named)) {
        return found.some((item) => ALWAYS_THEIR_OWN.has(item.meaning.finding.findings[0]!.findingId))
          ? own
          : named;
      }
      return own;
    }
  });

  return collect();

  /** "MSK:" and "P/R:" name a part of the body, so a rash there is not the skin's. */
  function isOnlyPlace(): boolean {
    return under === "other" || under === "joints";
  }

  /** What was said about a joint: its rows, and the words that have no button. */
  function pushJoint(block: JointBlock, index: number): void {
    const until = phrases.findLastIndex((phrase) => phrase.joints?.includes(block));
    const { items, joined, afterSemicolon } = phrases[index]!;
    const heading = items.find((item) => isKind(item, "heading"));
    if (heading?.meaning.kind === "heading" && heading.meaning.system === "joints") {
      under = "joints";
      underColon = isKind(items[items.indexOf(heading) + 1], "colon");
    } else if (heading || under !== "joints") under = null;
    last = null;
    lastOther = until;

    const listed = joined === "space" ? null : list;
    list = null;
    const push = (words: JointWords) => {
      const part: Extract<Part, { kind: "words" }> = {
        kind: "words",
        system: "joints",
        start: startOf(words),
        end: endOf(words),
        normal: words.isNormal,
        denies: words.denies,
        clears: false,
        bare: false,
        label: words.label,
        phrase: until,
      };
      parts.push(part);
      return part;
    };
    while (parts[parts.length - 1]?.kind === "heading") parts.pop();
    if (listed && !block.isPlain) {
      // "no pallor, knee swelling": the "no" may be about the knee too.
      const part = push({ ...block, isNormal: false, denies: [] });
      list = { part, phrase: until };
      return;
    }
    if (block.entries.length > 0) {
      parts.push({
        kind: "finding",
        system: "joints",
        entries: block.entries,
        extraWords: [],
        label: block.label,
        start: startOf(block),
        end: endOf(block),
        bare: false,
        phrase: until,
      });
    }
    const words = block.words.map((piece) => push({ ...piece, label: piece.label ?? block.label }));
    if (block.endsInNo && words.length > 0) list = { part: words[words.length - 1]!, phrase: until };
    else if (listed && !afterSemicolon) list = listed;
  }

  // -------------------------------------------------------------------------------------

  /** The words between two places, with the bracket that closes them. */
  function typedText(start: number, end: number): string {
    const typed = text.slice(start, end);
    const open = typed.split("(").length - typed.split(")").length;
    const closing = open > 0 ? (/^\s*\)/.exec(text.slice(end))?.[0] ?? "") : "";
    return `${typed}${closing}`.trim();
  }

  function isNextTo(previous: number, index: number): boolean {
    return (
      previous === index ||
      (previous === index - 1 && phrases[index]!.joined !== "stop")
    );
  }

  /**
   * Takes back the names just before this phrase, when it ends their list.
   * @param whole The phrase is only "absent", so it is about something before it
   *   even when that was typed without a comma ("pallor no icterus no").
   */
  function takeNames(index: number, whole: boolean): Extract<Part, { bare: boolean }>[] {
    const taken: Extract<Part, { bare: boolean }>[] = [];
    let next = index;
    for (let at = parts.length - 1; at >= 0; at -= 1) {
      const part = parts[at]!;
      if (part.kind === "normal" || part.kind === "heading") break;
      if (!isNextTo(part.phrase, next)) break;
      if (!part.bare && !(whole && phrases[next]!.joined === "space")) break;
      taken.unshift(part);
      next = part.phrase;
    }
    // "anxious, pallor, icterus absent": words not known only count in between.
    while (taken[0]?.bare && taken[0].kind === "words" && taken[0].system === "other") taken.shift();
    parts.splice(parts.length - taken.length, taken.length);
    return taken;
  }

  /**
   * "Right knee: rash +, swelling +" stays in one piece, or the swelling would
   * lose its place. "Right knee: rash +" alone can go to the skin.
   */
  function keepsItsPlace(index: number): boolean {
    const { items } = phrases[index]!;
    // Only a colon before the finding: "ulcer left foot, floor: slough" has none.
    const colon = items.findIndex((item) => isKind(item, "colon") || isSkinThing(item));
    const isLocal = items.some((item) => item.meaning.kind === "heading" && item.meaning.isLocal);
    const namesPlace =
      isLocal ||
      (isKind(items[colon], "colon") && items.slice(0, colon).some((item) => isSkinWord(item, "place")));
    if (!namesPlace) return true;
    for (const phrase of phrases.slice(index + 1)) {
      if (phrase.joined === "stop" || phrase.items.some((item) => isKind(item, "heading"))) break;
      const hasItsOwn = phrase.items.some(
        (item) =>
          item.meaning.kind === "topic" ||
          isOtherPlace(item, tokens) ||
          (item.meaning.kind === "finding" &&
            !item.meaning.finding.findings.some((f) => NEEDS_ITS_SYSTEM.has(f.findingId))),
      );
      const isSkin = asSkinWords(phrase.items, tokens)
        .filter(isContent)
        .every((item) => isSkinWord(item) || isKind(item, "side", "number", "plus", "noBefore", "not"));
      if (!hasItsOwn && !isSkin) return false;
    }
    return true;
  }

  /** "Ulcer left foot, 3x2 cm, floor: slough +" is one finding with its details. */
  function joinsSkinFinding(before: Phrase, phrase: Phrase, then: readonly Phrase[]): boolean {
    const isPlaceOnly = ({ items }: Phrase) => !items.some(isContent);
    if (!before.onSkin || phrase.onSkin || phrase.joined === "stop") return false;
    if (phrase.joined === "space" && !isPlaceOnly(phrase)) return false;
    const finding = before.items.filter((item) => isKind(item, "finding")).pop()?.meaning;
    if (finding?.kind !== "finding") return false;
    if (
      before.items.some((item) =>
        isKind(item, "noBefore", "not", "noAfter", "minus", "unsure", "normal"),
      )
    ) {
      return false;
    }
    // "rash, chest, abdomen NAD": the chest is part of the next line.
    const next = then.find((item) => !isPlaceOnly(item));
    if (
      isPlaceOnly(phrase) &&
      next &&
      next.joined !== "stop" &&
      next.items.some((item) => isKind(item, "normal"))
    ) {
      return false;
    }
    const words = asSkinWords(phrase.items, tokens).filter(
      (item) => !isKind(item, "filler", "and", "colon"),
    );
    if (words.length === 0 || words.every((item) => isKind(item, "number", "plus"))) return false;
    // "rash, lips blue" says something new. "grouped over the chest" does not.
    const saysNew =
      words.some((item) => isSkinWord(item, "place")) &&
      words.some((item) => isSkinWord(item, "detail")) &&
      !phrase.items.some((item) => ["over", "on", "in", "at"].includes(tokens[item.from]!.key));
    return (
      !saysNew &&
      words.every(
        (item) => isKind(item, "plus", "present") || fitsBeside(item, finding),
      )
    );
  }

  /** "hepatomegaly, 3 cm, tender" is one finding with its details. */
  function joinDetails(read: readonly Phrase[]): Phrase[] {
    const joined: Phrase[] = [];
    for (const [at, phrase] of Array.from(read.entries())) {
      const before = joined[joined.length - 1];
      if (before?.joints || phrase.joints) {
        joined.push({ ...phrase });
        continue;
      }
      // "tonsils enlarged, grade 2, pus +"
      if (before && phrase.ent?.joins) {
        before.items = [...before.items, ...phrase.items];
        continue;
      }
      // "ears, nose, throat normal"
      if (before && phrase.joined === "comma" && isEntPartsNormal(phrase.items)) {
        let first = joined.length;
        while (
          first > 0 &&
          isOnlyEntParts(joined[first - 1]!.items) &&
          (first === joined.length || joined[first]!.joined === "comma")
        ) {
          first -= 1;
        }
        const names = joined.splice(first);
        if (names.length > 0) {
          const items = [...names.flatMap((name) => name.items), ...phrase.items];
          joined.push({ ...names[0]!, items, ent: phrase.ent });
          continue;
        }
      }
      if (before && joinsSkinFinding(before, phrase, read.slice(at + 1))) {
        before.items = [...before.items, ...asSkinWords(phrase.items, tokens)];
        continue;
      }
      const content = phrase.items.filter(isContent);
      const meaning = before?.items.filter((item) => isKind(item, "finding")).pop()?.meaning;
      const finding = meaning?.kind === "finding" ? meaning : null;
      const fits =
        before !== undefined &&
        finding !== null &&
        !phrase.ent &&
        phrase.joined === "comma" &&
        content.length > 0 &&
        content.length === phrase.items.filter((item) => !isKind(item, "filler", "and")).length &&
        !before.items.some((item) =>
          isKind(item, "noBefore", "not", "noAfter", "minus", "unsure", "normal"),
        ) &&
        !content.every((item) => isKind(item, "number") && !isDetail(item, [{ meaning: finding }])) &&
        content.every((item) => fitsBeside(item, finding));
      if (fits) before.items = [...before.items, ...phrase.items];
      else joined.push({ ...phrase });
    }
    return joined;
  }

  function fitsBeside(item: Item, finding: Extract<Meaning, { kind: "finding" }>): boolean {
    if (isDetail(item, [{ meaning: finding }])) return true;
    if (isKind(item, "otherBody")) {
      return finding.finding.findings.every(
        (f) => detailsOf(finding.finding.system, f.findingId)?.hasSite ?? false,
      );
    }
    return isKind(item, "side", "number", "word") && isHarmless(item.from, item.to);
  }

  /** Size, place or kind: words that cannot turn a finding into its opposite. */
  function isHarmless(from: number, to: number): boolean {
    for (let at = from; at < to; at += 1) {
      const token = tokens[at]!;
      const sized = /^\d/.test(token.key) || /^\++$/.test(token.key);
      const times = (token.key === "x" || token.key === "×") && /^\d/.test(tokens[at - 1]?.key ?? "");
      if (!sized && !times && !EXAM_DETAIL_WORDS.has(token.key)) return false;
    }
    return true;
  }

  function idsOf(found: readonly { meaning: Extract<Meaning, { kind: "finding" }> }[]): string[] {
    return found.flatMap((item) => item.meaning.finding.findings.map((f) => f.findingId));
  }

  /** "ankle" in "ankle edema" is a detail, not another part of the body. */
  function isDetail(
    item: Item,
    findings: readonly { meaning: Extract<Meaning, { kind: "finding" }> }[],
  ): boolean {
    if (isSkinWord(item) && findings.some(({ meaning }) => meaning.finding.system === "skin")) {
      return true;
    }
    const within = tokens.slice(0, item.to);
    return findings.some(({ meaning }) =>
      meaning.finding.findings.some((f) => {
        const details = detailsOf(meaning.finding.system, f.findingId);
        return (
          details?.book.find(within, item.from) != null || details?.own?.find(within, item.from) != null
        );
      }),
    );
  }

  /** "On the tongue", not only the name again as in "wax in the ear". */
  function saysDetail(
    item: Item,
    findings: readonly { meaning: Extract<Meaning, { kind: "finding" }> }[],
  ): boolean {
    return findings.some(({ meaning: { finding } }) =>
      finding.findings.some(
        (f) => detailsOf(finding.system, f.findingId)?.book.find(tokens.slice(0, item.to), item.from) != null,
      ),
    );
  }

  /** "tender RIF": the place alone says which system it is. */
  function hasPlace(
    item: { meaning: Extract<Meaning, { kind: "finding" }> },
    all: readonly Item[],
  ): boolean {
    const details = detailsOf(item.meaning.finding.system, item.meaning.finding.findings[0]!.findingId);
    if (!details) return false;
    const to = all[all.length - 1]!.to;
    for (let at = all[0]!.from; at < to; at += 1) {
      const found = details.book.find(tokens.slice(0, to), at);
      if (found?.value.field === "region" && found.value.value !== "Generalized") return true;
    }
    return false;
  }

  /** In "no icterus, mild pallor" the "mild" says the pallor is there. */
  function hasSeverity(
    item: { meaning: Extract<Meaning, { kind: "finding" }> },
    all: readonly Item[],
  ): boolean {
    const details = detailsOf(item.meaning.finding.system, item.meaning.finding.findings[0]!.findingId);
    if (!details) return false;
    const to = all[all.length - 1]!.to;
    for (let at = all[0]!.from; at < to; at += 1) {
      if (details.book.find(tokens.slice(0, to), at)?.value.field === "severity") return true;
    }
    return false;
  }

  /** "edema - pedal" is a pause. "pallor - icterus -" is not. */
  function dashIsPause(items: readonly Item[], at: number): boolean {
    const next = items[at + 1];
    if (isKind(items[at - 1], "heading") || at === 0) return true;
    const before = items.slice(0, at).filter((item) => item.meaning.kind === "finding");
    const last = before[before.length - 1];
    if (!last || last.meaning.kind !== "finding" || !next) return false;
    return isDetail(next, [{ meaning: last.meaning }]) || isKind(next, "present", "plus");
  }

  /** Every finding in the phrase with its details, or null if one does not fit. */
  function readFindings(
    findings: readonly (Item & { meaning: Extract<Meaning, { kind: "finding" }> })[],
    items: readonly Item[],
    saysYes: boolean,
  ): { entries: ExamFindingEntry[]; descriptions: Item[] } | null {
    const systems = new Set(findings.map((item) => item.meaning.finding.system));
    if (systems.size > 1) return null;
    const isSkin = systems.has("skin");
    const isEnt = systems.has("ent");
    const positive = saysYes || items.some((item) => isKind(item, "present"));
    if (findings.some((item) => item.meaning.finding.needsPlus) && !positive) return null;

    const descriptions: Item[] = [];
    const runs: { from: number; to: number; next: boolean }[][] = findings.map(() => []);
    let shared: { from: number; to: number }[] = [];

    const others = items.filter(
      (item) =>
        !findings.some((finding) => finding === item) && !isKind(item, "heading", "colon", "dash"),
    );
    const gaps: Item[][] = Array.from({ length: findings.length + 1 }, () => []);
    for (const item of others) {
      gaps[findings.filter((finding) => finding.from < item.from).length]!.push(item);
    }

    const runOf = (group: readonly Item[]) => {
      const kept = group.filter((item) => {
        if (item.meaning.kind !== "description") return true;
        // "soft lump": on a lump it is a detail. Elsewhere it is the abdomen.
        if (isDetail(item, findings) || !systems.has(item.meaning.system)) return true;
        descriptions.push(item);
        return false;
      });
      const runs: { from: number; to: number }[] = [];
      for (const item of kept) {
        const last = runs[runs.length - 1];
        if (last && last.to === item.from) last.to = item.to;
        else runs.push({ from: item.from, to: item.to });
      }
      return runs;
    };

    for (let i = 0; i < gaps.length; i += 1) {
      const gap = gaps[i]!;
      if (gap.length === 0) continue;
      if (i === 0) {
        runs[0]!.push(...runOf(gap).map((run) => ({ ...run, next: true })));
        continue;
      }
      if (i === findings.length) {
        const after = runOf(gap);
        runs[i - 1]!.push(...after.map((run) => ({ ...run, next: false })));
        // "wheeze and creps b/l": both, when nothing is written in between.
        if (after.length === 1 || isSkin) shared = after;
        continue;
      }
      const joint = gap.findIndex((item) => isKind(item, "and"));
      if (joint === -1) {
        const meaningful = gap.filter((item) => !isKind(item, "filler", "plus", "present"));
        if (meaningful.length === 0) continue;
        const fitsNext = meaningful.every((item) => isDetail(item, [findings[i]!]));
        const fitsBefore = meaningful.every((item) => isDetail(item, [findings[i - 1]!]));
        if (fitsNext === fitsBefore) return null;
        runs[fitsNext ? i : i - 1]!.push(
          ...runOf(gap).map((run) => ({ ...run, next: fitsNext })),
        );
        continue;
      }
      runs[i - 1]!.push(...runOf(gap.slice(0, joint)).map((run) => ({ ...run, next: false })));
      runs[i]!.push(...runOf(gap.slice(joint + 1)).map((run) => ({ ...run, next: true })));
    }

    const entries: ExamFindingEntry[] = [];
    for (let i = 0; i < findings.length; i += 1) {
      const { system, findings: named } = findings[i]!.meaning.finding;
      for (const { findingId, attributes } of named) {
        const own = readDetails(system, findingId, runs[i]!);
        if (!own) return null;
        if (isSkin && shared.length > 0 && i < findings.length - 1) {
          // "few papules and pustules over face, itchy": the face is for both.
          const both = readDetails(system, findingId, shared);
          const hasOwnPlace = own.left.length > 0 || own.details.some((d) => d.field === "site");
          if (both && !hasOwnPlace) {
            own.details.push(
              ...both.details.filter((d) => runs[i]!.length === 0 || SIDE_FIELDS.has(d.field)),
            );
            own.left.push(...both.left);
          }
        } else if (shared.length > 0 && i < findings.length - 1 && runs[i]!.length === 0) {
          const both = readDetails(system, findingId, shared);
          if (both && both.left.length === 0) {
            for (const detail of both.details) {
              if (SIDE_FIELDS.has(detail.field)) own.details.push(detail);
            }
          }
        }
        const entry = entryFrom(findingId, attributes ?? {}, own, detailsOf(system, findingId));
        if (!entry) return null;
        const same =
          isSkin || isEnt ? entries.find((item) => item.findingId === findingId) : undefined;
        if (!same) entries.push(entry);
        else if (!joinSameFinding(same, entry)) return null;
      }
    }
    return { entries, descriptions };
  }

  /** How many words from here are a size: "3x2 cm", "5 mm". */
  function sizeAt(from: number, to: number): number {
    for (let end = Math.min(to, from + 6); end > from; end -= 1) {
      if (SIZE.test(text.slice(tokens[from]!.start, tokens[end - 1]!.end))) return end - from;
    }
    return 0;
  }

  /** What the words around a finding say about it, and what is left over. */
  function readDetails(
    system: ExamTextSystemId,
    findingId: string,
    runs: readonly { from: number; to: number }[],
  ): { details: Detail[]; left: string[] } | null {
    const known = detailsOf(system, findingId);
    const meaningsOf = meaningBook();
    const details: Detail[] = [];
    const left: string[] = [];
    const marked: {
      from: number;
      to: number;
      detail?: Detail;
      drop?: boolean;
      isPlace?: boolean;
    }[][] = [];

    for (const run of runs) {
      const within = tokens.slice(0, run.to);
      const marks: (typeof marked)[number] = [];
      marked.push(marks);
      let at = run.from;
      while (at < run.to) {
        const detail = known?.book.find(within, at);
        const size = known?.hasSize ? sizeAt(at, run.to) : 0;
        if (size > 0) {
          const value = text.slice(tokens[at]!.start, tokens[at + size - 1]!.end);
          marks.push({ from: at, to: at + size, detail: { field: "size", value, multi: false } });
          at += size;
          continue;
        }
        const kept = known?.kept?.find(within, at);
        const own = known?.own?.find(within, at);
        if (own && own.length > Math.max(detail?.length ?? 0, kept?.length ?? 0)) {
          marks.push({ from: at, to: at + own.length, drop: true });
          at += own.length;
          continue;
        }
        if (kept && kept.length > (detail?.length ?? 0)) {
          marks.push({ from: at, to: at + kept.length, isPlace: kept.value.isPlace });
          at += kept.length;
          continue;
        }
        if (detail) {
          marks.push({ from: at, to: at + detail.length, detail: detail.value });
          at += detail.length;
          continue;
        }
        const token = tokens[at]!;
        const meaning = meaningsOf.find(within, at);
        const kind = meaning?.value.kind;
        const drop =
          token.kind === "plus" ||
          token.kind === "slash" ||
          token.kind === "colon" ||
          token.kind === "dash" ||
          kind === "filler" ||
          kind === "and" ||
          kind === "present";
        const length = meaning?.length ?? 1;
        // "Pallor improved" is not the same as "pallor", so it is not ticked.
        if (!drop && kind !== "side" && !isHarmless(at, at + length)) return null;
        marks.push({ from: at, to: at + length, drop });
        at += length;
      }
      // "right base": the side belongs to the place next to it, so keep both.
      marks.forEach((mark, i) => {
        if (!mark.detail || !SIDE_FIELDS.has(mark.detail.field)) return;
        if (!SIDE_VALUES.has(mark.detail.value)) return;
        const neighbour = (step: 1 | -1) => {
          let next = i + step;
          while (marks[next]?.drop && tokens[marks[next]!.from]!.kind === "word") next += step;
          return marks[next];
        };
        for (const near of [neighbour(1), neighbour(-1)]) {
          // "Wax rt, hard": on the ENT card only a place can have a side of its own.
          if (near && !near.detail && !near.drop && (system !== "ent" || near.isPlace)) {
            mark.detail = undefined;
          }
        }
      });
    }

    // "Face and left arm": the card has one side for all places, so keep the words.
    if (known?.kept) {
      const all = marked.flat();
      const places = new Set(all.flatMap(({ detail }) => (detail?.field === "site" ? [detail.value] : [])));
      const oneSide = all.some(
        ({ detail }) => detail?.field === "side" && detail.value !== "Both sides",
      );
      for (const mark of places.size > 1 && oneSide ? all : []) {
        if (mark.detail && SIDE_FIELDS.has(mark.detail.field)) mark.detail = undefined;
      }
    }

    const inOrder = marked.flat().filter((mark) => !mark.drop);
    for (const marks of marked) {
      let open: { from: number; to: number } | null = null;
      const close = () => {
        if (open) left.push(text.slice(tokens[open.from]!.start, tokens[open.to - 1]!.end));
        open = null;
      };
      for (const mark of marks) {
        // "Floor: slough": the name of the detail is already on the card.
        const isLabel =
          known?.kept !== undefined &&
          mark.to - mark.from === 1 &&
          DETAIL_NAMES.has(tokens[mark.from]!.key) &&
          inOrder[inOrder.indexOf(mark) + 1]?.detail !== undefined;
        if (isLabel) close();
        else if (mark.detail) {
          close();
          details.push(mark.detail);
        } else if (!mark.drop) {
          if (open) (open as { from: number; to: number }).to = mark.to;
          else open = { from: mark.from, to: mark.to };
        }
      }
      close();
    }
    // "3 ulcers": the number would mean nothing by itself.
    if (known?.kept && left.some((piece) => /^\d+$/.test(piece))) return null;
    return { details, left };
  }

  function collect(): ExamTextReading {
    const bySystem = new Map<ExamTextSystemId, ReadExamSystem>();
    const of = (systemId: ExamTextSystemId): ReadExamSystem => {
      const row = bySystem.get(systemId) ?? { systemId, findings: [], words: [], markedNormal: null };
      bySystem.set(systemId, row);
      return row;
    };
    const otherNotes: string[] = [];

    /** Words typed next to each other stay one piece, commas and all. */
    let previous: {
      system: string;
      start: number;
      end: number;
      phrase: number;
      label: string | null;
      /** What stands before "start" in the same line: a label, or earlier words. */
      lead: string;
      words: ReadExamWords | null;
    } | null = null;
    for (const part of parts) {
      const typed = typedText(part.start, part.end);
      if (part.kind === "finding") {
        const row = of(part.system);
        const whole = part.label ? `${part.label} ${typed}` : typed;
        for (const entry of part.entries) row.findings.push({ entry, typed: whole });
        row.words.push(...part.extraWords);
        previous = null;
        continue;
      }
      if (part.kind === "normal") {
        of(part.system).markedNormal ??= typed;
        previous = null;
        continue;
      }
      if (part.kind === "heading") {
        otherNotes.push(typed);
        previous = null;
        continue;
      }
      const follows: boolean =
        previous !== null &&
        previous.system === part.system &&
        isNextTo(previous.phrase, part.phrase);
      if (follows && previous) {
        // Only punctuation in between: take the whole stretch as it was typed.
        const oneStretch =
          /^[\s,()[\]]*$/.test(text.slice(previous.end, part.start)) &&
          (part.label === null ||
            part.label === previous.label ||
            (previous.words?.text.includes(part.label) ?? false));
        const before = part.system === "other" ? (otherNotes.pop() ?? "") : (previous.words?.text ?? "");
        if (!oneStretch) {
          const isNewLabel = part.label && part.label !== previous.label;
          previous.lead = `${before}, ${isNewLabel ? `${part.label} ` : ""}`;
          previous.start = part.start;
          previous.label = part.label;
        }
        const whole = `${previous.lead}${typedText(previous.start, part.end)}`;
        if (part.system === "other") {
          otherNotes.push(whole);
        } else if (previous.words) {
          previous.words.text = whole;
          previous.words.normal = previous.words.normal && part.normal;
          previous.words.denies.push(...part.denies);
          previous.words.clears = previous.words.clears || part.clears;
        }
        previous.end = part.end;
        previous.phrase = part.phrase;
        continue;
      }
      let words: ReadExamWords | null = null;
      if (part.system === "other") otherNotes.push(typed);
      else {
        const whole = part.label ? `${part.label} ${typed}` : typed;
        words = { text: whole, normal: part.normal, denies: [...part.denies], clears: part.clears };
        of(part.system).words.push(words);
      }
      previous = {
        system: part.system,
        start: part.start,
        end: part.end,
        phrase: part.phrase,
        label: part.label,
        lead: part.system !== "other" && part.label ? `${part.label} ` : "",
        words,
      };
    }

    return {
      systems: EXAM_TEXT_SYSTEM_IDS.flatMap((id) => bySystem.get(id) ?? []),
      otherNotes,
      restNormal: EXAM_TEXT_SYSTEM_IDS.filter((id) => rest.has(id)),
      systemicNormal,
    };
  }
}

/** One finding the way its card saves it, or null when the card cannot hold it. */
function entryFrom(
  findingId: string,
  preset: Readonly<Record<string, string>>,
  read: { details: Detail[]; left: string[] },
  known: FindingDetails | null,
): ExamFindingEntry | null {
  const notes = read.left.join(", ");
  if (notes && !known?.hasNotes) return null;
  if (notes.length > DETAIL_MAX_LENGTH) return null;

  const values: Record<string, string[]> = {};
  for (const [field, value] of Object.entries(preset)) values[field] = [value];
  for (const { field, value, multi } of read.details) {
    const present = values[field] ?? [];
    if (present.includes(value)) continue;
    // "fine coarse": the card has room for one, so keep the words instead.
    if (present.length > 0 && !multi) return null;
    values[field] = [...present, value];
  }

  if (findingId === "edema" || findingId === "lymphadenopathy") {
    const site = values.site?.[0];
    const hasMore = notes !== "" || Object.keys(values).some((field) => field !== "site");
    if (!site) return hasMore ? null : { findingId, attributes: {} };
    if (findingId === "edema") {
      const row = {
        site: site.toLowerCase(),
        laterality: values.laterality?.[0],
        grade: values.grade?.[0],
        severity: values.severity?.[0],
        context: values.context,
        notes: notes || undefined,
      } as EdemaSiteEntry;
      return withinLimit(findingId, EDEMA_SITES_JSON_KEY, serializeEdemaSites([row]));
    }
    const row = {
      site: site.toLowerCase(),
      laterality: values.laterality?.[0],
      character: values.character,
      notes: notes || undefined,
    } as LymphSiteEntry;
    return withinLimit(findingId, LYMPH_SITES_JSON_KEY, serializeLymphSites([row]));
  }

  const attributes: Record<string, string> = {};
  for (const [field, list] of Object.entries(values)) attributes[field] = list.join(", ");
  if (notes) attributes.notes = notes;
  return { findingId, attributes };
}

const isEntSide = (item: Item): boolean => item.meaning.kind === "side";

/** "CNS: hearing loss" is the button on the CNS card. */
function asCnsHearing(item: Item): Item {
  if (item.meaning.kind !== "finding" || item.meaning.finding.system !== "ent") return item;
  const [found] = item.meaning.finding.findings;
  if (found?.findingId !== "hearing_tests") return item;
  return found.attributes?.hearing
    ? {
        ...item,
        meaning: {
          kind: "finding",
          finding: { system: "cns", findings: [{ findingId: "hearing_loss" }], needsPlus: false },
        },
      }
    : { ...item, meaning: { kind: "word" } };
}

/** "Rt ear: wax, TM dull": the side of everything in that ear. */
function addSide(entry: ExamFindingEntry, side: string): void {
  const hasSide = resolveExtraExamFinding("ent", entry.findingId)?.fields.some(
    (field) => field.key === "side",
  );
  if (hasSide && !entry.attributes?.side) entry.attributes = { ...entry.attributes, side };
}

/** "Macules and patches", "gums swollen and bleeding": one finding on the card, with both. */
function joinSameFinding(first: ExamFindingEntry, second: ExamFindingEntry): boolean {
  const attributes = { ...(first.attributes ?? {}) };
  for (const [key, value] of Object.entries(second.attributes ?? {})) {
    const present = attributes[key];
    if (!present) attributes[key] = value;
    else if (present === value) continue;
    else if (key === "type" || key === "look") attributes[key] = `${present}, ${value}`;
    else return false;
  }
  first.attributes = attributes;
  return true;
}

function withinLimit(findingId: string, key: string, value: string): ExamFindingEntry | null {
  return value.length > DETAIL_MAX_LENGTH ? null : { findingId, attributes: { [key]: value } };
}
