/**
 * Doctor Settings Type Definitions (e-task-4.1)
 *
 * Per-doctor appointment fee and currency (and optional country).
 * When a value is null, the app uses env fallback.
 *
 * Payout columns (migration 025): payout_schedule, payout_minor, razorpay_linked_account_id.
 * RBH-09 (migration 033): instagram_receptionist_paused, instagram_receptionist_pause_message.
 * SFU-01 (migration 035): service_offerings_json — validated via service-catalog-schema (version 1).
 * CC-08 / CC-09 (migration): cockpit_layout_presets JSONB — user-saved cockpit layout presets.
 */

import type { CustomSubsection } from './prescription';
import type { VisitWritingMode } from './prescribe-section-order';
import type { LetterheadPageSize, LetterheadPreset } from './letterhead';
import type {
  ServiceCatalogTemplatesJsonV1,
  ServiceCatalogV1,
} from '../utils/service-catalog-schema';

/**
 * vit-14: clinical groups a custom vital can be filed under. Mirrors the
 * frontend vitals registry `VitalGroup` (vitals-schema.ts) so a custom vital
 * lists inside an existing group in the manage-vitals menu + grid.
 */
export const CUSTOM_VITAL_GROUPS = [
  'core',
  'respiratory',
  'metabolic',
  'neuro',
  'paediatric',
  'obstetric',
] as const;
export type CustomVitalGroup = (typeof CUSTOM_VITAL_GROUPS)[number];

/** vit-14: value kinds a custom vital can capture. */
export const CUSTOM_VITAL_KINDS = ['numeric', 'text'] as const;
export type CustomVitalKind = (typeof CUSTOM_VITAL_KINDS)[number];

/**
 * vit-14: a per-doctor custom-vital DEFINITION (not a value). Doctor-authored
 * config persisted in `doctor_settings.vitals_custom`; values are stored
 * per-visit in `prescriptions.vitals_json`. Not PHI.
 */
export interface CustomVitalDef {
  /** Stable slug id (e.g. `custom_<uuid>`); namespaces the value in vitals_json. */
  id: string;
  /** Doctor-facing label, e.g. "Abdominal girth". */
  label: string;
  /** Optional display unit, e.g. "cm"; omitted/null for text vitals. */
  unit?: string | null;
  /** Whether the value is a number (with optional unit) or free text. */
  kind: CustomVitalKind;
  /** Clinical group the vital files under in the grid + menu. */
  group: CustomVitalGroup;
}

/** vit-14: caps for the custom-vital definition list + field lengths. */
export const CUSTOM_VITALS_MAX = 30;
export const CUSTOM_VITAL_LABEL_MAX = 60;
export const CUSTOM_VITAL_UNIT_MAX = 16;
export const CUSTOM_VITAL_ID_MAX = 80;

/**
 * plan-investigations-library: a single doctor-saved custom investigation order
 * (named basket vocabulary for the Plan combobox). Config only — not PHI.
 * Distinct from `doctor_rx_templates` scope `investigations_orders` (full-list
 * presets).
 */
export interface DoctorInvestigationCustomOrderMember {
  id: string;
  label: string;
  kind: 'panel' | 'analyte' | 'imaging' | 'custom';
}

export interface DoctorInvestigationCustomOrder {
  /** Stable id, typically `custom:<normalized label>`. */
  id: string;
  label: string;
  members?: DoctorInvestigationCustomOrderMember[];
  /** How many times this order was committed in Plan. */
  useCount: number;
  /** Explicit save or auto-promote after repeat use. */
  pinned: boolean;
  /** ISO timestamp of last bump/save. */
  updatedAt: string;
}

/** Caps + field lengths — kept in lockstep with Zod + frontend helpers. */
export const INVESTIGATIONS_CUSTOM_ORDERS_MAX = 40;
export const INVESTIGATIONS_CUSTOM_ORDER_ID_MAX = 120;
export const INVESTIGATIONS_CUSTOM_ORDER_LABEL_MAX = 80;
export const INVESTIGATIONS_CUSTOM_ORDER_MEMBERS_MAX = 40;
export const INVESTIGATIONS_CUSTOM_ORDER_MEMBER_ID_MAX = 120;
export const INVESTIGATIONS_CUSTOM_ORDER_MEMBER_LABEL_MAX = 80;
/** Auto-promote into the combobox once useCount reaches this threshold. */
export const INVESTIGATIONS_CUSTOM_ORDER_AUTO_PROMOTE_USES = 2;

/** CC-08 / 099: legacy flat three-column cockpit layout snapshot. */
export type LegacyPresetLayout = {
  slots: ['chart' | 'body' | 'rx', 'chart' | 'body' | 'rx', 'chart' | 'body' | 'rx'];
  widths: [number, number, number];
  /**
   * Per-column collapsed flags. `body` is optional for back-compat
   * with payloads written before the body column became side-
   * collapsible (May 2026 cockpit polish) — backend validators
   * coerce a missing `body` to `false` rather than rejecting the
   * preset.
   */
  collapsed: { chart: boolean; rx: boolean; body?: boolean };
};

/** R-LAYOUT-UX (112 / clpm-01): recursive split tree for the new cockpit shell. */
export type LayoutNode =
  | { kind: 'pane'; paneId: string; collapsed?: boolean }
  | {
      kind: 'split';
      direction: 'horizontal' | 'vertical';
      children: LayoutNode[];
      sizes: number[];
    };

/**
 * CC-08 / CC-09: a single user-saved cockpit layout preset.
 * Stored inside the `cockpit_layout_presets` JSONB array on `doctor_settings`.
 * Built-in presets (Triage / Consult / Document) live in the frontend bundle
 * and are NOT persisted here.
 */
export interface CockpitLayoutPreset {
  /** Stable client-generated id (e.g. `crypto.randomUUID()`). */
  id: string;
  /** User-supplied display name (1–60 chars after trim). */
  name: string;
  /** ISO timestamp the preset was created — used for soft-cap eviction (oldest first). */
  created_at: string;
  /** DL-11 (112): built-in template id for "Reset to template default". */
  sourceTemplateId?: string;
  /** Legacy flat layout (099). At least one of layout / layout_tree required. */
  layout?: LegacyPresetLayout;
  /** Recursive tree layout (112). At least one of layout / layout_tree required. */
  layout_tree?: LayoutNode;
  /**
   * Cockpit v3 native tree (cv3l-05) — full fidelity: tabs, hidden panes, splits.
   * Mutually exclusive with legacy shapes for new saves; at least one layout field required.
   */
  pane_tree_v3?: Record<string, unknown>;
}

/** When doctor receives payouts. NULL = default weekly in payout service. */
export type PayoutSchedule = 'per_appointment' | 'daily' | 'weekly' | 'monthly';

/** OPD scheduling mode (migration 028, e-task-opd-01). */
export type OpdMode = 'slot' | 'queue';

/** DL-9: day-of-week keys for mode_schedule.weekly_overrides (doctor TZ). */
export type ModeScheduleWeekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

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
  /** YYYY-MM-DD, inclusive */
  from: string;
  /** YYYY-MM-DD, inclusive — required per DL-9 (no open-ended ranges) */
  to: string;
  mode: OpdMode;
}

export interface ModeScheduleDateOverride {
  /** YYYY-MM-DD */
  date: string;
  mode: OpdMode;
}

/** doctor_settings.opd_policies.mode_schedule (DL-9). */
export interface ModeSchedule {
  /** Ultimate fallback for unmatched dates */
  default_mode?: OpdMode;
  /** Day-of-week defaults (in doctor's TZ) */
  weekly_overrides?: ModeScheduleWeeklyOverrides;
  /** Inclusive date-range rules; LATER entry wins on overlap */
  date_range_overrides?: ModeScheduleDateRangeOverride[];
  /** Single-date rules; LATER entry wins on overlap */
  date_overrides?: ModeScheduleDateOverride[];
}

/** Known keys inside doctor_settings.opd_policies JSONB. */
export interface OpdPoliciesShape {
  slot_join_grace_minutes?: number;
  reschedule_payment_policy?: 'forfeit' | 'transfer_entitlement';
  queue_reinsert_default?: 'end_of_queue' | 'after_current';
  mode_schedule?: ModeSchedule;
  [key: string]: unknown;
}

/**
 * pf-09 (migration 098) — what happens after the doctor taps "Done with patient":
 *   - `'countdown'` (default): pf-11 shows a 5-second confirm overlay before routing.
 *   - `'instant'`            : skip the overlay; route immediately.
 *   - `'manual'`             : stay on the current screen until the doctor moves.
 *
 * Mirror the DB CHECK constraint in `098_doctor_patient_flow_advance.sql` and the
 * frontend twin in `frontend/types/doctor-settings.ts`.
 */
export const PATIENT_FLOW_ADVANCE_VALUES = ['countdown', 'instant', 'manual'] as const;
export type PatientFlowAdvance = (typeof PATIENT_FLOW_ADVANCE_VALUES)[number];

/** pf-09 — auto-no-show timer bounds (minutes). NULL outside the column = off. */
export const AUTO_NO_SHOW_AFTER_MIN_MIN = 5;
export const AUTO_NO_SHOW_AFTER_MIN_MAX = 240;

/**
 * Plan 03 · Task 08 — how the doctor charges for consultations.
 *   - `single_fee`   : one flat fee (legacy `appointment_fee_minor`); Task 09 materializes a single-entry catalog internally.
 *   - `multi_service`: explicit service catalog in `service_offerings_json`.
 *   - `null`         : undecided (fresh onboarding); Task 12 prompts the mode selector.
 *
 * The CHECK constraint in `048_catalog_mode.sql` enforces the same set of allowed values
 * at the database layer. Keep `CATALOG_MODES` in sync with the frontend mirror in
 * `frontend/types/doctor-settings.ts`.
 */
export const CATALOG_MODES = ['single_fee', 'multi_service'] as const;
export type CatalogMode = (typeof CATALOG_MODES)[number];

/**
 * R-MOD-full (migration 106): doctor's global cockpit template pin.
 * `null` = auto-select per modality + state. Vocab mirrors the DB CHECK
 * constraint and the frontend `CockpitTemplate` type in
 * `frontend/lib/patient-profile/state.ts`.
 */
export const COCKPIT_TEMPLATE_OVERRIDE_VALUES = [
  'telemed-video',
  'telemed-voice',
  'telemed-text',
  'review',
] as const;
export type CockpitTemplateOverride = (typeof COCKPIT_TEMPLATE_OVERRIDE_VALUES)[number];

/** clinic-path P2 (migration 232). Keep in sync with the CHECK constraint. */
export const SOCIAL_ENQUIRIES_VALUES = ['yes', 'not_yet'] as const;
export type SocialEnquiries = (typeof SOCIAL_ENQUIRIES_VALUES)[number];

export interface DoctorSettingsRow {
  doctor_id: string;
  /**
   * @deprecated Plan 03 · Task 11 — use `service_offerings_json` (per-modality
   * pricing) instead. Planned removal: **Phase 3** (see
   * `docs/Work/Architecture/legacy-appointment-fee-minor-deprecation.md`).
   *
   * NOT dead yet: remains the **seed** for `catalog_mode === 'single_fee'`
   * doctors' auto-materialized single-entry catalog (Task 09). Phase 2 migrations
   * must replace *reader* sites (render / comparison / quote / gate); the seed
   * site in `single-fee-catalog.ts` stays until Phase 3 cutover.
   */
  appointment_fee_minor: number | null;
  appointment_fee_currency: string | null;
  country: string | null;
  practice_name: string | null;
  /** migration 241. Public booking path segment. Null until the settings read fills it. */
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
  /**
   * clinic-path P2 (migration 232): whether patients message this doctor on
   * Instagram or Facebook. `yes` keeps Instagram required for go-live.
   */
  social_enquiries: SocialEnquiries;
  address_summary: string | null;
  /**
   * migration 240. NULL shares address_summary on Instagram when it is set.
   * false keeps the letterhead and withholds the street from Instagram.
   */
  share_address_on_instagram?: boolean | null;
  consultation_types: string | null;
  /**
   * SFU-01: Structured service × modality pricing + optional follow-up policy.
   * DB may contain legacy invalid shapes — use `getActiveServiceCatalog` / `safeParseServiceCatalogV1FromDb` when reading.
   */
  service_offerings_json: ServiceCatalogV1 | null;
  /**
   * SFU-14: User-named catalogs. Omitted on legacy-shaped rows; API GET/PATCH responses include
   * normalized `{ templates: [] }` after `normalizeDoctorSettingsApiRow`.
   */
  service_catalog_templates_json?: ServiceCatalogTemplatesJsonV1;
  /**
   * Plan 03 · Task 08: how this doctor charges for consultations. `null` means undecided
   * (fresh onboarding row post-migration). See {@link CatalogMode}.
   */
  catalog_mode: CatalogMode | null;
  default_notes: string | null;
  /** When doctor receives payouts. Migration 025. */
  payout_schedule: PayoutSchedule | null;
  /** Min amount (paise) before payout; NULL = pay any. Migration 025. */
  payout_minor: number | null;
  /** Razorpay Route Linked Account ID for India. Migration 025. */
  razorpay_linked_account_id: string | null;
  /** billing P2b — bookings_only (default) or prepaid (doctor Razorpay). */
  payment_collection_mode?: 'bookings_only' | 'prepaid';
  /** OPD: fixed slots vs token queue. Migration 028. Default slot. */
  opd_mode: OpdMode;
  /** Optional JSON policies (grace minutes, caps); keys documented in DB_SCHEMA. Migration 028. */
  opd_policies: Record<string, unknown> | null;
  /**
   * When true, automated Instagram DM replies and comment outreach (DM + public reply) are off.
   * Migration 033, RBH-09.
   */
  instagram_receptionist_paused: boolean;
  /** Optional custom patient-facing DM when paused; null = default copy (no “instant human” promise). */
  instagram_receptionist_pause_message: string | null;
  /**
   * pf-09 (migration 098): post-wrap-up routing preference. Default `'countdown'`
   * for every existing doctor (DB-side DEFAULT) — matches source plan P-D2.
   * Read by pf-11's countdown hook and pf-15's prefetch trigger.
   */
  patient_flow_advance: PatientFlowAdvance;
  /**
   * pf-09 (migration 098): opt-in minutes after which pf-17's worker marks
   * appointments `no_show` if no consultation has started. NULL = off (default
   * per P-D7). Range [{@link AUTO_NO_SHOW_AFTER_MIN_MIN}, {@link AUTO_NO_SHOW_AFTER_MIN_MAX}].
   */
  auto_no_show_after_min: number | null;
  /**
   * CC-08 / CC-09: user-saved cockpit layout presets (max 5, enforced by DB CHECK).
   * Built-in presets (Triage / Consult / Document) are bundled in the frontend
   * and are NOT stored here.
   */
  cockpit_layout_presets: CockpitLayoutPreset[];
  /**
   * subj-21 / migration 145: per-doctor default custom subjective subsections.
   * Seeds fresh visits when empty; doctor-authored headings/structure only.
   */
  subjective_custom_subsections: CustomSubsection[];
  /**
   * subj-24 / migration 146: per-doctor default Subjective-tab section order.
   * Empty array = canonical default layout. Section-id strings only (not PHI).
   */
  subjective_section_order: string[];
  /**
   * subj-28 / migration 147: per-doctor default Subjective-tab section collapse
   * map `{ [sectionId]: isOpen }` (true = open). Empty object = canonical default.
   * Stores overrides only; the merge against the live registry is the client's
   * job (subj-29). Section-id strings → booleans only (not PHI).
   */
  subjective_section_collapsed: Record<string, boolean>;
  /**
   * subj-32 / migration 148: per-doctor hidden Subjective-tab sections — a delta
   * set of static section-id strings the doctor has hidden. Empty array = nothing
   * hidden (canonical visibility). The filter against the live render plan is the
   * client's job (subj-33). Static section-id strings only (not PHI).
   */
  subjective_section_hidden: string[];
  /**
   * obj-10 / migration 152: per-doctor default Objective-tab section order.
   * Empty array = canonical default layout. Section-id strings only (not PHI).
   */
  objective_section_order: string[];
  /**
   * obj-10 / migration 152: per-doctor default Objective-tab section collapse
   * map `{ [sectionId]: isOpen }` (true = open). Empty object = canonical default.
   * Stores overrides only; the merge against the live registry is the client's
   * job (obj-11). Section-id strings → booleans only (not PHI).
   */
  objective_section_collapsed: Record<string, boolean>;
  /**
   * obj-10 / migration 152: per-doctor hidden Objective-tab sections — a delta
   * set of static section-id strings the doctor has hidden. Empty array = nothing
   * hidden (canonical visibility). The filter against the live render plan is the
   * client's job (obj-12). Static section-id strings only (not PHI).
   */
  objective_section_hidden: string[];
  /**
   * obj-10 / migration 152: per-doctor default custom Objective-tab sections.
   * Seeds fresh visits when empty; doctor-authored headings/structure only
   * (obj-13 consumes). Not PHI.
   */
  objective_custom_sections: CustomSubsection[];
  /**
   * plan chrome / migration 173: per-doctor default Plan-tab section order.
   * Empty array = canonical default layout. Section-id strings only (not PHI).
   * UI-only — does not affect PDF/output order.
   */
  plan_section_order: string[];
  /**
   * plan chrome / migration 173: per-doctor default Plan-tab section collapse
   * map `{ [sectionId]: isOpen }` (true = open). Empty object = canonical default.
   */
  plan_section_collapsed: Record<string, boolean>;
  /**
   * plan chrome / migration 173: per-doctor hidden Plan-tab sections — a delta
   * set of static section-id strings. Empty array = nothing hidden. View-only.
   */
  plan_section_hidden: string[];
  /**
   * assessment chrome / migration 174: per-doctor default Assessment-tab section
   * order. Empty array = canonical default layout. Section-id strings only (not PHI).
   * UI-only — does not affect PDF/output order.
   */
  assessment_section_order: string[];
  /**
   * assessment chrome / migration 174: per-doctor default Assessment-tab section
   * collapse map `{ [sectionId]: isOpen }` (true = open). Empty object = canonical default.
   */
  assessment_section_collapsed: Record<string, boolean>;
  /**
   * assessment chrome / migration 174: per-doctor hidden Assessment-tab sections —
   * a delta set of static section-id strings. Empty array = nothing hidden. View-only.
   */
  assessment_section_hidden: string[];
  /**
   * prescribe-pad / migration 297: how the doctor writes visits — the four SOAP
   * tabs or the single Prescribe page. Default `soap`. UI-only.
   */
  visit_writing_mode: VisitWritingMode;
  /**
   * prescribe-pad / migration 297: Prescribe page section order, as
   * tab-qualified names (`plan:medications`). Empty = canonical default.
   * Independent of the SOAP tab orders (PP-10). Section names only (not PHI).
   */
  prescribe_section_order: string[];
  /**
   * prescribe-pad / migration 297: Prescribe page hidden sections, as
   * tab-qualified names. Delta set; empty = canonical default. View-only.
   */
  prescribe_section_hidden: string[];
  /**
   * Exam cards / migration 305: the exam cards the doctor keeps on the
   * Examination section, in their order. Empty = the starting cards for the
   * speciality. Card ids only (not PHI). View-only.
   */
  exam_cards: string[];
  /**
   * assessment-plan-custom-sections / migration 178: per-doctor default custom
   * Assessment-tab sections. Seeds fresh visits when empty; doctor-authored
   * headings/structure only (mirrors objective_custom_sections). Not PHI.
   */
  assessment_custom_sections: CustomSubsection[];
  /**
   * assessment-plan-custom-sections / migration 178: per-doctor default custom
   * Plan-tab sections. Seeds fresh visits when empty; doctor-authored headings/
   * structure only (mirrors objective_custom_sections). Not PHI.
   */
  plan_custom_sections: CustomSubsection[];
  /**
   * vit-02 / migration 156: per-doctor hidden vitals — a delta set of registry
   * vital-key strings the doctor has hidden. Empty/absent = nothing hidden
   * (classic-core default). View-only; never affects PDF/examination_findings/
   * test_results/vitals. Transport (select/sanitize/validate) lands in vit-07;
   * vit-03 declares the type only. Registry key strings only (not PHI).
   */
  vitals_hidden?: string[];
  /**
   * vit-14 / migration 157: per-doctor custom-vital DEFINITIONS — doctor-authored
   * vitals the shipped registry doesn't carry. Seeds fresh visits like
   * objective_custom_sections; empty/absent = none. Definitions only (labels/
   * units/group), NOT PHI — custom-vital VALUES ride in prescriptions.vitals_json.
   */
  vitals_custom?: CustomVitalDef[];
  /**
   * plan-investigations-library / migration 169: per-doctor custom investigation
   * order vocabulary for the Plan combobox. Empty/absent = none. Config only
   * (labels/members), not PHI. Distinct from rx-template investigations_orders.
   */
  investigations_custom_orders?: DoctorInvestigationCustomOrder[];
  /**
   * R-MOD-full (migration 106): global template pin. `null` = auto-select per
   * modality + state (cockpit-v2 default). Non-null must be one of
   * {@link COCKPIT_TEMPLATE_OVERRIDE_VALUES}.
   */
  cockpit_template_override: CockpitTemplateOverride | null;
  /**
   * clinic-branding-v1 / migration 211. Storage object key in
   * `clinic-branding` (never a URL). Optional so pre-migration rows type-check.
   */
  logo_path?: string | null;
  /** Bumped on every successful logo register; logo-byte cache key. */
  logo_version?: number;
  header_path?: string | null;
  header_version?: number;
  footer_path?: string | null;
  footer_version?: number;
  background_path?: string | null;
  background_version?: number;
  letterhead_background_preset?: import('./letterhead').LetterheadBackgroundPreset;
  letterhead_background_opacity?: number;
  letterhead_header_fit?: import('./letterhead').LetterheadImageFit;
  letterhead_footer_fit?: import('./letterhead').LetterheadImageFit;
  letterhead_background_fit?: import('./letterhead').LetterheadImageFit;
  letterhead_header_text_size?: import('./letterhead').LetterheadTextSize;
  letterhead_patient_text_size?: import('./letterhead').LetterheadTextSize;
  letterhead_body_text_size?: import('./letterhead').LetterheadTextSize;
  header_height_mm?: number;
  footer_height_mm?: number;
  qualifications?: string | null;
  letterhead_preset?: LetterheadPreset;
  letterhead_accent_color?: string | null;
  letterhead_chrome_color?: string | null;
  letterhead_patient_color?: string | null;
  page_size?: LetterheadPageSize;
  preprint_margin_top_mm?: number;
  preprint_margin_bottom_mm?: number;
  page_margin_top_mm?: number;
  page_margin_right_mm?: number;
  page_margin_bottom_mm?: number;
  page_margin_left_mm?: number;
  logo_size?: import('./letterhead').LetterheadLogoSize;
  patient_identity_preset?: import('./letterhead').PatientIdentityPreset;
  show_patient_phone?: boolean;
  show_patient_guardian?: boolean;
  show_patient_mrn?: boolean;
  show_patient_address?: boolean;
  letterhead_footer_line?: string | null;
  hide_halo_credit?: boolean;
  /** Computed on GET settings only — 5-min signed preview URL. */
  logo_preview_url?: string | null;
  header_preview_url?: string | null;
  footer_preview_url?: string | null;
  background_preview_url?: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Resolved values for payment link creation.
 * Non-null from DB; fallback applied by caller from env.
 */
export interface DoctorPaymentSettings {
  amountMinor: number;
  currency: string;
  doctorCountry: string;
}
