/**
 * Doctor Settings Service (e-task-4.1, e-task-2)
 *
 * Loads per-doctor appointment fee, currency, and country from DB.
 * Used by webhook-worker when creating payment links; env provides fallback
 * when doctor has no row or column is null.
 *
 * API: getDoctorSettingsForUser, updateDoctorSettings (auth required, validateOwnership).
 *
 * @see e-task-4.1-per-doctor-payment-settings.md
 * @see e-task-2-doctor-settings-api.md
 */

import { getSupabaseAdminClient } from '../config/database';
import { logger } from '../config/logger';
import {
  AUTO_NO_SHOW_AFTER_MIN_MAX,
  AUTO_NO_SHOW_AFTER_MIN_MIN,
  CATALOG_MODES,
  PATIENT_FLOW_ADVANCE_VALUES,
  COCKPIT_TEMPLATE_OVERRIDE_VALUES,
  type CatalogMode,
  type CockpitLayoutPreset,
  type LayoutNode,
  type LegacyPresetLayout,
  type CockpitTemplateOverride,
  type CustomVitalDef,
  type DoctorInvestigationCustomOrder,
  type DoctorSettingsRow,
  type OpdMode,
  type PatientFlowAdvance,
  type PayoutSchedule,
  type SocialEnquiries,
} from '../types/doctor-settings';
import type { CustomSubsection } from '../types/prescription';
import {
  subjectiveCustomSubsectionsDefaultSchema,
  subjectiveSectionOrderSchema,
  subjectiveSectionCollapsedSchema,
  subjectiveSectionHiddenSchema,
  objectiveCustomSectionsSchema,
  objectiveSectionOrderSchema,
  objectiveSectionCollapsedSchema,
  objectiveSectionHiddenSchema,
  planSectionOrderSchema,
  planSectionCollapsedSchema,
  planSectionHiddenSchema,
  visitWritingModeSchema,
  prescribeSectionOrderSchema,
  prescribeSectionHiddenSchema,
  examCardsSchema,
  assessmentSectionOrderSchema,
  assessmentSectionCollapsedSchema,
  assessmentSectionHiddenSchema,
  vitalsCustomSchema,
  vitalsHiddenSchema,
  investigationsCustomOrdersSchema,
} from '../utils/validation';
import {
  sanitizeSubjectiveSectionOrder,
  sanitizeSubjectiveSectionCollapsed,
  sanitizeSubjectiveSectionHidden,
} from '../types/subjective-section-order';
import {
  sanitizeObjectiveSectionOrder,
  sanitizeObjectiveSectionCollapsed,
  sanitizeObjectiveSectionHidden,
} from '../types/objective-section-order';
import {
  sanitizePlanSectionOrder,
  sanitizePlanSectionCollapsed,
  sanitizePlanSectionHidden,
} from '../types/plan-section-order';
import {
  sanitizeAssessmentSectionOrder,
  sanitizeAssessmentSectionCollapsed,
  sanitizeAssessmentSectionHidden,
} from '../types/assessment-section-order';
import { sanitizeExamCards } from '../types/exam-cards';
import { sanitizeVitalsHidden } from '../types/vitals-hidden';
import {
  DEFAULT_VISIT_WRITING_MODE,
  isVisitWritingMode,
  sanitizePrescribeSectionNames,
  type VisitWritingMode,
} from '../types/prescribe-section-order';
import {
  defaultVisitWritingModeForDoctor,
  ensureSettingsRowStartsInAccountMode,
} from './visit-writing-mode-default';
import { mergeServiceCatalogOnSave } from '../utils/service-catalog-normalize';
import {
  appendMatcherHintFields,
  hydrateServiceCatalogServiceIds,
  MATCHER_HINT_EXAMPLE_MAX_CHARS,
  MATCHER_HINT_EXAMPLES_MAX_COUNT,
  parseServiceCatalogIncoming,
  parseServiceCatalogTemplatesJson,
  safeParseServiceCatalogV1FromDb,
  serviceCatalogTemplatesJsonSchema,
  serviceCatalogV1Schema,
  type ServiceCatalogV1,
  type ServiceMatcherHintsV1,
} from '../utils/service-catalog-schema';
import { buildSingleFeePersistedJson, SINGLE_FEE_BACKUP_KEY } from '../utils/single-fee-catalog';
import { validateOwnership } from '../utils/db-helpers';
import { handleSupabaseError } from '../utils/db-helpers';
import { logDataAccess, logDataModification, logAuditEvent } from '../utils/audit-logger';
import {
  ConflictError,
  DoctorNotVerifiedError,
  InternalError,
  NotFoundError,
  ValidationError,
} from '../utils/errors';
import {
  fallbackPublicSlug,
  isPublicSlugShape,
  resolvePublicSlug,
  slugBaseFromPracticeName,
} from '../utils/public-clinic-slug';
import { parseLayoutTreeNode, parsePaneTreeV3 } from '../api/routes/cockpit-layout-presets';
import { isDoctorVerified } from './doctor-verification-service';

const SELECT_COLUMNS =
  'doctor_id, appointment_fee_minor, appointment_fee_currency, country, ' +
  'practice_name, public_slug, timezone, slot_interval_minutes, max_advance_booking_days, min_advance_hours, business_hours_summary, ' +
  'cancellation_policy_hours, max_appointments_per_day, booking_buffer_minutes, ' +
  'welcome_message, specialty, social_enquiries, address_summary, share_address_on_instagram, consultation_types, service_offerings_json, service_catalog_templates_json, default_notes, ' +
  'payment_collection_mode, ' +
  'payout_schedule, payout_minor, razorpay_linked_account_id, ' +
  'opd_mode, opd_policies, ' +
  'instagram_receptionist_paused, instagram_receptionist_pause_message, ' +
  'catalog_mode, ' +
  // pf-09 (migration 098): post-wrap-up routing + auto-no-show opt-in.
  'patient_flow_advance, auto_no_show_after_min, ' +
  // CC-08 / CC-09: user-saved cockpit layout presets.
  'cockpit_layout_presets, ' +
  'subjective_custom_subsections, ' +
  'subjective_section_order, ' +
  'subjective_section_collapsed, ' +
  'subjective_section_hidden, ' +
  // obj-10 (migration 152): per-doctor objective layout config.
  'objective_section_order, ' +
  'objective_section_collapsed, ' +
  'objective_section_hidden, ' +
  'objective_custom_sections, ' +
  // plan chrome (migration 173): per-doctor plan layout config.
  'plan_section_order, ' +
  'plan_section_collapsed, ' +
  'plan_section_hidden, ' +
  // assessment chrome (migration 174): per-doctor assessment layout config.
  'assessment_section_order, ' +
  'assessment_section_collapsed, ' +
  'assessment_section_hidden, ' +
  // prescribe-pad (migration 297): visit-writing mode + Prescribe page layout.
  'visit_writing_mode, ' +
  'prescribe_section_order, ' +
  'prescribe_section_hidden, ' +
  // exam cards (migration 305): the cards kept on the Examination section.
  'exam_cards, ' +
  // assessment-plan-custom-sections (migration 178): per-doctor default custom sections.
  'assessment_custom_sections, ' +
  'plan_custom_sections, ' +
  // vit-14 (migration 157): per-doctor custom-vital definitions.
  'vitals_custom, ' +
  // plan-investigations-library (migration 169): custom investigation orders.
  'investigations_custom_orders, ' +
  // vit-07 (migration 156): per-doctor hidden vitals set.
  'vitals_hidden, ' +
  // R-MOD-full (migration 106): global cockpit template pin.
  'cockpit_template_override, ' +
  // clinic-branding-v1 (migration 211) + Phase 2 (213): letterhead tokens.
  // Paths are Storage keys — never returned as a public URL.
  'logo_path, logo_version, qualifications, letterhead_preset, letterhead_accent_color, ' +
  'letterhead_chrome_color, letterhead_patient_color, ' +
  'page_size, preprint_margin_top_mm, preprint_margin_bottom_mm, ' +
  'header_path, header_version, footer_path, footer_version, background_path, background_version, ' +
  'letterhead_background_preset, letterhead_background_opacity, ' +
  'letterhead_header_fit, letterhead_footer_fit, letterhead_background_fit, ' +
  'letterhead_header_text_size, letterhead_patient_text_size, letterhead_body_text_size, ' +
  'header_height_mm, footer_height_mm, ' +
  'page_margin_top_mm, page_margin_right_mm, page_margin_bottom_mm, page_margin_left_mm, ' +
  'logo_size, patient_identity_preset, show_patient_phone, show_patient_guardian, ' +
  'show_patient_mrn, show_patient_address, letterhead_footer_line, hide_halo_credit, ' +
  'created_at, updated_at';

/**
 * A column the database does not have yet fails the whole read, and the pad,
 * booking and messages with it. So until migration 305 has run, the settings
 * are read without `exam_cards`.
 */
async function withSettingsColumns<T extends { error: { code?: string } | null }>(
  run: (columns: string) => PromiseLike<T>
): Promise<T> {
  const result = await run(SELECT_COLUMNS);
  return result.error?.code === '42703' ? run(SELECT_COLUMNS.replace('exam_cards, ', '')) : result;
}

/** Default values when no row exists (for API GET response). */
const DEFAULT_SETTINGS: DoctorSettingsRow = {
  doctor_id: '',
  appointment_fee_minor: null,
  appointment_fee_currency: null,
  country: null,
  practice_name: null,
  public_slug: null,
  timezone: 'Asia/Kolkata',
  slot_interval_minutes: 15,
  max_advance_booking_days: 90,
  min_advance_hours: 0,
  business_hours_summary: null,
  cancellation_policy_hours: null,
  max_appointments_per_day: null,
  booking_buffer_minutes: null,
  welcome_message: null,
  specialty: null,
  social_enquiries: 'yes',
  address_summary: null,
  share_address_on_instagram: null,
  consultation_types: null,
  service_offerings_json: null,
  service_catalog_templates_json: { templates: [] },
  default_notes: null,
  payout_schedule: null,
  payout_minor: null,
  razorpay_linked_account_id: null,
  payment_collection_mode: 'bookings_only',
  opd_mode: 'slot',
  opd_policies: null,
  instagram_receptionist_paused: false,
  instagram_receptionist_pause_message: null,
  catalog_mode: null,
  // pf-09: matches the DB DEFAULT 'countdown' so a doctor with no settings row
  // sees the same friendly UX as one whose row was back-filled by the migration.
  patient_flow_advance: 'countdown',
  auto_no_show_after_min: null,
  // CC-08 / CC-09: empty array is the DB-side default.
  cockpit_layout_presets: [],
  subjective_custom_subsections: [],
  subjective_section_order: [],
  subjective_section_collapsed: {},
  subjective_section_hidden: [],
  // obj-10: empty arrays/object are the DB-side defaults (canonical layout).
  objective_section_order: [],
  objective_section_collapsed: {},
  objective_section_hidden: [],
  objective_custom_sections: [],
  // plan chrome: empty arrays/object are the DB-side defaults (canonical layout).
  plan_section_order: [],
  plan_section_collapsed: {},
  plan_section_hidden: [],
  // assessment chrome: empty arrays/object are the DB-side defaults (canonical layout).
  assessment_section_order: [],
  assessment_section_collapsed: {},
  assessment_section_hidden: [],
  // prescribe-pad: SOAP until the doctor switches; empty lists = canonical page.
  // pad-14: a new doctor's default lives here (no row yet) AND in the column default.
  visit_writing_mode: DEFAULT_VISIT_WRITING_MODE,
  prescribe_section_order: [],
  prescribe_section_hidden: [],
  // exam cards: empty = the starting cards for the speciality.
  exam_cards: [],
  // assessment-plan-custom-sections: empty arrays are the DB-side defaults (no seed).
  assessment_custom_sections: [],
  plan_custom_sections: [],
  // vit-14: per-doctor custom-vital definitions (empty = none).
  vitals_custom: [],
  // plan-investigations-library: per-doctor custom investigation orders (empty = none).
  investigations_custom_orders: [],
  // vit-07: per-doctor hidden vitals (empty = factory default).
  vitals_hidden: [],
  // R-MOD-full: NULL = auto-select per modality + state.
  cockpit_template_override: null,
  logo_path: null,
  logo_version: 0,
  header_path: null,
  header_version: 0,
  footer_path: null,
  footer_version: 0,
  background_path: null,
  background_version: 0,
  letterhead_background_preset: 'none',
  letterhead_background_opacity: 15,
  letterhead_header_fit: 'stretch',
  letterhead_footer_fit: 'stretch',
  letterhead_background_fit: 'fill',
  letterhead_header_text_size: 'medium',
  letterhead_patient_text_size: 'medium',
  letterhead_body_text_size: 'medium',
  header_height_mm: 35,
  footer_height_mm: 20,
  qualifications: null,
  letterhead_preset: 'classic',
  letterhead_accent_color: null,
  letterhead_chrome_color: null,
  letterhead_patient_color: null,
  page_size: 'a4',
  preprint_margin_top_mm: 40,
  preprint_margin_bottom_mm: 30,
  page_margin_top_mm: 12,
  page_margin_right_mm: 12,
  page_margin_bottom_mm: 12,
  page_margin_left_mm: 12,
  logo_size: 'medium',
  patient_identity_preset: 'open_letter',
  show_patient_phone: true,
  show_patient_guardian: true,
  show_patient_mrn: true,
  show_patient_address: true,
  letterhead_footer_line: null,
  hide_halo_credit: false,
  logo_preview_url: null,
  header_preview_url: null,
  footer_preview_url: null,
  background_preview_url: null,
  created_at: '',
  updated_at: '',
};

type SlugAdmin = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;

async function slugsTakenByOthers(
  supabase: SlugAdmin,
  doctorId: string,
  base: string,
  correlationId: string
): Promise<Set<string>> {
  const { data, error } = await supabase
    .from('doctor_settings')
    .select('public_slug')
    .neq('doctor_id', doctorId)
    .or(`public_slug.eq.${base},public_slug.like.${base}-%`);
  if (error) {
    handleSupabaseError(error, correlationId);
  }
  const taken = new Set<string>();
  for (const row of data ?? []) {
    const slug = (row as { public_slug?: string | null }).public_slug;
    if (slug) taken.add(slug);
  }
  return taken;
}

/** Fill a missing slug. Does not rename a slug the practice already has. */
async function materializePublicSlug(
  row: DoctorSettingsRow,
  correlationId: string
): Promise<DoctorSettingsRow> {
  if (row.public_slug?.trim() || !row.doctor_id) return row;
  const supabase = getSupabaseAdminClient();
  if (!supabase) return row;

  const base = slugBaseFromPracticeName(row.practice_name) ?? fallbackPublicSlug(row.doctor_id);
  const taken = await slugsTakenByOthers(supabase, row.doctor_id, base, correlationId);
  const decision = resolvePublicSlug({
    doctorId: row.doctor_id,
    practiceName: row.practice_name,
    currentSlug: null,
    requested: undefined,
    takenByOthers: taken,
  });
  if (!decision.ok) return row;

  const { data, error } = await supabase
    .from('doctor_settings')
    .update({ public_slug: decision.slug })
    .eq('doctor_id', row.doctor_id)
    .is('public_slug', null)
    .select('public_slug')
    .maybeSingle();
  if (error) {
    if (error.code === '23505') return row;
    handleSupabaseError(error, correlationId);
  }
  if (!data) return row;
  const saved = (data as { public_slug?: string | null }).public_slug;
  return saved ? { ...row, public_slug: saved } : row;
}

/**
 * Get doctor settings by doctor ID (service role).
 * Returns null if no row exists.
 */
export async function getDoctorSettings(doctorId: string): Promise<DoctorSettingsRow | null> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return null;
  }

  const { data, error } = await withSettingsColumns((columns) =>
    supabase.from('doctor_settings').select(columns).eq('doctor_id', doctorId).maybeSingle()
  );

  if (error) {
    return null;
  }
  if (!data) {
    return null;
  }
  const row = data as unknown as DoctorSettingsRow;
  const materialized = await ensureSingleFeeCatalogMaterialized(row);
  let withSlug = materialized;
  try {
    withSlug = await materializePublicSlug(materialized, 'getDoctorSettings');
  } catch {
    withSlug = materialized;
  }
  return normalizeDoctorSettingsApiRow(withSlug);
}

/**
 * Incident pause: stop automated IG/FB outreach for one doctor.
 * Idempotent if already paused. Does not create a settings row.
 */
export async function pauseInstagramReceptionistForIncident(
  doctorId: string,
  correlationId: string
): Promise<'paused' | 'already_paused' | 'unavailable'> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return 'unavailable';

  const existing = await getDoctorSettings(doctorId);
  if (!existing) return 'unavailable';
  if (existing.instagram_receptionist_paused === true) return 'already_paused';

  const { error } = await supabase
    .from('doctor_settings')
    .update({ instagram_receptionist_paused: true })
    .eq('doctor_id', doctorId);

  if (error) {
    logger.warn({ correlationId, errCode: error.code }, 'Spike pause: update failed');
    return 'unavailable';
  }

  await logAuditEvent({
    correlationId,
    action: 'doctor_settings_instagram_receptionist_pause',
    resourceType: 'doctor_settings',
    status: 'success',
    metadata: { instagram_receptionist_paused: true, reason: 'outbound_spike' },
  });
  return 'paused';
}

/** Badge polls only need the zone. A clinic rarely changes it. */
const TIMEZONE_TTL_MS = 10 * 60 * 1000;
const timezoneCache = new Map<string, { zone: string; expiresAt: number }>();

/** Drop a cached zone after the doctor saves a new one. */
export function forgetDoctorTimezone(doctorId: string): void {
  timezoneCache.delete(doctorId);
}

/** Doctor IANA timezone for OPD policy resolution (pdm-07). */
export async function getDoctorTimezone(doctorId: string): Promise<string> {
  const cached = timezoneCache.get(doctorId);
  if (cached && cached.expiresAt > Date.now()) return cached.zone;
  const settings = await getDoctorSettings(doctorId);
  const zone = settings?.timezone ?? 'Asia/Kolkata';
  if (settings) {
    timezoneCache.set(doctorId, { zone, expiresAt: Date.now() + TIMEZONE_TTL_MS });
  }
  return zone;
}

/**
 * Get doctor settings for authenticated user (API).
 * Validates ownership; returns row or default object when no row exists.
 *
 * @param doctorId - Doctor ID (must match userId)
 * @param userId - Authenticated user ID
 * @param correlationId - Request correlation ID
 * @returns Doctor settings (row or defaults)
 */
export async function getDoctorSettingsForUser(
  doctorId: string,
  userId: string,
  correlationId: string
): Promise<DoctorSettingsRow> {
  validateOwnership(doctorId, userId);

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new InternalError('Database not available');
  }

  const { data, error } = await withSettingsColumns((columns) =>
    supabase.from('doctor_settings').select(columns).eq('doctor_id', doctorId).maybeSingle()
  );

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  await logDataAccess(correlationId, userId, 'doctor_settings', undefined);

  if (!data) {
    // pad-14 (PP-7): no row yet — a new account may start in Prescribe.
    return {
      ...DEFAULT_SETTINGS,
      doctor_id: doctorId,
      visit_writing_mode: await defaultVisitWritingModeForDoctor(doctorId),
    };
  }
  const row = data as unknown as DoctorSettingsRow;
  const materialized = await ensureSingleFeeCatalogMaterialized(row);
  const withSlug = await materializePublicSlug(materialized, correlationId);
  const normalized = normalizeDoctorSettingsApiRow(withSlug);
  return attachBrandingPreviewUrls(normalized, doctorId, correlationId);
}

/** Valid slot interval range: 1–60 minutes. */
const SLOT_INTERVAL_MIN = 1;
const SLOT_INTERVAL_MAX = 60;

/** SFU-11: hydrate legacy/missing `service_id` for API consumers. */
function normalizeServiceOfferingsInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  if (row.service_offerings_json == null) {
    return row;
  }
  const c = safeParseServiceCatalogV1FromDb(row.service_offerings_json as unknown, row.doctor_id);
  if (!c) {
    return row;
  }
  return { ...row, service_offerings_json: c };
}

/** SFU-14: coerce DB JSON to validated shape or empty list. */
function normalizeUserTemplatesInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as unknown as { service_catalog_templates_json?: unknown })
    .service_catalog_templates_json;
  const parsed = parseServiceCatalogTemplatesJson(raw);
  return {
    ...row,
    service_catalog_templates_json: parsed ?? { templates: [] },
  };
}

function normalizeSubjectiveCustomSubsectionsInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { subjective_custom_subsections?: unknown }).subjective_custom_subsections;
  if (!Array.isArray(raw)) {
    return { ...row, subjective_custom_subsections: [] };
  }
  return { ...row, subjective_custom_subsections: raw as CustomSubsection[] };
}

function normalizeSubjectiveSectionOrderInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { subjective_section_order?: unknown }).subjective_section_order;
  if (!Array.isArray(raw)) {
    return { ...row, subjective_section_order: [] };
  }
  return {
    ...row,
    subjective_section_order: sanitizeSubjectiveSectionOrder(
      raw.filter((id): id is string => typeof id === 'string')
    ),
  };
}

function normalizeSubjectiveSectionCollapsedInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { subjective_section_collapsed?: unknown }).subjective_section_collapsed;
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...row, subjective_section_collapsed: {} };
  }
  return {
    ...row,
    subjective_section_collapsed: sanitizeSubjectiveSectionCollapsed(
      raw as Record<string, unknown>
    ),
  };
}

function normalizeSubjectiveSectionHiddenInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { subjective_section_hidden?: unknown }).subjective_section_hidden;
  if (!Array.isArray(raw)) {
    return { ...row, subjective_section_hidden: [] };
  }
  return {
    ...row,
    subjective_section_hidden: sanitizeSubjectiveSectionHidden(
      raw.filter((id): id is string => typeof id === 'string')
    ),
  };
}

function normalizeObjectiveSectionOrderInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { objective_section_order?: unknown }).objective_section_order;
  if (!Array.isArray(raw)) {
    return { ...row, objective_section_order: [] };
  }
  return {
    ...row,
    objective_section_order: sanitizeObjectiveSectionOrder(
      raw.filter((id): id is string => typeof id === 'string')
    ),
  };
}

function normalizeObjectiveSectionCollapsedInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { objective_section_collapsed?: unknown }).objective_section_collapsed;
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...row, objective_section_collapsed: {} };
  }
  return {
    ...row,
    objective_section_collapsed: sanitizeObjectiveSectionCollapsed(raw as Record<string, unknown>),
  };
}

function normalizeObjectiveSectionHiddenInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { objective_section_hidden?: unknown }).objective_section_hidden;
  if (!Array.isArray(raw)) {
    return { ...row, objective_section_hidden: [] };
  }
  return {
    ...row,
    objective_section_hidden: sanitizeObjectiveSectionHidden(
      raw.filter((id): id is string => typeof id === 'string')
    ),
  };
}

function normalizePlanSectionOrderInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { plan_section_order?: unknown }).plan_section_order;
  if (!Array.isArray(raw)) {
    return { ...row, plan_section_order: [] };
  }
  return {
    ...row,
    plan_section_order: sanitizePlanSectionOrder(
      raw.filter((id): id is string => typeof id === 'string')
    ),
  };
}

function normalizePlanSectionCollapsedInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { plan_section_collapsed?: unknown }).plan_section_collapsed;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...row, plan_section_collapsed: {} };
  }
  return {
    ...row,
    plan_section_collapsed: sanitizePlanSectionCollapsed(raw as Record<string, unknown>),
  };
}

function normalizePlanSectionHiddenInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { plan_section_hidden?: unknown }).plan_section_hidden;
  if (!Array.isArray(raw)) {
    return { ...row, plan_section_hidden: [] };
  }
  return {
    ...row,
    plan_section_hidden: sanitizePlanSectionHidden(
      raw.filter((id): id is string => typeof id === 'string')
    ),
  };
}

function normalizeAssessmentSectionOrderInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { assessment_section_order?: unknown }).assessment_section_order;
  if (!Array.isArray(raw)) {
    return { ...row, assessment_section_order: [] };
  }
  return {
    ...row,
    assessment_section_order: sanitizeAssessmentSectionOrder(
      raw.filter((id): id is string => typeof id === 'string')
    ),
  };
}

function normalizeAssessmentSectionCollapsedInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { assessment_section_collapsed?: unknown }).assessment_section_collapsed;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...row, assessment_section_collapsed: {} };
  }
  return {
    ...row,
    assessment_section_collapsed: sanitizeAssessmentSectionCollapsed(
      raw as Record<string, unknown>
    ),
  };
}

function normalizeAssessmentSectionHiddenInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { assessment_section_hidden?: unknown }).assessment_section_hidden;
  if (!Array.isArray(raw)) {
    return { ...row, assessment_section_hidden: [] };
  }
  return {
    ...row,
    assessment_section_hidden: sanitizeAssessmentSectionHidden(
      raw.filter((id): id is string => typeof id === 'string')
    ),
  };
}

/** prescribe-pad: unknown mode reads as SOAP; stale section names are dropped. */
function normalizePrescribePadInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = row as {
    visit_writing_mode?: unknown;
    prescribe_section_order?: unknown;
    prescribe_section_hidden?: unknown;
  };
  return {
    ...row,
    visit_writing_mode: isVisitWritingMode(raw.visit_writing_mode)
      ? raw.visit_writing_mode
      : DEFAULT_VISIT_WRITING_MODE,
    prescribe_section_order: Array.isArray(raw.prescribe_section_order)
      ? sanitizePrescribeSectionNames(raw.prescribe_section_order)
      : [],
    prescribe_section_hidden: Array.isArray(raw.prescribe_section_hidden)
      ? sanitizePrescribeSectionNames(raw.prescribe_section_hidden)
      : [],
  };
}

/** Exam cards: a stored entry that is not a card id is dropped. */
function normalizeExamCardsInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  return { ...row, exam_cards: sanitizeExamCards((row as { exam_cards?: unknown }).exam_cards) };
}

function normalizeObjectiveCustomSectionsInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { objective_custom_sections?: unknown }).objective_custom_sections;
  if (!Array.isArray(raw)) {
    return { ...row, objective_custom_sections: [] };
  }
  return { ...row, objective_custom_sections: raw as CustomSubsection[] };
}

function normalizeAssessmentCustomSectionsInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { assessment_custom_sections?: unknown }).assessment_custom_sections;
  if (!Array.isArray(raw)) {
    return { ...row, assessment_custom_sections: [] };
  }
  return { ...row, assessment_custom_sections: raw as CustomSubsection[] };
}

function normalizePlanCustomSectionsInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { plan_custom_sections?: unknown }).plan_custom_sections;
  if (!Array.isArray(raw)) {
    return { ...row, plan_custom_sections: [] };
  }
  return { ...row, plan_custom_sections: raw as CustomSubsection[] };
}

function normalizeVitalsCustomInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { vitals_custom?: unknown }).vitals_custom;
  if (!Array.isArray(raw)) {
    return { ...row, vitals_custom: [] };
  }
  return { ...row, vitals_custom: raw as CustomVitalDef[] };
}

function normalizeInvestigationsCustomOrdersInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { investigations_custom_orders?: unknown }).investigations_custom_orders;
  if (!Array.isArray(raw)) {
    return { ...row, investigations_custom_orders: [] };
  }
  return {
    ...row,
    investigations_custom_orders: raw as DoctorInvestigationCustomOrder[],
  };
}

function normalizeVitalsHiddenInRow(row: DoctorSettingsRow): DoctorSettingsRow {
  const raw = (row as { vitals_hidden?: unknown }).vitals_hidden;
  if (!Array.isArray(raw)) {
    return { ...row, vitals_hidden: [] };
  }
  return {
    ...row,
    vitals_hidden: sanitizeVitalsHidden(raw.filter((id): id is string => typeof id === 'string')),
  };
}

async function attachBrandingPreviewUrls(
  row: DoctorSettingsRow,
  doctorId: string,
  correlationId: string
): Promise<DoctorSettingsRow> {
  const { signClinicBrandingPath } = await import('./letterhead-service');
  const [logo, header, footer, background] = await Promise.all([
    row.logo_path ? signClinicBrandingPath(row.logo_path, correlationId, doctorId, 'logo') : null,
    row.header_path
      ? signClinicBrandingPath(row.header_path, correlationId, doctorId, 'header')
      : null,
    row.footer_path
      ? signClinicBrandingPath(row.footer_path, correlationId, doctorId, 'footer')
      : null,
    row.background_path
      ? signClinicBrandingPath(row.background_path, correlationId, doctorId, 'background')
      : null,
  ]);
  row.logo_preview_url = logo;
  row.header_preview_url = header;
  row.footer_preview_url = footer;
  row.background_preview_url = background;
  return row;
}

function normalizeDoctorSettingsApiRow(row: DoctorSettingsRow): DoctorSettingsRow {
  return normalizeExamCardsInRow(
    normalizePrescribePadInRow(normalizeDoctorSettingsApiRowBase(row))
  );
}

function normalizeDoctorSettingsApiRowBase(row: DoctorSettingsRow): DoctorSettingsRow {
  return normalizeInvestigationsCustomOrdersInRow(
    normalizeVitalsHiddenInRow(
      normalizeVitalsCustomInRow(
        normalizePlanCustomSectionsInRow(
          normalizeAssessmentCustomSectionsInRow(
            normalizeAssessmentSectionHiddenInRow(
              normalizeAssessmentSectionCollapsedInRow(
                normalizeAssessmentSectionOrderInRow(
                  normalizePlanSectionHiddenInRow(
                    normalizePlanSectionCollapsedInRow(
                      normalizePlanSectionOrderInRow(
                        normalizeObjectiveCustomSectionsInRow(
                          normalizeObjectiveSectionHiddenInRow(
                            normalizeObjectiveSectionCollapsedInRow(
                              normalizeObjectiveSectionOrderInRow(
                                normalizeSubjectiveSectionHiddenInRow(
                                  normalizeSubjectiveSectionCollapsedInRow(
                                    normalizeSubjectiveSectionOrderInRow(
                                      normalizeSubjectiveCustomSubsectionsInRow(
                                        normalizeUserTemplatesInRow(
                                          normalizeServiceOfferingsInRow(row)
                                        )
                                      )
                                    )
                                  )
                                )
                              )
                            )
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );
}

export type MatcherHintsReplacePayload = {
  keywords: string;
  include_when: string;
  exclude_when: string;
};

/**
 * Replace `matcher_hints` on one catalog offering (same fields as practice setup) and persist.
 * Skips write if trimmed values match the row. No PHI in hints.
 * @returns whether `doctor_settings.service_offerings_json` was updated.
 */
export async function setMatcherHintsOnDoctorCatalogOffering(
  doctorId: string,
  correlationId: string,
  serviceKey: string,
  hints: MatcherHintsReplacePayload
): Promise<boolean> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new InternalError('Database not available');
  }

  const { data: row, error: selErr } = await supabase
    .from('doctor_settings')
    .select('service_offerings_json')
    .eq('doctor_id', doctorId)
    .maybeSingle();

  if (selErr) handleSupabaseError(selErr, correlationId);
  if (!row?.service_offerings_json) {
    throw new ValidationError('Practice has no service catalog');
  }

  const previousCatalog = safeParseServiceCatalogV1FromDb(
    row.service_offerings_json as unknown,
    doctorId
  );
  if (!previousCatalog) {
    throw new ValidationError('Invalid service catalog');
  }

  const keyNorm = serviceKey.trim().toLowerCase();
  const idx = previousCatalog.services.findIndex(
    (s) => s.service_key.trim().toLowerCase() === keyNorm
  );
  if (idx < 0) {
    throw new ValidationError('Service not found in catalog');
  }

  const offering = previousCatalog.services[idx]!;
  const kw = hints.keywords.trim();
  const inc = hints.include_when.trim();
  const exc = hints.exclude_when.trim();

  const prev = offering.matcher_hints;
  const unchanged =
    (prev?.keywords ?? '') === kw &&
    (prev?.include_when ?? '') === inc &&
    (prev?.exclude_when ?? '') === exc;
  if (unchanged) {
    return false;
  }

  const newHints: ServiceMatcherHintsV1 = {};
  if (kw) newHints.keywords = kw;
  if (inc) newHints.include_when = inc;
  if (exc) newHints.exclude_when = exc;

  const nextOffering = {
    ...offering,
    matcher_hints: Object.keys(newHints).length > 0 ? newHints : undefined,
  };
  const nextServices = [...previousCatalog.services];
  nextServices[idx] = nextOffering;
  const incoming: ServiceCatalogV1 = { ...previousCatalog, services: nextServices };

  const hydrated = hydrateServiceCatalogServiceIds(doctorId, incoming);
  const strict = serviceCatalogV1Schema.safeParse(hydrated);
  if (!strict.success) {
    const first = strict.error.issues[0];
    throw new ValidationError(
      first ? `${first.path.join('.')}: ${first.message}` : 'Invalid catalog after hint update'
    );
  }

  const merged = mergeServiceCatalogOnSave(doctorId, strict.data, previousCatalog);

  const { error: updErr } = await supabase
    .from('doctor_settings')
    .update({ service_offerings_json: merged })
    .eq('doctor_id', doctorId);

  if (updErr) handleSupabaseError(updErr, correlationId);
  return true;
}

export type MatcherHintsAppendPayload = {
  keywords?: string;
  include_when?: string;
  exclude_when?: string;
};

/**
 * Append a single patient-style example phrase to an existing `examples[]` list,
 * honoring the schema caps from `serviceMatcherHintsV1Schema`:
 *   - {@link MATCHER_HINT_EXAMPLE_MAX_CHARS} per entry (truncate on overflow);
 *   - {@link MATCHER_HINT_EXAMPLES_MAX_COUNT} entries total (FIFO eviction).
 *
 * Trim + case-insensitive dedupe on the merged fragment vs every existing entry —
 * staff repeatedly clicking the same correction in the review inbox must not bloat
 * the list nor produce a redundant DB write (the caller treats `changed: false` as
 * "skip the update entirely" — same idempotency contract as the legacy path).
 *
 * **Eviction strategy:** when adding the new fragment would exceed the 24-entry cap,
 * we drop the **oldest** entry (`shift()`). Rationale captured in Task 13's Decision
 * log: corrections from this week are more relevant than corrections from last
 * quarter; alternative provenance-aware eviction (drop oldest *learner-added* entry
 * only) would require a per-entry source field — deliberately deferred until we
 * have a UI badge to surface that provenance to the doctor.
 *
 * Pure / no I/O — easy to unit-test in isolation.
 */
export function appendExamplesEntry(
  existing: readonly string[],
  fragment: string,
  maxCount: number = MATCHER_HINT_EXAMPLES_MAX_COUNT,
  maxLen: number = MATCHER_HINT_EXAMPLE_MAX_CHARS
): { next: string[]; changed: boolean } {
  const trimmed = fragment.trim().slice(0, maxLen);
  if (!trimmed) {
    return { next: [...existing], changed: false };
  }
  const lowered = trimmed.toLowerCase();
  if (existing.some((e) => e.trim().toLowerCase() === lowered)) {
    return { next: [...existing], changed: false };
  }
  const next = [...existing, trimmed];
  while (next.length > maxCount) next.shift();
  return { next, changed: true };
}

/**
 * Append plain-language fragments to the `matcher_hints` of one catalog offering and
 * persist the result. Unlike `setMatcherHintsOnDoctorCatalogOffering` (full replace),
 * this is the **staff-feedback learning writer** invoked when staff corrects a service
 * routing on the review inbox — the patient's sanitized complaint fragment is appended
 * to the **destination** service's matcher hints (so future routing learns from the
 * correction) and the source service's `exclude_when` (so it doesn't repeat the
 * mistake). Empty / whitespace-only fields in `patch` are ignored; idempotent on
 * repeat corrections.
 *
 * **Routing v2 contract (Plan 19-04, Task 13 — un-defers the Task-04 hold):**
 *   - **v2 branch** — when `offering.matcher_hints.examples?.length > 0`, the
 *     fragment is collapsed into a single `examples[]` entry (preferring `inc` over
 *     `kw` since `examples` is example-phrase-shaped, not keyword-token-shaped) via
 *     {@link appendExamplesEntry}. Existing legacy `keywords` / `include_when` are
 *     preserved **byte-identical** — we never re-introduce dual-write here even on
 *     mixed-shape rows. `exclude_when` flows through {@link appendMatcherHintFields}'s
 *     single-string semicolon merge regardless of branch (same field in v1 and v2).
 *   - **Legacy fallback** — when `examples` is absent or empty, the original
 *     {@link appendMatcherHintFields} path runs unchanged. This stays for
 *     not-yet-migrated rows; doctors can graduate them via the Task 07 per-card
 *     "Convert to example phrases" CTA.
 *
 * Pre-Task-13 this function unconditionally targeted the legacy fields, which meant
 * Task 06's editor + Task 11's AI suggest produced v2 cards but staff corrections
 * landed in the legacy fields right alongside — silent dual-write, the exact problem
 * Routing v2 exists to remove. The deferral was safe to hold until Tasks 06 + 11
 * shipped because the reader path went through {@link resolveMatcherRouting} from
 * Task 03 onward and tolerated either shape.
 *
 * @returns whether `doctor_settings.service_offerings_json` was updated.
 */
export async function appendMatcherHintsOnDoctorCatalogOffering(
  doctorId: string,
  correlationId: string,
  serviceKey: string,
  patch: MatcherHintsAppendPayload
): Promise<boolean> {
  const kw = patch.keywords?.trim() ?? '';
  const inc = patch.include_when?.trim() ?? '';
  const exc = patch.exclude_when?.trim() ?? '';
  if (!kw && !inc && !exc) {
    return false;
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new InternalError('Database not available');
  }

  const { data: row, error: selErr } = await supabase
    .from('doctor_settings')
    .select('service_offerings_json')
    .eq('doctor_id', doctorId)
    .maybeSingle();

  if (selErr) handleSupabaseError(selErr, correlationId);
  if (!row?.service_offerings_json) {
    throw new ValidationError('Practice has no service catalog');
  }

  const previousCatalog = safeParseServiceCatalogV1FromDb(
    row.service_offerings_json as unknown,
    doctorId
  );
  if (!previousCatalog) {
    throw new ValidationError('Invalid service catalog');
  }

  const keyNorm = serviceKey.trim().toLowerCase();
  const idx = previousCatalog.services.findIndex(
    (s) => s.service_key.trim().toLowerCase() === keyNorm
  );
  if (idx < 0) {
    throw new ValidationError('Service not found in catalog');
  }

  const offering = previousCatalog.services[idx]!;
  const existingHints = offering.matcher_hints;
  const existingExamples = existingHints?.examples ?? [];
  const usingV2 = existingExamples.length > 0;

  let nextHints: ServiceMatcherHintsV1 | undefined;
  if (usingV2) {
    /**
     * v2 branch (Task 13).
     *
     * - Collapse the legacy-shaped patch (`kw` token-style + `inc` phrase-style)
     *   into a single `examples[]` entry. v2 has no asymmetry between the two —
     *   both are patient-style phrases — so we prefer `inc` (already phrase-shaped)
     *   and fall back to `kw` if only that's set. The caller's
     *   {@link sanitizeHintAppendPatch} usually populates `inc` from the patient's
     *   complaint fragment, so `inc || kw` is the intuitive precedence.
     * - Preserve any pre-existing legacy `keywords` / `include_when` strings
     *   **byte-identical** (mixed-shape defense — re-touching them here would
     *   re-introduce dual-write, the exact problem Task 11 + Task 13 exist to
     *   remove). The reader path via {@link resolveMatcherRouting} ignores legacy
     *   fields when `examples[]` is non-empty, so the un-migrated text is inert
     *   until the doctor explicitly converts via the Task 07 per-card CTA.
     * - `exclude_when` flows through {@link appendMatcherHintFields}'s single-string
     *   merge regardless of branch — same field in v1 and v2 shapes.
     */
    const fragment = inc || kw;
    const { next: nextExamples, changed: examplesChanged } = fragment
      ? appendExamplesEntry(existingExamples, fragment)
      : { next: [...existingExamples], changed: false };

    const mergedExclude = exc
      ? appendMatcherHintFields(
          { exclude_when: existingHints?.exclude_when },
          { exclude_when: exc }
        ).exclude_when
      : existingHints?.exclude_when;
    const excludeChanged = (existingHints?.exclude_when ?? '') !== (mergedExclude ?? '');

    if (!examplesChanged && !excludeChanged) {
      return false;
    }

    nextHints = {
      ...(existingHints ?? {}),
      examples: nextExamples,
    };
    if (mergedExclude) {
      nextHints.exclude_when = mergedExclude;
    } else {
      delete nextHints.exclude_when;
    }
  } else {
    const merged = appendMatcherHintFields(existingHints, {
      keywords: kw || undefined,
      include_when: inc || undefined,
      exclude_when: exc || undefined,
    });

    const unchanged =
      (existingHints?.keywords ?? '') === (merged.keywords ?? '') &&
      (existingHints?.include_when ?? '') === (merged.include_when ?? '') &&
      (existingHints?.exclude_when ?? '') === (merged.exclude_when ?? '');
    if (unchanged) {
      return false;
    }

    nextHints = Object.keys(merged).length > 0 ? merged : undefined;
  }

  const nextOffering = { ...offering, matcher_hints: nextHints };
  const nextServices = [...previousCatalog.services];
  nextServices[idx] = nextOffering;
  const incoming: ServiceCatalogV1 = { ...previousCatalog, services: nextServices };

  const hydrated = hydrateServiceCatalogServiceIds(doctorId, incoming);
  const strict = serviceCatalogV1Schema.safeParse(hydrated);
  if (!strict.success) {
    const first = strict.error.issues[0];
    throw new ValidationError(
      first ? `${first.path.join('.')}: ${first.message}` : 'Invalid catalog after hint append'
    );
  }

  const mergedCatalog = mergeServiceCatalogOnSave(doctorId, strict.data, previousCatalog);

  const { error: updErr } = await supabase
    .from('doctor_settings')
    .update({ service_offerings_json: mergedCatalog })
    .eq('doctor_id', doctorId);

  if (updErr) handleSupabaseError(updErr, correlationId);
  return true;
}

/** Payload for partial update of doctor settings. */
export interface UpdateDoctorSettingsPayload {
  practice_name?: string | null;
  /** migration 241. Omit to keep or generate. A taken slug is a conflict. */
  public_slug?: string | null;
  timezone?: string;
  slot_interval_minutes?: number;
  max_advance_booking_days?: number;
  min_advance_hours?: number;
  business_hours_summary?: string | null;
  cancellation_policy_hours?: number | null;
  max_appointments_per_day?: number | null;
  booking_buffer_minutes?: number | null;
  welcome_message?: string | null;
  specialty?: string | null;
  social_enquiries?: SocialEnquiries;
  address_summary?: string | null;
  /** migration 240. false withholds the street from Instagram. NULL keeps share-if-set. */
  share_address_on_instagram?: boolean | null;
  consultation_types?: string | null;
  /** SFU-01 / SFU-11: structured catalog; merged + normalized before persist. */
  service_offerings_json?: ServiceCatalogV1 | null;
  /** SFU-14: replace entire user template library, or null to clear. */
  service_catalog_templates_json?:
    | import('../utils/service-catalog-schema').ServiceCatalogTemplatesJsonV1
    | null;
  default_notes?: string | null;
  /**
   * Appointment fee in smallest unit (paise INR, cents USD). e.g. 50000 = ₹500.
   * @deprecated Plan 03 · Task 11 — PATCH the catalog (`service_offerings_json`)
   * instead for multi-service doctors; for single-fee doctors, Task 09 rebuilds
   * the catalog from this field automatically. Planned removal: **Phase 3**
   * (see
   * `docs/Work/Architecture/legacy-appointment-fee-minor-deprecation.md`).
   */
  appointment_fee_minor?: number | null;
  /** Currency code e.g. INR, USD */
  appointment_fee_currency?: string | null;
  /** DEPRECATED billing P0 — accepted on PATCH, ignored for money movement. */
  payout_schedule?: PayoutSchedule | null;
  /** DEPRECATED billing P0 — accepted on PATCH, ignored for money movement. */
  payout_minor?: number | null;
  /** OPD scheduling mode (e-task-opd-01). */
  opd_mode?: OpdMode;
  /** Optional JSON policies (grace, queue caps). */
  opd_policies?: Record<string, unknown> | null;
  /** RBH-09: Pause automated Instagram DM + comment outreach. */
  instagram_receptionist_paused?: boolean;
  /** Optional custom DM when paused (nullable to clear). */
  instagram_receptionist_pause_message?: string | null;
  /**
   * Plan 03 · Task 08: catalog-charging mode. `null` clears the field (only
   * meaningful for doctors who haven't picked yet). Unknown values are 400s.
   * Strictly data-only in Task 08 — Task 09 hooks into PATCH to materialize /
   * back up `service_offerings_json` when this flag flips.
   */
  catalog_mode?: CatalogMode | null;
  /** pf-09: post-wrap-up routing preference. */
  patient_flow_advance?: PatientFlowAdvance;
  /** pf-09: opt-in auto-no-show timer (minutes). NULL clears = off. */
  auto_no_show_after_min?: number | null;
  /** R-MOD-full: global cockpit template pin. `null` clears = auto-select. */
  cockpit_template_override?: CockpitTemplateOverride | null;
  /** subj-21: per-doctor default custom subjective subsections (replaces entire array). */
  subjective_custom_subsections?: CustomSubsection[];
  /** subj-24: per-doctor default Subjective-tab section order (replaces entire array). */
  subjective_section_order?: string[];
  /** subj-28: per-doctor default Subjective-tab section collapse map (replaces entire object). */
  subjective_section_collapsed?: Record<string, boolean>;
  /** subj-32: per-doctor hidden Subjective-tab section set (replaces entire array). */
  subjective_section_hidden?: string[];
  /** obj-10: per-doctor default Objective-tab section order (replaces entire array). */
  objective_section_order?: string[];
  /** obj-10: per-doctor default Objective-tab section collapse map (replaces entire object). */
  objective_section_collapsed?: Record<string, boolean>;
  /** obj-10: per-doctor hidden Objective-tab section set (replaces entire array). */
  objective_section_hidden?: string[];
  /** obj-10: per-doctor default custom Objective-tab sections (replaces entire array). */
  objective_custom_sections?: CustomSubsection[];
  /** plan chrome: per-doctor default Plan-tab section order (replaces entire array). */
  plan_section_order?: string[];
  /** plan chrome: per-doctor default Plan-tab section collapse map (replaces entire object). */
  plan_section_collapsed?: Record<string, boolean>;
  /** plan chrome: per-doctor hidden Plan-tab section set (replaces entire array). */
  plan_section_hidden?: string[];
  /** assessment chrome: per-doctor default Assessment-tab section order (replaces entire array). */
  assessment_section_order?: string[];
  /** assessment chrome: per-doctor default Assessment-tab section collapse map (replaces entire object). */
  assessment_section_collapsed?: Record<string, boolean>;
  /** assessment chrome: per-doctor hidden Assessment-tab section set (replaces entire array). */
  assessment_section_hidden?: string[];
  /** prescribe-pad: Prescribe page or SOAP tabs. */
  visit_writing_mode?: VisitWritingMode;
  /** prescribe-pad: Prescribe page section order (replaces entire array). */
  prescribe_section_order?: string[];
  /** prescribe-pad: Prescribe page hidden sections (replaces entire array). */
  prescribe_section_hidden?: string[];
  /** Exam cards kept on the Examination section, in order (replaces entire array). */
  exam_cards?: string[];
  /** assessment-plan-custom-sections: per-doctor default custom Assessment sections (replaces entire array). */
  assessment_custom_sections?: CustomSubsection[];
  /** assessment-plan-custom-sections: per-doctor default custom Plan sections (replaces entire array). */
  plan_custom_sections?: CustomSubsection[];
  /** vit-14: per-doctor custom-vital definitions (replaces entire array). */
  vitals_custom?: CustomVitalDef[];
  /** vit-07: per-doctor hidden vitals set (replaces entire array). */
  vitals_hidden?: string[];
  /** plan-investigations-library: per-doctor custom investigation orders. */
  investigations_custom_orders?: DoctorInvestigationCustomOrder[];
  /** clinic-branding-v1: degrees / qualifications line on the letterhead. */
  qualifications?: string | null;
  letterhead_preset?: import('../types/letterhead').LetterheadPreset;
  letterhead_accent_color?: string | null;
  letterhead_chrome_color?: string | null;
  letterhead_patient_color?: string | null;
  page_size?: import('../types/letterhead').LetterheadPageSize;
  preprint_margin_top_mm?: number;
  preprint_margin_bottom_mm?: number;
  header_height_mm?: number;
  footer_height_mm?: number;
  page_margin_top_mm?: number;
  page_margin_right_mm?: number;
  page_margin_bottom_mm?: number;
  page_margin_left_mm?: number;
  logo_size?: import('../types/letterhead').LetterheadLogoSize;
  patient_identity_preset?: import('../types/letterhead').PatientIdentityPreset;
  show_patient_phone?: boolean;
  show_patient_guardian?: boolean;
  show_patient_mrn?: boolean;
  show_patient_address?: boolean;
  letterhead_footer_line?: string | null;
  hide_halo_credit?: boolean;
  letterhead_background_preset?: import('../types/letterhead').LetterheadBackgroundPreset;
  letterhead_background_opacity?: number;
  letterhead_header_fit?: import('../types/letterhead').LetterheadImageFit;
  letterhead_footer_fit?: import('../types/letterhead').LetterheadImageFit;
  letterhead_background_fit?: import('../types/letterhead').LetterheadImageFit;
  letterhead_header_text_size?: import('../types/letterhead').LetterheadTextSize;
  letterhead_patient_text_size?: import('../types/letterhead').LetterheadTextSize;
  letterhead_body_text_size?: import('../types/letterhead').LetterheadTextSize;
}

/**
 * Update doctor settings (partial update, upsert).
 * Validates ownership and slot_interval_minutes.
 *
 * @param doctorId - Doctor ID (must match userId)
 * @param userId - Authenticated user ID
 * @param payload - Fields to update (partial)
 * @param correlationId - Request correlation ID
 * @returns Updated doctor settings row
 */
export async function updateDoctorSettings(
  doctorId: string,
  userId: string,
  payload: UpdateDoctorSettingsPayload,
  correlationId: string
): Promise<DoctorSettingsRow> {
  validateOwnership(doctorId, userId);

  // ver-05: unverified doctors cannot unpause the Instagram receptionist
  // (connected-but-paused must stay paused until license verification clears).
  if (payload.instagram_receptionist_paused === false) {
    const verified = await isDoctorVerified(doctorId, correlationId);
    if (!verified) {
      throw new DoctorNotVerifiedError(
        'Verify your medical registration before activating the Instagram receptionist. Open Get verified in the dashboard.'
      );
    }
  }

  if (
    payload.slot_interval_minutes !== undefined &&
    (payload.slot_interval_minutes < SLOT_INTERVAL_MIN ||
      payload.slot_interval_minutes > SLOT_INTERVAL_MAX)
  ) {
    throw new ValidationError('slot_interval_minutes must be between 1 and 60');
  }
  if (
    payload.appointment_fee_minor !== undefined &&
    payload.appointment_fee_minor !== null &&
    (payload.appointment_fee_minor < 0 || !Number.isInteger(payload.appointment_fee_minor))
  ) {
    throw new ValidationError('appointment_fee_minor must be a non-negative integer (paise/cents)');
  }
  if (
    payload.appointment_fee_currency !== undefined &&
    payload.appointment_fee_currency !== null &&
    !/^[A-Z]{3}$/.test(payload.appointment_fee_currency)
  ) {
    throw new ValidationError('appointment_fee_currency must be a 3-letter code (e.g. INR, USD)');
  }
  if (
    payload.payout_schedule !== undefined &&
    payload.payout_schedule !== null &&
    !['per_appointment', 'daily', 'weekly', 'monthly'].includes(payload.payout_schedule)
  ) {
    throw new ValidationError(
      'payout_schedule must be one of: per_appointment, daily, weekly, monthly'
    );
  }
  if (
    payload.payout_minor !== undefined &&
    payload.payout_minor !== null &&
    (payload.payout_minor < 0 || !Number.isInteger(payload.payout_minor))
  ) {
    throw new ValidationError('payout_minor must be a non-negative integer (paise)');
  }
  if (
    payload.opd_mode !== undefined &&
    payload.opd_mode !== null &&
    !['slot', 'queue'].includes(payload.opd_mode)
  ) {
    throw new ValidationError('opd_mode must be slot or queue');
  }
  if (
    payload.instagram_receptionist_pause_message !== undefined &&
    payload.instagram_receptionist_pause_message !== null &&
    payload.instagram_receptionist_pause_message.length > 500
  ) {
    throw new ValidationError(
      'instagram_receptionist_pause_message must be at most 500 characters'
    );
  }
  if (
    payload.catalog_mode !== undefined &&
    payload.catalog_mode !== null &&
    !(CATALOG_MODES as readonly string[]).includes(payload.catalog_mode)
  ) {
    throw new ValidationError(`catalog_mode must be one of: ${CATALOG_MODES.join(', ')}`);
  }
  if (
    payload.patient_flow_advance !== undefined &&
    !(PATIENT_FLOW_ADVANCE_VALUES as readonly string[]).includes(payload.patient_flow_advance)
  ) {
    throw new ValidationError(
      `patient_flow_advance must be one of: ${PATIENT_FLOW_ADVANCE_VALUES.join(', ')}`
    );
  }
  if (
    payload.auto_no_show_after_min !== undefined &&
    payload.auto_no_show_after_min !== null &&
    (!Number.isInteger(payload.auto_no_show_after_min) ||
      payload.auto_no_show_after_min < AUTO_NO_SHOW_AFTER_MIN_MIN ||
      payload.auto_no_show_after_min > AUTO_NO_SHOW_AFTER_MIN_MAX)
  ) {
    throw new ValidationError(
      `auto_no_show_after_min must be an integer in [${AUTO_NO_SHOW_AFTER_MIN_MIN}, ${AUTO_NO_SHOW_AFTER_MIN_MAX}] or null`
    );
  }
  if (
    payload.cockpit_template_override !== undefined &&
    payload.cockpit_template_override !== null &&
    !(COCKPIT_TEMPLATE_OVERRIDE_VALUES as readonly string[]).includes(
      payload.cockpit_template_override
    )
  ) {
    throw new ValidationError(
      `cockpit_template_override must be one of: ${COCKPIT_TEMPLATE_OVERRIDE_VALUES.join(', ')}`
    );
  }

  if (payload.subjective_custom_subsections !== undefined) {
    const parsed = subjectiveCustomSubsectionsDefaultSchema.safeParse(
      payload.subjective_custom_subsections
    );
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid subjective_custom_subsections');
    }
    // Normalise the validated tree to the canonical CustomSubsection shape
    // (children/body are optional in the zod output but required downstream).
    payload.subjective_custom_subsections = parsed.data.map((section) => ({
      id: section.id,
      title: section.title,
      body: section.body ?? null,
      children: (section.children ?? []).map((child) => ({
        id: child.id,
        title: child.title,
        body: child.body ?? null,
      })),
    }));
  }

  if (payload.subjective_section_order !== undefined) {
    const parsed = subjectiveSectionOrderSchema.safeParse(payload.subjective_section_order);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid subjective_section_order');
    }
    payload.subjective_section_order = parsed.data;
  }

  if (payload.subjective_section_collapsed !== undefined) {
    const parsed = subjectiveSectionCollapsedSchema.safeParse(payload.subjective_section_collapsed);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid subjective_section_collapsed');
    }
    payload.subjective_section_collapsed = parsed.data;
  }

  if (payload.subjective_section_hidden !== undefined) {
    const parsed = subjectiveSectionHiddenSchema.safeParse(payload.subjective_section_hidden);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid subjective_section_hidden');
    }
    payload.subjective_section_hidden = parsed.data;
  }

  if (payload.objective_section_order !== undefined) {
    const parsed = objectiveSectionOrderSchema.safeParse(payload.objective_section_order);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid objective_section_order');
    }
    payload.objective_section_order = parsed.data;
  }

  if (payload.objective_section_collapsed !== undefined) {
    const parsed = objectiveSectionCollapsedSchema.safeParse(payload.objective_section_collapsed);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid objective_section_collapsed');
    }
    payload.objective_section_collapsed = parsed.data;
  }

  if (payload.objective_section_hidden !== undefined) {
    const parsed = objectiveSectionHiddenSchema.safeParse(payload.objective_section_hidden);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid objective_section_hidden');
    }
    payload.objective_section_hidden = parsed.data;
  }

  if (payload.plan_section_order !== undefined) {
    const parsed = planSectionOrderSchema.safeParse(payload.plan_section_order);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid plan_section_order');
    }
    payload.plan_section_order = parsed.data;
  }

  if (payload.plan_section_collapsed !== undefined) {
    const parsed = planSectionCollapsedSchema.safeParse(payload.plan_section_collapsed);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid plan_section_collapsed');
    }
    payload.plan_section_collapsed = parsed.data;
  }

  if (payload.plan_section_hidden !== undefined) {
    const parsed = planSectionHiddenSchema.safeParse(payload.plan_section_hidden);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid plan_section_hidden');
    }
    payload.plan_section_hidden = parsed.data;
  }

  if (payload.assessment_section_order !== undefined) {
    const parsed = assessmentSectionOrderSchema.safeParse(payload.assessment_section_order);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid assessment_section_order');
    }
    payload.assessment_section_order = parsed.data;
  }

  if (payload.assessment_section_collapsed !== undefined) {
    const parsed = assessmentSectionCollapsedSchema.safeParse(payload.assessment_section_collapsed);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid assessment_section_collapsed');
    }
    payload.assessment_section_collapsed = parsed.data;
  }

  if (payload.assessment_section_hidden !== undefined) {
    const parsed = assessmentSectionHiddenSchema.safeParse(payload.assessment_section_hidden);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid assessment_section_hidden');
    }
    payload.assessment_section_hidden = parsed.data;
  }

  if (payload.visit_writing_mode !== undefined) {
    const parsed = visitWritingModeSchema.safeParse(payload.visit_writing_mode);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid visit_writing_mode');
    }
    payload.visit_writing_mode = parsed.data;
  }

  if (payload.prescribe_section_order !== undefined) {
    const parsed = prescribeSectionOrderSchema.safeParse(payload.prescribe_section_order);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid prescribe_section_order');
    }
    payload.prescribe_section_order = parsed.data;
  }

  if (payload.prescribe_section_hidden !== undefined) {
    const parsed = prescribeSectionHiddenSchema.safeParse(payload.prescribe_section_hidden);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid prescribe_section_hidden');
    }
    payload.prescribe_section_hidden = parsed.data;
  }

  if (payload.exam_cards !== undefined) {
    const parsed = examCardsSchema.safeParse(payload.exam_cards);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid exam_cards');
    }
    payload.exam_cards = parsed.data;
  }

  if (payload.objective_custom_sections !== undefined) {
    const parsed = objectiveCustomSectionsSchema.safeParse(payload.objective_custom_sections);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid objective_custom_sections');
    }
    payload.objective_custom_sections = parsed.data.map((section) => ({
      id: section.id,
      title: section.title,
      body: section.body ?? null,
      children: (section.children ?? []).map((child) => ({
        id: child.id,
        title: child.title,
        body: child.body ?? null,
      })),
    }));
  }

  if (payload.assessment_custom_sections !== undefined) {
    const parsed = objectiveCustomSectionsSchema.safeParse(payload.assessment_custom_sections);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid assessment_custom_sections');
    }
    payload.assessment_custom_sections = parsed.data.map((section) => ({
      id: section.id,
      title: section.title,
      body: section.body ?? null,
      children: (section.children ?? []).map((child) => ({
        id: child.id,
        title: child.title,
        body: child.body ?? null,
      })),
    }));
  }

  if (payload.plan_custom_sections !== undefined) {
    const parsed = objectiveCustomSectionsSchema.safeParse(payload.plan_custom_sections);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid plan_custom_sections');
    }
    payload.plan_custom_sections = parsed.data.map((section) => ({
      id: section.id,
      title: section.title,
      body: section.body ?? null,
      children: (section.children ?? []).map((child) => ({
        id: child.id,
        title: child.title,
        body: child.body ?? null,
      })),
    }));
  }

  if (payload.vitals_custom !== undefined) {
    const parsed = vitalsCustomSchema.safeParse(payload.vitals_custom);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid vitals_custom');
    }
    payload.vitals_custom = parsed.data;
  }

  if (payload.investigations_custom_orders !== undefined) {
    const parsed = investigationsCustomOrdersSchema.safeParse(payload.investigations_custom_orders);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid investigations_custom_orders');
    }
    payload.investigations_custom_orders = parsed.data;
  }

  if (payload.vitals_hidden !== undefined) {
    const parsed = vitalsHiddenSchema.safeParse(payload.vitals_hidden);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new ValidationError(first?.message ?? 'Invalid vitals_hidden');
    }
    payload.vitals_hidden = parsed.data;
  }

  if (payload.opd_policies !== undefined && payload.opd_policies !== null) {
    const modeSchedule = payload.opd_policies.mode_schedule;
    if (modeSchedule !== undefined) {
      const { validateModeSchedule } = await import('../utils/validation');
      const validated = validateModeSchedule(modeSchedule);
      if (!validated.ok) {
        throw new ValidationError(validated.error);
      }
      payload.opd_policies = {
        ...payload.opd_policies,
        mode_schedule: validated.value,
      };
    }
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new InternalError('Database not available');
  }

  const updateData: Record<string, unknown> = {};
  const allowedKeys: (keyof UpdateDoctorSettingsPayload)[] = [
    'practice_name',
    'public_slug',
    'timezone',
    'slot_interval_minutes',
    'max_advance_booking_days',
    'min_advance_hours',
    'business_hours_summary',
    'cancellation_policy_hours',
    'max_appointments_per_day',
    'booking_buffer_minutes',
    'welcome_message',
    'specialty',
    'social_enquiries',
    'address_summary',
    'share_address_on_instagram',
    'consultation_types',
    'default_notes',
    'appointment_fee_minor',
    'appointment_fee_currency',
    'payout_schedule',
    'payout_minor',
    'opd_mode',
    'opd_policies',
    'instagram_receptionist_paused',
    'instagram_receptionist_pause_message',
    'catalog_mode',
    'patient_flow_advance',
    'auto_no_show_after_min',
    'cockpit_template_override',
    'subjective_custom_subsections',
    'subjective_section_order',
    'subjective_section_collapsed',
    'subjective_section_hidden',
    'objective_section_order',
    'objective_section_collapsed',
    'objective_section_hidden',
    'objective_custom_sections',
    'plan_section_order',
    'plan_section_collapsed',
    'plan_section_hidden',
    'assessment_section_order',
    'assessment_section_collapsed',
    'assessment_section_hidden',
    'visit_writing_mode',
    'prescribe_section_order',
    'prescribe_section_hidden',
    'exam_cards',
    'assessment_custom_sections',
    'plan_custom_sections',
    'vitals_custom',
    'vitals_hidden',
    'investigations_custom_orders',
    'qualifications',
    'letterhead_preset',
    'letterhead_accent_color',
    'letterhead_chrome_color',
    'letterhead_patient_color',
    'page_size',
    'preprint_margin_top_mm',
    'preprint_margin_bottom_mm',
    'header_height_mm',
    'footer_height_mm',
    'page_margin_top_mm',
    'page_margin_right_mm',
    'page_margin_bottom_mm',
    'page_margin_left_mm',
    'logo_size',
    'patient_identity_preset',
    'show_patient_phone',
    'show_patient_guardian',
    'show_patient_mrn',
    'show_patient_address',
    'letterhead_footer_line',
    'hide_halo_credit',
    'letterhead_background_preset',
    'letterhead_background_opacity',
    'letterhead_header_fit',
    'letterhead_footer_fit',
    'letterhead_background_fit',
    'letterhead_header_text_size',
    'letterhead_patient_text_size',
    'letterhead_body_text_size',
  ];
  for (const key of allowedKeys) {
    if (key in payload) {
      (updateData as Record<string, unknown>)[key] = (payload as Record<string, unknown>)[key];
    }
  }

  if ('header_height_mm' in payload || 'footer_height_mm' in payload) {
    const { data: heightRow } = await supabase
      .from('doctor_settings')
      .select('header_height_mm, footer_height_mm')
      .eq('doctor_id', doctorId)
      .maybeSingle();
    const current = heightRow as { header_height_mm?: number; footer_height_mm?: number } | null;
    const nextH = payload.header_height_mm ?? current?.header_height_mm ?? 35;
    const nextF = payload.footer_height_mm ?? current?.footer_height_mm ?? 20;
    if (nextH + nextF > 100) {
      throw new ValidationError('Header and footer heights together must be 100 mm or less');
    }
  }

  // Plan 03 · Task 09: single pre-fetch for (a) existence, (b) catalog merge,
  // (c) single-fee sync triggers. Pull every field any downstream branch needs.
  // Cast via `unknown` — Supabase's inline multi-column select returns an
  // opaque `GenericStringError` type; the SELECT columns are known-good here.
  const { data: existingRowRaw } = await supabase
    .from('doctor_settings')
    .select(
      'doctor_id, catalog_mode, appointment_fee_minor, consultation_types, ' +
        'practice_name, public_slug, service_offerings_json'
    )
    .eq('doctor_id', doctorId)
    .maybeSingle();
  const existingRow = (existingRowRaw as unknown as SingleFeeSyncExistingRow | null) ?? null;

  if ('service_offerings_json' in payload) {
    if (payload.service_offerings_json === null) {
      updateData.service_offerings_json = null;
    } else {
      const previousCatalog = existingRow?.service_offerings_json
        ? safeParseServiceCatalogV1FromDb(existingRow.service_offerings_json as unknown, doctorId)
        : null;
      const incomingLoose = parseServiceCatalogIncoming(payload.service_offerings_json);
      const incomingHydrated = hydrateServiceCatalogServiceIds(
        doctorId,
        incomingLoose as ServiceCatalogV1
      );
      const incStrict = serviceCatalogV1Schema.safeParse(incomingHydrated);
      if (!incStrict.success) {
        const first = incStrict.error.issues[0];
        throw new ValidationError(
          first ? `${first.path.join('.')}: ${first.message}` : 'Invalid service_offerings_json'
        );
      }
      const merged = mergeServiceCatalogOnSave(doctorId, incStrict.data, previousCatalog);
      updateData.service_offerings_json = merged;
    }
  }

  if ('service_catalog_templates_json' in payload) {
    if (payload.service_catalog_templates_json === null) {
      updateData.service_catalog_templates_json = null;
    } else {
      const tpl = serviceCatalogTemplatesJsonSchema.safeParse(
        payload.service_catalog_templates_json
      );
      if (!tpl.success) {
        const first = tpl.error.issues[0];
        throw new ValidationError(
          first
            ? `${first.path.join('.')}: ${first.message}`
            : 'Invalid service_catalog_templates_json'
        );
      }
      updateData.service_catalog_templates_json = tpl.data;
    }
  }

  // Plan 03 · Task 09: sync `service_offerings_json` with the single-fee builder
  // when any of (mode flip → single_fee, appointment_fee_minor change in
  // single_fee, consultation_types change in single_fee) fires. Skips when the
  // same PATCH already supplied an explicit catalog — caller wins.
  const singleFeeSync = computeSingleFeeCatalogSyncUpdate({
    doctorId,
    payload,
    existingRow,
  });
  if (singleFeeSync.didSync) {
    updateData.service_offerings_json = singleFeeSync.newServiceOfferingsJson;
  }

  const slugRow = existingRowRaw as {
    public_slug?: string | null;
    practice_name?: string | null;
  } | null;
  const practiceNameForSlug =
    'practice_name' in payload ? (payload.practice_name ?? null) : (slugRow?.practice_name ?? null);
  const currentSlug = slugRow?.public_slug?.trim() ? slugRow.public_slug : null;
  const requestedSlug = 'public_slug' in payload ? payload.public_slug : undefined;
  if (requestedSlug !== undefined || !currentSlug) {
    const explicit =
      requestedSlug != null && requestedSlug.trim() !== ''
        ? requestedSlug.trim().toLowerCase()
        : null;
    const base =
      explicit && isPublicSlugShape(explicit)
        ? explicit
        : (slugBaseFromPracticeName(practiceNameForSlug) ?? fallbackPublicSlug(doctorId));
    const taken =
      explicit && !isPublicSlugShape(explicit)
        ? new Set<string>()
        : await slugsTakenByOthers(supabase, doctorId, base, correlationId);
    const decision = resolvePublicSlug({
      doctorId,
      practiceName: practiceNameForSlug,
      currentSlug,
      requested: requestedSlug,
      takenByOthers: taken,
    });
    if (!decision.ok) {
      if (decision.reason === 'taken') {
        throw new ConflictError('That booking link is already used by another practice.');
      }
      throw new ValidationError(
        'Booking link must be 3–48 characters: lowercase letters, numbers, and hyphens'
      );
    }
    if (decision.changed) {
      updateData.public_slug = decision.slug;
    }
  }

  if (Object.keys(updateData).length === 0) {
    const existing = await getDoctorSettingsForUser(doctorId, userId, correlationId);
    return existing;
  }

  const existing = existingRow ? { doctor_id: existingRow.doctor_id } : null;

  let result: DoctorSettingsRow;

  if (existing) {
    const { data: updated, error } = await withSettingsColumns((columns) =>
      supabase
        .from('doctor_settings')
        .update(updateData)
        .eq('doctor_id', doctorId)
        .select(columns)
        .single()
    );

    if (error) {
      handleSupabaseError(error, correlationId);
    }
    if (!updated) {
      throw new InternalError('Failed to update doctor settings');
    }
    result = updated as unknown as DoctorSettingsRow;
  } else {
    const insertData = {
      doctor_id: doctorId,
      // pad-14 (PP-7): the first save keeps the mode the doctor was shown.
      ...(updateData.visit_writing_mode === undefined
        ? { visit_writing_mode: await defaultVisitWritingModeForDoctor(doctorId) }
        : {}),
      ...updateData,
    };
    const { data: inserted, error } = await withSettingsColumns((columns) =>
      supabase.from('doctor_settings').insert(insertData).select(columns).single()
    );

    if (error) {
      handleSupabaseError(error, correlationId);
    }
    if (!inserted) {
      throw new InternalError('Failed to create doctor settings');
    }
    result = inserted as unknown as DoctorSettingsRow;
  }

  await logDataModification(correlationId, userId, 'update', 'doctor_settings', doctorId);

  if (payload.timezone !== undefined) {
    forgetDoctorTimezone(doctorId);
  }

  if (payload.instagram_receptionist_paused !== undefined) {
    await logAuditEvent({
      correlationId,
      userId,
      action: 'doctor_settings_instagram_receptionist_pause',
      resourceType: 'doctor_settings',
      status: 'success',
      metadata: {
        instagram_receptionist_paused: payload.instagram_receptionist_paused,
      },
    });
  }

  const normalized = normalizeDoctorSettingsApiRow(result);
  return attachBrandingPreviewUrls(normalized, doctorId, correlationId);
}

// ---------------------------------------------------------------------------
// Plan 03 · Task 09: single-fee catalog sync (PATCH + lazy read)
// ---------------------------------------------------------------------------

/** Minimal shape `computeSingleFeeCatalogSyncUpdate` pulls from the DB. */
export type SingleFeeSyncExistingRow = Pick<
  DoctorSettingsRow,
  | 'doctor_id'
  | 'catalog_mode'
  | 'appointment_fee_minor'
  | 'consultation_types'
  | 'practice_name'
  | 'service_offerings_json'
>;

export interface SingleFeeSyncResult {
  didSync: boolean;
  newServiceOfferingsJson: Record<string, unknown> | null;
}

/**
 * Decide whether a PATCH should auto-(re)build the single-fee catalog and, if
 * so, return the JSON blob to write into `service_offerings_json`.
 *
 * Triggers (all gated on the *effective* `catalog_mode === 'single_fee'`
 * after the PATCH is applied):
 *   A. Mode transitioned to `'single_fee'` — snapshots the previous catalog
 *      into `_backup_pre_single_fee` (Task 12 round-trip).
 *   B. `appointment_fee_minor` changes while already in single_fee.
 *   C. `consultation_types` changes while already in single_fee.
 *
 * Skipped entirely when:
 *   - The same PATCH already supplied `service_offerings_json` (manual wins).
 *   - Effective mode is NOT `'single_fee'` (multi_service / null are no-ops —
 *     Task 12 owns the `single_fee → multi_service` promotion flow).
 */
export function computeSingleFeeCatalogSyncUpdate(params: {
  doctorId: string;
  payload: UpdateDoctorSettingsPayload;
  existingRow: SingleFeeSyncExistingRow | null;
}): SingleFeeSyncResult {
  const { doctorId, payload, existingRow } = params;

  // Caller wins: an explicit catalog in the same PATCH disables auto-sync.
  if ('service_offerings_json' in payload) {
    return { didSync: false, newServiceOfferingsJson: null };
  }

  const prevMode = existingRow?.catalog_mode ?? null;
  const effectiveMode = 'catalog_mode' in payload ? (payload.catalog_mode ?? null) : prevMode;

  if (effectiveMode !== 'single_fee') {
    return { didSync: false, newServiceOfferingsJson: null };
  }

  const modeTransitionedToSingleFee = prevMode !== 'single_fee';
  const feeChanged =
    'appointment_fee_minor' in payload &&
    payload.appointment_fee_minor !== (existingRow?.appointment_fee_minor ?? null);
  const typesChanged =
    'consultation_types' in payload &&
    payload.consultation_types !== (existingRow?.consultation_types ?? null);

  if (!modeTransitionedToSingleFee && !feeChanged && !typesChanged) {
    return { didSync: false, newServiceOfferingsJson: null };
  }

  const effectiveFee =
    'appointment_fee_minor' in payload
      ? (payload.appointment_fee_minor ?? null)
      : (existingRow?.appointment_fee_minor ?? null);
  const effectiveTypes =
    'consultation_types' in payload
      ? (payload.consultation_types ?? null)
      : (existingRow?.consultation_types ?? null);
  const effectivePracticeName =
    'practice_name' in payload
      ? (payload.practice_name ?? null)
      : (existingRow?.practice_name ?? null);

  // Backup preservation:
  //   - Mode transition: the pre-transition catalog (whatever it was) becomes
  //     the Task-12-visible backup.
  //   - Already-single_fee trigger (B/C): keep whatever backup is already in
  //     the JSON root so the original multi-service catalog survives fee /
  //     consultation_types churn.
  let backup: unknown = null;
  const prevJson = existingRow?.service_offerings_json as unknown;
  if (modeTransitionedToSingleFee) {
    backup = prevJson ?? null;
  } else if (prevJson && typeof prevJson === 'object' && !Array.isArray(prevJson)) {
    const existingBackup = (prevJson as Record<string, unknown>)[SINGLE_FEE_BACKUP_KEY];
    backup = existingBackup ?? null;
  }

  const newJson = buildSingleFeePersistedJson(
    {
      doctor_id: doctorId,
      practice_name: effectivePracticeName,
      appointment_fee_minor: effectiveFee,
      consultation_types: effectiveTypes,
    },
    { preserveBackup: backup }
  );

  return { didSync: true, newServiceOfferingsJson: newJson };
}

/**
 * Lazy materialization for Task 08 back-filled rows.
 *
 * Migration `048_catalog_mode.sql` set `catalog_mode = 'single_fee'` for
 * legacy flat-fee doctors but left `service_offerings_json` untouched. On
 * first read, build the single-entry catalog and persist it so every other
 * reader (matcher skip, fee DM, booking) sees the canonical shape.
 *
 * Concurrency: two parallel requests may both materialize. The builder is
 * deterministic, so both writes produce identical JSON — last-writer-wins is
 * safe. If the write fails, we still return an enriched in-memory row so the
 * caller isn't blocked on a transient DB error.
 */
export async function ensureSingleFeeCatalogMaterialized(
  row: DoctorSettingsRow
): Promise<DoctorSettingsRow> {
  if (row.catalog_mode !== 'single_fee' || row.service_offerings_json != null) {
    return row;
  }
  if (!row.doctor_id) {
    return row;
  }

  const newJson = buildSingleFeePersistedJson({
    doctor_id: row.doctor_id,
    practice_name: row.practice_name,
    appointment_fee_minor: row.appointment_fee_minor,
    consultation_types: row.consultation_types,
  });

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { error: updErr } = await supabase
      .from('doctor_settings')
      .update({ service_offerings_json: newJson })
      .eq('doctor_id', row.doctor_id)
      .is('service_offerings_json', null);

    if (updErr) {
      logger.warn(
        {
          doctorId: row.doctor_id,
          err: updErr.message,
        },
        'catalog_mode.single_fee.materialize.failed'
      );
    } else {
      logger.info({ doctorId: row.doctor_id }, 'catalog_mode.single_fee.materialized');
    }
  }

  return {
    ...row,
    service_offerings_json: newJson as unknown as DoctorSettingsRow['service_offerings_json'],
  };
}

// ---------------------------------------------------------------------------
// CC-08 / CC-09: Cockpit layout preset CRUD
// ---------------------------------------------------------------------------

const MAX_COCKPIT_PRESETS = 5;
const PRESET_NAME_MAX_LEN = 60;
const PRESET_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SOURCE_TEMPLATE_ID_MAX_LEN = 128;
const COLUMN_TYPES = ['chart', 'body', 'rx'] as const;

/**
 * clpm-04 owns the full flat → tree conversion. Stub returns undefined so the
 * read path falls back to legacy rendering until the mutation engine lands.
 */
export function legacyFlatToTree(_layout: LegacyPresetLayout): LayoutNode | undefined {
  return undefined;
}

/** Attach in-memory layout_tree from legacy layout when tree is absent. */
function hydratePresetLayoutTree(preset: CockpitLayoutPreset): CockpitLayoutPreset {
  if (preset.layout_tree != null || preset.layout == null) {
    return preset;
  }
  const tree = legacyFlatToTree(preset.layout);
  return tree != null ? { ...preset, layout_tree: tree } : preset;
}

function normalizeCockpitPresetsOnRead(presets: CockpitLayoutPreset[]): CockpitLayoutPreset[] {
  return presets.map(hydratePresetLayoutTree);
}

/**
 * Read the calling doctor's cockpit layout presets.
 * Returns `[]` when the doctor has no doctor_settings row OR the column
 * is the default empty array. Never throws on "no row" — the cockpit's
 * read path is hot and must not error on a fresh-doctor account.
 */
export async function getCockpitPresetsForUser(userId: string): Promise<CockpitLayoutPreset[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new InternalError('Database not available');
  }
  const { data, error } = await supabase
    .from('doctor_settings')
    .select('cockpit_layout_presets')
    .eq('doctor_id', userId)
    .maybeSingle();
  if (error) handleSupabaseError(error, 'getCockpitPresetsForUser');
  const raw = ((data as { cockpit_layout_presets?: unknown } | null)?.cockpit_layout_presets ??
    []) as CockpitLayoutPreset[];
  return normalizeCockpitPresetsOnRead(raw);
}

/**
 * Replace the full presets array. Atomic. The frontend sends the desired
 * state (after eviction / rename / etc.); the backend validates shape and
 * persists. Idempotent — same payload twice is a no-op.
 *
 * Throws ValidationError (400) on:
 *  - more than 5 presets
 *  - any preset missing required fields, or with bad shapes
 *  - duplicate ids
 *  - empty / overly long names
 *
 * Throws InternalError (500) on Supabase failures.
 */
export async function putCockpitPresetsForUser(
  userId: string,
  presets: unknown
): Promise<CockpitLayoutPreset[]> {
  validatePresetArray(presets);
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new InternalError('Database not available');
  }
  // pad-14 (PP-7): if this upsert would create the row, create it first with
  // the mode the doctor was shown; the upsert then only sets the presets.
  await ensureSettingsRowStartsInAccountMode(userId);
  const { data, error } = await supabase
    .from('doctor_settings')
    .upsert({ doctor_id: userId, cockpit_layout_presets: presets }, { onConflict: 'doctor_id' })
    .select('cockpit_layout_presets')
    .single();
  if (error) handleSupabaseError(error, 'putCockpitPresetsForUser');
  void logDataModification('system', userId, 'update', 'doctor_settings', userId, [
    'cockpit_layout_presets',
  ]);
  const raw = ((data as { cockpit_layout_presets?: unknown } | null)?.cockpit_layout_presets ??
    []) as CockpitLayoutPreset[];
  return normalizeCockpitPresetsOnRead(raw);
}

/**
 * Delete a single preset by id. Convenience wrapper — internally reads,
 * filters, writes. Returns the new array.
 * 404s if the id isn't found in the doctor's array (no silent no-op).
 */
export async function deleteCockpitPresetForUser(
  userId: string,
  presetId: string
): Promise<CockpitLayoutPreset[]> {
  if (!PRESET_ID_REGEX.test(presetId)) {
    throw new ValidationError(`Invalid preset id: ${presetId}`);
  }
  const current = await getCockpitPresetsForUser(userId);
  const next = current.filter((p) => p.id !== presetId);
  if (next.length === current.length) {
    throw new NotFoundError(`Cockpit preset not found: ${presetId}`);
  }
  return putCockpitPresetsForUser(userId, next);
}

function validatePresetArray(presets: unknown): asserts presets is CockpitLayoutPreset[] {
  if (!Array.isArray(presets)) {
    throw new ValidationError('cockpit_layout_presets must be an array');
  }
  if (presets.length > MAX_COCKPIT_PRESETS) {
    throw new ValidationError(`Maximum ${MAX_COCKPIT_PRESETS} cockpit layout presets allowed`);
  }
  const seenIds = new Set<string>();
  for (const [i, p] of presets.entries()) {
    if (!p || typeof p !== 'object') {
      throw new ValidationError(`presets[${i}] must be an object`);
    }
    const preset = p as Partial<CockpitLayoutPreset>;
    if (typeof preset.id !== 'string' || !PRESET_ID_REGEX.test(preset.id)) {
      throw new ValidationError(`presets[${i}].id is invalid`);
    }
    if (seenIds.has(preset.id)) {
      throw new ValidationError(`Duplicate preset id: ${preset.id}`);
    }
    seenIds.add(preset.id);
    const name = typeof preset.name === 'string' ? preset.name.trim() : '';
    if (!name || name.length > PRESET_NAME_MAX_LEN) {
      throw new ValidationError(`presets[${i}].name must be 1–${PRESET_NAME_MAX_LEN} chars`);
    }
    if (typeof preset.created_at !== 'string' || !isValidIsoDate(preset.created_at)) {
      throw new ValidationError(`presets[${i}].created_at must be ISO-8601 string`);
    }
    if (
      preset.sourceTemplateId !== undefined &&
      (typeof preset.sourceTemplateId !== 'string' ||
        !preset.sourceTemplateId.trim() ||
        preset.sourceTemplateId.length > SOURCE_TEMPLATE_ID_MAX_LEN)
    ) {
      throw new ValidationError(
        `presets[${i}].sourceTemplateId must be 1–${SOURCE_TEMPLATE_ID_MAX_LEN} chars when provided`
      );
    }
    const hasLayout = preset.layout != null;
    const hasLayoutTree = preset.layout_tree != null;
    const hasPaneTreeV3 = preset.pane_tree_v3 != null;
    if (!hasLayout && !hasLayoutTree && !hasPaneTreeV3) {
      throw new ValidationError(`presets[${i}] must include layout, layout_tree, or pane_tree_v3`);
    }
    if (hasLayout) {
      validateLayoutShape(preset.layout, `presets[${i}].layout`);
    }
    if (hasLayoutTree) {
      parseLayoutTreeNode(preset.layout_tree, `presets[${i}].layout_tree`);
    }
    if (hasPaneTreeV3) {
      parsePaneTreeV3(preset.pane_tree_v3, `presets[${i}].pane_tree_v3`);
    }
  }
}

function validateLayoutShape(layout: unknown, label: string): void {
  if (!layout || typeof layout !== 'object') {
    throw new ValidationError(`${label} must be an object`);
  }
  const l = layout as Record<string, unknown>;
  // DL-9 / pr-04: patients-list saved views share the JSONB array with a kind discriminator.
  if (l.kind === 'patients_list_view') {
    if (l.filters !== undefined && (typeof l.filters !== 'object' || l.filters === null)) {
      throw new ValidationError(`${label}.filters must be an object`);
    }
    if (l.is_default !== undefined && typeof l.is_default !== 'boolean') {
      throw new ValidationError(`${label}.is_default must be a boolean`);
    }
    if (
      l.columns !== undefined &&
      (!Array.isArray(l.columns) || !l.columns.every((c) => typeof c === 'string'))
    ) {
      throw new ValidationError(`${label}.columns must be a string array`);
    }
    return;
  }
  const slots = l.slots;
  if (
    !Array.isArray(slots) ||
    slots.length !== 3 ||
    !slots.every((s) => (COLUMN_TYPES as readonly string[]).includes(s as string))
  ) {
    throw new ValidationError(`${label}.slots must be a permutation of ${COLUMN_TYPES.join('/')}`);
  }
  if (new Set(slots).size !== 3) {
    throw new ValidationError(`${label}.slots must contain each of chart/body/rx exactly once`);
  }
  const widths = l.widths;
  if (
    !Array.isArray(widths) ||
    widths.length !== 3 ||
    !widths.every((w) => typeof w === 'number' && w >= 0 && w <= 100)
  ) {
    throw new ValidationError(`${label}.widths must be 3 numbers in [0,100]`);
  }
  const sum = (widths as number[]).reduce((a, b) => a + b, 0);
  if (Math.abs(sum - 100) > 5) {
    throw new ValidationError(`${label}.widths must sum to ~100 (got ${sum})`);
  }
  const collapsed = l.collapsed as Record<string, unknown> | undefined;
  if (
    !collapsed ||
    typeof collapsed !== 'object' ||
    typeof collapsed.chart !== 'boolean' ||
    typeof collapsed.rx !== 'boolean'
  ) {
    throw new ValidationError(`${label}.collapsed must be { chart: boolean, rx: boolean }`);
  }
  // `body` is a recent addition (May 2026 — body column became side-collapsible).
  // Accept payloads that omit it (legacy presets) but reject non-boolean values.
  if ('body' in collapsed && typeof collapsed.body !== 'boolean') {
    throw new ValidationError(`${label}.collapsed.body must be a boolean when provided`);
  }
}

function isValidIsoDate(s: string): boolean {
  const d = new Date(s);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s.slice(0, 10);
}
