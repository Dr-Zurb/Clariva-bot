/**
 * Ear, nose and throat lines in a typed examination.
 *
 * "TM" and "dull" mean little apart, so this step reads a part together with
 * what is said about it and makes one finding of the two. It also carries a
 * named part over the commas: "Rt ear: wax, TM dull" is the right ear twice.
 */

import { detailsOf, entBooks, type Meaning } from "@/lib/cockpit/exam-text-book";
import {
  ENT_PARTS,
  ENT_RULES,
  type EntPartId,
  type EntRule,
} from "@/lib/cockpit/exam-text-ent-words";
import type { Token } from "@/lib/cockpit/exam-text-tokens";
import { resolveExtraExamFinding } from "@/lib/cockpit/extra-exam-cards";
import type { Item } from "@/lib/cockpit/read-exam-text";

type Region = "ear" | "nose" | "throat" | "mouth";

const REGION: Readonly<Record<EntPartId, Region | null>> = {
  ear: "ear",
  outerEar: "ear",
  canal: "ear",
  drum: "ear",
  hearing: "ear",
  nose: "nose",
  turbinate: "nose",
  septum: "nose",
  sinus: "nose",
  throat: "throat",
  tonsil: "throat",
  uvula: "throat",
  voice: "throat",
  mouth: "mouth",
  cheek: "mouth",
  lip: "mouth",
  palate: "mouth",
  tongue: "mouth",
  gum: "mouth",
  tooth: "mouth",
  other: null,
};

const IN_THE_MOUTH: ReadonlySet<string> = new Set([
  "mouth_ulcer",
  "white_patches",
  "tongue_changes",
  "gums_teeth",
]);

/** What the words so far are about, for a phrase that does not name it again. */
export interface EntContext {
  parts: readonly EntPartId[];
  /** Every part the phrase before named, even when it was normal. */
  named: readonly EntPartId[];
  /** The one side the phrase before was about. */
  oneSide: string | null;
  /** "Rt ear: …" and "Nose - …" are about everything up to the full stop. */
  said: { place: string; label: string; side: string | null } | null;
  /** The finding just before, when the words say it is there. */
  last: string | null;
  /** The finding just before, there or not. */
  spokenOf: string | null;
}

export interface EntPhrase {
  /** Names something of the ear, nose or throat. */
  names: boolean;
  /** Only describes the finding just before: "tonsils enlarged, grade 2". */
  joins: boolean;
  /** Only ENT words, right after an ENT phrase: "throat congested, no pus". */
  follows: boolean;
  /** The part these words are about, when it was typed before: "Rt ear:". */
  label: string | null;
  /** The side typed with that part. */
  side: string | null;
}

const isKind = (item: Item | undefined, ...kinds: string[]): boolean =>
  item !== undefined && kinds.includes(item.meaning.kind);

/** A finding, a part or a disease of the ear, nose or throat. */
export const isEntThing = ({ meaning }: Item): boolean =>
  meaning.kind === "finding"
    ? meaning.finding.system === "ent"
    : meaning.kind === "topic" && meaning.topic.systems[0] === "ent";

export const isEntWord = ({ meaning }: Item): boolean =>
  meaning.kind === "word" && meaning.ent === true;

/** Which part an item names, if it does. */
export const entPartOf = ({ meaning }: Item): EntPartId | null =>
  meaning.kind === "topic" ? (meaning.topic.entPart ?? null) : null;

const findingOf = ({ meaning }: Item): string | null =>
  meaning.kind === "finding" && meaning.finding.system === "ent"
    ? meaning.finding.findings[0]!.findingId
    : null;

const partsFor = (findingId: string): EntPartId[] => {
  if (IN_THE_MOUTH.has(findingId)) return ["mouth"];
  const region = resolveExtraExamFinding("ent", findingId)?.subsectionId;
  return region === "ear" || region === "nose" || region === "throat" ? [region] : [];
};

/** The last item of the words that start at `at`, if they end where an item ends. */
function runFrom(items: readonly Item[], at: number, length: number): number {
  const to = items[at]!.from + length;
  return items.findIndex((item, i) => i >= at && item.to === to);
}

/** "3x2 cm", "5 mm" */
const SIZE = /^\d[\d.\sx×*cm]*[cm]m$/i;

/** The same items, with what describes one of these findings read as its detail. */
function asDetails(
  items: readonly Item[],
  tokens: readonly Token[],
  text: string,
  findingIds: readonly string[],
): Item[] {
  const within = tokens.slice(0, items[items.length - 1]?.to ?? 0);
  const known = findingIds.map((id) => detailsOf("ent", id)!);
  const read: Item[] = [];
  let i = 0;
  while (i < items.length) {
    const item = items[i]!;
    let last = -1;
    if (!isKind(item, "side", "heading") && findingOf(item) === null) {
      for (const details of known) {
        for (const book of [details.book, details.kept, details.own]) {
          const found = book?.find(within, item.from);
          if (found) last = Math.max(last, runFrom(items, i, found.length));
        }
        for (let end = items.length - 1; details.hasSize && end > last; end -= 1) {
          if (SIZE.test(text.slice(tokens[item.from]!.start, tokens[items[end]!.to - 1]!.end))) last = end;
        }
      }
    }
    if (last !== -1 && !items.slice(i, last + 1).some((other) => findingOf(other) !== null)) {
      read.push({ meaning: { kind: "word", ent: true }, from: item.from, to: items[last]!.to });
      i = last + 1;
    } else {
      read.push(item);
      i += 1;
    }
  }
  return read;
}

/** "R ear", "both ears": beside a part these words are a side. */
function withSides(items: readonly Item[], tokens: readonly Token[]): Item[] {
  return items.map((item, i) => {
    const key = tokens[item.from]!.key;
    if (item.meaning.kind !== "word" || !["r", "l", "both"].includes(key)) return item;
    const next = items[i + 1];
    const isBeside =
      (next && (entPartOf(next) ?? findingOf(next)) !== null) || isKind(next, "colon", "dash");
    return isBeside ? { ...item, meaning: { kind: "side" } } : item;
  });
}

const sideOf = (item: Item | undefined, tokens: readonly Token[]): string | null =>
  item ? (detailsOf("ent", "wax")!.book.find(tokens.slice(0, item.to), item.from)?.value.value ?? null) : null;

/** "Rt ear:" at the start, up to its last ":" or "-". */
function namedFirst(items: readonly Item[], before: EntContext | null): number {
  let end = -1;
  let hasPart = false;
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]!;
    if (entPartOf(item) !== null) hasPart = true;
    else if (isKind(item, "colon", "dash")) {
      if (i > 0 && (hasPart || (before?.said && isKind(items[i - 1], "side")))) end = i;
    } else if (!isKind(item, "side", "filler", "and", "heading")) break;
  }
  return end;
}

/** Every finding that a part and the words beside it make. */
function findingsIn(
  items: readonly Item[],
  tokens: readonly Token[],
  carried: readonly EntPartId[],
  underEnt: boolean,
): { from: number; to: number; item: Item }[] {
  const within = tokens.slice(0, items[items.length - 1]?.to ?? 0);
  const { rules, weakParts } = entBooks();
  const strong = items.map(entPartOf);
  const made: { from: number; to: number; item: Item }[] = [];
  const usedBy: boolean[] = items.map((item) => findingOf(item) !== null);
  const ids = () => [
    ...items.flatMap((item) => findingOf(item) ?? []),
    ...made.flatMap(({ item }) => findingOf(item) ?? []),
  ];
  const isFree = (from: number, to: number) => !usedBy.slice(from, to + 1).some(Boolean);
  /** "TM perforated with discharge": the discharge is already a detail. */
  const isDetailOfMade = (at: number) =>
    ids().some((id) => detailsOf("ent", id)!.book.find(within, items[at]!.from) !== null);
  const inMouth = underEnt || [...strong, ...carried].some((part) => part && REGION[part] === "mouth");

  const add = (
    rule: EntRule,
    from: number,
    to: number,
    says: "fact" | "unclear" | undefined,
    attributes = rule.attributes,
  ) => {
    for (let i = from; i <= to; i += 1) usedBy[i] = true;
    const meaning: Meaning = {
      kind: "finding",
      finding: {
        system: "ent",
        findings: [{ findingId: rule.findingId, attributes }],
        needsPlus: false,
        says,
      },
    };
    made.push({ from, to, item: { meaning, from: items[from]!.from, to: items[to]!.to } });
  };

  // "Throat congested, canal red": the second is not about the throat.
  const namesPart =
    strong.some((part) => part !== null) ||
    items.some((item) => weakParts.find(within, item.from)?.value === "canal");
  ENT_RULES.forEach((rule, r) => {
    if (ids().includes(rule.findingId)) return;
    const { adjectives, nouns } = rules[r]!;
    const parts = items.flatMap((item, i) => {
      const part = strong[i];
      if (part) return rule.parts.includes(part) && isFree(i, i) ? [i] : [];
      const weak = weakParts.find(within, item.from);
      // "Ulcer on lip" is on the skin, unless the line is about the mouth.
      const counts = weak && (weak.value !== "lip" || inMouth) && (weak.value !== "cheek" || inMouth);
      return counts && rule.parts.includes(weak.value) ? [i] : [];
    });
    const isCarried = !namesPart && carried.some((part) => rule.parts.includes(part));
    if (parts.length === 0 && !isCarried) return;

    for (let at = 0; at < items.length; at += 1) {
      const start = items[at]!.from;
      if (rule.saidBy) {
        const found = detailsOf("ent", rule.findingId)!.book.find(within, start);
        if (found?.value.field !== rule.saidBy) continue;
        const to = runFrom(items, at, found.length);
        if (to === -1 || !isFree(at, to)) continue;
        const part = parts[0];
        if (part === undefined) add(rule, at, to, "unclear", { [rule.saidBy]: found.value.value });
        else {
          for (let i = at; i <= to; i += 1) usedBy[i] = true;
          add(rule, part, part, part < at ? "fact" : "unclear");
        }
        return;
      }
      const isAdjective = adjectives.find(within, start);
      const found = isAdjective ?? nouns.find(within, start);
      const to = found ? runFrom(items, at, found.length) : -1;
      if (to === -1 || !isFree(at, to) || isDetailOfMade(at)) continue;
      const follows = parts.some((part) => part < at);
      add(rule, at, to, isAdjective ? (follows ? "fact" : "unclear") : undefined);
      return;
    }
  });
  return made;
}

/**
 * "Wax rt ear and nasal discharge": two findings, each with its own name, so each
 * is read on its own. Never in a phrase that says "no", which is about both.
 */
export function cutAtAnd(items: readonly Item[], tokens: readonly Token[]): Item[][] {
  if (items.some((item) => isKind(item, ...NEGATIVE, "dash"))) return [[...items]];
  const standsAlone = (part: readonly Item[]) =>
    part.some((item) => findingOf(item) !== null) ||
    findingsIn(part, tokens, [], false).length > 0;
  const at = items.findIndex(
    (item, i) =>
      isKind(item, "and") && standsAlone(items.slice(0, i)) && standsAlone(items.slice(i + 1)),
  );
  return at === -1
    ? [[...items]]
    : [items.slice(0, at), ...cutAtAnd(items.slice(at + 1), tokens)];
}

const NEGATIVE = ["noBefore", "not", "noAfter", "minus", "unsure", "normal"];
const BESIDE = ["side", "number", "plus", "minus", "present", "noBefore", "not", "noAfter", "unsure"];

/** Reads one phrase. `before` is null after a full stop. */
export function readEnt(
  typed: readonly Item[],
  tokens: readonly Token[],
  text: string,
  before: EntContext | null,
  underEnt: boolean,
): { items: Item[]; ent: EntPhrase | null; after: EntContext | null } {
  const heading = typed.find((item) => item.meaning.kind === "heading")?.meaning;
  const isEntHeading = heading?.kind === "heading" && heading.system === "ent";
  if (
    heading?.kind === "heading" &&
    !heading.isLocal &&
    !["ent", "general", "exam", "systemic"].includes(heading.system)
  ) {
    return { items: [...typed], ent: null, after: null };
  }

  const isContent = (item: Item) => !isKind(item, "heading", "filler", "colon", "and", "dash");
  const items = withSides(typed, tokens);
  const context = heading ? null : before;
  const within = tokens.slice(0, items[items.length - 1]!.to);
  const { vocabulary, fine, places } = entBooks();

  // --- "Rt ear:" -------------------------------------------------------------
  const end = namedFirst(items, context);
  const first = items.slice(0, end + 1);
  let said: EntContext["said"] = null;
  let saidParts = first.flatMap((item) => entPartOf(item) ?? []);
  if (end !== -1) {
    const start = items.find((item) => !isKind(item, "heading"))!;
    const textOf = (from: Item, to: Item) =>
      text.slice(tokens[from.from]!.start, tokens[to.to - 1]!.end);
    const typedPlace = textOf(start, items[end - 1]!);
    const side = sideOf(first.find((item) => isKind(item, "side")), tokens);
    const partItems = first.filter((item) => entPartOf(item) !== null);
    const isOnlySide = partItems.length === 0;
    const place = isOnlySide
      ? (context?.said?.place ?? "")
      : textOf(partItems[0]!, partItems[partItems.length - 1]!);
    if (isOnlySide) saidParts = [...(context?.parts ?? [])];
    said = { place, label: isOnlySide ? `${place} ${typedPlace}:` : `${typedPlace}:`, side };
    // "Ear - rt: wax": this dash is not a "no".
    for (let i = 0; i <= end; i += 1) {
      if (isKind(items[i], "dash")) items[i] = { ...items[i]!, meaning: { kind: "colon" } };
    }
  }

  // --- Only a detail of the finding before ---------------------------------------
  const none: EntPhrase = { names: false, joins: false, follows: false, label: null, side: null };
  const oneSide = oneSideOf(items, tokens);
  // "Rt TM red, lt TM dull" are two drums.
  const isOtherSide = oneSide !== null && context?.oneSide != null && context.oneSide !== oneSide;
  // "Tonsils enlarged, pus -": the pus is not there.
  const endsInNo = items.length > 1 && isKind(items[items.length - 1], "dash");
  // "Tonsils enlarged, throat congested" are two findings.
  const isAnother =
    items.some((item) => entPartOf(item) !== null) &&
    findingsIn(items, tokens, [], underEnt || isEntHeading).some(
      ({ item }) => findingOf(item) !== context?.last,
    );
  if (context?.last && end === -1 && !isOtherSide && !endsInNo && !isAnother) {
    const asItsDetails = asDetails(items, tokens, text, [context.last]);
    const content = asItsDetails.filter(isContent);
    const canFeel = context.last === "mouth_ulcer";
    const fits = content.every((item) => {
      if (isKind(item, "side", "plus", "present")) return true;
      if (!isEntWord(item)) return false;
      const original = items.find((other) => other.from === item.from)!;
      // "Tongue coated, soft, non tender": from here it is the abdomen.
      return (
        canFeel ||
        !isKind(original, "description", "finding") ||
        detailsOf("ent", context.last!)!.book.find(within, item.from) !== null
      );
    });
    if (fits && content.some((item) => isEntWord(item) || isKind(item, "side"))) {
      return { items: asItsDetails, ent: { ...none, names: true, joins: true }, after: context };
    }
  }

  // --- Findings ---------------------------------------------------------------------
  // "TM intact, no discharge" and "TM normal rt, perforated lt": only then may a
  // part that was normal be what the next words are about.
  const speaksOfNamed =
    isOtherSide || items.some((item) => isKind(item, "noBefore", "noAfter", "minus", "not"));
  const carried =
    end !== -1
      ? saidParts
      : [...(context?.parts ?? []), ...(speaksOfNamed ? (context?.named ?? []) : [])];
  const made = findingsIn(items, tokens, carried, underEnt || isEntHeading);
  let read: Item[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const here = made.find(({ from }) => from === i);
    if (here) {
      read.push(here.item);
      i = here.to;
    } else read.push(items[i]!);
  }
  const findingIds = read.flatMap((item) => findingOf(item) ?? []);
  if (findingIds.length > 0) read = asDetails(read, tokens, text, findingIds);

  // "Throat congested, tenderness RIF": only a part carried over, and more words.
  const isOnlyCarried = made.length > 0 && !items.some((item) => entPartOf(item) !== null);
  const isAllKnown = read
    .filter(isContent)
    .every((item) => findingOf(item) !== null || isEntWord(item) || isKind(item, ...BESIDE));
  const hasOwnWords = items.some((item) => findingOf(item) !== null);
  if (isOnlyCarried && !hasOwnWords && carried.length > 0 && !isAllKnown && !isWeak(made, items)) {
    read = [...items];
    made.length = 0;
  }

  const names = read.some(isEntThing);
  if (!read.some((item) => findingOf(item) !== null)) read = asFine(read);

  // --- What the next phrase may be about -------------------------------------------------
  const isElsewhere = read.some(
    (item) => isKind(item, "finding", "topic") && !isEntThing(item),
  );
  const parts = read.flatMap((item) => entPartOf(item) ?? []);
  const named = [
    ...items.flatMap((item) => entPartOf(item) ?? []),
    ...read.flatMap((item) => {
      const id = findingOf(item);
      return id ? partsFor(id) : [];
    }),
  ];
  const wasSaid = end === -1 && !isElsewhere ? (context?.said ?? null) : null;
  const regions = new Set(named.map((part) => REGION[part]));
  const isSameRegion =
    wasSaid !== null &&
    (named.length === 0 || (context?.parts ?? []).some((part) => regions.has(REGION[part])));
  // "Rt ear: wax, lt ear normal": this one says its own side.
  const hasOwnSide = items.some((item) => isKind(item, "side"));
  const keeps = wasSaid !== null && isSameRegion && !(hasOwnSide && parts.length > 0);

  const endsOrSaysNo = endsInNo || items.some((item) => isKind(item, "noBefore", "noAfter", "not"));
  const isPositive = !endsInNo && !read.some((item) => isKind(item, ...NEGATIVE));
  const lastFinding = read.flatMap((item) => findingOf(item) ?? []).pop() ?? null;
  const region = named.flatMap((part) => (REGION[part] ? [REGION[part]!] : []));
  const last = isPositive ? lastFinding : null;
  const spokenOf = lastFinding;
  const allNamed = [...named, ...region];
  const after: EntContext | null = isElsewhere
    ? null
    : end !== -1
      ? { parts: saidParts, named: allNamed, oneSide, said, last, spokenOf }
      : keeps
        ? { parts: context!.parts, named: allNamed, oneSide, said: wasSaid, last, spokenOf }
        : names
          ? {
              parts: lastFinding === null ? [] : allNamed,
              named: allNamed,
              oneSide,
              said: null,
              last,
              spokenOf,
            }
          : context && { ...context, last: null };

  const content = read.filter(isContent);
  const spoken = context?.spokenOf ? detailsOf("ent", context.spokenOf) : null;
  // "Sinus tenderness maxillary -, frontal +"
  const isEntVocabulary = (item: Item) =>
    vocabulary.find(within, item.from) !== null || spoken?.book.find(within, item.from) != null;
  const follows =
    !names &&
    context !== null &&
    !heading &&
    content.some((item) => isEntVocabulary(item) || isKind(item, "side")) &&
    content.every(
      (item) =>
        isKind(item, ...BESIDE, "normal", "fine") ||
        // "Hearing normal rt, reduced lt": the other side of the same thing.
        (isKind(item, "word") && (isOtherSide || isEntVocabulary(item))),
    );
  const carriesSide = keeps && !hasOwnSide ? wasSaid!.side : end !== -1 ? (said?.side ?? null) : null;
  const ent: EntPhrase = {
    names,
    joins: false,
    follows,
    label: keeps && (parts.length === 0 || wasSaid!.side !== null) ? wasSaid!.label : null,
    side: carriesSide,
  };
  // "Tonsils enlarged, no pus, congested": still about the tonsils.
  if (follows && after && after.last === null && endsOrSaysNo) after.last = context.last;
  // The words after "Rt ear:" that mean nothing to us are still about that ear.
  const isAbout = names || follows || (keeps && !isElsewhere && !heading);
  return { items: read, ent: isAbout ? ent : null, after: isAbout || end !== -1 ? after : null };

  /** "Throat clear", "TM pearly white": as they should be. */
  function asFine(from: readonly Item[]): Item[] {
    if (!from.some(isEntThing) && !isEntHeading) return [...from];
    const result: Item[] = [];
    for (let i = 0; i < from.length; i += 1) {
      const item = from[i]!;
      const isPlain = isKind(item, "word", "description", "side");
      const isFine = isPlain ? fine.find(within, item.from) : null;
      const isPlace = isPlain ? places.find(within, item.from) : null;
      const found = isFine ?? isPlace;
      const last = found ? runFrom(from, i, found.length) : -1;
      if (!found || last === -1) {
        result.push(item);
        continue;
      }
      const meaning: Item["meaning"] = !isFine
        ? { kind: "word", ent: true }
        : from.some(isEntThing)
          ? { kind: "fine" }
          : { kind: "normal" };
      result.push({ meaning, from: item.from, to: from[last]!.to });
      i = last;
    }
    return result;
  }

  /** A weak part ("sinus", "oral") in the phrase itself, so nothing was carried. */
  function isWeak(found: readonly { item: Item }[], from: readonly Item[]): boolean {
    const { weakParts } = entBooks();
    return (
      found.length > 0 && from.some((item) => weakParts.find(within, item.from) !== null)
    );
  }
}

/** "Ears, nose, throat normal": the names before the last one. */
export const isOnlyEntParts = (items: readonly Item[]): boolean =>
  items.some((item) => entPartOf(item) !== null) &&
  items.every((item) => entPartOf(item) !== null || isKind(item, "side", "and", "filler", "heading"));

/** The same line's last one: "throat normal". */
export const isEntPartsNormal = (items: readonly Item[]): boolean =>
  items.some((item) => entPartOf(item) !== null) &&
  items.some((item) => isKind(item, "normal", "fine")) &&
  items.every(
    (item) =>
      entPartOf(item) !== null || isKind(item, "side", "and", "filler", "normal", "fine"),
  );

/** What "ears normal" says is not there. One ear normal says nothing of the other. */
export function deniedByEntParts(items: readonly Item[], tokens: readonly Token[]): string[] {
  if (hasOneSide(items, tokens)) return [];
  return items.flatMap((item) => {
    const part = entPartOf(item);
    return part ? ENT_PARTS[part].denies : [];
  });
}

function oneSideOf(items: readonly Item[], tokens: readonly Token[]): string | null {
  const sides = items.filter((item) => isKind(item, "side")).map((item) => sideOf(item, tokens));
  return sides.length === 1 && sides[0] !== "Both sides" ? (sides[0] ?? null) : null;
}

export const hasOneSide = (items: readonly Item[], tokens: readonly Token[]): boolean =>
  items.some((item) => isKind(item, "side") && sideOf(item, tokens) !== "Both sides");
