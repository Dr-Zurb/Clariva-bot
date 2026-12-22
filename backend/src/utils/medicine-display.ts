/**
 * Backend mirror of frontend/lib/medicineCodes.ts (EHR Sub-batch B2 / T3.15).
 *
 * Both surfaces (the doctor-side <PrescriptionForm> and the backend-
 * generated PDF) need the SAME label vocabulary so the patient sees
 * "Twice daily" in the PDF when the doctor picked `BID` in the form.
 *
 * We intentionally duplicate (rather than cross-package import)
 * because:
 *   - Backend has no @/ alias to frontend src.
 *   - Pulling frontend code into the backend dep tree adds React /
 *     Next.js types we don't want.
 *   - The vocabulary is small + locked (Decision T2-D4) — drift is
 *     trivial to keep in lockstep.
 *
 * **Sync rule**: when `frontend/lib/medicineCodes.ts` changes, change
 * this file too. Keep the option arrays in the same order so a quick
 * eyeball shows parity.
 */

import type {
  DoseUnit,
  DurationUnit,
  FoodTiming,
  FrequencyCode,
  PrescriptionMedicine,
  RouteCode,
} from '../types/prescription';

// ---------------------------------------------------------------------------
// Frequency
// ---------------------------------------------------------------------------

const FREQUENCY_LEGACY: Record<FrequencyCode, string> = {
  OD: 'Once daily',
  BID: 'Twice daily',
  TID: 'Three times daily',
  QID: 'Four times daily',
  QHS: 'At bedtime',
  PRN: 'As needed',
  STAT: 'Once (immediately)',
  CUSTOM: '',
  Q4H: 'Every 4 hours',
  Q6H: 'Every 6 hours',
  Q8H: 'Every 8 hours',
  Q12H: 'Every 12 hours',
  Q24H: 'Every 24 hours',
  QW: 'Once weekly',
};

export function getFrequencyLegacyLabel(code: FrequencyCode | null | undefined): string {
  if (!code) return '';
  return FREQUENCY_LEGACY[code] ?? '';
}

// ---------------------------------------------------------------------------
// Duration
// ---------------------------------------------------------------------------

interface DurationUnitMeta {
  label: string;
  takesValue: boolean;
}

const DURATION_UNIT_META: Record<DurationUnit, DurationUnitMeta> = {
  days: { label: 'days', takesValue: true },
  weeks: { label: 'weeks', takesValue: true },
  months: { label: 'months', takesValue: true },
  'until-finished': { label: 'until finished', takesValue: false },
  continue: { label: 'continue', takesValue: false },
};

export function durationUnitTakesValue(unit: DurationUnit | null | undefined): boolean {
  if (!unit) return false;
  return DURATION_UNIT_META[unit]?.takesValue ?? false;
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
  if (!unit) return '';
  const meta = DURATION_UNIT_META[unit];
  if (!meta) return '';

  if (!meta.takesValue) {
    return meta.label.charAt(0).toUpperCase() + meta.label.slice(1);
  }

  if (value === null || value === undefined || value <= 0) return '';

  const singular = value === 1 ? meta.label.replace(/s$/, '') : meta.label;
  return `${value} ${singular}`;
}

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

const ROUTE_LEGACY: Record<RouteCode, string> = {
  oral: 'Oral',
  IV: 'IV',
  IM: 'IM',
  SC: 'SC',
  topical: 'Topical',
  inhaled: 'Inhaled',
  rectal: 'Rectal',
  nasal: 'Nasal',
  sublingual: 'Sublingual',
  other: '',
};

export function getRouteLegacyLabel(code: RouteCode | null | undefined): string {
  if (!code) return '';
  return ROUTE_LEGACY[code] ?? '';
}

// ---------------------------------------------------------------------------
// Dose + food timing (migration 133 — medicine card redesign)
// ---------------------------------------------------------------------------

const DOSE_UNIT_LABELS: Record<DoseUnit, { singular: string; plural: string }> = {
  tab: { singular: 'tab', plural: 'tabs' },
  cap: { singular: 'cap', plural: 'caps' },
  ml: { singular: 'ml', plural: 'ml' },
  spoon: { singular: 'spoon', plural: 'spoons' },
  drops: { singular: 'drop', plural: 'drops' },
  puff: { singular: 'puff', plural: 'puffs' },
  sachet: { singular: 'sachet', plural: 'sachets' },
  unit: { singular: 'unit', plural: 'units' },
  application: { singular: 'application', plural: 'applications' },
};

/** "2 tabs", "½ tab" — empty string when either piece is missing. */
export function formatDoseLabel(
  qty: number | null | undefined,
  unit: DoseUnit | null | undefined
): string {
  if (qty == null || qty <= 0 || !unit) return '';
  const meta = DOSE_UNIT_LABELS[unit];
  if (!meta) return '';
  const amount = SCHEDULE_DOSE_UNITS.includes(unit) ? formatScheduleQty(qty) : String(qty);
  return `${amount} ${qty <= 1 ? meta.singular : meta.plural}`;
}

/** Doses taken in whole pieces, where "½-0-½" reads as an amount per time. */
const SCHEDULE_DOSE_UNITS: readonly string[] = ['tab', 'cap', 'sachet', 'spoon'];
/** With no unit, a bigger number is more likely ml or drops than tablets. */
const SCHEDULE_UNITLESS_QTY_MAX = 4;
const FRACTION_GLYPHS: Record<string, string> = {
  '0.25': '¼',
  '0.5': '½',
  '0.75': '¾',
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
  const pattern = schedule?.trim() ?? '';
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
  const text = strength?.trim() ?? '';
  const hasDose = Number(doseQty ?? 0) > 0 && Boolean(doseUnit);
  return hasDose && STRENGTH_THAT_IS_A_DOSE.test(text) ? '' : text;
}

const FOOD_TIMING_LABELS: Record<FoodTiming, string> = {
  before_food: 'Before food',
  after_food: 'After food',
  with_food: 'With food',
  empty_stomach: 'Empty stomach',
  bedtime: 'At bedtime',
};

export function getFoodTimingLabel(code: FoodTiming | null | undefined): string {
  if (!code) return '';
  return FOOD_TIMING_LABELS[code] ?? '';
}

// ---------------------------------------------------------------------------
// Form in front of the medicine name ("Tab Telmisartan")
// ---------------------------------------------------------------------------

/**
 * Mirror of FORM_INPUT_ALIASES, CHART_MED_FORM_OPTIONS and
 * `medicineNameWithForm` in frontend/lib/chart/chart-medication.ts. Keep the
 * two in step so the paper says what the preview says.
 */
const FORM_ALIASES: Record<string, string> = {
  tab: 'tablet',
  tabs: 'tablet',
  tablet: 'tablet',
  tablets: 'tablet',
  cap: 'capsule',
  caps: 'capsule',
  capsule: 'capsule',
  capsules: 'capsule',
  syp: 'syrup',
  syr: 'syrup',
  syrup: 'syrup',
  susp: 'suspension',
  suspension: 'suspension',
  oint: 'ointment',
  ointment: 'ointment',
  cream: 'cream',
  gel: 'gel',
  drop: 'drops',
  drops: 'drops',
  inj: 'injection',
  injection: 'injection',
  inhaler: 'inhaler',
  mdi: 'inhaler',
  neb: 'nebuliser',
  nebuliser: 'nebuliser',
  sachet: 'sachet',
  powder: 'powder',
  patch: 'patch',
  sol: 'solution',
  solution: 'solution',
  lotion: 'lotion',
  spray: 'spray',
  shampoo: 'shampoo',
  supp: 'suppository',
  suppository: 'suppository',
};

/** Forms with a short label. Any other form prints in full ("Lotion"). */
const FORM_SHORT_LABELS: Record<string, string> = {
  tablet: 'Tab',
  capsule: 'Cap',
  syrup: 'Syp',
  ointment: 'Oint',
  injection: 'Inj',
  suspension: 'Susp',
};

function wordsOf(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
}

/**
 * "Telmisartan" + "tablet" → "Tab Telmisartan". The name stays as typed when
 * no form was recorded or when it already says one ("Tablet telmisartan",
 * "Calamine lotion").
 */
export function medicineNameWithForm(
  name: string | null | undefined,
  form: string | null | undefined
): string {
  const base = (name ?? '').trim();
  const formWords = wordsOf(form ?? '');
  if (!base || formWords.length === 0) return base;

  const typedForm = formWords.join(' ');
  const canonical = FORM_ALIASES[typedForm] ?? typedForm;
  const nameWords = wordsOf(base);
  const alreadySaysForm =
    (nameWords[0] !== undefined && FORM_ALIASES[nameWords[0]] !== undefined) ||
    nameWords.some((word) => FORM_ALIASES[word] === canonical) ||
    ` ${nameWords.join(' ')} `.includes(` ${typedForm} `);
  if (alreadySaysForm) return base;

  const label =
    FORM_SHORT_LABELS[canonical] ?? canonical.charAt(0).toUpperCase() + canonical.slice(1);
  return `${label} ${base}`;
}

// ---------------------------------------------------------------------------
// PrescriptionMedicine → display strings
// ---------------------------------------------------------------------------

/**
 * Pick the best human-readable string for each display column on a
 * PrescriptionMedicine row. Prefers structured-derived labels when
 * the structured field is set; falls back to the legacy free-text
 * column otherwise. This is the canonical "what does the patient see
 * in the PDF" projection.
 *
 * The PDF's <MedicineTable> calls this once per row; the patient
 * share page calls it on the FE. (The FE has its own copy in
 * frontend/lib/medicineCodes.ts — keep them in sync.)
 */
export interface MedicineDisplay {
  name: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  instructions: string;
}

const DOSE_SCHEDULE_RE = /^[0-9]+(-[0-9]+)+$/;

export function projectMedicineForDisplay(med: PrescriptionMedicine): MedicineDisplay {
  // Frequency: a stored 1-0-1 pattern wins (Indian dose schedule). Else
  // structured code label; else free-text.
  let frequency = '';
  const storedSchedule = med.frequency?.trim() ?? '';
  if (DOSE_SCHEDULE_RE.test(storedSchedule)) {
    frequency = doseScheduleForDisplay(storedSchedule, med.dose_qty, med.dose_unit);
  } else if (med.frequency_code && med.frequency_code !== 'CUSTOM') {
    frequency = getFrequencyLegacyLabel(med.frequency_code);
  } else if (med.frequency) {
    frequency = med.frequency;
  }

  // Duration: structured wins when both pieces are present (or unit
  // is value-less like 'continue').
  let duration = '';
  if (med.duration_unit) {
    duration = formatDurationLegacyLabel(med.duration_value, med.duration_unit);
  }
  if (!duration && med.duration) {
    duration = med.duration;
  }

  // Route: structured wins when set + non-'other'.
  let route = '';
  if (med.route_code && med.route_code !== 'other') {
    route = getRouteLegacyLabel(med.route_code);
  } else if (med.route) {
    route = med.route;
  }

  // Dose column: "2 tabs (5 mg)" when both structured dose and the
  // strength text are present (migration 133); strength alone otherwise.
  const doseLabel = formatDoseLabel(
    med.dose_qty != null ? Number(med.dose_qty) : null,
    med.dose_unit
  );
  const strength = strengthBesideDose(med.dosage, med.dose_qty, med.dose_unit);
  const dosage = doseLabel ? (strength ? `${doseLabel} (${strength})` : doseLabel) : strength;

  // Instructions: structured food timing leads; free-text notes follow.
  const foodLabel = getFoodTimingLabel(med.food_timing);
  const instructionsText = (med.instructions ?? '').trim();
  const instructions = foodLabel
    ? instructionsText
      ? `${foodLabel} — ${instructionsText}`
      : foodLabel
    : instructionsText;

  return {
    name: medicineNameWithForm(med.medicine_name, med.form),
    dosage,
    route,
    frequency,
    duration,
    instructions,
  };
}
