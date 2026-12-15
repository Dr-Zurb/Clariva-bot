/**
 * From what the doctor typed or tapped to complaint cards.
 *
 * The chief complaint box, the associated symptoms box and AxoAid all add
 * complaints through this file, so they follow the same rules:
 *  - typed words become the title as they are, only the time moves to Duration;
 *  - one line can be several complaints ("fever, cough, cold 3 days");
 *  - a complaint that is already there is not added twice. What the new words
 *    add (the days, for example) goes into the empty boxes of that card, and a
 *    box that is already filled is never overwritten.
 */

import { formatComplaintDisplayName, wordsIn } from "@/lib/cockpit/complaint-display";
import { splitComplaintLine } from "@/lib/cockpit/complaint-line-split";
import { isAlreadySaid, understandComplaint } from "@/lib/cockpit/complaint-meaning";
import {
  isComplaintCategory,
  resolveComplaintAttributeFields,
} from "@/lib/cockpit/complaint-schema";
import { readDurationText, takeComplaintDuration } from "@/lib/cockpit/complaint-time-text";
import { categoryForTitle } from "@/lib/cockpit/complaint-title-details";
import { buildParsedCueItems, recordParsedFields } from "@/lib/cockpit/parsed-fields-signal";
import {
  lateralityForComplaint,
  readTitleDetails,
  SEVERITY_TO_FEVER_GRADE,
  type ParsedComplaint,
  type ParsedComplaintPatch,
} from "@/lib/cockpit/parse-complaint-text";
import type { Complaint } from "@/types/prescription";

/** A version the doctor charts often, tapped in the list. */
export interface ComplaintComboCapture {
  complaintName: string;
  category: string | null;
  severityBand: string | null;
  laterality: string | null;
  character: string | null;
  associatedNames: string[];
}

export interface ComplaintCapturePayload {
  /** The typed line, or the name of the tapped suggestion. */
  name: string;
  /** Saved type of a tapped suggestion. */
  category?: Complaint["category"];
  /** Set when a suggestion was tapped: what was typed for it, read for details. */
  rawText?: string;
  /** Typed before a tapped suggestion: "fever, " in "fever, cou" + Cough. */
  typedBefore?: string;
  /** Shift+Enter: the line is one complaint. */
  oneCard?: boolean;
  combo?: ComplaintComboCapture;
}

export interface MatchedComplaint {
  /** Position in the list that was passed in. */
  index: number;
  /** Boxes that were empty and the new words fill. */
  patch: Partial<Complaint>;
}

export interface CaptureResult {
  /** New cards, in the order they were typed. */
  added: Complaint[];
  /** Cards that already say it. */
  matched: MatchedComplaint[];
  /** What to tell the doctor about those cards, or null. */
  note: string | null;
}

/** A change to the list of chief complaints. */
export type ComplaintChange =
  | { type: "UPDATE_COMPLAINT"; index: number; patch: Partial<Complaint> }
  | { type: "ADD_COMPLAINT"; complaint: Complaint };

/** A complaint on its way to becoming a card. */
interface Draft {
  title: string;
  category: Complaint["category"];
  details: ParsedComplaintPatch;
  associated: readonly string[];
}

const SEVERITY_BANDS = ["mild", "moderate", "severe", "very_severe"] as const;

function hasValue(value: unknown): boolean {
  return value != null && !(typeof value === "string" && value.trim() === "");
}

/** Only the details the card has a box for; anything else could never be seen. */
function detailsThatFit(
  title: string,
  category: Complaint["category"],
  details: ParsedComplaintPatch,
): ParsedComplaintPatch {
  const fields = resolveComplaintAttributeFields({ complaintName: title, category });
  const hasTemperature = fields.some((field) => field.type === "temperature");
  const fitting = {
    ...details,
    laterality: lateralityForComplaint(title, category, details.laterality),
    // A fever card has no severity box, only the grade.
    feverGrade: details.feverGrade ?? SEVERITY_TO_FEVER_GRADE[String(details.severity)],
  };
  return Object.fromEntries(
    Object.entries(fitting).filter(([key, value]) => {
      if (!hasValue(value)) return false;
      if (key === "duration" || key === "laterality") return true;
      if (key === "feverGrade" || key.startsWith("temperature")) return hasTemperature;
      return fields.some((field) => field.key === key);
    }),
  );
}

function typedDraft(title: string, duration: string | null): Draft {
  const { patch, associated } = readTitleDetails(title);
  return {
    title: formatComplaintDisplayName(title),
    category: categoryForTitle(title),
    details: duration ? { ...patch, duration } : patch,
    associated,
  };
}

/**
 * A tapped suggestion: its name is the title, and what was typed for it fills
 * the boxes ("severe knee pa 3 days" + Knee pain → Severe, 3 days).
 */
function tappedDraft({ name, category, rawText }: ComplaintCapturePayload): Draft {
  const typed = takeComplaintDuration(rawText?.trim() ?? "");
  const { patch, associated } = readTitleDetails(typed.title);
  const title = name.trim();
  return {
    title: formatComplaintDisplayName(title),
    category,
    details: detailsThatFit(title, category, {
      ...readTitleDetails(title).patch,
      ...patch,
      ...(typed.duration ? { duration: typed.duration } : {}),
    }),
    associated,
  };
}

function usualDraft(combo: ComplaintComboCapture, payload: ComplaintCapturePayload): Draft {
  const title = combo.complaintName.trim() || payload.name.trim();
  const category =
    combo.category && isComplaintCategory(combo.category) ? combo.category : payload.category;
  const severity = SEVERITY_BANDS.find((band) => band === combo.severityBand);
  return {
    title: formatComplaintDisplayName(title),
    category,
    details: detailsThatFit(title, category, {
      ...readTitleDetails(title).patch,
      ...(severity ? { severity } : {}),
      ...(combo.laterality ? { laterality: combo.laterality } : {}),
      ...(combo.character ? { character: combo.character } : {}),
    }),
    associated: combo.associatedNames,
  };
}

/** False for nothing but punctuation: "," or "--". */
function hasWords(text: string): boolean {
  return wordsIn(text).length > 0;
}

/**
 * What AxoAid read in the doctor's words. The title follows the same rules as a
 * typed one, and what it says itself wins over AxoAid's reading of it.
 */
function aiDraft({ name, patch, associated }: ParsedComplaint): Draft {
  const { title, duration } = takeComplaintDuration(name);
  const draft = typedDraft(title, duration);
  // "3 din" and "for 3 days" are written like every other duration.
  const read = patch.duration
    ? { ...patch, duration: readDurationText(patch.duration) ?? patch.duration }
    : patch;
  return {
    ...draft,
    details: detailsThatFit(draft.title, draft.category, { ...read, ...draft.details }),
    associated: [...draft.associated, ...associated],
  };
}

function readDrafts(payload: ComplaintCapturePayload, isAssociated: boolean): Draft[] {
  const before = payload.typedBefore ? typedDrafts(payload.typedBefore, isAssociated) : [];
  if (payload.combo) return [...before, usualDraft(payload.combo, payload)];
  if (payload.rawText !== undefined) return [...before, tappedDraft(payload)];
  return typedDrafts(payload.name, isAssociated, payload.oneCard);
}

function typedDrafts(line: string, isAssociated: boolean, oneCard = false): Draft[] {
  if (!hasWords(line)) return [];
  const complaints = oneCard
    ? [takeComplaintDuration(line)]
    : splitComplaintLine(line, { isAssociated });
  return complaints
    .filter(({ title }) => hasWords(title))
    .map(({ title, duration }) => typedDraft(title, duration));
}

/** The same complaint as the one it would go under, not just a word from its title. */
function isMainComplaint(title: string, parentName: string): boolean {
  const main = understandComplaint(parentName).english || parentName;
  return isAlreadySaid(title, main) && isAlreadySaid(main, title);
}

/** Associated names as small cards: no repeats, and not the complaint itself. */
export function associatedCards(names: readonly string[], parentName: string): Complaint[] {
  const cards: Complaint[] = [];
  for (const raw of names) {
    const { title, duration } = takeComplaintDuration(raw);
    if (!hasWords(title)) continue;
    if (isMainComplaint(title, parentName)) continue;
    if (cards.some((card) => saysAlready(card, title))) continue;
    cards.push(cardFromDraft(typedDraft(title, duration), false));
  }
  return cards;
}

function cardFromDraft(draft: Draft, withAssociated: boolean): Complaint {
  const card: Complaint = { id: crypto.randomUUID(), name: draft.title, ...draft.details };
  if (draft.category) card.category = draft.category;
  const children = withAssociated ? associatedCards(draft.associated, draft.title) : [];
  if (children.length > 0) card.associatedComplaints = children;
  return card;
}

/** The title of a card, with a side that was chosen only in its box. */
export function titleWithSide(card: Complaint): string {
  const side = card.laterality?.trim();
  return side && !understandComplaint(card.name).side ? `${side} ${card.name}` : card.name;
}

/** Whether `title` adds nothing to what this card already says. */
export function saysAlready(card: Complaint, title: string): boolean {
  return Boolean(card.name.trim()) && isAlreadySaid(title, titleWithSide(card));
}

function isOtherSide(card: Complaint, draft: Draft): boolean {
  const onCard = understandComplaint(titleWithSide(card)).side;
  const typed = understandComplaint(
    draft.details.laterality ? `${draft.details.laterality} ${draft.title}` : draft.title,
  ).side;
  return Boolean(typed) && typed !== onCard;
}

/** Boxes that are empty on the card and that the new words fill. */
function missingDetails(card: Complaint, details: ParsedComplaintPatch): Partial<Complaint> {
  const fits = detailsThatFit(card.name, card.category ?? undefined, details);
  return Object.fromEntries(
    Object.entries(fits).filter(([key]) => !hasValue(card[key as keyof Complaint])),
  );
}

function noteFor(card: Complaint, draft: Draft, patch: Partial<Complaint>): string {
  const start = `Already added: ${card.name.trim()}`;
  const typed = draft.details.duration;
  if (patch.duration) return `${start}. Duration filled in: ${patch.duration}`;
  const current = card.duration?.trim();
  if (typed && current && typed.toLowerCase() !== current.toLowerCase()) {
    return `${start}. Its duration stays ${current}, not ${typed}`;
  }
  return Object.keys(patch).length > 0 ? `${start}. Details filled in` : start;
}

/**
 * Work out what a typed line or a tapped suggestion adds to `existing`.
 * `parentName`: for associated symptoms, the complaint they belong to.
 */
export function captureComplaints(
  payload: ComplaintCapturePayload,
  existing: readonly Complaint[],
  parentName?: string,
): CaptureResult {
  return placeDrafts(readDrafts(payload, parentName !== undefined), existing, parentName);
}

/** The same for complaints AxoAid read and the doctor accepted. */
export function captureAiComplaints(
  read: readonly ParsedComplaint[],
  existing: readonly Complaint[],
): CaptureResult {
  return placeDrafts(read.filter(({ name }) => hasWords(name)).map(aiDraft), existing);
}

/**
 * What AxoAid's reading adds to a card that is already there: empty boxes and
 * new associated symptoms. Never the title, and never a filled box.
 */
export function aiDetailsToAdd(card: Complaint, read: ParsedComplaint): Partial<Complaint> {
  const { details, associated } = aiDraft(read);
  const current = card.associatedComplaints ?? [];
  const children = associatedCards(associated, card.name).filter(
    (child) => !current.some((one) => saysAlready(one, child.name)),
  );
  return {
    ...missingDetails(card, details),
    ...(children.length > 0 ? { associatedComplaints: [...children, ...current] } : {}),
  };
}

/** The same result as changes to the note, in the order they must be made. */
export function captureChanges({ added, matched }: CaptureResult): ComplaintChange[] {
  return [
    ...matched
      .filter(({ patch }) => Object.keys(patch).length > 0)
      .map(({ index, patch }): ComplaintChange => ({ type: "UPDATE_COMPLAINT", index, patch })),
    // A new card goes on top of the list, so the last one typed goes in first.
    ...added
      .map((complaint): ComplaintChange => ({ type: "ADD_COMPLAINT", complaint }))
      .reverse(),
  ];
}

function placeDrafts(
  drafts: readonly Draft[],
  existing: readonly Complaint[],
  parentName?: string,
): CaptureResult {
  const added: Complaint[] = [];
  const matched: MatchedComplaint[] = [];
  const notes: string[] = [];

  for (const draft of drafts) {
    const isSame = (card: Complaint) => saysAlready(card, draft.title) && !isOtherSide(card, draft);

    const index = existing.findIndex(isSame);
    if (index >= 0) {
      const card = existing[index]!;
      const patch = missingDetails(card, draft.details);
      matched.push({ index, patch });
      notes.push(noteFor(card, draft, patch));
      continue;
    }
    if (parentName && isMainComplaint(draft.title, parentName)) {
      notes.push(`${formatComplaintDisplayName(parentName)} is the main complaint here`);
      continue;
    }
    const twin = added.find(isSame);
    if (twin) {
      Object.assign(twin, missingDetails(twin, draft.details));
      continue;
    }

    const card = cardFromDraft(draft, parentName === undefined);
    recordParsedFields(
      card.id,
      buildParsedCueItems(
        card,
        draft.details,
        (card.associatedComplaints ?? []).map((child) => child.name),
      ),
    );
    added.push(card);
  }

  return { added, matched, note: notes.length > 0 ? `${notes.join(". ")}.` : null };
}
