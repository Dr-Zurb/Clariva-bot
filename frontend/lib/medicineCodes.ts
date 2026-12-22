/**
 * Structured medicine-code metadata (EHR Sub-batch B1 / T2.10).
 *
 * Single source of truth for the human-readable labels that pair with
 * the `frequency_code` / `duration_unit` / `route_code` enums shipped
 * in migration 090. Used by:
 *
 *   - `<MedicineRow>`            — picker labels + legacy-text mirroring
 *   - `<TemplatePicker>`         — preview rendering (B1.7)
 *   - "Copy from last visit"     — converts a stored Rx back into a
 *                                  pickable form (B1.8)
 *   - PDF render layer           — when T3 ships, renders the structured
 *                                  values consistently
 *
 * The `legacyLabel` is what gets written to the existing free-text
 * columns (`frequency`, `duration`, `route`) for backward compatibility
 * per Decision T2-D4 — old viewers (e.g. SMS template, current PDF)
 * never see "BID", they always see "Twice daily".
 */

import type {
  DoseUnit,
  DurationUnit,
  FoodTiming,
  FrequencyCode,
  RouteCode,
} from "@/types/prescription";

// ---------------------------------------------------------------------------
// Frequency
// ---------------------------------------------------------------------------

export interface FrequencyOption {
  code: FrequencyCode;
  /** Long form shown in the dropdown */
  label: string;
  /** Mirror written to the legacy `frequency` column (T2-D4) */
  legacyLabel: string;
}

export const FREQUENCY_OPTIONS: readonly FrequencyOption[] = [
  { code: "OD", label: "Once daily (OD)", legacyLabel: "Once daily" },
  { code: "BID", label: "Twice daily (BID)", legacyLabel: "Twice daily" },
  {
    code: "TID",
    label: "Three times daily (TID)",
    legacyLabel: "Three times daily",
  },
  {
    code: "QID",
    label: "Four times daily (QID)",
    legacyLabel: "Four times daily",
  },
  { code: "QHS", label: "At bedtime (QHS)", legacyLabel: "At bedtime" },
  { code: "PRN", label: "As needed (PRN)", legacyLabel: "As needed" },
  { code: "STAT", label: "Once (STAT)", legacyLabel: "Once (immediately)" },
  { code: "CUSTOM", label: "Custom\u2026", legacyLabel: "" },
];

const FREQUENCY_INDEX: Partial<Record<FrequencyCode, FrequencyOption>> =
  FREQUENCY_OPTIONS.reduce(
    (acc, opt) => {
      acc[opt.code] = opt;
      return acc;
    },
    {} as Partial<Record<FrequencyCode, FrequencyOption>>
  );

export function getFrequencyLegacyLabel(
  code: FrequencyCode | null | undefined
): string {
  if (!code) return "";
  return FREQUENCY_INDEX[code]?.legacyLabel ?? "";
}

/** Rx / template / favorite codes — migration 090 CHECK (no interval Q4H…QW). */
export const RX_FREQUENCY_CODES = [
  "OD",
  "BID",
  "TID",
  "QID",
  "QHS",
  "PRN",
  "STAT",
  "CUSTOM",
] as const;

export type RxFrequencyCode = (typeof RX_FREQUENCY_CODES)[number];

const RX_FREQUENCY_CODE_SET = new Set<string>(RX_FREQUENCY_CODES);

const RX_FREQUENCY_ALIASES: Record<string, RxFrequencyCode> = {
  sos: "PRN",
  hs: "QHS",
  bedtime: "QHS",
};

/** Map cockpit labels / interval codes onto a value the Rx API will accept. */
export function toRxFrequencyCode(
  code: string | null | undefined
): RxFrequencyCode | null {
  if (code == null) return null;
  const trimmed = code.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();
  if (RX_FREQUENCY_CODE_SET.has(upper)) return upper as RxFrequencyCode;
  const lower = trimmed.toLowerCase();
  const fromOption = FREQUENCY_OPTIONS.find(
    (opt) =>
      opt.legacyLabel.toLowerCase() === lower ||
      opt.label.toLowerCase() === lower
  );
  if (fromOption) return fromOption.code as RxFrequencyCode;
  return RX_FREQUENCY_ALIASES[lower] ?? "CUSTOM";
}

// ---------------------------------------------------------------------------
// Duration
// ---------------------------------------------------------------------------

export interface DurationUnitOption {
  unit: DurationUnit;
  label: string;
  /** True when the unit pairs with a numeric value (false → 'until-finished'/'continue') */
  takesValue: boolean;
}

export const DURATION_UNIT_OPTIONS: readonly DurationUnitOption[] = [
  { unit: "days", label: "days", takesValue: true },
  { unit: "weeks", label: "weeks", takesValue: true },
  { unit: "months", label: "months", takesValue: true },
  { unit: "until-finished", label: "until finished", takesValue: false },
  { unit: "continue", label: "continue", takesValue: false },
];

/** Primary duration chips — remainder + free text live in More. */
export const CHART_MED_DURATION_PRIMARY = [
  "days",
  "weeks",
  "months",
] as const satisfies readonly DurationUnit[];

const DURATION_UNIT_INDEX: Record<DurationUnit, DurationUnitOption> =
  DURATION_UNIT_OPTIONS.reduce(
    (acc, opt) => {
      acc[opt.unit] = opt;
      return acc;
    },
    {} as Record<DurationUnit, DurationUnitOption>
  );

export function durationUnitTakesValue(
  unit: DurationUnit | null | undefined
): boolean {
  if (!unit) return false;
  return DURATION_UNIT_INDEX[unit]?.takesValue ?? false;
}

/** Match typed duration-unit text to a canonical enum, or `"custom"`. */
export function resolveDurationUnitInput(
  raw: string
): DurationUnit | "custom" | null {
  const text = raw.trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  const aliases: Record<string, DurationUnit> = {
    day: "days",
    days: "days",
    week: "weeks",
    weeks: "weeks",
    month: "months",
    months: "months",
    continue: "continue",
    ongoing: "continue",
    "until finished": "until-finished",
    "until-finished": "until-finished",
    finished: "until-finished",
  };
  if (aliases[lower]) return aliases[lower];
  const hit = DURATION_UNIT_OPTIONS.find(
    (o) => o.unit === lower || o.label.toLowerCase() === lower
  );
  if (hit) return hit.unit;
  return "custom";
}

/**
 * Build the legacy `duration` text from structured (value, unit). Returns
 * empty string when either piece is missing. Examples:
 *   (5, 'days')           → "5 days"
 *   (1, 'weeks')          → "1 week"     (singularised)
 *   (null, 'continue')    → "Continue"
 *   (null, 'until-finished') → "Until finished"
 */
export function formatDurationLegacyLabel(
  value: number | null | undefined,
  unit: DurationUnit | null | undefined
): string {
  if (!unit) return "";
  const meta = DURATION_UNIT_INDEX[unit];
  if (!meta) return "";

  if (!meta.takesValue) {
    return meta.label.charAt(0).toUpperCase() + meta.label.slice(1);
  }

  if (value === null || value === undefined || value <= 0) return "";

  // Trim trailing 's' for singular values: "1 days" → "1 day"
  const singular = value === 1 ? meta.label.replace(/s$/, "") : meta.label;
  return `${value} ${singular}`;
}

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

export interface RouteOption {
  code: RouteCode;
  /** Long form shown in the dropdown */
  label: string;
  /** Mirror written to the legacy `route` column (T2-D4) */
  legacyLabel: string;
}

export const ROUTE_OPTIONS: readonly RouteOption[] = [
  { code: "oral", label: "Oral", legacyLabel: "Oral" },
  { code: "IV", label: "Intravenous (IV)", legacyLabel: "IV" },
  { code: "IM", label: "Intramuscular (IM)", legacyLabel: "IM" },
  { code: "SC", label: "Subcutaneous (SC)", legacyLabel: "SC" },
  { code: "topical", label: "Topical", legacyLabel: "Topical" },
  { code: "inhaled", label: "Inhaled", legacyLabel: "Inhaled" },
  { code: "rectal", label: "Rectal", legacyLabel: "Rectal" },
  { code: "nasal", label: "Nasal", legacyLabel: "Nasal" },
  { code: "sublingual", label: "Sublingual", legacyLabel: "Sublingual" },
  { code: "other", label: "Other\u2026", legacyLabel: "" },
];

/** Primary route chips — remainder + free text live in More. */
export const CHART_MED_ROUTE_PRIMARY = [
  "oral",
  "IV",
  "IM",
  "topical",
] as const satisfies readonly RouteCode[];

/** Short chip labels (dropdown keeps the longer ROUTE_OPTIONS labels). */
export const ROUTE_CHIP_OPTIONS: ReadonlyArray<{
  value: RouteCode;
  label: string;
}> = [
  { value: "oral", label: "Oral" },
  { value: "IV", label: "IV" },
  { value: "IM", label: "IM" },
  { value: "SC", label: "SC" },
  { value: "topical", label: "Topical" },
  { value: "inhaled", label: "Inhaled" },
  { value: "rectal", label: "Rectal" },
  { value: "nasal", label: "Nasal" },
  { value: "sublingual", label: "SL" },
];

const ROUTE_INDEX: Record<RouteCode, RouteOption> = ROUTE_OPTIONS.reduce(
  (acc, opt) => {
    acc[opt.code] = opt;
    return acc;
  },
  {} as Record<RouteCode, RouteOption>
);

export function getRouteLegacyLabel(
  code: RouteCode | null | undefined
): string {
  if (!code) return "";
  return ROUTE_INDEX[code]?.legacyLabel ?? "";
}

/**
 * Best-effort coercion from arbitrary text (e.g. `drug_master.route_default`,
 * an old free-text `route` value, a template field) into a structured
 * `RouteCode`. Returns null when the input doesn't match any enum slot
 * (so we never silently drop the doctor into the wrong canonical bucket).
 *
 * Used by:
 *   - <PrescriptionForm>'s `handleMedicineSelect` to pre-fill the
 *     structured route picker when the picked drug has a known
 *     `route_default`.
 *   - "Copy from last visit" (B1.8) when the legacy free-text route
 *     happens to match a known enum.
 */
export function coerceRouteCode(
  input: string | null | undefined
): RouteCode | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  // Direct enum match (case-sensitive — IV/IM/SC are uppercase tokens).
  if ((ROUTE_INDEX as Record<string, RouteOption | undefined>)[trimmed]) {
    return trimmed as RouteCode;
  }
  // Case-insensitive fallback for `oral`/`Oral`/etc.
  const lower = trimmed.toLowerCase();
  for (const opt of ROUTE_OPTIONS) {
    if (opt.code.toLowerCase() === lower) return opt.code;
  }
  return null;
}

/** Match typed route text to a canonical code, or `"custom"` for free text. */
export function resolveRouteCodeInput(
  raw: string
): RouteCode | "custom" | null {
  const text = raw.trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  const aliases: Record<string, RouteCode> = {
    oral: "oral",
    po: "oral",
    iv: "IV",
    intravenous: "IV",
    im: "IM",
    intramuscular: "IM",
    sc: "SC",
    sq: "SC",
    subcutaneous: "SC",
    topical: "topical",
    inhaled: "inhaled",
    inhalational: "inhaled",
    rectal: "rectal",
    pr: "rectal",
    nasal: "nasal",
    sublingual: "sublingual",
    sl: "sublingual",
    other: "other",
  };
  if (aliases[lower]) return aliases[lower];
  const chipHit = ROUTE_CHIP_OPTIONS.find(
    (o) => o.value.toLowerCase() === lower || o.label.toLowerCase() === lower
  );
  if (chipHit) return chipHit.value;
  const optHit = ROUTE_OPTIONS.find(
    (o) =>
      o.code.toLowerCase() === lower ||
      o.label.toLowerCase() === lower ||
      o.legacyLabel.toLowerCase() === lower
  );
  if (optHit) return optHit.code;
  return "custom";
}

/** Routes where clinicians commonly specify a body / application site. */
export const ROUTE_CODES_WITH_SITE = [
  "IM",
  "SC",
  "topical",
  "IV",
  "nasal",
] as const satisfies readonly RouteCode[];

export function routeCodeSupportsSite(
  code: RouteCode | null | undefined
): boolean {
  if (!code) return false;
  return (ROUTE_CODES_WITH_SITE as readonly string[]).includes(code);
}

export interface RouteSiteOption {
  value: string;
  label: string;
}

const ROUTE_SITE_SEP = " · ";

const IM_SITE_OPTIONS: readonly RouteSiteOption[] = [
  { value: "Deltoid", label: "Deltoid" },
  { value: "Glute", label: "Glute" },
  { value: "Thigh", label: "Thigh" },
  { value: "Ventrogluteal", label: "Ventrogluteal" },
  { value: "Dorsogluteal", label: "Dorsogluteal" },
  { value: "Vastus lateralis", label: "Vastus lateralis" },
];

const SC_SITE_OPTIONS: readonly RouteSiteOption[] = [
  { value: "Abdomen", label: "Abdomen" },
  { value: "Thigh", label: "Thigh" },
  { value: "Upper arm", label: "Upper arm" },
  { value: "Flank", label: "Flank" },
  { value: "Buttock", label: "Buttock" },
];

const TOPICAL_SITE_OPTIONS: readonly RouteSiteOption[] = [
  { value: "Face", label: "Face" },
  { value: "Scalp", label: "Scalp" },
  { value: "Trunk", label: "Trunk" },
  { value: "Limbs", label: "Limbs" },
  { value: "Hands", label: "Hands" },
  { value: "Feet", label: "Feet" },
  { value: "Groin", label: "Groin" },
];

const IV_SITE_OPTIONS: readonly RouteSiteOption[] = [
  { value: "Hand", label: "Hand" },
  { value: "Forearm", label: "Forearm" },
  { value: "Antecubital", label: "Antecubital" },
  { value: "Wrist", label: "Wrist" },
];

const NASAL_SITE_OPTIONS: readonly RouteSiteOption[] = [
  { value: "Left", label: "Left" },
  { value: "Right", label: "Right" },
  { value: "Both", label: "Both" },
];

/** Primary site chips + full catalog (remainder in More) for a route. */
export function getRouteSiteCatalog(code: RouteCode): {
  primary: readonly string[];
  options: readonly RouteSiteOption[];
} {
  switch (code) {
    case "IM":
      return {
        primary: ["Deltoid", "Glute", "Thigh"],
        options: IM_SITE_OPTIONS,
      };
    case "SC":
      return {
        primary: ["Abdomen", "Thigh", "Upper arm"],
        options: SC_SITE_OPTIONS,
      };
    case "topical":
      return {
        primary: ["Face", "Scalp", "Trunk", "Limbs"],
        options: TOPICAL_SITE_OPTIONS,
      };
    case "IV":
      return {
        primary: ["Hand", "Forearm", "Antecubital"],
        options: IV_SITE_OPTIONS,
      };
    case "nasal":
      return {
        primary: ["Left", "Right", "Both"],
        options: NASAL_SITE_OPTIONS,
      };
    default:
      return { primary: [], options: [] };
  }
}

/** Persist as `IM · Deltoid` in the legacy `route` text column (no migration). */
export function composeRouteWithSite(
  code: RouteCode,
  site: string | null | undefined
): string {
  const legacy = getRouteLegacyLabel(code);
  const trimmed = site?.trim();
  if (!trimmed) return legacy;
  return `${legacy}${ROUTE_SITE_SEP}${trimmed}`;
}

/** Parse site back from `route` when `routeCode` supports sites. */
export function extractRouteSite(
  code: RouteCode | null | undefined,
  route: string | null | undefined
): string | null {
  if (!code || !routeCodeSupportsSite(code)) return null;
  const legacy = getRouteLegacyLabel(code);
  const trimmed = (route ?? "").trim();
  if (!trimmed || trimmed === legacy) return null;
  const prefix = `${legacy}${ROUTE_SITE_SEP}`;
  if (trimmed.startsWith(prefix)) {
    return trimmed.slice(prefix.length).trim() || null;
  }
  return trimmed;
}

/** Match typed site text to a catalog label, else keep as free text. */
export function resolveRouteSiteInput(
  code: RouteCode,
  raw: string
): string | null {
  const text = raw.trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  const aliases: Record<string, string> = {
    deltoid: "Deltoid",
    glute: "Glute",
    gluteal: "Glute",
    gluteus: "Glute",
    thigh: "Thigh",
    ventrogluteal: "Ventrogluteal",
    dorsogluteal: "Dorsogluteal",
    vastus: "Vastus lateralis",
    "vastus lateralis": "Vastus lateralis",
    abdomen: "Abdomen",
    tummy: "Abdomen",
    "upper arm": "Upper arm",
    flank: "Flank",
    buttock: "Buttock",
    buttocks: "Buttock",
    face: "Face",
    scalp: "Scalp",
    trunk: "Trunk",
    limbs: "Limbs",
    hands: "Hands",
    feet: "Feet",
    groin: "Groin",
    hand: "Hand",
    forearm: "Forearm",
    antecubital: "Antecubital",
    cubital: "Antecubital",
    wrist: "Wrist",
    left: "Left",
    right: "Right",
    both: "Both",
  };
  if (aliases[lower]) return aliases[lower];
  const hit = getRouteSiteCatalog(code).options.find(
    (o) => o.value.toLowerCase() === lower || o.label.toLowerCase() === lower
  );
  return hit?.label ?? text;
}

// ---------------------------------------------------------------------------
// Dose (qty + unit) — migration 133 / medicine card redesign
// ---------------------------------------------------------------------------

export interface DoseUnitOption {
  unit: DoseUnit;
  /** Singular display label ("tab", "spoon") */
  label: string;
  /** Plural display label ("tabs", "spoons") — "ml" stays "ml" */
  plural: string;
}

export const DOSE_UNIT_OPTIONS: readonly DoseUnitOption[] = [
  { unit: "tab", label: "tab", plural: "tabs" },
  { unit: "cap", label: "cap", plural: "caps" },
  { unit: "ml", label: "ml", plural: "ml" },
  { unit: "spoon", label: "spoon", plural: "spoons" },
  { unit: "drops", label: "drop", plural: "drops" },
  { unit: "puff", label: "puff", plural: "puffs" },
  { unit: "sachet", label: "sachet", plural: "sachets" },
  { unit: "unit", label: "unit", plural: "units" },
  { unit: "application", label: "application", plural: "applications" },
];

const DOSE_UNIT_INDEX: Record<DoseUnit, DoseUnitOption> =
  DOSE_UNIT_OPTIONS.reduce(
    (acc, opt) => {
      acc[opt.unit] = opt;
      return acc;
    },
    {} as Record<DoseUnit, DoseUnitOption>
  );

/** "2 tabs", "½ tab", "10 ml" — empty string when either piece missing. */
export function formatDoseLabel(
  qty: number | null | undefined,
  unit: DoseUnit | string | null | undefined
): string {
  if (qty == null || qty <= 0 || !unit) return "";
  if (unit === "application") return "";
  const meta = DOSE_UNIT_INDEX[unit as DoseUnit];
  if (!meta) return `${qty} ${unit}`;
  const amount = SCHEDULE_DOSE_UNITS.includes(unit)
    ? formatScheduleQty(qty)
    : String(qty);
  return `${amount} ${qty <= 1 ? meta.label : meta.plural}`;
}

/** Topical forms where dose is "apply", not a countable unit. */
export function isTopicalForm(form: string | null | undefined): boolean {
  if (!form?.trim()) return false;
  return /oint|cream|gel|lotion|paste/.test(form.trim().toLowerCase());
}

/** Typical per-dose unit for a pharmaceutical form ("syrup" → spoon). */
export function defaultDoseUnitForForm(
  form: string | null | undefined
): DoseUnit | null {
  if (!form) return null;
  const f = form.trim().toLowerCase();
  if (!f) return null;
  if (/tab/.test(f)) return "tab";
  if (/cap/.test(f)) return "cap";
  if (/syr|susp|solution|liquid|elixir/.test(f)) return "spoon";
  if (/drop/.test(f)) return "drops";
  if (/inhaler|puff|aerosol|mdi/.test(f)) return "puff";
  if (/sachet|powder|granule/.test(f)) return "sachet";
  if (/inj|vial|ampoule|pen|insulin/.test(f)) return "unit";
  if (/oint|cream|gel|lotion|paste/.test(f)) return "application";
  return null;
}

// ---------------------------------------------------------------------------
// Food / timing instruction — migration 133
// ---------------------------------------------------------------------------

export interface FoodTimingOption {
  code: FoodTiming;
  /** Chip / sig-line label */
  label: string;
}

export const FOOD_TIMING_OPTIONS: readonly FoodTimingOption[] = [
  { code: "before_food", label: "Before food" },
  { code: "after_food", label: "After food" },
  { code: "with_food", label: "With food" },
  { code: "empty_stomach", label: "Empty stomach" },
  { code: "bedtime", label: "At bedtime" },
];

const FOOD_TIMING_INDEX: Record<FoodTiming, FoodTimingOption> =
  FOOD_TIMING_OPTIONS.reduce(
    (acc, opt) => {
      acc[opt.code] = opt;
      return acc;
    },
    {} as Record<FoodTiming, FoodTimingOption>
  );

export function getFoodTimingLabel(
  code: FoodTiming | null | undefined
): string {
  if (!code) return "";
  return FOOD_TIMING_INDEX[code]?.label ?? "";
}

/** Doses taken in whole pieces, where "½-0-½" reads as an amount per time. */
const SCHEDULE_DOSE_UNITS: readonly string[] = ["tab", "cap", "sachet", "spoon"];
/** With no unit, a bigger number is more likely ml or drops than tablets. */
const SCHEDULE_UNITLESS_QTY_MAX = 4;
const FRACTION_GLYPHS: Record<string, string> = {
  "0.25": "¼",
  "0.5": "½",
  "0.75": "¾",
};

function formatScheduleQty(qty: number): string {
  const whole = Math.floor(qty);
  const glyph = FRACTION_GLYPHS[String(qty - whole)];
  if (!glyph) return String(qty);
  return whole > 0 ? `${whole}${glyph}` : glyph;
}

/**
 * The schedule as people read it: "1-0-1" with half a tablet is "½-0-½".
 * The stored pattern only marks which times of day; the amount is the dose.
 * A pattern that already carries amounts ("2-0-1"), any other frequency text,
 * and doses that are measured (ml, drops, puffs) come back unchanged.
 */
export function doseScheduleForDisplay(
  schedule: string | null | undefined,
  doseQty: number | string | null | undefined,
  doseUnit: string | null | undefined
): string {
  const pattern = schedule?.trim() ?? "";
  const qty = doseQty == null ? 0 : Number(doseQty);
  if (!/^[01](-[01])+$/.test(pattern) || !(qty > 0)) return pattern;
  const counted = doseUnit
    ? SCHEDULE_DOSE_UNITS.includes(doseUnit)
    : qty <= SCHEDULE_UNITLESS_QTY_MAX;
  return counted ? pattern.replace(/1/g, formatScheduleQty(qty)) : pattern;
}

const STRENGTH_THAT_IS_A_DOSE = /^(\d+(?:\.\d+)?)\s*(tab|cap)(?:let|sule)?s?$/i;

/**
 * The strength to show next to a dose. Some entries carry a count as their
 * strength ("Multivitamin 1tab"); beside the real dose it reads as a second,
 * conflicting one, so it is dropped once a dose is set.
 */
export function strengthBesideDose(
  strength: string | null | undefined,
  doseQty: number | string | null | undefined,
  doseUnit: string | null | undefined
): string {
  const text = strength?.trim() ?? "";
  const hasDose = Number(doseQty ?? 0) > 0 && Boolean(doseUnit);
  return hasDose && STRENGTH_THAT_IS_A_DOSE.test(text) ? "" : text;
}

/** "1tab" in a catalogue entry's strength → a dose of 1 tab. */
export function doseFromStrengthText(
  strength: string | null | undefined
): { doseQty: number; doseUnit: DoseUnit } | null {
  const m = strength?.trim().match(STRENGTH_THAT_IS_A_DOSE);
  if (!m) return null;
  return { doseQty: Number(m[1]), doseUnit: m[2].toLowerCase() as DoseUnit };
}

// ---------------------------------------------------------------------------
// Sig line — "2 tabs · OD · 30 days · After food"
// ---------------------------------------------------------------------------

export interface MedicineSigParts {
  dosage?: string | null;
  doseQty?: number | null;
  doseUnit?: DoseUnit | null;
  frequency?: string | null;
  frequencyCode?: FrequencyCode | null;
  /** Indian meal-slot pattern (`1-0-1`) — shown after OD/BID when set. */
  doseSchedule?: string | null;
  duration?: string | null;
  durationValue?: number | null;
  durationUnit?: DurationUnit | null;
  foodTiming?: FoodTiming | null;
  /** Legacy route text — may include site as `IM · Deltoid`. */
  route?: string | null;
  instructions?: string | null;
}

const DOSE_SCHEDULE_SIG_RE = /^[0-9]+(-[0-9]+)+$/;

function doseScheduleForSig(parts: MedicineSigParts): string {
  const fromField = parts.doseSchedule?.trim() ?? "";
  if (DOSE_SCHEDULE_SIG_RE.test(fromField)) return fromField;
  const fromFrequency = parts.frequency?.trim() ?? "";
  return DOSE_SCHEDULE_SIG_RE.test(fromFrequency) ? fromFrequency : "";
}

/**
 * Compact one-line sig from structured fields, falling back to the
 * legacy free-text mirrors ("2 tabs · BID · 5 days · After food · avoid
 * driving"). It leaves the strength out once there is a dose; a line the doctor
 * reads uses `formatMedicineSigWithStrength`. `storedSchedule` keeps "1-0-1" as
 * saved, for readers that expect that pattern (the AI medicine parser).
 */
export function formatMedicineSigLine(
  parts: MedicineSigParts,
  { storedSchedule = false }: { storedSchedule?: boolean } = {}
): string {
  const segments: string[] = [];

  const dose = formatDoseLabel(parts.doseQty, parts.doseUnit);
  if (dose) segments.push(dose);
  else if (parts.dosage?.trim()) segments.push(parts.dosage.trim());

  const schedule = doseScheduleForSig(parts);
  if (parts.frequencyCode && parts.frequencyCode !== "CUSTOM") {
    segments.push(parts.frequencyCode);
  } else if (parts.frequency?.trim() && parts.frequency.trim() !== schedule) {
    segments.push(parts.frequency.trim());
  }
  if (schedule) {
    segments.push(
      storedSchedule
        ? schedule
        : doseScheduleForDisplay(schedule, parts.doseQty, parts.doseUnit)
    );
  }

  const duration =
    parts.durationUnit != null
      ? formatDurationLegacyLabel(parts.durationValue, parts.durationUnit)
      : "";
  if (duration) segments.push(duration);
  else if (parts.duration?.trim()) segments.push(parts.duration.trim());

  const food = getFoodTimingLabel(parts.foodTiming);
  if (food) segments.push(food);

  // Site-encoded route (`IM · Deltoid`) — skip bare legacy labels like "Oral".
  if (parts.route?.includes(" \u00b7 ")) segments.push(parts.route.trim());

  if (parts.instructions?.trim()) segments.push(parts.instructions.trim());

  return segments.join(" \u00b7 ");
}

/**
 * The sig line with the strength always in front. `formatMedicineSigLine` drops
 * the strength once there is a dose ("1 tab"), so 500 mg and 650 mg read the
 * same. Use this wherever the doctor reads a medicine as one line.
 */
export function formatMedicineSigWithStrength(parts: MedicineSigParts): string {
  const strength = strengthBesideDose(
    parts.dosage,
    parts.doseQty,
    parts.doseUnit
  );
  const sig = formatMedicineSigLine({ ...parts, dosage: "" });
  return [strength, sig].filter(Boolean).join(" · ");
}
