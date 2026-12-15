/**
 * The title and the boxes of one complaint card, kept in step.
 *
 * The title is the doctor's own words, and some of those words also fill boxes
 * ("pain in left leg" → Side: Left). This file answers three questions:
 *  - the title was edited: which boxes follow it, and which stay?
 *  - is this detail already said in the title, so it need not be repeated?
 *  - do the title and the boxes contradict each other?
 *
 * Nothing here rewrites the title. The one thing that leaves it is the time,
 * which has its own box.
 */

import type { Complaint } from "@/types/prescription";
import { formatComplaintDisplayName, wordsIn } from "@/lib/cockpit/complaint-display";
import { isDetailsKindChosen, understandComplaint } from "@/lib/cockpit/complaint-meaning";
import { formatComplaintSeverityLabel } from "@/lib/cockpit/complaint-severity";
import { isSameDuration, takeComplaintDuration } from "@/lib/cockpit/complaint-time-text";
import {
  lateralityForComplaint,
  readTitleDetails,
  type ParsedComplaintPatch,
} from "@/lib/cockpit/parse-complaint-text";

type DetailKey = keyof ParsedComplaintPatch;

/** Boxes that are saved as null when empty; the text boxes as "". */
const NULL_WHEN_EMPTY = new Set<DetailKey>([
  "severity",
  "painScore",
  "temperature",
  "temperatureUnit",
  "feverGrade",
]);

function isEmpty(value: unknown): boolean {
  return value == null || (typeof value === "string" && value.trim() === "");
}

// ---------------------------------------------------------------------------
// Editing the title
// ---------------------------------------------------------------------------

/**
 * The saved type of a card. It is kept only when the title is a name from the
 * complaint list, or when the doctor picked the type by hand.
 */
export function categoryForTitle(title: string): Complaint["category"] {
  const { listName, category } = understandComplaint(title);
  return listName ? category : undefined;
}

/**
 * The change to make when the title or the type changes.
 *
 * A box that still holds what the old title said follows the new title ("left"
 * corrected to "right"). A box the doctor filled or changed by hand stays.
 */
export function followTitle(
  complaint: Complaint,
  change: { name?: string; category?: Complaint["category"] | null },
): Partial<Complaint> {
  const name = change.name ?? complaint.name;
  let category: Complaint["category"] | undefined;
  if (change.category !== undefined) {
    category = change.category ?? categoryForTitle(name);
  } else if (isDetailsKindChosen(complaint.name, complaint.category)) {
    category = complaint.category;
  } else {
    category = categoryForTitle(name);
  }

  const before = readTitleDetails(complaint.name, complaint.category).patch;
  const after = readTitleDetails(name, category).patch;
  const patch: Record<string, unknown> = {};
  if (change.name !== undefined) patch.name = name;
  if (category !== (complaint.category ?? undefined)) patch.category = category;

  const keys = new Set<DetailKey>(
    (Object.keys(before) as DetailKey[]).concat(Object.keys(after) as DetailKey[]),
  );
  keys.forEach((key) => {
    if (before[key] === after[key]) return;
    const current = complaint[key];
    if (!isEmpty(current) && current !== before[key]) return;
    if (current === after[key] || (isEmpty(current) && after[key] === undefined)) return;
    patch[key] = after[key] ?? (NULL_WHEN_EMPTY.has(key) ? null : "");
  });
  return patch as Partial<Complaint>;
}

/**
 * A name picked from the list replaces the title. What the typed words had
 * filled stays ("severe left knee pa 3 days" + Knee pain), because the shorter
 * name no longer says it.
 */
export function pickTitle(
  complaint: Complaint,
  name: string,
  listCategory?: Complaint["category"],
): Partial<Complaint> {
  const category = listCategory ?? categoryForTitle(name);
  const { duration } = finishTitle(complaint);
  const { patch: implied } = readTitleDetails(name, category);
  const laterality = lateralityForComplaint(name, category, complaint.laterality);
  return {
    ...Object.fromEntries(
      Object.entries(implied).filter(([key]) => isEmpty(complaint[key as DetailKey])),
    ),
    name: formatComplaintDisplayName(name),
    category,
    ...(duration ? { duration } : {}),
    ...(laterality && laterality !== complaint.laterality ? { laterality } : {}),
  };
}

/**
 * The doctor has finished typing the title: a time in it moves to the Duration
 * box. A different time that is already there is left alone, and
 * `titleMismatches` then says so.
 */
export function finishTitle(complaint: Complaint): Partial<Complaint> {
  const typed = complaint.name;
  const { title, duration } = takeComplaintDuration(typed);
  const current = complaint.duration?.trim() ?? "";
  const moves = duration !== null && (!current || isSameDuration(current, duration));
  const name = moves ? title : formatComplaintDisplayName(typed);
  return {
    ...(name !== typed ? { name } : {}),
    ...(moves && !current ? { duration } : {}),
  };
}

// ---------------------------------------------------------------------------
// Not saying things twice
// ---------------------------------------------------------------------------

function titleHasWords(title: string, text: string): boolean {
  const inTitle = wordsIn(title);
  const words = wordsIn(text);
  return words.length > 0 && words.every((word) => inTitle.includes(word));
}

/**
 * True when a box only repeats the title: the title fills it with this very
 * value, and the same words can be read there. "Left" next to "Pain in left
 * leg" repeats; "Left" next to "Baye pair me dard" helps whoever reads it.
 * A plain "yes" is said by the name of its box: "Chills" in "Fever, chills".
 */
export function isSaidInTitle(
  complaint: Complaint,
  key: keyof Complaint,
  label = "",
): boolean {
  const value = complaint[key];
  if (isEmpty(value)) return false;
  const { patch } = readTitleDetails(complaint.name, complaint.category);
  if (patch[key as DetailKey] !== value) return false;
  const text =
    key === "severity"
      ? formatComplaintSeverityLabel(complaint.severity)
      : value === "yes"
        ? label
        : String(value);
  return titleHasWords(complaint.name, text ?? "");
}

/** "Nausea" under "Headache associated with nausea". */
export function isNamedInTitle(complaint: Complaint, associatedName: string): boolean {
  return titleHasWords(complaint.name, associatedName);
}

// ---------------------------------------------------------------------------
// Contradictions
// ---------------------------------------------------------------------------

function sideInBox(value: string | null | undefined): "left" | "right" | "both" | null {
  const words = wordsIn(value ?? "");
  if (words.includes("both")) return "both";
  if (words.includes("left")) return "left";
  return words.includes("right") ? "right" : null;
}

/**
 * Plain sentences for the doctor when the title and a box disagree. The app
 * does not choose between them: only the doctor knows which one is right.
 */
export function titleMismatches(complaint: Complaint): string[] {
  const found: string[] = [];
  const side = understandComplaint(complaint.name).side?.toLowerCase() ?? null;
  const boxSide = sideInBox(complaint.laterality);
  if (side && boxSide && side !== boxSide) {
    found.push(`Title says ${side}, side box says ${boxSide}`);
  }
  const inTitle = takeComplaintDuration(complaint.name).duration;
  const inBox = complaint.duration?.trim();
  if (inTitle && inBox && !isSameDuration(inTitle, inBox)) {
    found.push(`Title says ${inTitle.toLowerCase()}, duration says ${inBox.toLowerCase()}`);
  }
  return found;
}
