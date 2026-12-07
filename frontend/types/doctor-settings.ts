/**
 * Doctor settings types aligned with backend API.
 * @see backend/src/types/doctor-settings.ts, e-task-2, e-task-opd-01
 */

import type { ServiceCatalogV1 } from "@/lib/service-catalog-schema";
import type {
  StaticSubjectiveSectionId,
  SubjectiveSectionId,
} from "@/lib/cockpit/subjective-section-order";
import type { ObjectiveSectionId } from "@/lib/cockpit/objective-section-order";
import type { PlanSectionId } from "@/lib/cockpit/plan-section-order";
import type { AssessmentSectionId } from "@/lib/cockpit/assessment-section-order";
import type { CustomSubsection } from "@/types/prescription";
import type { CustomVitalDef } from "@/lib/cockpit/vitals-custom";
import type { DoctorInvestigationCustomOrder } from "@/lib/cockpit/investigations-custom-orders";

/** OPD scheduling: fixed slots vs token queue (migration 028). */
export type OpdMode = "slot" | "queue";

/** prescribe-pad: the two ways to write a visit. Server default `soap`. */
export type VisitWritingMode = "soap" | "prescribe";

/**
 * prescribe-pad: a tab-qualified section name, `${tab}:${sectionId}`, e.g.
 * `objective:vitals` or `subjective:custom_block:<uuid>`. Same form as the
 * placement key (`placementKey` in `components/cockpit/rx/placement`).
 */
export type PrescribeSectionName =
  `${"subjective" | "objective" | "assessment" | "plan"}:${string}`;

/** DL-9: day-of-week keys for mode_schedule.weekly_overrides (doctor TZ). */
export type ModeScheduleWeekday =
  | "mon"
  | "tue"
  | "wed"
  | "thu"
  | "fri"
  | "sat"
  | "sun";

export interface ModeScheduleWeeklyOverrides {
  mon?: OpdMode;
  tue?: OpdMode;
  wed?: OpdMode;
  thu?: OpdMode;
  fri?: OpdMode;
  sat?: OpdMode;
  sun?: OpdMode;
}

export interface ModeScheduleDateRangeOverride {
  from: string;
  to: string;
  mode: OpdMode;
}

export interface ModeScheduleDateOverride {
  date: string;
  mode: OpdMode;
}

/** doctor_settings.opd_policies.mode_schedule (DL-9). */
export interface ModeSchedule {
  default_mode?: OpdMode;
  weekly_overrides?: ModeScheduleWeeklyOverrides;
  date_range_overrides?: ModeScheduleDateRangeOverride[];
  date_overrides?: ModeScheduleDateOverride[];
}

/** Known keys inside doctor_settings.opd_policies JSONB. */
export interface OpdPoliciesShape {
  slot_grace_join_minutes?: number;
  slot_join_grace_minutes?: number;
  mode_schedule?: ModeSchedule;
  [key: string]: unknown;
}

export type OpdSessionDayModeSource =
  | "fact"
  | "policy"
  | "doctor_settings"
  | "default";

/**
 * pf-09 (migration 098) — what happens after the doctor taps "Done with patient":
 *   - `'countdown'` (default): pf-11 shows a 5-second confirm overlay before routing.
 *   - `'instant'`            : skip the overlay; route immediately.
 *   - `'manual'`             : stay on the current screen until the doctor moves.
 *
 * Mirror the DB CHECK constraint in `backend/migrations/098_doctor_patient_flow_advance.sql`
 * and the backend twin in `backend/src/types/doctor-settings.ts`.
 */
export const PATIENT_FLOW_ADVANCE_VALUES = [
  "countdown",
  "instant",
  "manual",
] as const;
export type PatientFlowAdvance = (typeof PATIENT_FLOW_ADVANCE_VALUES)[number];

/** pf-09 — auto-no-show timer bounds (minutes). */
export const AUTO_NO_SHOW_AFTER_MIN_MIN = 5;
export const AUTO_NO_SHOW_AFTER_MIN_MAX = 240;

/**
 * Plan 03 · Task 08 — how the doctor charges for consultations.
 *   - `single_fee`    : one flat fee (legacy `appointment_fee_minor`).
 *   - `multi_service` : explicit service catalog in `service_offerings_json`.
 *   - `null`          : undecided (fresh onboarding); Task 12 renders the mode selector.
 *
 * Keep literals in sync with the backend mirror in `backend/src/types/doctor-settings.ts`.
 */
export const CATALOG_MODES = ["single_fee", "multi_service"] as const;
export type CatalogMode = (typeof CATALOG_MODES)[number];

/** SFU-14: one user-named snapshot (same `catalog` shape as live `service_offerings_json`). */
export interface UserSavedServiceTemplateV1 {
  id: string;
  name: string;
  specialty_tag?: string | null;
  updated_at: string;
  catalog: ServiceCatalogV1;
}

export interface ServiceCatalogTemplatesJsonV1 {
  templates: UserSavedServiceTemplateV1[];
}

/** Max templates per doctor (backend `MAX_USER_SAVED_TEMPLATES`). */
export const MAX_USER_SAVED_SERVICE_TEMPLATES = 20;

export interface DoctorSettings {
  doctor_id: string;
  /**
   * @deprecated Plan 03 · Task 11 — use `service_offerings_json` (per-modality
   * pricing) instead. Planned removal: **Phase 3** (see
   * `docs/Work/Architecture/legacy-appointment-fee-minor-deprecation.md`).
   *
   * The API envelope still returns this field during Phase 2 coexistence so
   * legacy admin-console code paths continue to read it; new UI surfaces MUST
   * render from the catalog, not from this field.
   */
  appointment_fee_minor: number | null;
  appointment_fee_currency: string | null;
  country: string | null;
  practice_name: string | null;
  /** Public booking path segment. Null until settings fills it. */
  public_slug?: string | null;
  timezone: string;
  slot_interval_minutes: number;
  max_advance_booking_days: number;
  min_advance_hours: number;
  business_hours_summary: string | null;
  cancellation_policy_hours: number | null;
  max_appointments_per_day: number | null;
  booking_buffer_minutes: number | null;
  welcome_message: string | null;
  specialty: string | null;
  social_enquiries?: "yes" | "not_yet";
  address_summary: string | null;
  /** NULL shares a saved address on Instagram. false keeps it on the letterhead only. */
  share_address_on_instagram?: boolean | null;
  consultation_types: string | null;
  /** SFU-01/06: structured teleconsult pricing; null/omitted = legacy flat fee only. */
  service_offerings_json?: ServiceCatalogV1 | null;
  /** SFU-14: user-named catalog templates; omitted or empty until saved. */
  service_catalog_templates_json?: ServiceCatalogTemplatesJsonV1 | null;
  default_notes: string | null;
  /** OPD mode (migration 028). Absent pre-migration — UI defaults to `slot`. */
  opd_mode?: OpdMode;
  /** Optional policy JSON (grace minutes, caps); keys in DB_SCHEMA. */
  opd_policies?: Record<string, unknown> | null;
  /** RBH-09: Pause automated Instagram DM + comment outreach. */
  instagram_receptionist_paused?: boolean;
  /** Optional custom DM text when paused (nullable). */
  instagram_receptionist_pause_message?: string | null;
  /**
   * Plan 03 · Task 08: catalog-charging mode. `null` = undecided (Task 12
   * prompts the mode selector). Absent on legacy API responses pre-migration.
   */
  catalog_mode?: CatalogMode | null;
  /**
   * pf-09 (migration 098): post-wrap-up routing preference. Default `'countdown'`
   * for every existing doctor (DB-side DEFAULT). Read by pf-11's countdown hook.
   */
  patient_flow_advance?: PatientFlowAdvance;
  /**
   * pf-09 (migration 098): opt-in auto-no-show timer (minutes). NULL = off
   * (default). Range [{@link AUTO_NO_SHOW_AFTER_MIN_MIN}, {@link AUTO_NO_SHOW_AFTER_MIN_MAX}].
   */
  auto_no_show_after_min?: number | null;
  /**
   * R-MOD (migration 106): global cockpit template pin. `null` = auto-select
   * per modality + state via `mapStateToTemplate`.
   */
  cockpit_template_override?:
    | "telemed-video"
    | "telemed-voice"
    | "telemed-text"
    | "review"
    | null;
  /** subj-21: per-doctor default custom subjective subsections template. */
  subjective_custom_subsections?: CustomSubsection[];
  /** subj-24: per-doctor default Subjective-tab section order. Empty = canonical default. */
  subjective_section_order?: SubjectiveSectionId[];
  /**
   * subj-28: per-doctor default Subjective-tab section collapse map
   * `{ [sectionId]: isOpen }` (true = open). Empty/absent = canonical default.
   * Stores overrides only; the merge against the live registry is the client's job.
   */
  subjective_section_collapsed?: Record<string, boolean>;
  /**
   * subj-32 / subj-37: per-doctor hidden Subjective-tab sections — a delta set of
   * section-id strings (static or custom_block) the doctor has hidden.
   * Empty/absent = nothing hidden. The filter against the live render plan is
   * the client's job (subj-33).
   */
  subjective_section_hidden?: SubjectiveSectionId[];
  /** obj-10: per-doctor default Objective-tab section order. Empty = canonical default. */
  objective_section_order?: ObjectiveSectionId[];
  /**
   * obj-10: per-doctor default Objective-tab section collapse map
   * `{ [sectionId]: isOpen }` (true = open). Empty/absent = canonical default.
   * Stores overrides only; the merge against the live registry is the client's job.
   */
  objective_section_collapsed?: Record<string, boolean>;
  /**
   * obj-10: per-doctor hidden Objective-tab sections — a delta set of section-id
   * strings (static or custom_block) the doctor has hidden. Empty/absent =
   * nothing hidden. The filter against the live render plan is the client's job (obj-12).
   */
  objective_section_hidden?: ObjectiveSectionId[];
  /** obj-10: per-doctor default custom Objective-tab sections template (obj-13 consumes). */
  objective_custom_sections?: CustomSubsection[];
  /** plan chrome: per-doctor default Plan-tab section order. Empty = canonical default. */
  plan_section_order?: PlanSectionId[];
  /**
   * plan chrome: per-doctor default Plan-tab section collapse map
   * `{ [sectionId]: isOpen }` (true = open). Empty/absent = canonical default.
   */
  plan_section_collapsed?: Record<string, boolean>;
  /**
   * plan chrome: per-doctor hidden Plan-tab sections — a delta set of section-id
   * strings. Empty/absent = nothing hidden.
   */
  plan_section_hidden?: PlanSectionId[];
  /** assessment chrome: per-doctor default Assessment-tab section order. Empty = canonical default. */
  assessment_section_order?: AssessmentSectionId[];
  /**
   * assessment chrome: per-doctor default Assessment-tab section collapse map
   * `{ [sectionId]: isOpen }` (true = open). Empty/absent = canonical default.
   */
  assessment_section_collapsed?: Record<string, boolean>;
  /**
   * assessment chrome: per-doctor hidden Assessment-tab sections — a delta set of
   * section-id strings. Empty/absent = nothing hidden.
   */
  assessment_section_hidden?: AssessmentSectionId[];
  /**
   * prescribe-pad (migration 297): how the doctor writes visits. `soap` = the
   * four SOAP tabs; `prescribe` = the single Prescribe page. Absent = `soap`.
   */
  visit_writing_mode?: VisitWritingMode;
  /**
   * prescribe-pad: Prescribe page section order, as tab-qualified names
   * (`plan:medications`). Empty/absent = canonical default. Independent of
   * the SOAP tab orders.
   */
  prescribe_section_order?: PrescribeSectionName[];
  /** prescribe-pad: Prescribe page hidden sections (tab-qualified names). */
  prescribe_section_hidden?: PrescribeSectionName[];
  /**
   * assessment-plan-custom-sections: per-doctor default custom Assessment
   * sections. Seeds fresh visits; empty/absent = none.
   */
  assessment_custom_sections?: CustomSubsection[];
  /**
   * assessment-plan-custom-sections: per-doctor default custom Plan sections.
   * Seeds fresh visits; empty/absent = none.
   */
  plan_custom_sections?: CustomSubsection[];
  /**
   * vit-02 / migration 156: per-doctor hidden vitals — a delta set of registry
   * vital-key strings. Empty/absent = nothing hidden (classic-core default).
   * View-only; never reaches the payload. Transport lands in vit-07; vit-03
   * declares the type only.
   */
  vitals_hidden?: string[];
  /**
   * vit-14 / migration 157: per-doctor custom-vital DEFINITIONS — seeds fresh
   * visits; empty/absent = none. Config (labels/units/group), not PHI.
   */
  vitals_custom?: CustomVitalDef[];
  /**
   * plan-investigations-library / migration 169: per-doctor custom investigation
   * order vocabulary for the Plan combobox. Empty/absent = none. Config only,
   * not PHI. Distinct from rx-template investigations_orders.
   */
  investigations_custom_orders?: DoctorInvestigationCustomOrder[];
  /** clinic-branding-v1 */
  qualifications?: string | null;
  letterhead_preset?: "classic" | "centred" | "preprinted" | "banner";
  letterhead_accent_color?: string | null;
  letterhead_chrome_color?: string | null;
  letterhead_patient_color?: string | null;
  letterhead_background_preset?: "none" | "paper" | "cross" | "upload";
  letterhead_background_opacity?: number;
  letterhead_header_fit?: "fit" | "fill" | "stretch";
  letterhead_footer_fit?: "fit" | "fill" | "stretch";
  letterhead_background_fit?: "fit" | "fill" | "stretch";
  letterhead_header_text_size?: "small" | "medium" | "large";
  letterhead_patient_text_size?: "small" | "medium" | "large";
  letterhead_body_text_size?: "small" | "medium" | "large";
  background_path?: string | null;
  background_version?: number;
  background_preview_url?: string | null;
  page_size?: "a4" | "a5";
  preprint_margin_top_mm?: number;
  preprint_margin_bottom_mm?: number;
  logo_path?: string | null;
  logo_version?: number;
  logo_preview_url?: string | null;
  header_path?: string | null;
  header_version?: number;
  header_preview_url?: string | null;
  footer_path?: string | null;
  footer_version?: number;
  footer_preview_url?: string | null;
  header_height_mm?: number;
  footer_height_mm?: number;
  page_margin_top_mm?: number;
  page_margin_right_mm?: number;
  page_margin_bottom_mm?: number;
  page_margin_left_mm?: number;
  logo_size?: "small" | "medium" | "large";
  patient_identity_preset?: "open_letter" | "compact" | "grid";
  show_patient_phone?: boolean;
  show_patient_guardian?: boolean;
  show_patient_mrn?: boolean;
  show_patient_address?: boolean;
  letterhead_footer_line?: string | null;
  hide_halo_credit?: boolean;
  created_at: string;
  updated_at: string;
}

/** Partial update payload for PATCH */
export type PatchDoctorSettingsPayload = Partial<{
  practice_name: string | null;
  public_slug?: string;
  timezone: string;
  slot_interval_minutes: number;
  max_advance_booking_days: number;
  min_advance_hours: number;
  business_hours_summary: string | null;
  cancellation_policy_hours: number | null;
  max_appointments_per_day: number | null;
  booking_buffer_minutes: number | null;
  welcome_message: string | null;
  specialty: string | null;
  social_enquiries: "yes" | "not_yet";
  address_summary: string | null;
  share_address_on_instagram?: boolean | null;
  consultation_types: string | null;
  qualifications?: string | null;
  letterhead_preset?: "classic" | "centred" | "preprinted" | "banner";
  letterhead_accent_color?: string | null;
  letterhead_chrome_color?: string | null;
  letterhead_patient_color?: string | null;
  letterhead_background_preset?: "none" | "paper" | "cross" | "upload";
  letterhead_background_opacity?: number;
  letterhead_header_fit?: "fit" | "fill" | "stretch";
  letterhead_footer_fit?: "fit" | "fill" | "stretch";
  letterhead_background_fit?: "fit" | "fill" | "stretch";
  letterhead_header_text_size?: "small" | "medium" | "large";
  letterhead_patient_text_size?: "small" | "medium" | "large";
  letterhead_body_text_size?: "small" | "medium" | "large";
  page_size?: "a4" | "a5";
  preprint_margin_top_mm?: number;
  preprint_margin_bottom_mm?: number;
  header_height_mm?: number;
  footer_height_mm?: number;
  page_margin_top_mm?: number;
  page_margin_right_mm?: number;
  page_margin_bottom_mm?: number;
  page_margin_left_mm?: number;
  logo_size?: "small" | "medium" | "large";
  patient_identity_preset?: "open_letter" | "compact" | "grid";
  show_patient_phone?: boolean;
  show_patient_guardian?: boolean;
  show_patient_mrn?: boolean;
  show_patient_address?: boolean;
  letterhead_footer_line?: string | null;
  hide_halo_credit?: boolean;
  service_offerings_json?: ServiceCatalogV1 | null;
  service_catalog_templates_json?: ServiceCatalogTemplatesJsonV1 | null;
  default_notes: string | null;
  /**
   * Appointment fee in smallest unit (paise INR, cents USD). e.g. 50000 = ₹500.
   * @deprecated Plan 03 · Task 11 — PATCH the catalog (`service_offerings_json`)
   * instead for multi-service doctors; for single-fee doctors, Task 09's sync
   * re-builds the catalog from this field automatically. Planned removal:
   * **Phase 3** (see
   * `docs/Work/Architecture/legacy-appointment-fee-minor-deprecation.md`).
   */
  appointment_fee_minor: number | null;
  /** Currency code e.g. INR, USD */
  appointment_fee_currency: string | null;
  opd_mode?: OpdMode;
  opd_policies?: Record<string, unknown> | null;
  instagram_receptionist_paused?: boolean;
  instagram_receptionist_pause_message?: string | null;
  /** Plan 03 · Task 08: set mode; `null` clears (only for undecided rows). */
  catalog_mode?: CatalogMode | null;
  /** pf-09: post-wrap-up routing preference. */
  patient_flow_advance?: PatientFlowAdvance;
  /** pf-09: opt-in auto-no-show timer (minutes). `null` clears = off. */
  auto_no_show_after_min?: number | null;
  /** R-MOD: global cockpit template pin. `null` clears = auto-select. */
  cockpit_template_override?:
    | "telemed-video"
    | "telemed-voice"
    | "telemed-text"
    | "review"
    | null;
  /** subj-21: replace per-doctor default custom subjective subsections template. */
  subjective_custom_subsections?: CustomSubsection[];
  /** subj-24: replace per-doctor default Subjective-tab section order. */
  subjective_section_order?: SubjectiveSectionId[];
  /** subj-28: replace per-doctor default Subjective-tab section collapse map. */
  subjective_section_collapsed?: Record<string, boolean>;
  /** subj-32 / subj-37: replace per-doctor hidden Subjective-tab section set. */
  subjective_section_hidden?: SubjectiveSectionId[];
  /** obj-10: replace per-doctor default Objective-tab section order. */
  objective_section_order?: ObjectiveSectionId[];
  /** obj-10: replace per-doctor default Objective-tab section collapse map. */
  objective_section_collapsed?: Record<string, boolean>;
  /** obj-10: replace per-doctor hidden Objective-tab section set. */
  objective_section_hidden?: ObjectiveSectionId[];
  /** obj-10: replace per-doctor default custom Objective-tab sections template. */
  objective_custom_sections?: CustomSubsection[];
  /** plan chrome: replace per-doctor default Plan-tab section order. */
  plan_section_order?: PlanSectionId[];
  /** plan chrome: replace per-doctor default Plan-tab section collapse map. */
  plan_section_collapsed?: Record<string, boolean>;
  /** plan chrome: replace per-doctor hidden Plan-tab section set. */
  plan_section_hidden?: PlanSectionId[];
  /** assessment chrome: replace per-doctor default Assessment-tab section order. */
  assessment_section_order?: AssessmentSectionId[];
  /** assessment chrome: replace per-doctor default Assessment-tab section collapse map. */
  assessment_section_collapsed?: Record<string, boolean>;
  /** assessment chrome: replace per-doctor hidden Assessment-tab section set. */
  assessment_section_hidden?: AssessmentSectionId[];
  /** prescribe-pad: switch between the Prescribe page and the SOAP tabs. */
  visit_writing_mode?: VisitWritingMode;
  /** prescribe-pad: replace the Prescribe page section order. */
  prescribe_section_order?: PrescribeSectionName[];
  /** prescribe-pad: replace the Prescribe page hidden sections. */
  prescribe_section_hidden?: PrescribeSectionName[];
  /** assessment-plan-custom-sections: replace per-doctor default custom Assessment sections. */
  assessment_custom_sections?: CustomSubsection[];
  /** assessment-plan-custom-sections: replace per-doctor default custom Plan sections. */
  plan_custom_sections?: CustomSubsection[];
  /** vit-07: replace per-doctor hidden vitals set (registry vital-key strings). */
  vitals_hidden?: string[];
  /** vit-14: replace per-doctor custom-vital definitions. */
  vitals_custom?: CustomVitalDef[];
  /** plan-investigations-library: replace per-doctor custom investigation orders. */
  investigations_custom_orders?: DoctorInvestigationCustomOrder[];
}>;
