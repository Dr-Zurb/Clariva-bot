/**
 * A doctor's medicine habit as an editable line in the capture box, and back.
 */

import type { RxMedicine } from "@/components/cockpit/rx/RxFormContext";
import type { DoctorMedicineCombo } from "@/lib/api/doctor-medicine-combos";
import { formatChartMedFormLabel } from "@/lib/chart/chart-medication";
import {
  parseMedicineLine,
  unrecognisedMedicineResidue,
} from "@/lib/cockpit/medicine-line-parse";
import {
  rxMedicineFromCombo,
  rxMedicineFromParsed,
} from "@/lib/cockpit/rx-medicine-from-capture";
import {
  doseScheduleForDisplay,
  formatMedicineSigLine,
  strengthBesideDose,
} from "@/lib/medicineCodes";
import type {
  DoseUnit,
  DurationUnit,
  FoodTiming,
  FrequencyCode,
} from "@/types/prescription";

const DOSE_SCHEDULE_RE = /^\d+(?:[-\u2013]\d+)+$/;

/**
 * A habit as one typed line: "Tab Paracetamol 650 mg 1 tab TID 5 days After
 * food". Timing is written once ("1-0-1" or "BID"), because the line reader
 * takes one and would leave the other as an instruction.
 */
export function formatMedicineComboLine(combo: DoctorMedicineCombo): string {
  const nameSaysForm = Boolean(parseMedicineLine(combo.medicineName)?.form);
  const hasSchedule = DOSE_SCHEDULE_RE.test(combo.frequency.trim());
  // Oral goes without saying; any other route must be there to see and change.
  const route =
    combo.routeCode && combo.routeCode !== "oral" ? combo.route : "";
  const sig = formatMedicineSigLine({
    doseQty: combo.doseQty,
    doseUnit: combo.doseUnit as DoseUnit | null,
    frequencyCode: hasSchedule
      ? null
      : (combo.frequencyCode as FrequencyCode | null),
    frequency: combo.frequency,
    durationValue: combo.durationValue,
    durationUnit: combo.durationUnit as DurationUnit | null,
    duration: combo.duration,
    foodTiming: combo.foodTiming as FoodTiming | null,
  });
  return [
    nameSaysForm ? "" : formatChartMedFormLabel(combo.form),
    combo.medicineName,
    strengthBesideDose(combo.dosage, combo.doseQty, combo.doseUnit),
    sig,
    route,
  ]
    .map((part) => part.replace(/ \u00b7 /g, " ").trim())
    .filter(Boolean)
    .join(" ");
}

/** Fields that change together: "1-0-1" to "TID" replaces all three. */
const EDIT_GROUPS = [
  ["dosage"],
  ["form"],
  ["doseQty", "doseUnit"],
  ["frequencyCode", "frequency", "doseSchedule"],
  ["durationValue", "durationUnit", "duration"],
  ["foodTiming"],
  ["routeCode", "route"],
  ["instructions"],
] as const satisfies ReadonlyArray<ReadonlyArray<keyof RxMedicine>>;

function copyField<K extends keyof RxMedicine>(
  to: RxMedicine,
  from: RxMedicine,
  key: K
): void {
  to[key] = from[key];
}

const compact = (text: string) => text.replace(/\s+/g, "").toLowerCase();

/**
 * The medicine to add when the doctor put a habit in the box and may have
 * changed it. An untouched line adds the habit itself. On a changed line, only
 * what the doctor changed comes from the text; the rest, including the catalog
 * link behind the allergy and interaction checks, stays the habit's.
 *
 * Null when the line now names another medicine: it is then an ordinary typed
 * line.
 */
export function rxMedicineFromComboLine(
  combo: DoctorMedicineCombo,
  line: string
): RxMedicine | null {
  const habit = rxMedicineFromCombo(combo);
  const filledLine = formatMedicineComboLine(combo);
  if (line.trim() === filledLine) return habit;

  // The box shows "½-0-½" for half a tablet. Read it back as the stored
  // "1-0-1", so changing only the dose is not undone by the old schedule.
  const shown = doseScheduleForDisplay(
    combo.frequency,
    combo.doseQty,
    combo.doseUnit
  );
  const withStoredSchedule = (text: string) =>
    DOSE_SCHEDULE_RE.test(combo.frequency.trim())
      ? text
          .split(/\s+/)
          .map((word) => (word === shown ? combo.frequency.trim() : word))
          .join(" ")
      : text;
  const editedLine = parseMedicineLine(withStoredSchedule(line));
  const originalLine = parseMedicineLine(withStoredSchedule(filledLine));
  if (!editedLine || !originalLine) return null;
  if (compact(editedLine.medicineName) !== compact(originalLine.medicineName)) {
    return null;
  }

  const edited = rxMedicineFromParsed(editedLine);
  // A habit the line reader cannot read back in full (an unusual strength, a
  // free-text timing) gives no safe way to tell what was changed, so the text
  // on screen decides everything.
  const readsBack =
    compact(originalLine.medicineName) === compact(habit.medicineName) &&
    compact(originalLine.dosage) === compact(habit.dosage) &&
    !unrecognisedMedicineResidue(originalLine);
  if (!readsBack) return { ...edited, drugMasterId: habit.drugMasterId };

  const original = rxMedicineFromParsed(originalLine);
  const merged: RxMedicine = { ...habit };
  for (const group of EDIT_GROUPS) {
    if (group.every((key) => edited[key] === original[key])) continue;
    for (const key of group) copyField(merged, edited, key);
  }
  return merged;
}
