/**
 * Prescription Types (Prescription V1)
 *
 * Types for prescriptions, prescription_medicines, prescription_attachments.
 * PHI: diagnosis, medications, clinical notes.
 */

export type PrescriptionType = 'structured' | 'photo' | 'both';

/** RXL-Q8 presets persisted on a revision (rxl-22). Relocked 2026-09-11. */
export const REVISION_REASONS = [
  'treatment_change',
  'item_added',
  'other',
] as const;

export type RevisionReason = (typeof REVISION_REASONS)[number];

/**
 * Structured follow-up unit (cockpit-v2 / migration 103, DL-28).
 *
 * Lifted from the migration's CHECK constraint
 * (`prescriptions_follow_up_unit_chk`) to keep TS in lockstep with
 * the DB. If you change either side, change both. `as_needed` carries
 * no numeric value (the pairing CHECK enforces this).
 */
export type FollowUpUnit = 'days' | 'weeks' | 'months' | 'as_needed';

/** BP measurement posture (objective-tab Vitals 2.0 / migration 151). */
export type VitalsBpPosture = 'sitting' | 'standing' | 'supine';

/**
 * Visit-level clinical trajectory (assessment-tab / migration 160). Kept in
 * lockstep with the `prescriptions_assessment_acuity_chk` CHECK constraint —
 * change both sides together.
 */
export type AssessmentAcuity = 'improving' | 'stable' | 'worsening';

/** Diagnosis role within a visit (assessment-tab / migration 161; asmt-05 adds differential). */
export type DiagnosisKind = 'primary' | 'secondary' | 'differential';

/**
 * Clinical certainty for a structured diagnosis row (migration 161).
 * Role-gated in the UI:
 * - committed (primary/secondary): `confirmed` | `provisional` (labelled Provisional/Working)
 * - differential: `provisional` (Considering) | `excluded` (Ruled out)
 * `rule_out` is deprecated — tolerated on ingest, mapped to `provisional`.
 */
export type DiagnosisCertainty = 'provisional' | 'rule_out' | 'confirmed' | 'excluded';

/** Visit-relative status for a structured diagnosis row (migration 161). */
export type DiagnosisStatus = 'new' | 'ongoing' | 'resolved';

/**
 * One structured diagnosis row stored in `prescriptions.diagnoses_json`
 * (assessment-tab / migration 161). `provisional_diagnosis` TEXT is derived
 * from the primary label on save (ASMT-D4).
 */
export interface DiagnosisRow {
  id: string;
  label: string;
  kind: DiagnosisKind;
  certainty: DiagnosisCertainty;
  status: DiagnosisStatus;
  note?: string | null;
  /**
   * Per-diagnosis clinical trajectory (improving / stable / worsening).
   * Replaces the dormant visit-level `assessment_acuity` column for new edits.
   * Differentials typically leave this null.
   */
  acuity?: AssessmentAcuity | null;
  /**
   * Optional link to `patient_chronic_conditions.id` (asmt-04, dormant writer).
   * Kept so older saved rows still hydrate; Assessment no longer creates or
   * edits this link. Null = unlinked.
   */
  conditionId?: string | null;
  /**
   * assessment-tab / asmt-06 — optional ICD-11 (MMS) code from
   * `diagnosis_catalog` when the row was resolved via the catalog autocomplete.
   * Additive metadata: coding is OPTIONAL (uncoded rows still save, ASMT-D3)
   * and NEVER alters the derived provisional/differential TEXT (ASMT-D4/D4').
   * `label` stays the doctor-facing text and may differ from `codeTitle`.
   */
  code?: string | null;
  /** Canonical ICD-11 title for `code` (asmt-06); null when uncoded. */
  codeTitle?: string | null;
}

/**
 * Order kind for a structured investigation order (plan-investigations-library /
 * migration 167). `panel|analyte|imaging` are catalog-backed (the frontend static
 * lab library owns them); `custom` is free-typed text with no catalog entry.
 */
export type InvestigationOrderKind = 'panel' | 'analyte' | 'imaging' | 'custom';

/** Contrast preference for CT/MRI / contrast studies (requisition). */
export type InvestigationImagingContrast = 'plain' | 'contrast' | 'both';

/** Urgency for imaging requisition. */
export type InvestigationImagingUrgency = 'routine' | 'urgent';

/**
 * Light requisition details for CT/MRI / Doppler. Encoded into flat
 * `investigations_orders` TEXT on the client (INV-D8); also accepted on
 * `investigations_orders_json` as additive metadata.
 */
export interface InvestigationImagingRequisition {
  contrast?: InvestigationImagingContrast | null;
  site?: string | null;
  indication?: string | null;
  urgency?: InvestigationImagingUrgency | null;
}

/**
 * One structured investigation order stored in
 * `prescriptions.investigations_orders_json` (migration 167 / inv-lib-05). The
 * legacy `investigations_orders` TEXT column is derived on save (INV-D8 / INV-D11).
 * Panels and viewable imaging (X-rays) are named baskets: editable `label` +
 * optional `members` (analytes or views). `sourcePanelId` holds the catalog
 * template id for either kind.
 */
export interface InvestigationOrderMember {
  id: string;
  label: string;
  kind: InvestigationOrderKind;
  /** Picked tests or views of a panel or scan inside a package (INV-D12). One level only. */
  members?: InvestigationOrderMember[] | null;
  /** Scan details of a CT/MRI-style scan inside a package. */
  requisition?: InvestigationImagingRequisition | null;
}

export interface InvestigationOrder {
  /** Catalog entry id (panel/analyte/imaging id) or a stable synthetic id for custom. */
  id: string;
  /** Doctor-facing title / label; for baskets this is the editable name. */
  label: string;
  /** Catalog-backed kind, or `custom` for free text. */
  kind: InvestigationOrderKind;
  /** Catalog template id this basket was seeded from (panel or imaging id). */
  sourcePanelId?: string | null;
  /** Basket members when expandable (`panel` or viewable `imaging`). */
  members?: InvestigationOrderMember[] | null;
  /** CT/MRI-style requisition fields (optional). */
  requisition?: InvestigationImagingRequisition | null;
}

/** BP measurement limb (objective-tab Vitals 2.0 / migration 151). */
export type VitalsBpLimb = 'left_arm' | 'right_arm' | 'left_leg' | 'right_leg';

/** Who performed the BP measurement (teleconsult provenance). */
export type BpMeasuredBy = 'patient' | 'caregiver' | 'nurse' | 'physician' | 'other';

/** How BP was measured (device / technique). */
export type BpMethod =
  'auto_upper_arm' | 'manual_auscultatory' | 'wrist_monitor' | 'wearable' | 'kiosk';

/** Where BP was measured. */
export type BpSetting = 'home' | 'clinic' | 'hospital' | 'pharmacy' | 'work';

/** Visit-level default BP measurement context (vitals_json.bpContext). */
export interface BpContext {
  measuredBy?: BpMeasuredBy | null;
  method?: BpMethod | null;
  setting?: BpSetting | null;
}

/** One BP measurement row (vitals-section · multi-reading BP). */
export interface BpReading {
  systolic: number | null;
  diastolic: number | null;
  posture?: VitalsBpPosture | null;
  limb?: VitalsBpLimb | null;
  /** Optional clinician label, e.g. "3 min", "rest". */
  sequenceLabel?: string | null;
  /** Per-row override; null = inherit visit `bpContext`. */
  measuredBy?: BpMeasuredBy | null;
  method?: BpMethod | null;
  setting?: BpSetting | null;
  /** Optional free-text note for this reading (flows into derived BP text). */
  note?: string | null;
}

/** Visit-level default glucose device (vitals_json.glucoseContext). */
export interface GlucoseContext {
  device?: VitalsGlucoseDevice | null;
}

/** One blood-glucose reading row (vitals-section · multi-reading glucose). */
export interface GlucoseReading {
  valueMgDl: number | null;
  timing?: VitalsGlucoseTiming | null;
  device?: VitalsGlucoseDevice | null;
  sequenceLabel?: string | null;
  note?: string | null;
}

// ----------------------------------------------------------------------------
// Vitals 3.0 — json-backed extended vitals (vitals-section / migration 156).
//
// `prescriptions.vitals_json` holds every `storage: "json"` vital from the
// frontend registry (`frontend/lib/cockpit/{vitals-schema,categorical-vitals-
// schema}.ts`) — the single source of truth for keys/bounds/value-sets. This
// shape is the BACKEND lockstep mirror; keep both in sync (vit-01 ↔ vit-03).
// All keys optional/nullable + canonical units; an absent vital is "not
// recorded". Validation lives in Zod (registry-derived bounds), not SQL (V3-D1).
// ----------------------------------------------------------------------------

/** O₂ delivery method (categorical vital). */
export type VitalsO2DeliveryMethod =
  | 'room_air'
  | 'nasal_cannula'
  | 'simple_mask'
  | 'non_rebreather'
  | 'venturi_mask'
  | 'high_flow'
  | 'cpap'
  | 'bipap'
  | 'mechanical_ventilation';

/** Glucose measurement timing (categorical vital). */
export type VitalsGlucoseTiming =
  | 'fasting'
  | 'random'
  | 'post_prandial'
  | 'pre_meal'
  | 'post_meal'
  | 'post_prandial_1h'
  | 'post_prandial_2h'
  | 'ogtt_0h'
  | 'ogtt_1h'
  | 'ogtt_2h'
  | 'ogtt_3h'
  | 'bedtime';

/** Pupil light reactivity (categorical vital, per eye). */
export type VitalsPupilReactivity = 'reactive' | 'sluggish' | 'non_reactive' | 'fixed';

/** AVPU responsiveness scale (categorical vital). */
export type VitalsAvpu = 'alert' | 'voice' | 'pain' | 'unresponsive';

/** Pulse rhythm (categorical vital). */
export type VitalsPulseRhythm =
  'regular' | 'irregular' | 'irregularly_irregular' | 'regularly_irregular';

/** Temperature measurement site (categorical vital). */
export type VitalsTempSite = 'oral' | 'axillary' | 'tympanic' | 'rectal' | 'temporal' | 'forehead';

export type VitalsTempDevice = 'digital' | 'mercury' | 'ir_forehead' | 'wearable';

export type VitalsSpo2Device = 'medical_oximeter' | 'smartwatch' | 'phone_app';

export type VitalsHrSource = 'palpation' | 'oximeter' | 'wearable' | 'bp_cuff' | 'ecg';

export type VitalsGlucoseDevice = 'glucometer' | 'cgm' | 'lab_venous';

/** Visit-level who / where for all vitals (teleconsult provenance). */
export interface MeasurementContext {
  measuredBy?: BpMeasuredBy | null;
  setting?: BpSetting | null;
}

/**
 * Extended vitals persisted in `prescriptions.vitals_json` (migration 156).
 * Numeric values are in canonical units; categorical values store the enum.
 * `gcs_total` stays a column — E/V/M sub-scores live here and auto-sum in the
 * UI (vit-06). Empty `{}` = no extended vitals recorded.
 */
export interface VitalsJson {
  // Respiratory
  vitalsO2FlowLMin?: number | null;
  vitalsFio2Pct?: number | null;
  vitalsPefrLMin?: number | null;
  // Metabolic
  vitalsBloodKetonesMmolL?: number | null;
  vitalsHipCm?: number | null;
  // Neuro
  vitalsGcsE?: number | null;
  vitalsGcsV?: number | null;
  vitalsGcsM?: number | null;
  vitalsPupilSizeLeftMm?: number | null;
  vitalsPupilSizeRightMm?: number | null;
  vitalsCapillaryRefillS?: number | null;
  // Obstetric
  vitalsFetalHeartRateBpm?: number | null;
  vitalsFundalHeightCm?: number | null;
  // Categorical / context
  vitalsO2DeliveryMethod?: VitalsO2DeliveryMethod | null;
  vitalsGlucoseTiming?: VitalsGlucoseTiming | null;
  vitalsPupilReactivityLeft?: VitalsPupilReactivity | null;
  vitalsPupilReactivityRight?: VitalsPupilReactivity | null;
  vitalsAvpu?: VitalsAvpu | null;
  vitalsPulseRhythm?: VitalsPulseRhythm | null;
  vitalsTempSite?: VitalsTempSite | null;
  vitalsTempDevice?: VitalsTempDevice | null;
  vitalsSpo2Device?: VitalsSpo2Device | null;
  vitalsHrSource?: VitalsHrSource | null;
  vitalsGlucoseDevice?: VitalsGlucoseDevice | null;
  /** Multi-reading BP rows; primary (index 0) mirrors legacy columns. */
  bpReadings?: BpReading[] | null;
  /** Multi-reading glucose rows; primary (index 0) mirrors legacy column + timing. */
  glucoseReadings?: GlucoseReading[] | null;
  /** Visit-level default glucose device. */
  glucoseContext?: GlucoseContext | null;
  /** Visit-level who / where for all vitals (teleconsult provenance). */
  measurementContext?: MeasurementContext | null;
  /** Visit-level BP cuff method; who/where may also live in `measurementContext`. */
  bpContext?: BpContext | null;
  /**
   * Per-vital who/where override when a reading differs from visit defaults.
   * Keys are vital registry keys; absent = inherit `measurementContext`.
   */
  vitalProvenance?: Record<string, MeasurementContext> | null;
  /** Optional per-vital notes (scalar vitals + cluster keys + custom ids). */
  vitalNotes?: Record<string, string> | null;
  /** Visit-level vitals note from desk check-in / cockpit. Printed on the Rx. */
  sectionNote?: string | null;
}

/** Severity on a structured complaint card (subjective-tab / migration 116). */
// `minimal` is retained only for legacy stored cards; the UI offers
// mild/moderate/severe/very_severe (subj-14 refine).
export type ComplaintSeverity = 'minimal' | 'mild' | 'moderate' | 'severe' | 'very_severe' | number;

/**
 * One chief-complaint card stored in `prescriptions.complaints` JSONB.
 * Validated app-side; JSONB stays flexible for forward-compatible attrs.
 */
export type PrescriptionComplaintCategory =
  | 'pain'
  | 'fever'
  | 'cough'
  | 'git'
  | 'urinary'
  | 'respiratory'
  | 'ent'
  | 'derm'
  | 'eye'
  | 'ear'
  | 'cardiac'
  | 'dizziness'
  | 'gynae'
  | 'mental'
  | 'trauma'
  | 'default';

export interface PrescriptionComplaint {
  id: string;
  name: string;
  onset?: string | null;
  duration?: string | null;
  location?: string | null;
  character?: string | null;
  radiation?: string | null;
  severity?: ComplaintSeverity | null;
  timing?: string | null;
  aggravating?: string | null;
  relieving?: string | null;
  /** Laterality / position (subj-14). */
  laterality?: string | null;
  /** Numeric pain rating 0–10 (NRS) — pain-category cards. */
  painScore?: number | null;
  /** Exact fever reading (1 decimal) — fever-category cards. */
  temperature?: number | null;
  temperatureUnit?: 'F' | 'C' | null;
  feverGrade?: 'mild' | 'moderate' | 'high' | 'very_high' | null;
  measuredBy?: string | null;
  /** Who reported subjective fever — fever cards with felt-only measurement. */
  reportedBy?: 'Patient' | 'Attendant' | 'Clinician' | string | null;
  /** Episodes or frequency (GIT / urinary). */
  frequency?: string | null;
  /** Colour / content (sputum, stool, urine, discharge). */
  color?: string | null;
  associated?: string[] | null;
  /** Nested associated complaint cards (one level; subj-12). */
  associatedComplaints?: PrescriptionAssociatedComplaint[] | null;
  notes?: string | null;
  /** Schema category from complaint_master (subj-06); optional metadata. */
  category?: PrescriptionComplaintCategory | null;
}

/** Leaf associated complaint — cannot nest further. */
export type PrescriptionAssociatedComplaint = Omit<PrescriptionComplaint, 'associatedComplaints'>;

/** Per-system exam status (objective-tab / migration 150). */
export type ExamSystemStatus = 'normal' | 'abnormal';

/** One structured finding entry within a system row (obj-31). */
export interface ExamFindingEntry {
  findingId: string;
  attributes?: Record<string, string>;
}

/**
 * One structured per-system examination finding stored in
 * `prescriptions.examination_json` JSONB (objective-tab / migration 150).
 * `examination_findings` TEXT is derived from this on save (OBJ-D2). The
 * `systemId` vocabulary + ordering is frozen by obj-02's exam registry.
 */
export interface ExamSystemFinding {
  systemId: string;
  status: ExamSystemStatus;
  findings?: ExamFindingEntry[];
  notes?: string | null;
}

/** Source of a structured test-result row (objective-tab / migration 154). */
export type TestResultSource = 'patient_report' | 'in_clinic_poc';

/** Clinical interpretation of a structured test-result row (migration 154). */
export type TestResultInterpretation = 'normal' | 'high' | 'low' | 'abnormal';

/**
 * One structured point-of-care / patient-brought result row stored in
 * `prescriptions.test_results_json` JSONB (objective-tab / migration 154).
 * `test_results` TEXT is derived from this on save (OBJ-D2); patient-brought
 * vs in-clinic POC share one shape, discriminated by `source` (P5-D2).
 */
export interface TestResultRow {
  id: string;
  source: TestResultSource;
  name: string;
  value?: string | null;
  unit?: string | null;
  date?: string | null;
  interpretation?: TestResultInterpretation | null;
  notes?: string | null;
  /**
   * objective-reports / migration 159 — links this row to a `LabReport.id`
   * header. Absent or referencing an unknown header = ungrouped ("Other
   * results"). Optional → existing rows stay valid.
   */
  reportId?: string | null;
  /** Reference-range low bound for high/low flagging (migration 159). */
  refLow?: number | null;
  /** Reference-range high bound for high/low flagging (migration 159). */
  refHigh?: number | null;
  /** Non-numeric reference range, e.g. "Negative"/"<200" (migration 159). */
  refText?: string | null;
  /** Assay / method note (HPLC, enzymatic, …). Optional; not derived into TEXT. */
  method?: string | null;
}

/** Report kind for a grouped lab/imaging panel (objective-reports / migration 159). */
export type LabReportKind = 'lab' | 'imaging';

/** How a lab report header was created (objective-reports / migration 159). */
export type LabReportEntryMethod = 'manual' | 'extracted';

/**
 * A lab / imaging report header that GROUPS structured `TestResultRow`s into a
 * verifiable panel, stored in `prescriptions.lab_reports_json` JSONB (migration
 * 159). Rows link via `TestResultRow.reportId`; an unknown/absent reportId
 * collapses to ungrouped ("Other results"). `entryMethod` distinguishes manual
 * entry from extracted-then-verified (rpt-05). Report headers / ranges do NOT
 * leak into the derived `test_results` TEXT — OBJ-D2 stays byte-identical.
 */
export interface LabReport {
  id: string;
  kind: LabReportKind;
  title: string;
  reportDate?: string | null;
  labName?: string | null;
  attachmentIds: string[];
  /** Imaging narrative / impression (imaging reports). */
  findings?: string | null;
  entryMethod: LabReportEntryMethod;
}

/** Leaf custom sub-subsection — cannot nest further (subj-19 / migration 144). */
export interface CustomSubsectionChild {
  id: string;
  title: string;
  body?: string | null;
}

/** Doctor-defined custom subsection with optional sub-subsections (depth 2). */
export interface CustomSubsection {
  id: string;
  title: string;
  body?: string | null;
  children: CustomSubsectionChild[];
}

/** Smoking / smokeless / alcohol status (social-history v2 / migration 125). */
export type SocialHistorySmokingStatus = 'never' | 'current' | 'ex';

export type FamilyHistoryCondition =
  | 'htn'
  | 'dm'
  | 'cad'
  | 'stroke'
  | 'early-cardiac-death'
  | 'cancer'
  | 'epilepsy'
  | 'asthma'
  | 'psychiatric'
  | 'ckd'
  | 'thyroid'
  | 'tb'
  | 'dyslipidemia'
  | 'obesity'
  | 'dementia'
  | 'autoimmune'
  | 'anemia'
  | 'gout';

export type FamilyHistoryRelativeKey = 'father' | 'mother' | 'sibling' | 'child' | 'grandparent';

export interface FamilyHistorySiblingDetail {
  sex?: 'brother' | 'sister' | null;
  order?: 'older' | 'younger' | 'twin' | null;
}

export interface FamilyHistoryGrandparentDetail {
  side?: 'maternal' | 'paternal' | null;
  sex?: 'grandfather' | 'grandmother' | null;
}

export interface FamilyHistoryRelativesMeta {
  sibling?: FamilyHistorySiblingDetail | null;
  grandparent?: FamilyHistoryGrandparentDetail | null;
}

export interface FamilyHistoryEntry {
  id?: string | null;
  condition: FamilyHistoryCondition | 'other';
  conditionOther?: string | null;
  notes?: string | null;
}

export interface FamilyHistorySiblingCard {
  id: string;
  detail?: FamilyHistorySiblingDetail | null;
  entries: FamilyHistoryEntry[];
}

/** Structured family history stored in `prescriptions.family_history_structured` JSONB. */
export interface FamilyHistoryStructured {
  none?: boolean | null;
  relatives?: {
    father?: FamilyHistoryEntry[] | null;
    mother?: FamilyHistoryEntry[] | null;
    /** @deprecated Legacy — migrated to `siblings[]` on read. */
    sibling?: FamilyHistoryEntry[] | null;
    child?: FamilyHistoryEntry[] | null;
    grandparent?: FamilyHistoryEntry[] | null;
  } | null;
  siblings?: FamilyHistorySiblingCard[] | null;
  relativesMeta?: FamilyHistoryRelativesMeta | null;
  other?: string | null;
  otherRelativeEntries?: FamilyHistoryEntry[] | null;
  notes?: string | null;
}

/** Catalog procedure slugs for past surgical history (mirrors frontend catalog). */
export const PAST_SURGICAL_CATALOG_PROCEDURE_SLUGS = [
  'appendectomy',
  'lscs',
  'cholecystectomy',
  'hernia-repair',
  'turp',
  'cabg',
  'cataract',
  'tonsillectomy',
  'hysterectomy',
  'hysteroscopy',
  'tkr',
  'thyroidectomy',
  'varicose-vein-surgery',
  'fracture-fixation',
  'piles',
  'circumcision',
  'thr',
  'shoulder-replacement',
  'arthroscopy',
  'acl-reconstruction',
  'spinal-surgery',
  'laminectomy',
  'discectomy',
  'amputation',
  'carpal-tunnel-release',
  'laparotomy',
  'laparoscopy',
  'colectomy',
  'gastrectomy',
  'splenectomy',
  'fundoplication',
  'liver-resection',
  'whipple',
  'bariatric-surgery',
  'mastectomy',
  'lumpectomy',
  'angioplasty',
  'pacemaker',
  'valve-replacement',
  'carotid-endarterectomy',
  'peripheral-bypass',
  'nephrectomy',
  'prostatectomy',
  'pcnl',
  'ureteroscopy',
  'vasectomy',
  'kidney-transplant',
  'av-fistula',
  'turbt',
  'myomectomy',
  'oophorectomy',
  'tubal-ligation',
  'd-and-c',
  'ovarian-cystectomy',
  'adenoidectomy',
  'septoplasty',
  'fess',
  'tympanoplasty',
  'parotidectomy',
  'mastoidectomy',
  'tracheostomy',
  'craniotomy',
  'vp-shunt',
  'lipoma-excision',
  'abscess-drainage',
  'skin-graft',
  'anal-fistula',
  'pilonidal-sinus',
  'hydrocele-repair',
  'varicocele-repair',
  'fissure-surgery',
  'thoracotomy',
  'lobectomy',
  'peg-tube',
] as const;

export type PastSurgicalCatalogProcedure = (typeof PAST_SURGICAL_CATALOG_PROCEDURE_SLUGS)[number];

export interface PastSurgicalProcedureEntry {
  id: string;
  procedure: PastSurgicalCatalogProcedure | 'other';
  procedureOther?: string | null;
  agoValue?: number | null;
  agoUnit?: 'days' | 'weeks' | 'months' | 'years' | null;
  notes?: string | null;
}

/** Structured past surgical history stored in `prescriptions.past_surgical_history_structured` JSONB. */
export interface PastSurgicalHistoryStructured {
  none?: boolean | null;
  procedures?: PastSurgicalProcedureEntry[] | null;
  notes?: string | null;
}

/**
 * Structured social / personal history stored in
 * `prescriptions.social_history_structured` JSONB (Phase 1 keys).
 * Validated app-side; JSONB stays flexible for Phase 2 dimensions.
 */
export interface TobaccoProductRow {
  id: string;
  type: string;
  typeOther?: string | null;
  perDay?: number | null;
  perDayUnit?: string | null;
  perDayUnitOther?: string | null;
  frequency?: number | null;
  frequencyUnit?: 'day' | 'week' | 'fortnight' | 'month' | 'interval' | 'occasional' | null;
  years?: number | null;
  yearsUnit?: 'years' | 'months' | 'days' | null;
  phase?: 'current' | 'past' | null;
  quitYearsAgo?: number | null;
  quitYearsUnit?: 'years' | 'months' | 'days' | null;
  note?: string | null;
}

export interface AlcoholDrinkRow {
  id: string;
  type: string;
  typeOther?: string | null;
  amount?: number | null;
  amountUnit?: string | null;
  amountUnitOther?: string | null;
  frequency?: number | null;
  frequencyUnit?: 'day' | 'week' | 'fortnight' | 'month' | 'interval' | null;
  years?: number | null;
  yearsUnit?: 'years' | 'months' | 'days' | null;
  phase?: 'current' | 'past' | null;
  quitYearsAgo?: number | null;
  quitYearsUnit?: 'years' | 'months' | 'days' | null;
  /** Optional ABV override (0–100 %). */
  abv?: number | null;
  note?: string | null;
}

export interface SocialHistoryStructured {
  smoking?: {
    status?: SocialHistorySmokingStatus | null;
    products: TobaccoProductRow[];
    years?: number | null;
    yearsUnit?: 'years' | 'months' | 'days' | null;
    quitYearsAgo?: number | null;
    quitYearsUnit?: 'years' | 'months' | 'days' | null;
    notes?: string | null;
  } | null;
  smokeless?: {
    status?: SocialHistorySmokingStatus | null;
    products: TobaccoProductRow[];
    years?: number | null;
    yearsUnit?: 'years' | 'months' | 'days' | null;
    quitYearsAgo?: number | null;
    quitYearsUnit?: 'years' | 'months' | 'days' | null;
    notes?: string | null;
  } | null;
  alcohol?: {
    status?: SocialHistorySmokingStatus | null;
    drinks: AlcoholDrinkRow[];
    /** @deprecated Use drink row frequency; stripped on normalize. */
    pattern?: 'occasional' | 'weekend' | 'daily' | 'binge' | null;
    cage?: {
      cutDown: boolean;
      annoyed: boolean;
      guilty: boolean;
      eyeOpener: boolean;
      enabled?: boolean | null;
    } | null;
    auditC?: {
      frequency?: number | null;
      typicalQuantity?: number | null;
      bingeFrequency?: number | null;
      enabled?: boolean | null;
    } | null;
    auditFull?: {
      unableToStop?: number | null;
      failedExpectations?: number | null;
      morningDrink?: number | null;
      guiltRemorse?: number | null;
      blackout?: number | null;
      injury?: number | null;
      othersConcerned?: number | null;
      enabled?: boolean | null;
    } | null;
    maxPerSession?: {
      amount: number;
      amountUnit?: string | null;
      amountUnitOther?: string | null;
    } | null;
    /** @deprecated Migrated to drinks[] on normalize. */
    types?: string[];
    /** @deprecated Migrated to drinks[] on normalize. */
    unitsPerWeek?: number | null;
    quitYearsAgo?: number | null;
    quitYearsUnit?: 'years' | 'months' | 'days' | null;
    notes?: string | null;
  } | null;
  notes?: string | null;
  /** Phase 2 — substances / lifestyle / context / wellbeing (sh-05). */
  substances?: {
    status?: 'never' | 'current' | 'ex' | null;
    items?: Array<{
      id: string;
      type: string;
      typeOther?: string | null;
      route?: 'oral' | 'inhaled' | 'iv' | 'snorted' | 'smoked' | 'other' | null;
      routeOther?: string | null;
      amount?: number | null;
      amountUnit?: string | null;
      amountUnitOther?: string | null;
      /** Legacy coarse enum or count per frequencyUnit. */
      frequency?: 'daily' | 'weekly' | 'occasional' | number | null;
      frequencyUnit?: 'day' | 'week' | 'fortnight' | 'month' | 'interval' | 'occasional' | null;
      years?: number | null;
      yearsUnit?: 'years' | 'months' | 'days' | null;
      phase?: 'current' | 'past' | null;
      note?: string | null;
    }>;
    notes?: string | null;
    /** @deprecated Legacy flat shape. */
    uses?: string[];
    route?: 'oral' | 'inhaled' | 'iv' | null;
  } | null;
  diet?: {
    type?: 'regular' | 'vegetarian' | 'non-vegetarian' | 'eggetarian' | 'vegan' | 'other' | null;
    /** `regular` deprecated — stripped on frontend normalize. */
    typeOther?: string | null;
    notes?: string | null;
    /** @deprecated Nested caffeine — prefer top-level caffeine. */
    caffeineAmount?: number | null;
    caffeineSource?: 'tea' | 'coffee' | 'energy' | 'other' | null;
    caffeineSourceOther?: string | null;
    caffeineFrequency?: number | null;
    caffeineFrequencyUnit?:
      'day' | 'times_per_day' | 'week' | 'fortnight' | 'month' | 'interval' | 'occasional' | null;
    caffeineCupsPerDay?: number | null;
  } | null;
  caffeine?: {
    status?: 'never' | 'current' | 'ex' | null;
    items?: Array<{
      id: string;
      type?: 'tea' | 'coffee' | 'energy' | 'other' | null;
      typeOther?: string | null;
      amount?: number | null;
      amountUnit?: string | null;
      amountUnitOther?: string | null;
      strength?: 'light' | 'regular' | 'strong' | 'custom' | null;
      caffeineMg?: number | null;
      frequency?: number | null;
      frequencyUnit?:
        'day' | 'times_per_day' | 'week' | 'fortnight' | 'month' | 'interval' | 'occasional' | null;
      years?: number | null;
      yearsUnit?: 'years' | 'months' | 'days' | null;
      phase?: 'current' | 'past' | null;
      quitYearsAgo?: number | null;
      quitYearsUnit?: 'years' | 'months' | 'days' | null;
    }> | null;
    notes?: string | null;
    /** @deprecated Legacy flat shape — still accepted for stored rows. */
    amount?: number | null;
    source?: 'tea' | 'coffee' | 'energy' | 'other' | null;
    sourceOther?: string | null;
    frequency?: number | null;
    frequencyUnit?:
      'day' | 'times_per_day' | 'week' | 'fortnight' | 'month' | 'interval' | 'occasional' | null;
    strength?: 'light' | 'regular' | 'strong' | 'custom' | null;
  } | null;
  activity?: {
    level?: 'sedentary' | 'light' | 'moderate' | 'vigorous' | null;
    jobActivity?: 'sedentary' | 'light' | 'moderate' | 'heavy' | null;
    daysPerWeek?: number | null;
    minutesPerSession?: number | null;
    types?: Array<'walking' | 'yoga' | 'gym' | 'sport' | 'household' | 'commute' | 'other'> | null;
    items?: Array<{
      id: string;
      type?: string | null;
      typeOther?: string | null;
      daysPerWeek?: number | null;
      minutesPerSession?: number | null;
    }> | null;
    limitedByHealth?: boolean | null;
    barriers?: string | null;
    notes?: string | null;
  } | null;
  occupation?: {
    text?: string | null;
    exposures: string[];
  } | null;
  living?: {
    situation?: 'alone' | 'with-family' | 'institutional' | null;
    notes?: string | null;
  } | null;
  travel?: {
    recent?: boolean | null;
    place?: string | null;
    vectorRisk?: boolean | null;
    /** @deprecated Migrated to sickContact on read. */
    sickContacts?: boolean | null;
  } | null;
  sickContact?: {
    present?: boolean | null;
    types?: Array<
      | 'flu-covid-cold'
      | 'tb-cough'
      | 'measles-chickenpox'
      | 'gi-contact'
      | 'skin-scabies'
      | 'unknown'
      | 'other'
      | 'fever-dengue-malaria'
      | 'respiratory'
      | 'gi'
      | 'rash-measles'
    > | null;
    context?: Array<
      'household' | 'workplace' | 'travel' | 'travel-companion' | 'healthcare-setting' | 'other'
    > | null;
    notes?: string | null;
  } | null;
  sleep?: {
    hoursPerNight?: number | null;
    quality?: 'good' | 'fair' | 'poor' | null;
    snoring?: boolean | null;
    shiftWork?: boolean | null;
    notes?: string | null;
  } | null;
  stress?: {
    level?: 'low' | 'moderate' | 'high' | null;
    support?: 'good' | 'limited' | 'none' | null;
    sources?: Array<'work' | 'family' | 'health' | 'money' | 'other'> | null;
    notes?: string | null;
  } | null;
  sexual?: {
    enabled: boolean;
    active?: boolean | null;
    partners?: 'single' | 'multiple' | null;
    protection?: 'always' | 'sometimes' | 'never' | null;
    notes?: string | null;
  } | null;
}

export interface Prescription {
  id: string;
  appointment_id: string;
  episode_id: string | null;
  patient_id: string | null;
  doctor_id: string;
  type: PrescriptionType;
  cc: string | null;
  hopi: string | null;
  provisional_diagnosis: string | null;
  /**
   * assessment-tab / migration 160 — free-text clinical-impression note and
   * visit-level trajectory. Both NULLABLE. Clinician-only (ASMT-D5): neither is
   * rendered on the patient PDF/SMS/notification (the `clinical_notes` privacy
   * precedent).
   */
  assessment_note: string | null;
  assessment_acuity: AssessmentAcuity | null;
  /**
   * assessment-tab / migration 161 — structured diagnosis rows. Primary label
   * derives into `provisional_diagnosis` on save (ASMT-D4). Empty array =
   * legacy free-text passthrough.
   */
  diagnoses_json: DiagnosisRow[];
  /**
   * Investigations / tests the doctor has ORDERED (e.g. "CBC, LFT").
   * Renamed from `investigations` in migration 103 (cockpit-v2). Distinct
   * from `test_results`, which carries the doctor's interpretation of
   * returned results.
   */
  investigations_orders: string | null;
  /**
   * Structured investigation orders (migration 167 / inv-lib-05). Empty array =
   * legacy free-text passthrough; `investigations_orders` TEXT is derived from
   * the order labels on save (INV-D8) so output readers stay byte-identical.
   */
  investigations_orders_json: InvestigationOrder[];
  /**
   * Legacy free-text follow-up. STAYS for the cockpit-v2 deprecation
   * window — the new structured form populates it on send as the
   * rendered "<value> <unit>" string. Phase 3 drops it.
   */
  follow_up: string | null;
  patient_education: string | null;
  clinical_notes: string | null;
  sent_to_patient_at: string | null;
  /**
   * rx-lifecycle / migration 226 — lock boundary. Set once by the first of
   * finish / send / print (RXL-Q1). Distinct from `sent_to_patient_at` (digital
   * send only). Null on drafts and historical rows (no backfill).
   */
  attested_at: string | null;
  /**
   * rx-lifecycle / migration 231 — revision identity (rxl-21). Null on
   * drafts and historical rows. Advances on re-issue only (RXL-DL-9).
   */
  version: number | null;
  /** This row replaces that prescription. */
  supersedes_id: string | null;
  /** Inverse pointer; the row that replaced this one. */
  superseded_by_id: string | null;
  /**
   * Required on a revision at write time (RXL-Q8).
   * Presets: treatment_change · item_added · other.
   */
  revision_reason: string | null;
  /**
   * First time this row left the clinic as an issued copy.
   * Distinct from attested_at (finish) and printed_at (any print).
   */
  issued_at: string | null;
  /** Delivery event. Requisition print may set this without attesting. */
  printed_at: string | null;
  created_at: string;
  updated_at: string;

  // --------------------------------------------------------------------------
  // cockpit-v2 / migration 103 / DL-28 — structured SOAP fields.
  // All NULLABLE: doctor mid-call can save a draft with only CC + Dx.
  // --------------------------------------------------------------------------

  // Objective — structured vitals (replaces the free-text vitals tracker).
  vitals_bp_systolic: number | null;
  vitals_bp_diastolic: number | null;
  vitals_hr: number | null;
  vitals_temp_c: number | null;
  vitals_spo2: number | null;
  vitals_wt_kg: number | null;
  vitals_ht_cm: number | null;

  // objective-tab / migration 151 — Vitals 2.0 extended vitals (canonical units).
  vitals_rr: number | null;
  vitals_pain_score: number | null;
  vitals_glucose_mg_dl: number | null;
  vitals_gcs_total: number | null;
  vitals_bp_posture: VitalsBpPosture | null;
  vitals_bp_limb: VitalsBpLimb | null;
  vitals_head_circumference_cm: number | null;
  vitals_muac_cm: number | null;
  vitals_waist_cm: number | null;

  // vitals-section / migration 156 — json-backed extended vitals (additive;
  // does not alter the shipped vitals_* columns or their derived output).
  vitals_json: VitalsJson;

  // Objective — free-text examination findings.
  examination_findings: string | null;

  // objective-tab / migration 150 — structured per-system exam findings.
  // `examination_findings` is derived from this on save (OBJ-D2).
  examination_json: ExamSystemFinding[];

  // Assessment — differential-diagnosis list. NULL = not recorded;
  // the cockpit coerces empty array `[]` → NULL on save.
  differential_diagnosis: string[] | null;

  // Plan — advice, structured follow-up, referral, test_results.
  advice: string | null;
  follow_up_value: number | null;
  follow_up_unit: FollowUpUnit | null;
  referral: string | null;
  test_results: string | null;

  // objective-tab / migration 154 — structured point-of-care / patient-brought
  // test results. `test_results` is derived from this on save (OBJ-D2).
  test_results_json: TestResultRow[];

  // objective-reports / migration 159 — lab/imaging report headers grouping
  // test-result rows into verifiable panels (PHI). Additive; does NOT alter the
  // derived `test_results` TEXT (OBJ-D2 byte-identical).
  lab_reports_json: LabReport[];

  // subjective-tab / migration 116 — structured complaints + owned histories.
  complaints: PrescriptionComplaint[];
  family_history: string | null;
  family_history_structured: FamilyHistoryStructured | null;
  social_history: string | null;
  /** social-history v2 / migration 125 — JSONB source; TEXT is derived on save. */
  social_history_structured: SocialHistoryStructured | null;
  past_surgical_history: string | null;
  /** past surgical history v2 / migration 127 — JSONB source; TEXT is derived on save. */
  past_surgical_history_structured: PastSurgicalHistoryStructured | null;
  /** custom subsections / migration 144 — JSONB source; derived TEXT mirror on save. */
  custom_subsections: CustomSubsection[];
  /** assessment-plan-custom-sections / migration 177 — custom Assessment sections (depth-2). */
  assessment_custom_sections: CustomSubsection[];
  /** assessment-plan-custom-sections / migration 177 — custom Plan sections (depth-2). */
  plan_custom_sections: CustomSubsection[];
  /**
   * prescribe-pad pad-10 / migration 299 — custom Objective sections (depth-2).
   * Rows saved before 299 hold `[]` here and their text inside `examination_findings`.
   */
  objective_custom_sections: CustomSubsection[];
}

/**
 * EHR Sub-batch B1 / T2-D4 enums. Lifted from the migration 090
 * CHECK constraint to keep TS in lockstep with the DB. If you change
 * either side, change both.
 */
export type FrequencyCode =
  | 'OD'
  | 'BID'
  | 'TID'
  | 'QID'
  | 'QHS'
  | 'PRN'
  | 'STAT'
  | 'CUSTOM'
  | 'Q4H'
  | 'Q6H'
  | 'Q8H'
  | 'Q12H'
  | 'Q24H'
  | 'QW';

export type StrengthUnit = 'mg' | 'g' | 'mcg' | 'iu' | 'pct';

export type DurationUnit = 'days' | 'weeks' | 'months' | 'until-finished' | 'continue';

export type RouteCode =
  'oral' | 'IV' | 'IM' | 'SC' | 'topical' | 'inhaled' | 'rectal' | 'nasal' | 'sublingual' | 'other';

/** Per-dose unit (migration 133 — medicine card redesign). */
export type DoseUnit =
  'tab' | 'cap' | 'ml' | 'spoon' | 'drops' | 'puff' | 'sachet' | 'unit' | 'application';

/** Structured food/timing instruction (migration 133). */
export type FoodTiming = 'before_food' | 'after_food' | 'with_food' | 'empty_stomach' | 'bedtime';

export interface PrescriptionMedicine {
  id: string;
  prescription_id: string;
  medicine_name: string;
  dosage: string | null;
  route: string | null;
  frequency: string | null;
  duration: string | null;
  instructions: string | null;
  sort_order: number;
  created_at: string;
  // EHR Sub-batch B1 / T2.9 — structured columns. NULL on legacy rows
  // and on rows where the doctor entered free-text without picking
  // structured values.
  drug_master_id: string | null;
  frequency_code: FrequencyCode | null;
  duration_value: number | null;
  duration_unit: DurationUnit | null;
  route_code: RouteCode | null;
  // Migration 133 — dose details for the medicine card redesign.
  dose_qty: number | null;
  dose_unit: DoseUnit | null;
  form: string | null;
  food_timing: FoodTiming | null;
}

export interface PrescriptionAttachment {
  id: string;
  prescription_id: string;
  file_path: string;
  file_type: string | null;
  caption: string | null;
  uploaded_at: string;
}

export interface PrescriptionWithRelations extends Prescription {
  prescription_medicines?: PrescriptionMedicine[];
  prescription_attachments?: PrescriptionAttachment[];
}

export interface LastSubjectiveForPatient {
  sourcePrescriptionId: string;
  sourceCreatedAt: string;
  complaints: PrescriptionComplaint[];
  familyHistory: string | null;
  familyHistoryStructured: FamilyHistoryStructured | null;
  socialHistory: string | null;
  socialHistoryStructured: SocialHistoryStructured | null;
  pastSurgicalHistory: string | null;
  pastSurgicalHistoryStructured: PastSurgicalHistoryStructured | null;
}

/**
 * lvc-01 — one lightweight last-visit payload for the cockpit strip.
 * Patient-scoped, excludes the current appointment (LVC-DL-2).
 * Plan scalars ship now so Phase 2 does not need a second endpoint.
 */
export interface LastVisitMedicine {
  medicineName: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  instructions: string;
  drugMasterId: string | null;
  frequencyCode: FrequencyCode | null;
  durationValue: number | null;
  durationUnit: DurationUnit | null;
  routeCode: RouteCode | null;
  doseQty: number | null;
  doseUnit: DoseUnit | null;
  form: string | null;
  foodTiming: FoodTiming | null;
}

/** Column vitals on the prior slip (lvc-14). Null when none were recorded. */
export interface LastVisitVitals {
  vitalsBpSystolic?: number;
  vitalsBpDiastolic?: number;
  vitalsHr?: number;
  vitalsRr?: number;
  vitalsTempC?: number;
  vitalsSpo2?: number;
  vitalsWtKg?: number;
  vitalsHtCm?: number;
  vitalsPainScore?: number;
  vitalsGlucoseMgDl?: number;
  vitalsGcsTotal?: number;
  vitalsHeadCircumferenceCm?: number;
  vitalsMuacCm?: number;
  vitalsWaistCm?: number;
}

export interface LastVisitSummary {
  sourcePrescriptionId: string;
  sourceCreatedAt: string;
  complaints: PrescriptionComplaint[];
  diagnoses: DiagnosisRow[];
  provisionalDiagnosis: string | null;
  medicines: LastVisitMedicine[];
  investigationsOrders: string | null;
  advice: string | null;
  followUp: string | null;
  followUpValue: number | null;
  followUpUnit: FollowUpUnit | null;
  vitals: LastVisitVitals | null;
  /** lvc-16 — remaining visit-scoped parchi fields (no new columns). */
  hopi: string | null;
  familyHistory: string | null;
  familyHistoryStructured: FamilyHistoryStructured | null;
  socialHistory: string | null;
  socialHistoryStructured: SocialHistoryStructured | null;
  pastSurgicalHistory: string | null;
  pastSurgicalHistoryStructured: PastSurgicalHistoryStructured | null;
  examinationFindings: string | null;
  examinationJson: ExamSystemFinding[];
  assessmentNote: string | null;
  clinicalNotes: string | null;
  referral: string | null;
  customSubsections: CustomSubsection[];
  assessmentCustomSections: CustomSubsection[];
  planCustomSections: CustomSubsection[];
}

/**
 * Lightweight summary row for the EHR "Previous prescriptions" panel
 * (T1.6). Excludes full body fields (cc/hopi/investigations_orders/
 * follow_up/patient_education/clinical_notes) and per-medicine detail; the panel
 * only renders the headline + medicine count + a link / expand affordance
 * that hits the existing detail endpoint.
 *
 * The shape is locked because B1's "copy from last visit" task (T2.14)
 * is expected to reuse this same surface — see master batch §B1.
 */
export interface PrescriptionRecentSummary {
  id: string;
  appointment_id: string;
  created_at: string;
  provisional_diagnosis: string | null;
  sent_to_patient_at: string | null;
  medicine_count: number;
}

/**
 * Input shape for a single medicine row (camelCase). T2.9 added the
 * structured fields; all are optional + nullable so legacy callers
 * (which only know about the free-text fields) remain valid payloads.
 */
export interface MedicineInput {
  medicineName: string;
  dosage?: string | null;
  route?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instructions?: string | null;
  sortOrder?: number;
  // T2.9 structured fields
  drugMasterId?: string | null;
  frequencyCode?: FrequencyCode | null;
  durationValue?: number | null;
  durationUnit?: DurationUnit | null;
  routeCode?: RouteCode | null;
  // Migration 133 — dose details
  doseQty?: number | null;
  doseUnit?: DoseUnit | null;
  form?: string | null;
  foodTiming?: FoodTiming | null;
}

/**
 * cockpit-v2 / migration 103 / DL-28 — shared structured-SOAP input
 * shape. Used by both create and update inputs to keep the camelCase
 * cockpit form payload in lockstep with the snake_case DB row. All
 * fields nullable / optional: cv2-05's section components can save
 * partial drafts.
 */
/** Subjective-tab structured fields (camelCase API). */
export interface SubjectiveInput {
  complaints?: PrescriptionComplaint[];
  familyHistory?: string | null;
  familyHistoryStructured?: FamilyHistoryStructured | null;
  socialHistory?: string | null;
  socialHistoryStructured?: SocialHistoryStructured | null;
  pastSurgicalHistory?: string | null;
  pastSurgicalHistoryStructured?: PastSurgicalHistoryStructured | null;
  customSubsections?: CustomSubsection[];
  /** Derived plain-text mirror for PDF/SMS (computed on save; not persisted). */
  customSubsectionsText?: string | null;
}

export interface StructuredSoapInput {
  // Objective — vitals
  vitalsBpSystolic?: number | null;
  vitalsBpDiastolic?: number | null;
  vitalsHr?: number | null;
  vitalsTempC?: number | null;
  vitalsSpo2?: number | null;
  vitalsWtKg?: number | null;
  vitalsHtCm?: number | null;

  // objective-tab / migration 151 — Vitals 2.0 extended vitals (canonical units).
  vitalsRr?: number | null;
  vitalsPainScore?: number | null;
  vitalsGlucoseMgDl?: number | null;
  vitalsGcsTotal?: number | null;
  vitalsBpPosture?: VitalsBpPosture | null;
  vitalsBpLimb?: VitalsBpLimb | null;
  vitalsHeadCircumferenceCm?: number | null;
  vitalsMuacCm?: number | null;
  vitalsWaistCm?: number | null;

  // vitals-section / migration 156 — json-backed extended vitals (additive).
  vitalsJson?: VitalsJson;

  // Objective — exam findings
  examinationFindings?: string | null;
  // objective-tab / migration 150 — structured per-system exam findings.
  examinationJson?: ExamSystemFinding[];

  // Assessment — DDx
  differentialDiagnosis?: string[] | null;

  // assessment-tab / migration 160 — clinical-impression note + visit acuity.
  // Both optional/nullable; clinician-only (ASMT-D5).
  assessmentNote?: string | null;
  assessmentAcuity?: AssessmentAcuity | null;

  // assessment-tab / migration 161 — structured diagnoses. Primary label
  // derives into provisionalDiagnosis on save (ASMT-D4).
  diagnosesJson?: DiagnosisRow[];

  // Plan — advice / structured follow-up / referral / test results
  advice?: string | null;
  followUpValue?: number | null;
  followUpUnit?: FollowUpUnit | null;
  referral?: string | null;
  testResults?: string | null;
  // objective-tab / migration 154 — structured test results. `testResults`
  // TEXT is derived from this on save (OBJ-D2).
  testResultsJson?: TestResultRow[];
  // objective-reports / migration 159 — lab/imaging report headers. Does NOT
  // alter derived `testResults` TEXT (OBJ-D2).
  labReportsJson?: LabReport[];

  // assessment-plan-custom-sections / migration 177 — depth-2 custom section trees.
  assessmentCustomSections?: CustomSubsection[];
  planCustomSections?: CustomSubsection[];
  // prescribe-pad pad-10 / migration 299 — custom Objective sections.
  objectiveCustomSections?: CustomSubsection[];
}

/** Input for creating a prescription (camelCase from API) */
export interface CreatePrescriptionInput extends StructuredSoapInput, SubjectiveInput {
  appointmentId: string;
  patientId?: string | null;
  type: PrescriptionType;
  cc?: string | null;
  hopi?: string | null;
  provisionalDiagnosis?: string | null;
  /**
   * Investigations / tests ORDERED by the doctor. Camel-case public-API
   * field name stays as `investigations` for the cockpit-v2 deprecation
   * window even though the DB column is now `investigations_orders`;
   * `TODO(cv2-07)` renames the field to `investigationsOrders` once the
   * cockpit form & all external callers migrate.
   */
  investigations?: string | null;
  /**
   * Structured investigation orders (migration 167 / inv-lib-05). Empty/omitted =
   * passthrough; `investigations` (flat string) is still authoritative for output
   * (INV-D8). Malformed rows are dropped by the tolerant validator.
   */
  investigationsOrdersJson?: InvestigationOrder[];
  /**
   * Follow-up notes (extra on Rx). Interval lives in `followUpValue` +
   * `followUpUnit`; patient-facing output merges both at read time.
   * Legacy rows may still hold a full free-text / output echo — hydrate
   * strips echoes when structured fields are present.
   */
  followUp?: string | null;
  patientEducation?: string | null;
  clinicalNotes?: string | null;
  medicines?: MedicineInput[];
}

/** Input for updating a prescription (partial) */
export interface UpdatePrescriptionInput extends StructuredSoapInput, SubjectiveInput {
  cc?: string | null;
  hopi?: string | null;
  provisionalDiagnosis?: string | null;
  /** See `CreatePrescriptionInput.investigations` — same deprecation note. */
  investigations?: string | null;
  /** See `CreatePrescriptionInput.investigationsOrdersJson` (migration 167 / inv-lib-05). */
  investigationsOrdersJson?: InvestigationOrder[];
  /** See `CreatePrescriptionInput.followUp` — same deprecation note. */
  followUp?: string | null;
  patientEducation?: string | null;
  clinicalNotes?: string | null;
  medicines?: MedicineInput[];
}
