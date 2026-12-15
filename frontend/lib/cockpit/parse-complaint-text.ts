/**
 * Reads a typed complaint into a title, a duration and the details.
 *
 * The title is the doctor's own words. Only the time leaves it ("fever 3 days"
 * → "Fever" + 3 days), because the time has its own box on the card. Everything
 * else stays in the title AND fills the matching box: "severe pain in left
 * knee" stays as typed, with Severity: Severe and Side: Left already chosen.
 *
 * No network and no model, so adding a complaint is instant. A word that does
 * not fit a box simply stays in the title.
 *
 * Which boxes exist depends on what the title means (`complaint-meaning.ts` →
 * `complaint-schema.ts`), so "upper" fills "Upper middle" on a stomach card and
 * "Upper" on a back card, and nothing on a card without such a box.
 */

import type { Complaint, ComplaintSeverity } from "@/types/prescription";
import { ownWordsOf, readDetailWords, understandComplaint } from "@/lib/cockpit/complaint-meaning";
import {
  CHEST_LOCATION_PARSE_ALIASES,
  CHEST_WHEN_PARSE_ALIASES,
  chipForSide,
  FEVER_TIMING_PARSE_ALIASES,
  HEADACHE_LOCATION_PARSE_ALIASES,
  isAbdomenLateralityChips,
  isChestPainSchema,
  isChestPainWhenField,
  isFeverComplaintTimingField,
  isHeadacheSchema,
  isPainPatternTimingField,
  normalizeParsedComplaintPatch,
  ONSET_PARSE_ALIASES,
  PAIN_TIMING_PARSE_ALIASES,
  plainSide,
  resolveComplaintAttributeFields,
  resolveComplaintNameFieldDefaults,
  type ComplaintAttributeFieldDef,
} from "@/lib/cockpit/complaint-schema";
import type { NamedChoice } from "@/lib/cockpit/complaint-own-words";
import { painScoreToSeverityBand } from "@/lib/cockpit/complaint-severity";
import { takeComplaintDuration } from "@/lib/cockpit/complaint-time-text";
import {
  temperatureToFeverGrade,
  type FeverGrade,
  type TemperatureUnit,
} from "@/lib/cockpit/fever-temperature";

export type ParsedComplaintPatch = Partial<
  Pick<
    Complaint,
    | "duration"
    | "severity"
    | "painScore"
    | "temperature"
    | "temperatureUnit"
    | "feverGrade"
    | "onset"
    | "character"
    | "radiation"
    | "laterality"
    | "timing"
    | "color"
    | "frequency"
    | "location"
    | "aggravating"
    | "relieving"
  >
>;

export interface ParsedComplaint {
  /** The typed words without the time. Never reworded. */
  name: string;
  /** Boxes the typed words fill (only non-empty keys present). */
  patch: ParsedComplaintPatch;
  /** Associated symptoms typed in the line ("associated with nausea, vomiting"). */
  associated: string[];
}

/** What a title by itself says: the boxes it fills and the symptoms it names. */
export interface TitleDetails {
  patch: Readonly<ParsedComplaintPatch>;
  associated: readonly string[];
}

// ---------------------------------------------------------------------------
// Words → values
// ---------------------------------------------------------------------------

const SEVERITY_TOKEN_TO_VALUE: Record<string, ComplaintSeverity> = {
  // `minimal` is no longer offered in the UI — map the word to the nearest band.
  minimal: "mild",
  slight: "mild",
  mild: "mild",
  moderate: "moderate",
  severe: "severe",
  intense: "severe",
  // The strongest words map to the top band.
  worst: "very_severe",
  excruciating: "very_severe",
  unbearable: "very_severe",
};

/** A fever card has no severity box; its grade chips say the same thing. */
export const SEVERITY_TO_FEVER_GRADE: Record<string, FeverGrade> = {
  mild: "mild",
  moderate: "moderate",
  severe: "high",
  very_severe: "very_high",
};

const CHARACTER_TOKENS = [
  "throbbing",
  "dull",
  "sharp",
  "burning",
  "cramping",
  "stabbing",
  "aching",
  "colicky",
  "shooting",
  "gnawing",
  "squeezing",
  "pricking",
  "tightness",
  "tight",
] as const;

/** Position words other than left / right, matched onto a form's own choices. */
const BAND_WORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bupper\b/, "upper"],
  [/\blower\b/, "lower"],
  [/\b(?:mid|middle)\b/, "mid"],
  [/\b(?:central|centre|center)\b/, "central"],
];

/**
 * Where on the abdomen, as the 3×3 grid names it. Two-word places first; a
 * single "upper" or "left" picks the most likely box.
 */
const ABDOMEN_PLACES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(?:upper|top)[\s-]+left\b/, "Upper left"],
  [/\bleft[\s-]+(?:upper|top|hypochondri\w*)\b/, "Upper left"],
  [/\b(?:upper|top)[\s-]+right\b/, "Upper right"],
  [/\bright[\s-]+(?:upper|top|hypochondri\w*)\b/, "Upper right"],
  [/\b(?:lower|bottom)[\s-]+left\b/, "Lower left"],
  [/\bleft[\s-]+(?:lower|bottom|iliac)\b/, "Lower left"],
  [/\b(?:lower|bottom)[\s-]+right\b/, "Lower right"],
  [/\bright[\s-]+(?:lower|bottom|iliac)\b/, "Lower right"],
  [/\b(?:epigastr\w*|pit of (?:the )?stomach)\b/, "Upper middle"],
  [/\b(?:hypogastr\w*|supra\s?-?\s?pubic)\b/, "Lower middle"],
  [/\b(?:navel|nabhi|belly[\s-]?button|(?:peri[\s-]?)?umbilic\w*)\b/, "Around navel"],
  [/\bupper\b/, "Upper middle"],
  [/\blower\b/, "Lower middle"],
  [/\b(?:mid|middle|central)\b/, "Around navel"],
  [/\bleft\b/, "Left side"],
  [/\bright\b/, "Right side"],
];

/** Boxes filled from their own list of choices, when the title uses the same words. */
const CHIP_AUTOFILL_KEYS = new Set<string>([
  "timing",
  "color",
  "frequency",
  "location",
  "character",
]);

/**
 * Choices too generic to take from free text ("no fever" must not choose "no",
 * "normal urine" must not choose "normal").
 */
const UNMATCHABLE_CHIP_VALUES = new Set([
  "none",
  "no",
  "yes",
  "normal",
  "unsure",
  "random",
  "varies",
]);

/** Labels that mean the `aggravating` / `relieving` box really is that factor. */
const AGGRAVATING_LABEL_RE = /aggravat|exacerbat|trigger|worse/i;
const RELIEVING_LABEL_RE = /reliev/i;

const AGGRAVATING_CUE_RE =
  /\b(?:worse(?:ns|ned)?\s+(?:on|with|after|when|by)|aggravated\s+(?:by|on|with)|exacerbated\s+by|triggered\s+by|brought\s+on\s+by)\s+(.+?)(?=$|[,;.]|\s+(?:and|but|also|not|relieved|reliever|better|eases|eased|improves|improved|relief|settles|subsides|associated)\b)/i;

/** "less on left side" says where, not what helps. */
const RELIEVING_CUE_RE =
  /\b(?:relieved|relief|better|eases|eased|improves|improved|settles|subsides|resolves|decreases|reduces|reduced|less)\s+(?:by|with|on|after|at(?=\s+rest\b))\s+(?!(?:left|right|both)\b)(.+?)(?=$|[,;.]|\s+(?:and|but|also|not|worse|worsens|worsened|aggravated|exacerbated|triggered|brought|associated)\b)/i;

/** Said first in Hindi ("chalne par ghutne me dard"), so it must not run on to the end. */
const ACTIVITY_CUE_RE =
  /\bworse\s+on\s+(walking|climbing\s+(?:the\s+)?stairs|bending|sitting|standing|lying\s+down|eating|swallowing)\b/;

const AFTER_FOOD_RE = /\bafter\s+(?:food|meals?|eating)\b/;
const BEFORE_FOOD_RE = /\bbefore\s+(?:food|meals?|eating)\b/;

const SEVERITY_RE =
  /\b(?:(very|really)\s+)?(minimal|slight|mild|moderate|severe|intense|worst|excruciating|unbearable)\b/;

const ASSOCIATED_RE =
  /\b(?:also\s+)?(?:associated\s+(?:with|by)|along\s*with|a\/w)(?![a-z])\s*/i;
/** Where a list of associated symptoms ends and other details start again. */
const END_OF_ASSOCIATED_RE =
  /\b(?:radiat\w*|worse\w*|aggravat\w*|reliev\w*|better|severe|moderate|mild|sudden\w*|gradual\w*)\b/i;

const FEVER_TEMPERATURES: ReadonlyArray<{
  re: RegExp;
  unit: TemperatureUnit;
  min: number;
  max: number;
}> = [
  { re: /\b(\d{2}(?:\.\d)?)\s*(?:°\s*)?(?:c|celsius)\b/, unit: "C", min: 35, max: 43 },
  { re: /\b(\d{2,3}(?:\.\d)?)\s*(?:°\s*)?(?:f|fahrenheit)\b/, unit: "F", min: 95, max: 110 },
  {
    re: /\b(?:temp(?:erature)?|fever)[\s,:]*(?:of\s+|at\s+|is\s+|max(?:imum)?\s+|upto\s+|up\s+to\s+)?(\d{2,3}(?:\.\d)?)\b/,
    unit: "F",
    min: 99,
    max: 110,
  },
];

// ---------------------------------------------------------------------------
// Reading helpers
// ---------------------------------------------------------------------------

/**
 * The text being read, with each used phrase blanked out so it cannot fill a
 * second box ("radiating to left arm" must not also set Side: Left).
 *
 * `said` is the same text with only the words that may fill a box. Phrases are
 * looked for there, and the words themselves are taken from `text`.
 */
class DetailText {
  private readonly used: boolean[];
  private readonly lower: string;

  constructor(
    readonly text: string,
    said: string,
  ) {
    this.lower = said.toLowerCase();
    this.used = new Array<boolean>(text.length).fill(false);
  }

  find(re: RegExp): RegExpExecArray | null {
    const all = new RegExp(re.source, "gi");
    for (let match = all.exec(this.lower); match; match = all.exec(this.lower)) {
      if (!this.used[match.index]) return match;
      all.lastIndex = match.index + 1;
    }
    return null;
  }

  /** Find a phrase and use it up. */
  take(re: RegExp): RegExpExecArray | null {
    const match = this.find(re);
    if (match) this.use(match.index, match.index + match[0].length);
    return match;
  }

  use(start: number, end = this.text.length): void {
    this.used.fill(true, start, end);
  }

  /** Unused words from `start` on, tidied. */
  restFrom(start: number): string {
    let rest = "";
    for (let i = start; i < this.text.length; i += 1) {
      if (!this.used[i]) rest += this.text[i];
    }
    return tidyPhrase(rest);
  }
}

function tidyPhrase(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[,;:.\-]+|[,;:.\-]+$/g, "")
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * "foul / fishy" matches either word; "pus (yellow)" matches "pus". "On
 * swallowing" has been read as "worse on swallowing" by then, so "pain on
 * swallowing" matches with the "worse" too.
 */
function chipToRegex(chip: string): RegExp | null {
  const ways = chip
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .split("/")
    .map((way) => way.replace(/[-–]/g, " ").trim().replace(/\s+/g, " "))
    // Doctors don't type "1–2" or "3+" literally.
    .filter((way) => /[a-z]/.test(way) && !UNMATCHABLE_CHIP_VALUES.has(way));
  if (ways.length === 0) return null;
  const body = ways
    .map((way) =>
      way
        .split(" ")
        .map((word, i) => (word === "on" && i > 0 ? "(?:worse\\s+)?on" : escapeRegExp(word)))
        .join("[\\s-–]+"),
    )
    .join("|");
  return new RegExp(`\\b(?:${body})\\b`);
}

function takeChip(text: DetailText, chips: readonly string[]): string | null {
  for (const chip of [...chips].sort((a, b) => b.length - a.length)) {
    const re = chipToRegex(chip);
    if (re && text.take(re)) return chip;
  }
  return null;
}

function takeAlias<V>(
  text: DetailText,
  aliases: ReadonlyArray<{ re: RegExp; value: V }>,
): V | undefined {
  return aliases.find(({ re }) => text.take(re))?.value;
}

/** "standing" is the choice "standing up" on this card. */
function asChoice(
  factor: string | undefined,
  { chips = [] }: ComplaintAttributeFieldDef,
): string | undefined {
  if (!factor) return undefined;
  return chips.find((chip) => chip.toLowerCase().startsWith(`${factor.toLowerCase()} `)) ?? factor;
}

function takeFactor(text: DetailText, cue: RegExp): string | undefined {
  const match = text.find(cue);
  const factor = match?.[1] ?? "";
  if (!match || !factor.trim()) return undefined;
  const end = match.index + match[0].length;
  const phrase = tidyPhrase(text.text.slice(end - factor.length, end));
  text.use(match.index, end);
  return phrase || undefined;
}

/** The choices on this card that a phrase names. */
function choicesOn(
  fields: readonly ComplaintAttributeFieldDef[],
  phrase: string,
): NamedChoice[] {
  const lower = phrase.toLowerCase();
  const found: NamedChoice[] = [];
  const look = (re: RegExp | null, box = "") => {
    const match = re?.exec(lower);
    if (match) found.push({ choice: match[0], box });
  };
  for (const { key, type, label, chips = [] } of fields) {
    if (type !== "chips") continue;
    if (CHIP_AUTOFILL_KEYS.has(key)) chips.forEach((chip) => look(chipToRegex(chip), label));
    if (key !== "laterality") continue;
    chips.forEach((chip) => look(chipToRegex(chip)));
    if (isAbdomenLateralityChips(chips)) ABDOMEN_PLACES.forEach(([re]) => look(re));
  }
  if (isChestPainSchema(fields)) CHEST_LOCATION_PARSE_ALIASES.forEach(({ re }) => look(re));
  if (isHeadacheSchema(fields)) HEADACHE_LOCATION_PARSE_ALIASES.forEach(({ re }) => look(re));
  return found;
}

/** The choice that stands for a band word: "lower" → "Lower". */
function chipForWord(word: string, chips: readonly string[]): string | undefined {
  return chips.find((chip) => chip.toLowerCase().split(/\s+/).includes(word));
}

// ---------------------------------------------------------------------------
// One box at a time
// ---------------------------------------------------------------------------

/** "very severe" is one step above "severe". "Mild to moderate" names two, so neither is taken. */
function readSeverity(text: DetailText): ComplaintSeverity | undefined {
  const bands: ComplaintSeverity[] = [];
  for (let match = text.take(SEVERITY_RE); match; match = text.take(SEVERITY_RE)) {
    const [, very, word] = match;
    bands.push(
      very && /^(?:severe|intense)$/.test(word!) ? "very_severe" : SEVERITY_TOKEN_TO_VALUE[word!]!,
    );
  }
  return bands.every((band) => band === bands[0]) ? bands[0] : undefined;
}

function readWhere(
  text: DetailText,
  title: string,
  fields: readonly ComplaintAttributeFieldDef[],
): string | undefined {
  const chips = fields.find((field) => field.key === "laterality")?.chips ?? [];
  if (chips.length === 0) return undefined;
  if (isAbdomenLateralityChips(chips)) {
    return ABDOMEN_PLACES.find(([re]) => text.find(re))?.[1];
  }
  const { side } = understandComplaint(title);
  if (side) return chipForSide(side, chips) ?? undefined;
  if (isChestPainSchema(fields)) {
    const place = takeAlias(text, CHEST_LOCATION_PARSE_ALIASES);
    if (place) return place;
  }
  for (const [re, word] of BAND_WORDS) {
    const chip = text.find(re) ? chipForWord(word, chips) : undefined;
    if (chip) return chip;
  }
  // "whole head" — a choice typed word for word.
  return chips.find((chip) => chip.includes(" ") && text.find(chipToRegex(chip)!));
}

function readTiming(
  text: DetailText,
  fields: readonly ComplaintAttributeFieldDef[],
): string | undefined {
  if (isPainPatternTimingField(fields)) return takeAlias(text, PAIN_TIMING_PARSE_ALIASES);
  if (isChestPainWhenField(fields)) return takeAlias(text, CHEST_WHEN_PARSE_ALIASES);
  if (isFeverComplaintTimingField(fields)) return takeAlias(text, FEVER_TIMING_PARSE_ALIASES);
  // "after food" says when, so it must not choose "food" as what was vomited.
  const chips = fields.find((field) => field.key === "timing")?.chips ?? [];
  if (chips.includes("after meals") && text.take(AFTER_FOOD_RE)) return "after meals";
  if (chips.includes("before meals") && text.take(BEFORE_FOOD_RE)) return "before meals";
  return undefined;
}

/**
 * "fever 102", "102°F", "38.5C" — only on a card with a temperature box. A
 * temperature is never about another complaint, so the whole text is read.
 */
function readTemperature(title: string): ParsedComplaintPatch {
  for (const { re, unit, min, max } of FEVER_TEMPERATURES) {
    const value = Number.parseFloat(re.exec(title.toLowerCase())?.[1] ?? "");
    if (!Number.isFinite(value) || value < min || value > max) continue;
    const temperature = Math.round(value * 10) / 10;
    return {
      temperature,
      temperatureUnit: unit,
      feverGrade: temperatureToFeverGrade(temperature, unit) ?? undefined,
    };
  }
  return {};
}

function readAssociated(title: string): { main: string; associated: string[] } {
  const match = ASSOCIATED_RE.exec(title);
  if (!match) return { main: title, associated: [] };
  const list = title.slice(match.index + match[0].length);
  const end = END_OF_ASSOCIATED_RE.exec(list)?.index ?? list.length;
  const seen = new Set<string>();
  const associated = list
    .slice(0, end)
    .split(/,|;|&|\+|\s(?:and|aur|और)\s/i)
    .map(tidyPhrase)
    .filter((name) => {
      const key = name.toLowerCase();
      if (!name || name.split(/\s+/).length > 5 || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  // The other symptoms are read on their own cards, not into this one's boxes.
  return { main: `${title.slice(0, match.index)} ${list.slice(end)}`, associated };
}

function readTitle(title: string, category: Complaint["category"]): TitleDetails {
  const fields = resolveComplaintAttributeFields({ complaintName: title, category });
  const has = (key: string) => fields.some((field) => field.key === key);
  const isFever = fields.some((field) => field.type === "temperature");
  const { main, associated } = readAssociated(title);
  const read = readDetailWords(main);
  const own = ownWordsOf(title, read, (phrase) => choicesOn(fields, phrase));
  const text = new DetailText(own.typed, own.said);
  const patch: ParsedComplaintPatch = {};

  const severity = readSeverity(text);
  if (severity && isFever) patch.feverGrade = SEVERITY_TO_FEVER_GRADE[severity];
  else patch.severity = severity;

  patch.onset = takeAlias(text, [
    { re: /\b(?:sudden|abrupt|acute)\b(?:\s+onset)?/, value: "Sudden" },
    { re: /\b(?:gradual|insidious)\b(?:\s+onset)?/, value: "Gradual" },
    ...ONSET_PARSE_ALIASES,
  ]);

  // Where it spreads to runs to the end of the line. Read before the feeling
  // words and the side, so "radiating to left arm" does not set Side: Left.
  const feeling = CHARACTER_TOKENS.find((token) => text.take(new RegExp(`\\b${token}\\b`)));
  const spread = text.find(/\bradiat(?:ing|es|ion|ed)?\b\s*(?:to|towards|into|down to|down)?\s*/);
  if (spread) {
    const target = text.restFrom(spread.index + spread[0].length);
    if (target) {
      patch.radiation = target;
      text.use(spread.index);
    }
  }

  if (has("painScore")) {
    const score = text.take(
      /\b(?:score\s+|scale\s+of\s+|rated\s+)?(\d{1,2})\s*(?:\/|out\s+of)\s*10\b/,
    );
    const value = score ? Number.parseInt(score[1]!, 10) : Number.NaN;
    if (value >= 0 && value <= 10) {
      patch.painScore = value;
      patch.severity ??= painScoreToSeverityBand(value) ?? undefined;
    }
  }

  if (isFever) Object.assign(patch, readTemperature(read));

  patch.laterality = readWhere(text, title, fields);
  if (isHeadacheSchema(fields)) {
    patch.location = takeAlias(text, HEADACHE_LOCATION_PARSE_ALIASES);
  }
  patch.timing = readTiming(text, fields);

  // A form with its own list ("Content: food / water / blood") takes its own words.
  const character = fields.find((field) => field.key === "character");
  const isFeelingBox = /feels/i.test(character?.label ?? "");
  if (feeling && (isFeelingBox || character?.chips?.includes(feeling))) patch.character = feeling;

  for (const field of fields) {
    const key = field.key as keyof ParsedComplaintPatch;
    if (!CHIP_AUTOFILL_KEYS.has(key) || field.type !== "chips" || patch[key]) continue;
    const chip = takeChip(text, field.chips ?? []);
    if (chip) Object.assign(patch, { [key]: chip });
  }

  const factorBox = (key: "aggravating" | "relieving", label: RegExp) =>
    fields.find(
      (field) =>
        field.key === key &&
        (field.type === "text" || field.type === "chips") &&
        label.test(field.label),
    );
  const reasons = new DetailText(own.typed, own.notDenied);
  const worse = factorBox("aggravating", AGGRAVATING_LABEL_RE);
  if (worse) {
    patch.aggravating = asChoice(
      reasons.take(ACTIVITY_CUE_RE)?.[1] ?? takeFactor(reasons, AGGRAVATING_CUE_RE),
      worse,
    );
  }
  const better = factorBox("relieving", RELIEVING_LABEL_RE);
  if (better) patch.relieving = asChoice(takeFactor(reasons, RELIEVING_CUE_RE), better);
  if (!patch.aggravating && !patch.timing && has("painScore")) {
    patch.aggravating = text.take(AFTER_FOOD_RE)?.[0];
  }

  // "rash over both forearms" — "over" always says where.
  if (!patch.location && fields.some((f) => f.key === "location" && f.type === "text")) {
    const over = text.find(/\bover\s+(?:the\s+)?/);
    const rest = over ? text.restFrom(over.index + over[0].length) : "";
    // "all over body at night" — the time is not part of the place.
    const site = rest.split(/\s+(?:at|since|when|while|after|before|for|on)\s/i)[0]!;
    if (site && site.split(/\s+/).length <= 5) patch.location = site;
  }

  // What the name itself means ("sukhi khansi" → Type: dry).
  const said = {
    ...resolveComplaintNameFieldDefaults(title),
    ...onlyFilled(normalizeParsedComplaintPatch(onlyFilled(patch), fields)),
  } as ParsedComplaintPatch;
  for (const key of Object.keys(said) as Array<keyof ParsedComplaintPatch>) {
    // A value without a box could never be seen or corrected.
    if (!has(key) && !(isFever && key.startsWith("temperature")) && key !== "feverGrade") {
      delete said[key];
    }
  }
  return { patch: said, associated };
}

function onlyFilled(patch: ParsedComplaintPatch): ParsedComplaintPatch {
  return Object.fromEntries(
    Object.entries(patch).filter(
      ([, value]) => value != null && !(typeof value === "string" && value.trim() === ""),
    ),
  );
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

/** Asked on every keystroke and every redraw, so recent answers are kept. */
const REMEMBERED_MAX = 200;
const remembered = new Map<string, TitleDetails>();

/** The details a title gives by itself. Same title, same answer. */
export function readTitleDetails(
  title: string | null | undefined,
  category?: Complaint["category"],
): TitleDetails {
  const words = (title ?? "").trim();
  if (!words) return { patch: {}, associated: [] };
  const key = `${category ?? ""}|${words}`;
  const known = remembered.get(key);
  if (known) return known;
  const details = readTitle(words, category ?? null);
  if (remembered.size >= REMEMBERED_MAX) {
    const oldest = remembered.keys().next().value;
    if (oldest !== undefined) remembered.delete(oldest);
  }
  remembered.set(key, details);
  return details;
}

/** Parse a raw complaint line into title, boxes and associated symptoms. */
export function parseComplaintText(raw: string): ParsedComplaint {
  const typed = raw.trim();
  if (!typed) return { name: "", patch: {}, associated: [] };
  const { title, duration } = takeComplaintDuration(typed);
  const details = readTitleDetails(title);
  return {
    name: title,
    patch: duration ? { ...details.patch, duration } : { ...details.patch },
    associated: [...details.associated],
  };
}

/**
 * A side or position the way this complaint's card shows it ("left" → "Left
 * side" on a chest card), or undefined when the card has no such choice.
 */
export function lateralityForComplaint(
  name: string,
  category: Complaint["category"] | undefined,
  value: string | null | undefined,
): string | undefined {
  const typed = value?.trim().toLowerCase();
  if (!typed) return undefined;
  const chips = resolveComplaintAttributeFields({
    complaintName: name,
    category,
    laterality: typed,
  }).find(({ key }) => key === "laterality")?.chips;
  const side = plainSide(typed);
  return (
    chips?.find((chip) => chip.toLowerCase() === typed) ??
    (side ? (chipForSide(side, chips) ?? undefined) : undefined)
  );
}
