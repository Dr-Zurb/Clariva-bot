/**
 * Puts a typed examination on the exam cards.
 *
 * What is already on a card is never changed or removed. New details fill empty
 * boxes; anything that does not fit is added in the doctor's own words, and the
 * doctor is told when a card then says two different things.
 */

import { examFindingPreview } from "@/lib/cockpit/exam-finding-utils";
import { EXAM_ADDITIONAL_NOTES_SYSTEM_ID, resolveExamSystem } from "@/lib/cockpit/exam-schema";
import { EXAM_REST_SYSTEM_IDS, type ExamTextSystemId } from "@/lib/cockpit/exam-text-words";
import { claimsOfJoint } from "@/lib/cockpit/read-exam-joints";
import {
  readExamText,
  type ExamTextReading,
  type ReadExamSystem,
} from "@/lib/cockpit/read-exam-text";
import { EDEMA_SITES_JSON_KEY } from "@/lib/cockpit/edema-sites";
import {
  resolveExtraExamFinding,
  type ExtraExamFindingDef,
} from "@/lib/cockpit/extra-exam-cards";
import type { ExamFindingEntry, ExamSystemFinding } from "@/types/prescription";

/** The longest note the server keeps for one system. */
export const EXAM_NOTES_MAX_LENGTH = 1000;

/** The longest value the server keeps for one detail of a finding. */
const DETAIL_MAX_LENGTH = 200;

export interface ExamTextChange {
  systemIds: string[];
  label: string;
  /** What was added, as the doctor will read it. */
  text: string;
}

export interface ExamTextResult {
  examFindings: ExamSystemFinding[];
  changes: ExamTextChange[];
  /** A card that now says two different things, to be checked by the doctor. */
  checks: string[];
  /** The card has no room for this much text. Nothing was added. */
  tooLong: boolean;
}

const MULTI_VALUE = /,\s*/;

function addNotes(notes: string | null | undefined, more: readonly string[]): string | null {
  let next = notes?.trim() ?? "";
  for (const text of more) {
    const typed = text.trim();
    if (!typed || sameWords(next, typed)) continue;
    next = next ? `${next}, ${typed}` : typed;
  }
  return next || null;
}

/** True when the note already has these words as a whole piece. */
function sameWords(notes: string, typed: string): boolean {
  const plain = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();
  return `, ${plain(notes)}, `.includes(`, ${plain(typed)}, `);
}

/**
 * One finding on top of the same finding. Null when the card already says
 * something else in a box that holds one answer.
 */
function mergeFinding(
  systemId: string,
  existing: ExamFindingEntry,
  added: ExamFindingEntry,
): ExamFindingEntry | null {
  const def = resolveExtraExamFinding(systemId, existing.findingId);
  if (def?.place) return mergeJoint(def, existing, added);
  if (def && systemId === "ent") return mergeEnt(def, existing, added);
  if (def && hasPlace(existing) && hasPlace(added)) return mergePlaces(def, existing, added);
  const attributes = { ...(existing.attributes ?? {}) };
  for (const [key, value] of Object.entries(added.attributes ?? {})) {
    const present = attributes[key]?.trim();
    if (!present) {
      attributes[key] = value;
      continue;
    }
    if (present === value) continue;
    if (key === EDEMA_SITES_JSON_KEY) {
      const merged = mergeSites(present, value);
      if (!merged) return null;
      attributes[key] = merged;
      continue;
    }
    const values = present.split(MULTI_VALUE);
    if (value.split(MULTI_VALUE).every((part) => values.includes(part))) continue;
    if (key !== "notes") return null;
    attributes[key] = `${present}, ${value}`;
  }
  return Object.values(attributes).some((value) => value.length > DETAIL_MAX_LENGTH)
    ? null
    : { findingId: existing.findingId, attributes };
}

const hasPlace = ({ attributes }: ExamFindingEntry): boolean =>
  Boolean(attributes?.site ?? attributes?.notes);

/**
 * "Rash over trunk" and later "rash over arms" is one rash in two places. When
 * the two do not look the same, one set of details cannot describe both.
 */
function mergePlaces(
  def: ExtraExamFindingDef,
  existing: ExamFindingEntry,
  added: ExamFindingEntry,
): ExamFindingEntry | null {
  const first = existing.attributes ?? {};
  const second = added.attributes ?? {};
  // "Macules over face, patches over trunk": which is where would be lost.
  if (first.type !== second.type && (first.site !== second.site || first.notes !== second.notes)) {
    return null;
  }
  const attributes: Record<string, string> = {};
  for (const { key, chips } of def.fields) {
    const values = [first[key], second[key]].flatMap((value) => value?.split(MULTI_VALUE) ?? []);
    const unique = Array.from(new Set(values));
    if (unique.length === 0) continue;
    if (key === "site" || key === "notes" || (key === "type" && def.namedByType)) {
      attributes[key] = [
        ...(chips ?? []).filter((chip) => unique.includes(chip)),
        ...unique.filter((value) => !chips?.includes(value)),
      ].join(", ");
    } else if (first[key] === second[key]) attributes[key] = first[key]!;
    else return null;
  }
  return Object.values(attributes).some((value) => value.length > DETAIL_MAX_LENGTH)
    ? null
    : { findingId: existing.findingId, attributes };
}

/**
 * "Wax rt ear, wax lt ear" is wax in both. "Rt TM red, lt TM dull" is not one
 * drum that is both, so the second stays in the doctor's words.
 */
function mergeEnt(
  def: ExtraExamFindingDef,
  existing: ExamFindingEntry,
  added: ExamFindingEntry,
): ExamFindingEntry | null {
  const first = existing.attributes ?? {};
  const second = added.attributes ?? {};
  if (first.site && second.site && first.site !== second.site) {
    return mergePlaces(def, existing, added);
  }
  const isSame = def.fields.every(({ key }) => key === "side" || first[key] === second[key]);
  const attributes: Record<string, string> = {};
  for (const { key, chips, multi } of def.fields) {
    const [a, b] = [first[key]?.trim(), second[key]?.trim()];
    if (!a || !b || a === b) {
      if (a || b) attributes[key] = (a || b)!;
    } else if (key === "side") {
      if (!isSame) return null;
      attributes[key] = "Both sides";
    } else if ((multi || key === "notes") && first.side === second.side) {
      const values = [...a.split(MULTI_VALUE), ...b.split(MULTI_VALUE)];
      attributes[key] = [
        ...(chips ?? []).filter((chip) => values.includes(chip)),
        ...Array.from(new Set(values.filter((value) => !chips?.includes(value)))),
      ].join(", ");
    } else return null;
  }
  return Object.values(attributes).some((value) => value.length > DETAIL_MAX_LENGTH)
    ? null
    : { findingId: existing.findingId, attributes };
}

/** The same joint on the same side. "Rt knee" and "lt knee" are two rows. */
function isSameRow(systemId: string, a: ExamFindingEntry, b: ExamFindingEntry): boolean {
  if (a.findingId !== b.findingId) return false;
  if (!resolveExtraExamFinding(systemId, a.findingId)?.place) return true;
  const of = ({ attributes }: ExamFindingEntry, key: string) =>
    attributes?.[key]?.trim().toLowerCase() ?? "";
  return of(a, "side") === of(b, "side") && of(a, "place") === of(b, "place");
}

/** "Rt knee swelling" and later "rt knee warm" is one knee with both. */
function mergeJoint(
  def: ExtraExamFindingDef,
  existing: ExamFindingEntry,
  added: ExamFindingEntry,
): ExamFindingEntry | null {
  const first = existing.attributes ?? {};
  const second = added.attributes ?? {};
  // "MCP swelling, DIP nodules": which joint has what would be lost.
  const isSame = def.fields.every(({ key }) => key === "part" || first[key] === second[key]);
  if (first.part !== second.part && !isSame) return null;
  const attributes: Record<string, string> = {};
  for (const { key, chips, multi } of def.fields) {
    const [a, b] = [first[key]?.trim(), second[key]?.trim()];
    if (!a || !b || a === b) {
      if (a || b) attributes[key] = (a || b)!;
    } else if (multi) {
      const values = [...a.split(MULTI_VALUE), ...b.split(MULTI_VALUE)];
      attributes[key] = (chips ?? []).filter((chip) => values.includes(chip)).join(", ");
    } else if (key === "notes" || key === "level") attributes[key] = addNotes(a, [b])!;
    else if (a.toLowerCase() !== b.toLowerCase()) return null;
    else attributes[key] = a;
  }
  const moves = attributes.movement?.split(MULTI_VALUE) ?? [];
  return (moves.includes("Full") && moves.includes("Reduced")) ||
    Object.values(attributes).some((value) => value.length > DETAIL_MAX_LENGTH)
    ? null
    : { findingId: existing.findingId, attributes };
}

/** Edema and lymph nodes keep one row per place. A new place is a new row. */
function mergeSites(present: string, added: string): string | null {
  try {
    const rows = JSON.parse(present) as { site: string }[];
    for (const row of JSON.parse(added) as { site: string }[]) {
      const same = rows.find((item) => item.site === row.site);
      if (!same) rows.push(row);
      else if (JSON.stringify({ ...row, ...same }) !== JSON.stringify({ ...same, ...row })) {
        return null;
      } else Object.assign(same, row);
    }
    return JSON.stringify(rows);
  } catch {
    return null;
  }
}

function addToSystem(
  existing: ExamSystemFinding | undefined,
  read: ReadExamSystem,
): ExamSystemFinding {
  const findings = [...(existing?.findings ?? [])];
  const words = read.words.map((piece) => piece.text);
  let plain = read.words.every((piece) => piece.normal);

  for (const { entry, typed } of read.findings) {
    const at = findings.findIndex((item) => isSameRow(read.systemId, item, entry));
    if (at === -1) {
      findings.push(entry);
      continue;
    }
    const merged = mergeFinding(read.systemId, findings[at]!, entry);
    if (merged) findings[at] = merged;
    else {
      words.push(typed);
      plain = false;
    }
  }

  const hadSomething =
    findings.length > 0 || (existing?.status === "abnormal" && Boolean(existing.notes?.trim()));
  // "CVS normal" on a card that has a murmur: keep the words, change nothing.
  if (read.markedNormal && hadSomething) words.push(read.markedNormal);

  return {
    systemId: read.systemId,
    status: hadSomething || !plain ? "abnormal" : "normal",
    findings,
    notes: addNotes(existing?.notes, words),
  };
}

/** "Wheeze" and "no wheeze" on the same card. */
function checkFor(row: ExamSystemFinding): string | null {
  const findings = row.findings ?? [];
  const notes = row.notes?.trim();
  if (findings.length === 0 || !notes) return null;
  const said = readExamText(notes, row.systemId as ExamTextSystemId).systems.filter(
    (system) => system.systemId === row.systemId,
  );
  const words = said.flatMap((system) => system.words);
  const claims = (finding: ExamFindingEntry) =>
    row.systemId === "joints" ? claimsOfJoint(finding) : [finding.findingId];
  const denied = words.flatMap((piece) =>
    findings
      .filter((finding) => claims(finding).some((claim) => piece.denies.includes(claim)))
      .map((finding) => ({ finding, text: piece.text })),
  )[0];
  const cleared = words.find((piece) => piece.clears)?.text
    ?? said.find((system) => system.markedNormal)?.markedNormal;
  const clash = denied
    ?? (cleared ? { finding: findings[0]!, text: cleared } : null);
  if (!clash) return null;
  const label = resolveExamSystem(row.systemId).label;
  return `${label} says both ${examFindingPreview(row.systemId, clash.finding)} and “${clash.text}”`;
}

function describe(read: ReadExamSystem, row: ExamSystemFinding): string {
  const parts = [
    ...read.findings.map(({ entry }) => examFindingPreview(read.systemId, entry)),
    ...read.words.map((piece) => piece.text),
  ];
  if (read.markedNormal) {
    parts.push(row.status === "normal" ? "Normal" : read.markedNormal);
  }
  return parts.join(" · ");
}

/**
 * "Rest normal" speaks for the cards on the doctor's page, so a card they keep
 * off it is never called normal. "Systemic exam normal" names its systems
 * itself: the heart, chest, abdomen and nerves, wherever their cards are.
 */
function cardsSaidNormal(
  { restNormal, systemicNormal }: ExamTextReading,
  keptCards: readonly string[],
): string[] {
  const rest = restNormal.includes("general") ? keptCards : [];
  const systemic = systemicNormal ? restNormal.filter((id) => id !== "general") : [];
  return Array.from(new Set([...rest, ...systemic]));
}

/**
 * The cards after the typed text, and what changed. Saves nothing.
 *
 * @param keptCards The exam cards on this doctor's page, for "rest normal".
 */
export function applyExamText(
  current: readonly ExamSystemFinding[],
  text: string,
  keptCards: readonly string[] = EXAM_REST_SYSTEM_IDS,
): ExamTextResult {
  const reading = readExamText(text);
  const next = [...current];
  const changes: ExamTextChange[] = [];
  const checks: string[] = [];

  const put = (row: ExamSystemFinding) => {
    const at = next.findIndex((item) => item.systemId === row.systemId);
    if (at === -1) next.push(row);
    else next[at] = row;
  };

  for (const read of reading.systems) {
    const row = addToSystem(
      next.find((item) => item.systemId === read.systemId),
      read,
    );
    put(row);
    const check = checkFor(row);
    if (check) checks.push(check);
    changes.push({
      systemIds: [read.systemId],
      label: resolveExamSystem(read.systemId).label,
      text: describe(read, row),
    });
  }

  if (reading.otherNotes.length > 0) {
    const existing = next.find((item) => item.systemId === EXAM_ADDITIONAL_NOTES_SYSTEM_ID);
    put({
      systemId: EXAM_ADDITIONAL_NOTES_SYSTEM_ID,
      status: "abnormal",
      findings: [],
      notes: addNotes(existing?.notes, reading.otherNotes),
    });
    changes.push({
      systemIds: [EXAM_ADDITIONAL_NOTES_SYSTEM_ID],
      label: resolveExamSystem(EXAM_ADDITIONAL_NOTES_SYSTEM_ID).label,
      text: reading.otherNotes.join(", "),
    });
  }

  const untouched = cardsSaidNormal(reading, keptCards).filter(
    (id) => !next.some((item) => item.systemId === id),
  );
  if (untouched.length > 0) {
    for (const systemId of untouched) {
      put({ systemId, status: "normal", findings: [], notes: null });
    }
    changes.push({
      systemIds: untouched,
      label: untouched.map((id) => resolveExamSystem(id).label).join(", "),
      text: "Normal",
    });
  }

  if (next.some((row) => (row.notes?.length ?? 0) > EXAM_NOTES_MAX_LENGTH)) {
    return { examFindings: [...current], changes: [], checks: [], tooLong: true };
  }
  return { examFindings: next, changes, checks, tooLong: false };
}
