/** What the doctor's print preview shows on the A4 page. The patient gets the PDF itself. */

import type {
  LetterheadImageFit,
  LetterheadLogoSize,
  LetterheadTextSize,
  PatientIdentityPreset,
} from "@/lib/letterhead-heading";
import type {
  DoseUnit,
  DurationUnit,
  FoodTiming,
  FrequencyCode,
  RouteCode,
} from "@/types/prescription";

export interface PatientRxMedicineVM {
  medicineName: string;
  dosage: string | null;
  /** Free-text route (legacy column). May be empty. */
  route: string | null;
  routeCode: RouteCode | null;
  /** Free-text frequency (legacy column). May be empty. */
  frequency: string | null;
  frequencyCode: FrequencyCode | null;
  /** Free-text duration (legacy column). May be empty. */
  duration: string | null;
  durationValue: number | null;
  durationUnit: DurationUnit | null;
  instructions: string | null;
  // Migration 133 — dose details. Optional so legacy VM builders compile.
  doseQty?: number | null;
  doseUnit?: DoseUnit | null;
  form?: string | null;
  foodTiming?: FoodTiming | null;
}

export interface PatientRxViewModel {
  /** Prefixed display name; e.g. "Dr. Jane Doe" */
  doctorName: string;
  doctorSpecialty?: string | null;
  qualifications?: string | null;
  registrationNumber?: string | null;
  clinicName?: string | null;
  clinicAddress?: string | null;
  logoUrl?: string | null;
  headerUrl?: string | null;
  footerUrl?: string | null;
  headerHeightMm?: number;
  footerHeightMm?: number;
  letterheadPreset?: "classic" | "centred" | "preprinted" | "banner" | null;
  accentColor?: string | null;
  chromeColor?: string | null;
  patientColor?: string | null;
  logoSize?: LetterheadLogoSize;
  patientIdentityPreset?: PatientIdentityPreset;
  showPatientPhone?: boolean;
  showPatientGuardian?: boolean;
  showPatientMrn?: boolean;
  showPatientAddress?: boolean;
  footerLine?: string | null;
  hideHaloCredit?: boolean;
  backgroundUrl?: string | null;
  backgroundPreset?: "none" | "paper" | "cross" | "upload" | null;
  backgroundOpacity?: number | null;
  headerFit?: LetterheadImageFit | null;
  footerFit?: LetterheadImageFit | null;
  backgroundFit?: LetterheadImageFit | null;
  headerTextSize?: LetterheadTextSize | null;
  patientTextSize?: LetterheadTextSize | null;
  bodyTextSize?: LetterheadTextSize | null;
  pageSize?: "a4" | "a5" | null;
  preprintMarginTopMm?: number;
  preprintMarginBottomMm?: number;
  pageMarginTopMm?: number;
  pageMarginRightMm?: number;
  pageMarginBottomMm?: number;
  pageMarginLeftMm?: number;

  patientName: string;
  /** Pre-formatted "25 Aug 2026". May be empty. */
  visitDateLabel?: string | null;
  patientAge?: string | null;
  patientGender?: string | null;
  patientPhone?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  address?: string | null;
  medicalRecordNumber?: string | null;

  allergies?: string | null;
  cc: string | null;
  hopi: string | null;
  vitals?: string | null;
  examinationFindings?: string | null;
  socialHistory?: string | null;
  customSubsections?: Array<{
    title: string;
    body: string | null;
    children: Array<{ title: string; body: string | null }>;
  }>;
  assessmentCustomSections?: Array<{
    title: string;
    body: string | null;
    children: Array<{ title: string; body: string | null }>;
  }>;
  planCustomSections?: Array<{
    title: string;
    body: string | null;
    children: Array<{ title: string; body: string | null }>;
  }>;
  /** pad-10: custom Objective sections, stored on their own (migration 299). */
  objectiveCustomSections?: Array<{
    title: string;
    body: string | null;
    children: Array<{ title: string; body: string | null }>;
  }>;
  provisionalDiagnosis: string | null;
  investigations: string | null;
  /** plan-p1 — patient-facing lifestyle / advice (education folded in). */
  advice: string | null;
  followUp: string | null;
  /**
   * @deprecated Folded into `advice`. Kept optional for preview callers.
   */
  patientEducation?: string | null;
  /** plan-p1 — patient-facing referral. */
  referral: string | null;
  /** Patient-shareable advice handouts (images/PDFs). */
  adviceHandouts?: Array<{
    id: string;
    fileType: string;
    label: string;
    downloadUrl: string;
  }>;

  /**
   * Library guides whose QR code prints at the end.
   */
  guideTitles?: string[];

  medicines: PatientRxMedicineVM[];
}
