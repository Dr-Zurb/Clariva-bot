/**
 * What a doctor agreed to (migration 311). Dates and versions only: no
 * device, no address, no text from the doctor.
 */

import type { LegalDocument } from '../constants/legal-documents';

export interface AgreedVersion {
  document: LegalDocument;
  version: string;
}

export interface DoctorAgreementStatus {
  /** Every document in force is agreed to. */
  agreed: boolean;
  documents: Array<AgreedVersion & { agreedAt: string | null }>;
  /** When "Later" stops working. Null until the doctor first chooses it. */
  laterUntil: string | null;
  /** "Later" can still be chosen. */
  canChooseLater: boolean;
}
