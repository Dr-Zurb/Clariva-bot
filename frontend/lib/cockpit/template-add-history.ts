/**
 * How a template is added to family, social and past surgical history (TPL-D1).
 * Nothing the doctor wrote is changed, and a section marked "None" stays so.
 */

import type { RxFormFields } from "@/components/cockpit/rx/RxFormContext";
import {
  resolveFamilyHistoryForCarryForward,
  resolvePastSurgicalHistoryForCarryForward,
  resolveSocialHistoryForCarryForward,
} from "@/lib/cockpit/carry-forward-subjective";
import {
  canAddFamilyHistorySiblingCard,
  FAMILY_HISTORY_SINGLE_RELATIVE_ROWS,
  familyHistoryEntryLabel,
  getFamilyHistoryRelativeEntries,
  getFamilyHistorySiblingCards,
  getOtherRelativeEntries,
  hasFamilyHistoryOtherRelativeCard,
  hasFamilyHistoryStructuredContent,
  MAX_FAMILY_HISTORY_CONDITIONS_PER_RELATIVE,
  type FamilyHistoryEntry,
  type FamilyHistoryStructured,
} from "@/lib/cockpit/family-history";
import {
  getPastSurgicalProcedureEntries,
  hasPastSurgicalHistoryStructuredContent,
  MAX_PAST_SURGICAL_PROCEDURES,
  parsePastSurgicalAgoFromText,
  pastSurgicalProcedureEntryLabel,
  type PastSurgicalProcedureEntry,
} from "@/lib/cockpit/past-surgical-history";
import {
  hasSocialHistoryStructuredContent,
  type SocialHistoryStructured,
} from "@/lib/cockpit/social-history";
import { addTemplateText, NOTHING_TO_ADD, type TemplateAdd } from "@/lib/cockpit/template-add";
import type { RxTemplateSubjective } from "@/types/rx-template";

interface MergedRows<T> {
  rows: T[];
  added: number;
  skipped: number;
  leftOut: number;
}

function mergeByName<T extends { id: string }>(
  current: readonly T[],
  offered: readonly T[],
  nameOf: (row: T) => string,
  max: number,
): MergedRows<T> {
  const key = (row: T) => nameOf(row).trim().toLowerCase();
  const listed = new Set(current.map(key));
  const missing = offered.filter((row) => !listed.has(key(row)));
  const fitting = missing.slice(0, Math.max(0, max - current.length));
  return {
    rows: [...current, ...fitting.map((row) => ({ ...row, id: crypto.randomUUID() }))],
    added: fitting.length,
    skipped: offered.length - missing.length,
    leftOut: missing.length - fitting.length,
  };
}

/** The same person: "older brother" is not "brother". */
function isSamePerson<T extends object>(a: T | undefined, b: T | undefined): boolean {
  const keys = Object.keys({ ...a, ...b }) as (keyof T)[];
  return keys.every((key) => a?.[key] === b?.[key]);
}

export function addFamilyHistory(
  template: RxTemplateSubjective,
  fields: RxFormFields,
): TemplateAdd {
  const offered = resolveFamilyHistoryForCarryForward(template);
  if (!offered) return NOTHING_TO_ADD;
  const current: FamilyHistoryStructured = hasFamilyHistoryStructuredContent(
    fields.familyHistoryStructured,
  )
    ? fields.familyHistoryStructured
    : (resolveFamilyHistoryForCarryForward({ familyHistory: fields.familyHistory }) ?? {});

  if (offered.none) {
    return hasFamilyHistoryStructuredContent(current)
      ? { actions: [], added: 0, skipped: 1 }
      : {
          actions: [{ type: "SET_FAMILY_HISTORY_STRUCTURED", structured: { none: true } }],
          added: 1,
          skipped: 0,
          textOnly: true,
        };
  }
  if (current.none) return { ...NOTHING_TO_ADD, markedNone: true };

  const next: FamilyHistoryStructured = { ...current };
  let added = 0;
  let skipped = 0;
  let leftOut = 0;
  const merge = (
    rows: readonly FamilyHistoryEntry[],
    incoming: readonly FamilyHistoryEntry[],
  ): FamilyHistoryEntry[] => {
    const merged = mergeByName(
      rows,
      incoming,
      familyHistoryEntryLabel,
      MAX_FAMILY_HISTORY_CONDITIONS_PER_RELATIVE,
    );
    added += merged.added;
    skipped += merged.skipped;
    leftOut += merged.leftOut;
    return merged.rows;
  };

  for (const { key } of FAMILY_HISTORY_SINGLE_RELATIVE_ROWS) {
    const incoming = getFamilyHistoryRelativeEntries(offered, key);
    if (incoming.length === 0) continue;
    const rows = getFamilyHistoryRelativeEntries(next, key);
    if (key === "grandparent") {
      const mine = next.relativesMeta?.grandparent;
      const theirs = offered.relativesMeta?.grandparent;
      if (rows.length === 0 && !mine) {
        if (theirs) next.relativesMeta = { ...next.relativesMeta, grandparent: theirs };
      } else if (!isSamePerson(mine, theirs)) {
        leftOut += incoming.length;
        continue;
      }
    }
    next.relatives = { ...next.relatives, [key]: merge(rows, incoming) };
  }

  for (const card of getFamilyHistorySiblingCards(offered)) {
    if (card.entries.length === 0) continue;
    const cards = getFamilyHistorySiblingCards(next);
    const index = cards.findIndex((mine) => isSamePerson(mine.detail, card.detail));
    if (index >= 0) {
      const entries = merge(cards[index]!.entries, card.entries);
      next.siblings = cards.map((mine, i) => (i === index ? { ...mine, entries } : mine));
    } else if (canAddFamilyHistorySiblingCard(next)) {
      const entries = merge([], card.entries);
      next.siblings = [...cards, { ...card, id: crypto.randomUUID(), entries }];
    } else {
      leftOut += card.entries.length;
    }
  }

  const otherEntries = getOtherRelativeEntries(offered);
  if (otherEntries.length > 0 || offered.other?.trim()) {
    const who = (value: string | undefined) => value?.trim().toLowerCase() ?? "";
    const isFree =
      !hasFamilyHistoryOtherRelativeCard(next) ||
      (!who(next.other) && getOtherRelativeEntries(next).length === 0);
    if (isFree) next.other = offered.other ?? "";
    if (isFree || who(next.other) === who(offered.other)) {
      next.otherRelativeEntries = merge(getOtherRelativeEntries(next), otherEntries);
      if (isFree && otherEntries.length === 0) added += 1;
    } else {
      leftOut += Math.max(1, otherEntries.length);
    }
  }

  const notes = addTemplateText(next.notes, offered.notes);
  if (notes.added > 0) next.notes = notes.value;

  const isChanged = added > 0 || notes.added > 0;
  return {
    actions: isChanged ? [{ type: "SET_FAMILY_HISTORY_STRUCTURED", structured: next }] : [],
    added: added || notes.added,
    skipped,
    leftOut,
    textOnly: added === 0 && notes.added > 0,
  };
}

const YEAR_ONLY =
  /^(?:(?:in|since|around|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)*(?:19|20)\d{2}(?:-\d{2})?$/i;

/** "2019", "2019-05", "in May 2019" or "3 years ago", with nothing else. */
function isOnlyADate(text: string): boolean {
  return YEAR_ONLY.test(text.trim()) || parsePastSurgicalAgoFromText(text) !== null;
}

/**
 * When the old patient had the operation is left out. Older templates hold the
 * year in the note, so a part of the note that is only a date goes too.
 */
function withoutSurgeryDate(entry: PastSurgicalProcedureEntry): PastSurgicalProcedureEntry {
  const notes = entry.notes
    ?.split("; ")
    .map((part) =>
      part
        .split(", ")
        .filter((piece) => !isOnlyADate(piece))
        .join(", "),
    )
    .filter(Boolean)
    .join("; ");
  return { ...entry, agoValue: undefined, agoUnit: undefined, notes: notes || undefined };
}

export function addPastSurgicalHistory(
  template: RxTemplateSubjective,
  fields: RxFormFields,
): TemplateAdd {
  const offered = resolvePastSurgicalHistoryForCarryForward(template);
  if (!offered) return NOTHING_TO_ADD;
  const current = hasPastSurgicalHistoryStructuredContent(fields.pastSurgicalHistoryStructured)
    ? fields.pastSurgicalHistoryStructured
    : (resolvePastSurgicalHistoryForCarryForward({
        pastSurgicalHistory: fields.pastSurgicalHistory,
      }) ?? {});

  if (offered.none) {
    return hasPastSurgicalHistoryStructuredContent(current)
      ? { actions: [], added: 0, skipped: 1 }
      : {
          actions: [{ type: "SET_PAST_SURGICAL_HISTORY_STRUCTURED", structured: { none: true } }],
          added: 1,
          skipped: 0,
          textOnly: true,
        };
  }
  if (current.none) return { ...NOTHING_TO_ADD, markedNone: true };

  const merged = mergeByName(
    getPastSurgicalProcedureEntries(current),
    getPastSurgicalProcedureEntries(offered).map(withoutSurgeryDate),
    pastSurgicalProcedureEntryLabel,
    MAX_PAST_SURGICAL_PROCEDURES,
  );
  const notes = addTemplateText(current.notes, offered.notes);
  const isChanged = merged.added > 0 || notes.added > 0;
  return {
    actions: isChanged
      ? [
          {
            type: "SET_PAST_SURGICAL_HISTORY_STRUCTURED",
            structured: {
              ...current,
              ...(merged.added > 0 ? { procedures: merged.rows } : {}),
              ...(notes.added > 0 ? { notes: notes.value } : {}),
            },
          },
        ]
      : [],
    added: merged.added || notes.added,
    skipped: merged.skipped,
    leftOut: merged.leftOut,
    textOnly: merged.added === 0 && notes.added > 0,
  };
}

/** Fills the topics that have nothing written: smoking, diet, sleep and so on. */
export function addSocialHistory(
  template: RxTemplateSubjective,
  fields: RxFormFields,
): TemplateAdd {
  const offered = resolveSocialHistoryForCarryForward(template);
  if (!offered) return NOTHING_TO_ADD;
  const current: SocialHistoryStructured = hasSocialHistoryStructuredContent(
    fields.socialHistoryStructured,
  )
    ? fields.socialHistoryStructured
    : (resolveSocialHistoryForCarryForward({ socialHistory: fields.socialHistory }) ?? {});

  const { notes: offeredNotes, ...topics } = offered;
  const next: SocialHistoryStructured = { ...current };
  let added = 0;
  let skipped = 0;
  for (const topic of Object.keys(topics) as (keyof typeof topics)[]) {
    if (!hasSocialHistoryStructuredContent({ [topic]: topics[topic] })) continue;
    if (hasSocialHistoryStructuredContent({ [topic]: current[topic] })) {
      skipped += 1;
      continue;
    }
    Object.assign(next, { [topic]: topics[topic] });
    added += 1;
  }
  const notes = addTemplateText(current.notes, offeredNotes);
  if (notes.added > 0) next.notes = notes.value;

  const isChanged = added > 0 || notes.added > 0;
  return {
    actions: isChanged ? [{ type: "SET_SOCIAL_HISTORY_STRUCTURED", structured: next }] : [],
    added: added || notes.added,
    skipped,
    textOnly: added === 0 && notes.added > 0,
  };
}
