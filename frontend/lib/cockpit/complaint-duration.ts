/**
 * Duration helpers for complaint cards (subj — duration as numeric value + unit).
 *
 * Stored canonically as a free string on `Complaint.duration` (e.g. "3 days") so
 * no schema/backend change is required. The composite control parses the string
 * back into {value, unit} when possible, and serialises edits to the canonical form.
 */

import { readDurationText } from "@/lib/cockpit/complaint-time-text";

export type DurationUnit = "hour" | "day" | "week" | "month" | "year";

export const DURATION_UNITS: readonly DurationUnit[] = [
  "hour",
  "day",
  "week",
  "month",
  "year",
];

/** Inline combobox unit order (hours last — Eka-style). */
export const INLINE_DURATION_UNITS: readonly DurationUnit[] = [
  "day",
  "week",
  "month",
  "year",
  "hour",
];

export interface ParsedDuration {
  value: number;
  unit: DurationUnit;
}

/** Map of accepted unit tokens (abbreviations + words) to the canonical unit. */
const UNIT_TOKEN_MAP: Record<string, DurationUnit> = {
  h: "hour",
  hr: "hour",
  hrs: "hour",
  hour: "hour",
  hours: "hour",
  d: "day",
  day: "day",
  days: "day",
  w: "week",
  wk: "week",
  wks: "week",
  week: "week",
  weeks: "week",
  mo: "month",
  mos: "month",
  month: "month",
  months: "month",
  y: "year",
  yr: "year",
  yrs: "year",
  year: "year",
  years: "year",
};

/** Canonical label, e.g. (1,"day") -> "1 day", (3,"day") -> "3 days". */
export function serializeDuration(value: number, unit: DurationUnit): string {
  const safe = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  if (safe <= 0) return "";
  return `${safe} ${unit}${safe === 1 ? "" : "s"}`;
}

/**
 * Parse a duration string into {value, unit} when it cleanly matches
 * `<number> <unit>` (allowing common abbreviations). Returns null otherwise
 * (e.g. "Today", ">1mo", "since childhood") so the caller can keep the raw text.
 */
export function parseDuration(raw: string | null | undefined): ParsedDuration | null {
  if (!raw) return null;
  const match = raw
    .trim()
    .toLowerCase()
    .match(/^(\d{1,4})\s*([a-z]+)$/);
  if (!match) return null;
  const value = Number.parseInt(match[1]!, 10);
  const unit = UNIT_TOKEN_MAP[match[2]!];
  if (!unit || !Number.isFinite(value) || value <= 0) return null;
  return { value, unit };
}

/** Quick-fill presets surfaced as chips above the numeric builder. */
export const DURATION_PRESET_CHIPS = ["Today", "2d", "1wk", ">1mo"] as const;

const AMOUNT_AND_UNIT =
  /^((?:\d+(?:\.\d+)?)(?:-\d+(?:\.\d+)?)?\+?) (hour|day|week|month|year)s?$/i;

/** "2-3 days" → 2-3 and day; null for a duration without a number ("Since morning"). */
export function splitDuration(
  saved: string | null | undefined
): { amount: string; unit: DurationUnit } | null {
  const match = AMOUNT_AND_UNIT.exec(readDurationText(saved ?? "") ?? "");
  return match
    ? { amount: match[1]!, unit: match[2]!.toLowerCase() as DurationUnit }
    : null;
}

/**
 * What the text typed in the Duration box can mean, most likely first.
 * "3 w" and "since morning" are clear. A bare "3" or "2-3" is offered in every
 * unit, starting with the one that was already there (else days). Empty when
 * it is not a time: the doctor's own words are then kept.
 */
export function durationChoices(
  typed: string,
  currentUnit: DurationUnit = "day"
): string[] {
  const clear = readDurationText(typed);
  if (clear) return [clear];
  if (!/\d/.test(typed)) return [];
  return [currentUnit, ...INLINE_DURATION_UNITS.filter((unit) => unit !== currentUnit)]
    .map((unit) => readDurationText(`${typed.trim()} ${unit}s`))
    .filter((choice): choice is string => choice !== null);
}

/** As shown in the box: "3 days" → "3 Days", "2d" → "2 Days", other words as they are. */
export function formatDurationLabel(saved: string | null | undefined): string {
  const text = (saved ?? "").trim();
  return (splitDuration(text) ? readDurationText(text)! : text).replace(
    /^([\d.+-]+) ([a-z])/,
    (_match, amount: string, letter: string) => `${amount} ${letter.toUpperCase()}`
  );
}
