/**
 * One masking step for the chart parsers.
 * Runs the Halo Sense mask with the asking doctor's own patient names,
 * then the caller runs redactPhiForAI. Never logs the text or the name book.
 */

import { maskAuditFields } from '../liora/mask-fields';
import { maskText, type MaskCounts } from '../liora/mask';
import { readDoctorPatientNames, type PatientNameBook } from '../liora/patient-names';
import { restoreClinicalTokens, scrubClinicalNames, shieldClinicalTokens } from './clinical-keep';

export type ChartPatientNames = (
  doctorId: string,
  correlationId: string,
) => Promise<PatientNameBook>;

export interface ChartMaskDeps {
  patientNames?: ChartPatientNames;
}

export interface ChartMaskResult {
  text: string;
  counts: MaskCounts;
  namesAvailable: boolean;
  /** Counts only. Safe to put on the audit row. */
  audit: Record<string, number | boolean>;
}

const EMPTY_BOOK: PatientNameBook = { names: [], cueNames: [], available: false };

export async function maskChartModelInput(
  text: string,
  doctorId: string | undefined,
  correlationId: string,
  deps?: ChartMaskDeps,
): Promise<ChartMaskResult> {
  let book = EMPTY_BOOK;
  if (doctorId) {
    try {
      const read = deps?.patientNames ?? readDoctorPatientNames;
      book = await read(doctorId, correlationId);
    } catch {
      book = EMPTY_BOOK;
    }
  }

  const shielded = shieldClinicalTokens(typeof text === 'string' ? text : '');
  const masked = maskText(shielded.text, {
    patientNames: scrubClinicalNames(book.names),
    cueNames: scrubClinicalNames(book.cueNames),
  });
  const restored = restoreClinicalTokens(masked.text, shielded.slots);

  return {
    text: restored,
    counts: masked.counts,
    namesAvailable: book.available,
    audit: maskAuditFields(masked.counts, book.available),
  };
}
