/**
 * Skin lines in a typed examination.
 *
 * Skin needs its own rules for two reasons. Its findings are described by many
 * small words that mean something else elsewhere: "chest" is a place for a rash,
 * not the lungs. And words such as "ulcer" or "nodule" are also used for the
 * mouth, the eye or the liver, which have no card, so those stay as typed.
 */

import { detailsOf, skinWordBook, type Meaning } from "@/lib/cockpit/exam-text-book";
import { MAY_BE_INSIDE, NOT_ON_SKIN, PLACE_HEADINGS } from "@/lib/cockpit/exam-text-skin-words";
import type { Token } from "@/lib/cockpit/exam-text-tokens";
import type { Item } from "@/lib/cockpit/read-exam-text";

/** Parts of the belly: a scar there is an abdomen finding. */
const ON_ABDOMEN: ReadonlySet<string> = new Set([
  "abdomen",
  "abdominal",
  "belly",
  "flank",
  "waist",
  "umbilicu",
  "periumbilical",
]);

/** "Ulcer with swelling" does not say that the ulcer is somewhere else. */
const NOT_A_PLACE: ReadonlySet<string> = new Set(["swelling", "stitch", "suture"]);

type HeadingItem = Item & { meaning: Extract<Meaning, { kind: "heading" }> };
type FindingItem = Item & { meaning: Extract<Meaning, { kind: "finding" }> };

/** A part of the body with no card, such as "throat". */
export const isOtherPlace = (item: Item, tokens: readonly Token[]): boolean =>
  item.meaning.kind === "otherBody" && !NOT_A_PLACE.has(tokens[item.from]!.key);

/** A finding or a topic of the skin card. */
export const isSkinThing = ({ meaning }: Item): boolean =>
  meaning.kind === "finding"
    ? meaning.finding.system === "skin"
    : meaning.kind === "topic" && meaning.topic.systems[0] === "skin";

/** A word that `asSkinWords` understood: a place on the skin, or how it looks. */
export const isSkinWord = ({ meaning }: Item, what?: "place" | "detail"): boolean =>
  meaning.kind === "word" &&
  meaning.skin !== undefined &&
  (what === undefined || meaning.skin === what);

/** "Chest" and "abdomen" are also places for a rash. */
export const isPlaceHeading = (item: Item, tokens: readonly Token[]): boolean =>
  item.meaning.kind === "heading" &&
  item.to - item.from === 1 &&
  PLACE_HEADINGS.has(tokens[item.from]!.key);

/** Findings like "ulcer" that are not only on the skin. */
export const mayBeInside = (items: readonly Item[]): boolean =>
  items
    .filter((item): item is FindingItem => isSkinThing(item) && item.meaning.kind === "finding")
    .every((item) => item.meaning.finding.findings.every((f) => MAY_BE_INSIDE.has(f.findingId)));

/** The same items, with places and descriptions read as being about the skin. */
export function asSkinWords(items: readonly Item[], tokens: readonly Token[]): Item[] {
  const book = skinWordBook();
  const within = tokens.slice(0, items[items.length - 1]?.to ?? 0);
  const read: Item[] = [];
  let i = 0;
  while (i < items.length) {
    const item = items[i]!;
    const found = isSkinThing(item) ? null : book.find(within, item.from);
    const to = item.from + (found?.length ?? 0);
    const last = found ? items.findIndex((other, at) => at >= i && other.to === to) : -1;
    if (found && last !== -1 && !items.slice(i, last + 1).some(isSkinThing)) {
      const skin = found.value.isPlace ? "place" : "detail";
      read.push({ meaning: { kind: "word", skin }, from: item.from, to });
      i = last + 1;
    } else {
      read.push(item);
      i += 1;
    }
  }
  return read;
}

/**
 * Two things are a skin finding only because of the words around them:
 * "scar over left knee" (alone or on the belly it is not), and "nails thick".
 */
export function asSkinFindings(
  items: readonly Item[],
  tokens: readonly Token[],
  underSkin = false,
): readonly Item[] {
  const named = (item: Item, findingId: string, attributes?: Record<string, string>): Item => ({
    ...item,
    meaning: {
      kind: "finding",
      finding: { system: "skin", findings: [{ findingId, attributes }], needsPlus: false },
    },
  });
  if (items.some(isScar) && isScarOnSkin(items, tokens, underSkin)) {
    return items.map((item) => (isScar(item) ? named(item, "skin_scar") : item));
  }
  const changes = detailsOf("skin", "nail_changes")!.book;
  const says = (item: Item) =>
    changes.find(tokens.slice(0, item.to), item.from)?.value.field === "change";
  if (!items.some(says)) return items;
  return items.map((item) => {
    const words = tokens.slice(item.from, item.to).map((token) => token.key).join("");
    if (item.meaning.kind !== "topic" || !words.endsWith("nail")) return item;
    const site = words.startsWith("toe") ? "Toes" : words.startsWith("finger") ? "Fingers" : null;
    return named(item, "nail_changes", site ? { site } : undefined);
  });
}

const isScar = (item: Item): boolean =>
  item.meaning.kind === "finding" &&
  item.meaning.finding.findings.some((f) => f.findingId === "scars");

function isScarOnSkin(
  items: readonly Item[],
  tokens: readonly Token[],
  underSkin: boolean,
): boolean {
  const isUnder = (system: string) =>
    items.some((item) => item.meaning.kind === "heading" && item.meaning.system === system);
  if (isUnder("abd") || items.some((item) => ON_ABDOMEN.has(tokens[item.from]!.key))) return false;
  return (
    underSkin ||
    isUnder("skin") ||
    asSkinWords(items, tokens).some((item) => isSkinWord(item, "place"))
  );
}

/** True when the phrase names something of the skin card and means the skin. */
export function isOnSkin(items: readonly Item[], tokens: readonly Token[]): boolean {
  const things = items.filter(isSkinThing);
  if (things.length === 0) return false;
  const headings = items.filter(
    (item): item is HeadingItem => item.meaning.kind === "heading" && !isPlaceHeading(item, tokens),
  );
  if (headings.some((item) => item.meaning.system === "skin")) return true;
  const isOpen = ({ meaning }: HeadingItem) =>
    meaning.isLocal || ["general", "exam", "systemic"].includes(meaning.system);
  if (!headings.every(isOpen)) return false;

  const words = asSkinWords(items, tokens);
  const findings = things.filter((item): item is FindingItem => item.meaning.kind === "finding");
  if (
    findings.length > 0 &&
    findings.every((item) => item.meaning.finding.needsSkinWord) &&
    !words.some((item) => isSkinWord(item))
  ) {
    return false;
  }
  if (findings.length > 0 && !mayBeInside(items)) return true;
  return !words.some(
    (item) =>
      isOtherPlace(item, tokens) ||
      (item.meaning.kind === "topic" && !isSkinThing(item)) ||
      NOT_ON_SKIN.has(tokens[item.from]!.key),
  );
}
