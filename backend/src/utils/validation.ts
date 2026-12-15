/**
 * Validation Utilities (e-task-4)
 *
 * Zod schemas for patient collection fields per RECIPES R-VALIDATION-001.
 * Phone: E.164-like regex. Used in collection/flow layer (webhook path has no HTTP controller).
 * Validation failures throw ValidationError (ERROR_CATALOG).
 *
 * e-task-1: availableSlotsQuerySchema for GET /api/v1/appointments/available-slots
 */

import { z } from 'zod';
import { ValidationError } from './errors';
import { env } from '../config/env';
import { normalizeTagList } from './patient-tags';
import {
  serviceCatalogIncomingSchema,
  serviceCatalogTemplatesJsonSchema,
} from './service-catalog-schema';
import {
  AUTO_NO_SHOW_AFTER_MIN_MAX,
  AUTO_NO_SHOW_AFTER_MIN_MIN,
  CATALOG_MODES,
  SOCIAL_ENQUIRIES_VALUES,
  PATIENT_FLOW_ADVANCE_VALUES,
  COCKPIT_TEMPLATE_OVERRIDE_VALUES,
  CUSTOM_VITAL_GROUPS,
  CUSTOM_VITAL_KINDS,
  CUSTOM_VITALS_MAX,
  CUSTOM_VITAL_ID_MAX,
  CUSTOM_VITAL_LABEL_MAX,
  CUSTOM_VITAL_UNIT_MAX,
  INVESTIGATIONS_CUSTOM_ORDERS_MAX,
  INVESTIGATIONS_CUSTOM_ORDER_ID_MAX,
  INVESTIGATIONS_CUSTOM_ORDER_LABEL_MAX,
  INVESTIGATIONS_CUSTOM_ORDER_MEMBERS_MAX,
  INVESTIGATIONS_CUSTOM_ORDER_MEMBER_ID_MAX,
  INVESTIGATIONS_CUSTOM_ORDER_MEMBER_LABEL_MAX,
  type ModeSchedule,
} from '../types/doctor-settings';
import type {
  PatientListFilters,
  PatientListSortId,
  PatientSegmentId,
} from '../services/patient-list-types';
import {
  PATIENT_LIST_SORT_IDS,
  PATIENT_SEGMENT_IDS,
  PRESCRIPTION_FOLLOW_UP_VALUE_SUPPORTED,
} from '../services/patient-list-segment-sql';
import { PAST_SURGICAL_CATALOG_PROCEDURE_SLUGS, REVISION_REASONS } from '../types/prescription';
import { RX_TEMPLATE_SCOPE_VALUES } from '../types/rx-template';
import {
  SUBJECTIVE_SECTION_ORDER_MAX,
  sanitizeSubjectiveSectionOrder,
  sanitizeSubjectiveSectionCollapsed,
  sanitizeSubjectiveSectionHidden,
} from '../types/subjective-section-order';
import {
  OBJECTIVE_SECTION_ORDER_MAX,
  sanitizeObjectiveSectionOrder,
  sanitizeObjectiveSectionCollapsed,
  sanitizeObjectiveSectionHidden,
} from '../types/objective-section-order';
import {
  PLAN_SECTION_ORDER_MAX,
  sanitizePlanSectionOrder,
  sanitizePlanSectionCollapsed,
  sanitizePlanSectionHidden,
} from '../types/plan-section-order';
import {
  ASSESSMENT_SECTION_ORDER_MAX,
  sanitizeAssessmentSectionOrder,
  sanitizeAssessmentSectionCollapsed,
  sanitizeAssessmentSectionHidden,
} from '../types/assessment-section-order';
import { EXAM_CARDS_MAX, isExamCardId, sanitizeExamCards } from '../types/exam-cards';
import { VITALS_HIDDEN_MAX, sanitizeVitalsHidden } from '../types/vitals-hidden';
import {
  PRESCRIBE_SECTION_ORDER_MAX,
  VISIT_WRITING_MODE_VALUES,
  isPrescribeSectionName,
  sanitizePrescribeSectionNames,
} from '../types/prescribe-section-order';

// ============================================================================
// Constants (RECIPES: E.164-like phone)
// ============================================================================

/** E.164-like phone: optional +, then 1-9, then 1-14 digits (RECIPES R-VALIDATION-001) */
const PHONE_REGEX = /^\+?[1-9]\d{1,14}$/;

/** Name length bounds */
const NAME_MIN_LEN = 1;
const NAME_MAX_LEN = 200;

/** reason_for_visit max length (stored on appointment.notes or future patients column) */
const REASON_MAX_LEN = 500;

/** Acceptable DOB format: YYYY-MM-DD or M/D/YYYY - normalize to ISO date string (date-only, no TZ shift) */
function parseDateString(val: string): string | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  // ISO YYYY-MM-DD: return as-is (date-only, no Date object to avoid TZ shift)
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const [, , m, d] = isoMatch;
    const month = parseInt(m!, 10);
    const day = parseInt(d!, 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) return trimmed;
  }
  // US-style M/D/YYYY or MM/DD/YYYY: build ISO from parts
  const usMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (usMatch) {
    const [, m, d, y] = usMatch;
    const month = parseInt(m!, 10);
    const day = parseInt(d!, 10);
    const year = parseInt(y!, 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1900) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  return null;
}

export function calendarYmd(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Subtract whole calendar months from a YYYY-MM-DD date. Clamps the day. */
export function subtractCalendarMonths(iso: string, months: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match || months < 1) return null;
  let year = Number(match[1]);
  let month = Number(match[2]) - months;
  const day = Number(match[3]);
  while (month <= 0) {
    month += 12;
    year -= 1;
  }
  const clamped = Math.min(day, daysInMonth(year, month));
  return `${year}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

/** Subtract whole calendar days from a YYYY-MM-DD date. */
export function subtractCalendarDays(iso: string, days: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match || days < 1) return null;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  dt.setDate(dt.getDate() - days);
  return calendarYmd(dt);
}

/**
 * Whole calendar years from a YYYY-MM-DD date. 0 if under one year.
 * Null when unparseable, in the future, or older than 130.
 */
export function ageYearsFromIsoDate(iso: string, now = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const birthY = Number(match[1]);
  const birthM = Number(match[2]);
  const birthD = Number(match[3]);
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  let years = y - birthY;
  if (m < birthM || (m === birthM && d < birthD)) years -= 1;
  if (years < 0 || years > 130) return null;
  return years;
}

// ============================================================================
// Zod Schemas (field-level)
// ============================================================================

export const patientPhoneSchema = z
  .string()
  .min(1, 'Phone is required')
  .regex(PHONE_REGEX, 'Please provide a valid phone number (e.g. +1234567890)');

export const patientNameSchema = z
  .string()
  .min(NAME_MIN_LEN, 'Name is required')
  .max(NAME_MAX_LEN, `Name must be at most ${NAME_MAX_LEN} characters`)
  .transform((s) => s.trim());

export const patientDobSchema = z
  .string()
  .min(1, 'Date of birth is required')
  .refine(
    (s) => parseDateString(s) !== null,
    'Please provide a valid date of birth (e.g. YYYY-MM-DD or M/D/YYYY)'
  )
  .transform((s) => parseDateString(s)!);

export const patientGenderSchema = z
  .string()
  .max(50, 'Gender must be at most 50 characters')
  .transform((s) => s.trim() || undefined)
  .optional();

export const patientReasonForVisitSchema = z
  .string()
  .max(REASON_MAX_LEN, `Reason for visit must be at most ${REASON_MAX_LEN} characters`)
  .transform((s) => s.trim());

/** Age: 1-120 (required for collection). Accepts string or number. */
export const patientAgeSchema = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === 'number' ? v : parseInt(String(v).trim(), 10)))
  .refine((n) => !Number.isNaN(n) && n >= 1 && n <= 120, 'Please provide a valid age (1-120)');

/** Email: optional, valid format. Empty string → undefined. */
export const patientEmailSchema = z
  .string()
  .max(254, 'Email too long')
  .transform((s) => {
    const t = s.trim();
    if (!t) return undefined;
    const email = t.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new Error('Please provide a valid email address');
    return email;
  });

export const GUARDIAN_RELATIONS = ['father', 'spouse', 'mother', 'son', 'daughter'] as const;

export type GuardianRelation = (typeof GUARDIAN_RELATIONS)[number];

export const optionalGuardianNameSchema = z
  .string()
  .max(NAME_MAX_LEN, `Name must be at most ${NAME_MAX_LEN} characters`)
  .optional()
  .transform((s) => {
    const t = (s ?? '').trim();
    return t === '' ? undefined : t;
  });

export const optionalGuardianRelationSchema = z.enum(GUARDIAN_RELATIONS).optional();

export const requiredGuardianRelationSchema = z.enum(GUARDIAN_RELATIONS);

export const DESK_GENDERS = ['female', 'male', 'other'] as const;

export type DeskGender = (typeof DESK_GENDERS)[number];

/** Desk registration only. Do not reuse on the DM collection path. */
export const requiredDeskGenderSchema = z.enum(DESK_GENDERS);

export const optionalPatientPhoneSchema = z
  .string()
  .optional()
  .transform((s) => {
    const t = (s ?? '').trim();
    return t === '' ? undefined : t;
  })
  .pipe(z.union([patientPhoneSchema, z.undefined()]));

const ADDRESS_MAX_LEN = 300;

export const optionalPatientAddressSchema = z
  .string()
  .max(ADDRESS_MAX_LEN, `Address must be at most ${ADDRESS_MAX_LEN} characters`)
  .optional()
  .transform((s) => {
    const t = (s ?? '').trim();
    return t === '' ? undefined : t;
  });

// ============================================================================
// Field name type and validation map
// ============================================================================

export const PATIENT_COLLECTION_FIELDS = [
  'name',
  'phone',
  'age',
  'gender',
  'reason_for_visit',
  'email',
] as const;

export type PatientCollectionField = (typeof PATIENT_COLLECTION_FIELDS)[number];

/** Required fields before transitioning to confirm_details (e-task-2). Gender required for medical context. */
export const REQUIRED_COLLECTION_FIELDS: readonly PatientCollectionField[] = [
  'name',
  'phone',
  'age',
  'gender',
  'reason_for_visit',
];

const fieldSchemas: Record<PatientCollectionField, z.ZodType<string | number | undefined>> = {
  name: patientNameSchema,
  phone: patientPhoneSchema,
  age: patientAgeSchema,
  gender: patientGenderSchema,
  reason_for_visit: patientReasonForVisitSchema,
  email: patientEmailSchema as z.ZodType<string | undefined>,
};

/**
 * Partial collected patient data (PHI). Used only in memory/Redis until Task 5 consent.
 * Not stored in conversations.metadata.
 */
export interface CollectedPatientData {
  name?: string;
  phone?: string;
  age?: number;
  gender?: string;
  reason_for_visit?: string;
  email?: string;
}

/**
 * Validate a single patient collection field value.
 * Used in collection/flow layer before updating in-memory store.
 *
 * @param field - Field name
 * @param value - Raw string from user message
 * @returns Validated value (normalized string)
 * @throws ValidationError when validation fails
 */
export function validatePatientField(
  field: PatientCollectionField,
  value: string
): string | number | undefined {
  const schema = fieldSchemas[field];
  const result = schema.safeParse(value);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid value';
    throw new ValidationError(message);
  }
  return result.data as string | number | undefined;
}

// ============================================================================
// Available Slots Query Schema (e-task-1, RECIPES R-VALIDATION-001)
// ============================================================================

const MAX_FUTURE_DAYS = env.AVAILABLE_SLOTS_MAX_FUTURE_DAYS;

export const availableSlotsQuerySchema = z.object({
  doctorId: z.string().uuid('doctorId must be a valid UUID'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD')
    .refine((val) => {
      const d = new Date(val + 'T12:00:00Z');
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const dayStart = new Date(val + 'T00:00:00Z');
      return !isNaN(d.getTime()) && dayStart >= today;
    }, 'date cannot be in the past')
    .refine((val) => {
      const d = new Date(val + 'T12:00:00Z');
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const maxDate = new Date(today);
      maxDate.setUTCDate(maxDate.getUTCDate() + MAX_FUTURE_DAYS);
      return d <= maxDate;
    }, `date cannot be more than ${MAX_FUTURE_DAYS} days in the future`),
});

export type AvailableSlotsQuery = z.infer<typeof availableSlotsQuerySchema>;

export function validateAvailableSlotsQuery(
  query: Record<string, string | undefined>
): AvailableSlotsQuery {
  const result = availableSlotsQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Book Appointment Schema (e-task-2, RECIPES R-VALIDATION-001)
// ============================================================================

const REASON_FOR_VISIT_MAX_LEN = 500;
const NOTES_MAX_LEN = 1000;

export const bookAppointmentSchema = z.object({
  doctorId: z.string().uuid('doctorId must be a valid UUID'),
  patientId: z.string().uuid('patientId must be a valid UUID').optional(),
  patientName: patientNameSchema,
  patientPhone: patientPhoneSchema,
  appointmentDate: z
    .string()
    .datetime({ message: 'appointmentDate must be ISO 8601 datetime' })
    .refine((val) => new Date(val) >= new Date(), 'Cannot book appointments in the past'),
  reasonForVisit: z
    .string()
    .min(1, 'Reason for visit is required')
    .max(
      REASON_FOR_VISIT_MAX_LEN,
      `Reason for visit must be at most ${REASON_FOR_VISIT_MAX_LEN} characters`
    )
    .transform((s) => s.trim()),
  notes: z
    .string()
    .max(NOTES_MAX_LEN, `Notes must be at most ${NOTES_MAX_LEN} characters`)
    .transform((s) => s.trim() || undefined)
    .optional(),
  consultationType: z.enum(['video', 'in_clinic', 'text', 'voice']).optional(),
  /** SFU-05: matches doctor_settings.service_offerings_json service_key */
  catalogServiceKey: z.string().min(1).max(64).trim().optional(),
  /** SFU-11: matches service_id in catalog */
  catalogServiceId: z.string().uuid('catalogServiceId must be a UUID').optional(),
  /** SFU-05: quote modality (teleconsult) */
  consultationModality: z.enum(['text', 'voice', 'video']).optional(),
  /** SFU-05: active episode when visit is a priced follow-up */
  episodeId: z.string().uuid('episodeId must be a valid UUID').optional(),
  conversationId: z.string().uuid().optional(),
  /** When true, appointment status is 'confirmed' and no payment; doctor-create flow only. */
  freeOfCost: z.boolean().optional(),
  /** OPD slot hub — overflow / return row (migration 031). */
  opdEventType: z.enum(['standard', 'return_after_completed']).optional(),
  /** Links overflow / return visit to a prior appointment on the same day. */
  relatedAppointmentId: z.string().uuid('relatedAppointmentId must be a valid UUID').optional(),
  /** osm-01/04 — how the appointment entered the day (migration 192). */
  bookingOrigin: z
    .enum(['booked', 'walk_in', 'overflow', 'return_after_completed', 'rebooked'])
    .optional(),
  /** Missing means leave WhatsApp opt-in unchanged. */
  whatsappOptIn: z.boolean().optional(),
});

export type BookAppointmentInput = z.infer<typeof bookAppointmentSchema>;

// ============================================================================
// Doctor Create Appointment Schema (e-task-5 - Add Appointment from Dashboard)
// ============================================================================

export const doctorCreateAppointmentSchema = z
  .object({
    patientId: z.string().uuid('patientId must be a valid UUID').optional(),
    patientName: patientNameSchema.optional(),
    patientPhone: patientPhoneSchema.optional(),
    appointmentDate: z.string().datetime({ message: 'appointmentDate must be ISO 8601 datetime' }),
    reasonForVisit: z
      .string()
      .max(
        REASON_FOR_VISIT_MAX_LEN,
        `Reason for visit must be at most ${REASON_FOR_VISIT_MAX_LEN} characters`
      )
      .transform((s) => s.trim())
      .optional(),
    notes: z
      .string()
      .max(NOTES_MAX_LEN, `Notes must be at most ${NOTES_MAX_LEN} characters`)
      .transform((s) => s.trim() || undefined)
      .optional(),
    freeOfCost: z.boolean().optional().default(false),
    /** pf-16: fast-path walk-in — bypasses patientName/Phone/reason requirements. */
    walkin: z.boolean().optional(),
    /** pf-16: optional free-text name hint stored in notes until a patient row is linked. */
    patientNameHint: z
      .string()
      .max(200, 'patientNameHint must be at most 200 characters')
      .trim()
      .nullable()
      .optional(),
    /** pf-16: consultation modality for the walk-in appointment. */
    consultationType: z.enum(['video', 'in_clinic', 'text', 'voice']).optional(),
    /** OPD slot hub — doctor add-slot / overflow dialog (sl-06). */
    opdEventType: z.enum(['standard', 'return_after_completed']).optional(),
    relatedAppointmentId: z.string().uuid('relatedAppointmentId must be a valid UUID').optional(),
    /** osm-01/04 — overflow / walk-in provenance (migration 192). */
    bookingOrigin: z
      .enum(['booked', 'walk_in', 'overflow', 'return_after_completed', 'rebooked'])
      .optional(),
    /** Desk walk-in: stamp arrival in the same request as create. */
    checkIn: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (data.walkin) return true;
      if (data.patientId) return true;
      return !!data.patientName && !!data.patientPhone;
    },
    { message: 'Either walkin flag, patientId, or both patientName and patientPhone are required' }
  );

export type DoctorCreateAppointmentInput = z.infer<typeof doctorCreateAppointmentSchema>;

export function validateDoctorCreateAppointment(body: unknown): DoctorCreateAppointmentInput {
  const result = doctorCreateAppointmentSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export function validateBookAppointment(body: unknown): BookAppointmentInput {
  const result = bookAppointmentSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Get Appointment Params Schema (e-task-2, RECIPES R-VALIDATION-001)
// ============================================================================

export const getAppointmentParamsSchema = z.object({
  id: z.string().uuid('Invalid appointment ID'),
});

export type GetAppointmentParams = z.infer<typeof getAppointmentParamsSchema>;

export function validateGetAppointmentParams(params: unknown): GetAppointmentParams {
  const result = getAppointmentParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid appointment ID';
    throw new ValidationError(message);
  }
  return result.data;
}

/** GET /api/v1/appointments — optional per-patient filter (pr-11) + session date (P4). */
export const listAppointmentsQuerySchema = z.object({
  patient_id: z.string().uuid('patient_id must be a valid UUID').optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD')
    .optional(),
});

export type ListAppointmentsQuery = z.infer<typeof listAppointmentsQuerySchema>;

export function validateListAppointmentsQuery(
  query: Record<string, string | string[] | undefined>
): ListAppointmentsQuery {
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(query)) {
    normalized[k] = typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  }
  const result = listAppointmentsQuerySchema.safeParse(normalized);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query';
    throw new ValidationError(message);
  }
  return result.data;
}

/** POST /api/v1/appointments/:id/visit-payments — desk hisab collect. */
export const collectVisitPaymentBodySchema = z
  .object({
    method: z.enum(['cash', 'upi', 'card', 'no_charge']),
    amountMinor: z.number().int().max(100_000_000).optional(),
    note: z.string().max(200).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.method === 'no_charge') {
      if (data.amountMinor !== undefined && data.amountMinor !== 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'No charge must be recorded as zero',
          path: ['amountMinor'],
        });
      }
      return;
    }
    if (data.amountMinor === undefined || data.amountMinor <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'amountMinor must be a positive integer (paise)',
        path: ['amountMinor'],
      });
    }
  });

export type CollectVisitPaymentBody = z.infer<typeof collectVisitPaymentBodySchema>;

export function validateCollectVisitPaymentBody(body: unknown): CollectVisitPaymentBody {
  const result = collectVisitPaymentBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

/** GET /api/v1/clinic-staff/hisab — day's desk tally. */
export const deskHisabQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
});

export type DeskHisabQuery = z.infer<typeof deskHisabQuerySchema>;

export function validateDeskHisabQuery(
  query: Record<string, string | string[] | undefined>
): DeskHisabQuery {
  const date =
    typeof query.date === 'string'
      ? query.date
      : Array.isArray(query.date)
        ? query.date[0]
        : undefined;
  const result = deskHisabQuerySchema.safeParse({ date });
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

/** POST /api/v1/appointments/:id/desk-cancel — waiting / booked only. */
export const deskCancelBodySchema = z.object({
  reason: z.string().max(200).optional(),
});

export type DeskCancelBody = z.infer<typeof deskCancelBodySchema>;

export function validateDeskCancelBody(body: unknown): DeskCancelBody {
  const result = deskCancelBodySchema.safeParse(body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

/** POST /api/v1/appointments/:id/desk-left — arrived only. */
export const deskLeftBodySchema = z.object({
  returnMethod: z.enum(['cash', 'upi', 'card']).optional(),
});

export type DeskLeftBody = z.infer<typeof deskLeftBodySchema>;

export function validateDeskLeftBody(body: unknown): DeskLeftBody {
  const result = deskLeftBodySchema.safeParse(body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

/** POST /api/v1/appointments/:id/desk-reschedule — waiting / booked only. */
export const deskRescheduleBodySchema = z.object({
  appointmentDate: z.string().datetime({ message: 'appointmentDate must be ISO 8601 datetime' }),
});

export type DeskRescheduleBody = z.infer<typeof deskRescheduleBodySchema>;

export function validateDeskRescheduleBody(body: unknown): DeskRescheduleBody {
  const result = deskRescheduleBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

// ============================================================================
// Recording Consent Body (Plan 02 · Task 27)
// ============================================================================

export const recordingConsentBodySchema = z.object({
  decision: z.boolean({ message: 'decision must be a boolean' }),
  consentVersion: z
    .string({ message: 'consentVersion must be a string' })
    .min(1, 'consentVersion must not be empty')
    .max(32, 'consentVersion is too long'),
  bookingToken: z
    .string({ message: 'bookingToken must be a string' })
    .min(10, 'bookingToken must be a valid token')
    .max(2048, 'bookingToken is too long')
    .optional(),
});

export type RecordingConsentBody = z.infer<typeof recordingConsentBodySchema>;

export function validateRecordingConsentBody(body: unknown): RecordingConsentBody {
  const result = recordingConsentBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// PATCH Appointment Body (e-task-5 - status, clinical_notes)
// ============================================================================

const CLINICAL_NOTES_MAX_LEN = 5000;

export const patchAppointmentBodySchema = z
  .object({
    status: z.enum(['pending', 'confirmed', 'cancelled', 'completed', 'no_show']).optional(),
    clinical_notes: z
      .union([
        z
          .string()
          .max(CLINICAL_NOTES_MAX_LEN)
          .transform((s) => (s.trim() === '' ? null : s.trim())),
        z.null(),
      ])
      .optional(),
  })
  .refine((data) => data.status !== undefined || data.clinical_notes !== undefined, {
    message: 'At least one field (status or clinical_notes) is required',
  });

export type PatchAppointmentBody = z.infer<typeof patchAppointmentBodySchema>;

export function validatePatchAppointmentBody(body: unknown): PatchAppointmentBody {
  const result = patchAppointmentBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Wrap-up Body (pf-02 — Patient seeing flow)
// ----------------------------------------------------------------------------
// Body shape for `POST /v1/appointments/:id/wrap-up`. The wrap-up dialog
// (pf-04) sends every field optional — the doctor may save mid-call without
// a diagnosis line yet, or finalise without a follow-up date. Storage-side
// invariants (NOT NULL on `diagnosis_tags`, CHECK on `followup_kind`) live
// in migration 097 (pf-01).
//
// `followup_date` is YYYY-MM-DD (`DATE` column server-side). We accept the
// ISO date string and let Postgres do the parse — passing through a JS
// `Date` would force a TZ assumption we don't want here.
// ============================================================================

const DIAGNOSIS_TEXT_MAX_LEN = 2000;
const DIAGNOSIS_TAG_MAX_LEN = 64;
const DIAGNOSIS_TAGS_MAX_COUNT = 20;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const wrapUpBodySchema = z.object({
  diagnosis_text: z
    .string()
    .max(
      DIAGNOSIS_TEXT_MAX_LEN,
      `diagnosis_text must be at most ${DIAGNOSIS_TEXT_MAX_LEN} characters`
    )
    .transform((s) => s.trim() || null)
    .nullable()
    .optional(),
  diagnosis_tags: z
    .array(
      z
        .string()
        .min(1, 'diagnosis_tags entries must not be empty')
        .max(
          DIAGNOSIS_TAG_MAX_LEN,
          `diagnosis_tags entries must be at most ${DIAGNOSIS_TAG_MAX_LEN} characters`
        )
        .transform((s) => s.trim())
    )
    .max(
      DIAGNOSIS_TAGS_MAX_COUNT,
      `diagnosis_tags must contain at most ${DIAGNOSIS_TAGS_MAX_COUNT} entries`
    )
    .default([]),
  followup_date: z
    .string()
    .regex(ISO_DATE_REGEX, 'followup_date must be in YYYY-MM-DD format')
    .nullable()
    .optional(),
  followup_kind: z.enum(['none', 'in_person', 'tele']).nullable().optional(),
});

export type WrapUpBody = z.infer<typeof wrapUpBodySchema>;

export function validateWrapUpBody(body: unknown): WrapUpBody {
  const result = wrapUpBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid wrap-up body';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Recent diagnoses query (pf-02): GET /v1/diagnoses/recent?limit=20
// ============================================================================

const RECENT_DIAGNOSES_LIMIT_DEFAULT = 20;
const RECENT_DIAGNOSES_LIMIT_MAX = 50;

export const recentDiagnosesQuerySchema = z.object({
  limit: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => {
      if (v === undefined) return RECENT_DIAGNOSES_LIMIT_DEFAULT;
      const n = typeof v === 'number' ? v : parseInt(String(v), 10);
      return Number.isFinite(n) ? n : RECENT_DIAGNOSES_LIMIT_DEFAULT;
    })
    .pipe(
      z
        .number()
        .int('limit must be an integer')
        .min(1, 'limit must be at least 1')
        .max(RECENT_DIAGNOSES_LIMIT_MAX, `limit must be at most ${RECENT_DIAGNOSES_LIMIT_MAX}`)
    ),
});

export type RecentDiagnosesQuery = z.infer<typeof recentDiagnosesQuerySchema>;

export function validateRecentDiagnosesQuery(query: unknown): RecentDiagnosesQuery {
  const result = recentDiagnosesQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid limit';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Consultation Schemas (e-task-3 - teleconsultation)
// ============================================================================

export const startConsultationBodySchema = z.object({
  appointmentId: z.string().uuid('appointmentId must be a valid UUID'),
});

export type StartConsultationBody = z.infer<typeof startConsultationBodySchema>;

export function validateStartConsultationBody(body: unknown): StartConsultationBody {
  const result = startConsultationBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

/** rec-11 — accept body is empty; doctor id comes from the JWT only. */
export const acceptRecordingAttestationBodySchema = z.object({}).strict();

export type AcceptRecordingAttestationBody = z.infer<typeof acceptRecordingAttestationBodySchema>;

export function validateAcceptRecordingAttestationBody(
  body: unknown
): AcceptRecordingAttestationBody {
  const result = acceptRecordingAttestationBodySchema.safeParse(body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const getConsultationTokenQuerySchema = z
  .object({
    appointmentId: z.string().uuid('appointmentId must be a valid UUID').optional(),
    token: z.string().min(1).optional(), // Patient path: required when no auth
  })
  .refine(
    (data) =>
      data.appointmentId !== undefined || (data.token !== undefined && data.token.length >= 10),
    { message: 'Either appointmentId (doctor) or token (patient) is required' }
  );

export type GetConsultationTokenQuery = z.infer<typeof getConsultationTokenQuerySchema>;

export function validateGetConsultationTokenQuery(
  query: Record<string, string | string[] | undefined>
): GetConsultationTokenQuery {
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(query)) {
    normalized[k] = typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  }
  const result = getConsultationTokenQuerySchema.safeParse(normalized);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Payment Schemas (e-task-4)
// ============================================================================

export const createPaymentLinkSchema = z.object({
  appointmentId: z.string().uuid('appointmentId must be a valid UUID'),
  amountMinor: z.number().int().positive('amountMinor must be a positive integer (paise/cents)'),
  currency: z.string().length(3, 'currency must be 3-letter ISO code (e.g. INR, USD)'),
  doctorCountry: z.string().min(2, 'doctorCountry required (e.g. IN, US)'),
  doctorId: z.string().uuid('doctorId must be a valid UUID'),
  patientId: z.string().uuid('patientId must be a valid UUID'),
  patientName: z.string().max(200).optional(),
  patientPhone: z.string().max(30).optional(),
  patientEmail: z.string().email().optional(),
  description: z.string().max(500).optional(),
});

export type CreatePaymentLinkBody = z.infer<typeof createPaymentLinkSchema>;

export function validateCreatePaymentLink(body: unknown): CreatePaymentLinkBody {
  const result = createPaymentLinkSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const getPaymentParamsSchema = z.object({
  id: z.string().uuid('Invalid payment ID'),
});

export type GetPaymentParams = z.infer<typeof getPaymentParamsSchema>;

export function validateGetPaymentParams(params: unknown): GetPaymentParams {
  const result = getPaymentParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid payment ID';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Booking Slot Selection (e-task-3)
// ============================================================================

const availabilityVisitQuery = z.enum(['in_clinic', 'video', 'voice', 'text']).optional();

export const daySlotsQuerySchema = z.object({
  token: z.string().min(1, 'token is required'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD')
    .refine((val) => {
      const d = new Date(val + 'T12:00:00Z');
      return !isNaN(d.getTime());
    }, 'date must be valid'),
  visit: availabilityVisitQuery,
});

export type DaySlotsQuery = z.infer<typeof daySlotsQuerySchema>;

export function validateDaySlotsQuery(query: Record<string, string | undefined>): DaySlotsQuery {
  const result = daySlotsQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

export const selectSlotBodySchema = z.object({
  token: z.string().min(1, 'token is required'),
  slotStart: z
    .string()
    .datetime({ message: 'slotStart must be ISO 8601 datetime' })
    .refine((val) => new Date(val) >= new Date(), 'Cannot select a slot in the past'),
  /** SFU-07: required when doctor has multi-service catalog (unless already in conversation state). */
  catalogServiceKey: z.string().min(1).max(64).trim().optional(),
  /** SFU-11 */
  catalogServiceId: z.string().uuid().optional(),
  /** SFU-07: teleconsult modality; required when multiple modalities enabled for the service. */
  consultationModality: z.enum(['text', 'voice', 'video']).optional(),
});

export type SelectSlotBody = z.infer<typeof selectSlotBodySchema>;

export function validateSelectSlotBody(body: unknown): SelectSlotBody {
  const result = selectSlotBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

/** mca-13: same slot body plus optional owned-page intake (placeholder patients). */
export const selectSlotAndPayBodySchema = selectSlotBodySchema.extend({
  patientName: patientNameSchema.optional(),
  patientPhone: patientPhoneSchema.optional(),
  reasonForVisit: patientReasonForVisitSchema.optional(),
  consentGranted: z.boolean().optional(),
});

export type SelectSlotAndPayBody = z.infer<typeof selectSlotAndPayBodySchema>;

export function validateSelectSlotAndPayBody(body: unknown): SelectSlotAndPayBody {
  const result = selectSlotAndPayBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const slotPageInfoQuerySchema = z.object({
  token: z.string().min(1, 'token is required'),
});

export type SlotPageInfoQuery = z.infer<typeof slotPageInfoQuerySchema>;

export function validateSlotPageInfoQuery(
  query: Record<string, string | undefined>
): SlotPageInfoQuery {
  const result = slotPageInfoQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

const publicSlugField = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(48)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug is invalid');

/** clk-02: public clinic page. Token is not accepted here. */
export const publicClinicPageQuerySchema = z.object({
  slug: publicSlugField,
});

export type PublicClinicPageQuery = z.infer<typeof publicClinicPageQuerySchema>;

export function validatePublicClinicPageQuery(
  query: Record<string, string | undefined>
): PublicClinicPageQuery {
  const result = publicClinicPageQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

/** Upcoming visits for the chat that holds `c`. The code is a capability; do not log it. */
export const publicChatVisitsQuerySchema = z.object({
  slug: publicSlugField,
  c: z.string().trim().min(1).max(2000),
});

export type PublicChatVisitsQuery = z.infer<typeof publicChatVisitsQuerySchema>;

export function validatePublicChatVisitsQuery(
  query: Record<string, string | undefined>
): PublicChatVisitsQuery {
  const result = publicChatVisitsQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

/** clk-02: public day slots. Same date rule as the token day-slot query. */
export const publicClinicDaySlotsQuerySchema = z.object({
  slug: publicSlugField,
  date: daySlotsQuerySchema.shape.date,
  visit: availabilityVisitQuery,
});

export type PublicClinicDaySlotsQuery = z.infer<typeof publicClinicDaySlotsQuerySchema>;

export function validatePublicClinicDaySlotsQuery(
  query: Record<string, string | undefined>
): PublicClinicDaySlotsQuery {
  const result = publicClinicDaySlotsQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

/** clk-03: public clinic checkout. No booking token. Consent must be granted. */
export const publicClinicCheckoutBodySchema = z.object({
  slug: publicSlugField,
  slotStart: selectSlotBodySchema.shape.slotStart,
  catalogServiceKey: z.string().min(1).max(64).trim().optional(),
  catalogServiceId: z.string().uuid().optional(),
  consultationModality: z.enum(['text', 'voice', 'video']).optional(),
  patientName: patientNameSchema,
  patientPhone: patientPhoneSchema,
  patientAge: patientAgeSchema,
  patientSex: z.enum(['male', 'female', 'other']),
  reasonForVisit: z
    .string()
    .trim()
    .min(1, 'Reason is required')
    .max(REASON_MAX_LEN, `Reason for visit must be at most ${REASON_MAX_LEN} characters`),
  consentGranted: z.literal(true, { message: 'Consent is required' }),
  conversationToken: z.string().trim().min(1).max(2000).optional(),
  whatsappOptIn: z.boolean().optional(),
});

export type PublicClinicCheckoutBody = z.infer<typeof publicClinicCheckoutBodySchema>;

export function validatePublicClinicCheckoutBody(body: unknown): PublicClinicCheckoutBody {
  const result = publicClinicCheckoutBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// OPD session snapshot (e-task-opd-04)
// ============================================================================

export const sessionTokenQuerySchema = z.object({
  token: z.string().min(1, 'token is required'),
});

export type SessionTokenQuery = z.infer<typeof sessionTokenQuerySchema>;

export function validateSessionTokenQuery(
  query: Record<string, string | undefined>
): SessionTokenQuery {
  const result = sessionTokenQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// OPD doctor dashboard (e-task-opd-06)
// ============================================================================

/** Shared `date=YYYY-MM-DD` query for OPD session endpoints (queue + slot). */
export const opdSessionDateQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
});

/** @deprecated Prefer `opdSessionDateQuerySchema`; kept as alias for queue-session. */
export const opdQueueSessionQuerySchema = opdSessionDateQuerySchema;

export type OpdQueueSessionQuery = z.infer<typeof opdSessionDateQuerySchema>;
export type OpdSlotSessionQuery = z.infer<typeof opdSessionDateQuerySchema>;

export function validateOpdQueueSessionQuery(
  query: Record<string, string | undefined>
): OpdQueueSessionQuery {
  const result = opdSessionDateQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

export function validateOpdSlotSessionQuery(
  query: Record<string, string | undefined>
): OpdSlotSessionQuery {
  const result = opdSessionDateQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

export type OpdSessionQuery = OpdSlotSessionQuery;

export function validateOpdSessionQuery(
  query: Record<string, string | undefined>
): OpdSessionQuery {
  const parsed = validateOpdSlotSessionQuery(query);
  const [y, m, d] = parsed.date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new ValidationError('date must be a valid calendar date (YYYY-MM-DD)');
  }
  return parsed;
}

export const offerEarlyJoinBodySchema = z.object({
  expiresInMinutes: z.number().int().min(5).max(120).optional(),
});

export type OfferEarlyJoinBody = z.infer<typeof offerEarlyJoinBodySchema>;

export function validateOfferEarlyJoinBody(body: unknown): OfferEarlyJoinBody {
  const result = offerEarlyJoinBodySchema.safeParse(body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const sessionDelayBodySchema = z.object({
  delayMinutes: z.union([z.number().int().min(0).max(480), z.null()]),
});

export type SessionDelayBody = z.infer<typeof sessionDelayBodySchema>;

export function validateSessionDelayBody(body: unknown): SessionDelayBody {
  const result = sessionDelayBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const patchQueueEntryBodySchema = z.object({
  status: z.enum(['called', 'skipped']),
});

export type PatchQueueEntryBody = z.infer<typeof patchQueueEntryBodySchema>;

export function validatePatchQueueEntryBody(body: unknown): PatchQueueEntryBody {
  const result = patchQueueEntryBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const queueEntryParamsSchema = z.object({
  entryId: z.string().uuid('Invalid queue entry id'),
});

export type QueueEntryParams = z.infer<typeof queueEntryParamsSchema>;

export function validateQueueEntryParams(params: unknown): QueueEntryParams {
  const result = queueEntryParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid parameters';
    throw new ValidationError(message);
  }
  return result.data;
}

export const convertSessionBodySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
  toMode: z.enum(['slot', 'queue']),
  notes: z.string().trim().max(500, 'notes must be at most 500 characters').optional(),
});

export type ConvertSessionBody = z.infer<typeof convertSessionBodySchema>;

/**
 * pdm-04 body validation shared by POST /opd/session/convert and
 * POST /opd/session/preview-convert. Validates `date` is a real calendar
 * date and `toMode` is `'slot' | 'queue'`; notes are optional ≤ 500 chars.
 */
export function validateConvertSessionBody(body: unknown): ConvertSessionBody {
  const result = convertSessionBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  const [y, m, d] = result.data.date.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m! - 1 || dt.getUTCDate() !== d) {
    throw new ValidationError('date must be a valid calendar date (YYYY-MM-DD)');
  }
  return result.data;
}

export const requeueQueueEntryBodySchema = z.object({
  strategy: z.enum(['end_of_queue', 'after_current']),
});

export type RequeueQueueEntryBody = z.infer<typeof requeueQueueEntryBodySchema>;

export function validateRequeueQueueEntryBody(body: unknown): RequeueQueueEntryBody {
  const result = requeueQueueEntryBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// OPD session overrun (pdm-09)
// ============================================================================

const sessionDateYmdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD');

export const opdSessionOverrunQuerySchema = z.object({
  date: sessionDateYmdSchema,
});

export type OpdSessionOverrunQuery = z.infer<typeof opdSessionOverrunQuerySchema>;

export function validateOpdSessionOverrunQuery(
  query: Record<string, string | undefined>
): OpdSessionOverrunQuery {
  const result = opdSessionOverrunQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Query param `date` (YYYY-MM-DD) is required.');
  }
  return result.data;
}

const overrunActionSchema = z.enum([
  'reschedule_all',
  'reschedule_per_patient',
  'mark_completed',
  'cancel_refund',
  'mark_no_show',
]);

export const bulkResolveSessionOverrunBodySchema = z.object({
  date: sessionDateYmdSchema,
  action: overrunActionSchema,
  perRowOverrides: z
    .array(
      z.object({
        appointmentId: z.string().uuid(),
        action: overrunActionSchema,
        rescheduleTo: z.string().datetime().optional(),
      })
    )
    .optional(),
});

export type BulkResolveSessionOverrunBody = z.infer<typeof bulkResolveSessionOverrunBodySchema>;

export function validateBulkResolveSessionOverrunBody(
  body: unknown
): BulkResolveSessionOverrunBody {
  const result = bulkResolveSessionOverrunBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

// ============================================================================
// Patient Params (e-task-5)
// ============================================================================

export const getPatientParamsSchema = z.object({
  id: z.string().uuid('Invalid patient ID'),
});

export type GetPatientParams = z.infer<typeof getPatientParamsSchema>;

export function validateGetPatientParams(params: unknown): GetPatientParams {
  const result = getPatientParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid patient ID';
    throw new ValidationError(message);
  }
  return result.data;
}

export const mergePatientsBodySchema = z.object({
  sourcePatientId: z.string().uuid('Invalid source patient ID'),
  targetPatientId: z.string().uuid('Invalid target patient ID'),
});

export type MergePatientsBody = z.infer<typeof mergePatientsBodySchema>;

export function validateMergePatientsBody(body: unknown): MergePatientsBody {
  const result = mergePatientsBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid merge request';
    throw new ValidationError(message);
  }
  return result.data;
}

const optionalDeskDobSchema = z
  .string()
  .optional()
  .transform((s) => {
    const t = (s ?? '').trim();
    return t === '' ? undefined : t;
  })
  .pipe(z.union([patientDobSchema, z.undefined()]));

export const DESK_AGE_UNITS = ['years', 'months', 'days'] as const;

export type DeskAgeUnit = (typeof DESK_AGE_UNITS)[number];

export const DESK_AGE_UNIT_LIMITS = {
  years: { min: 1, max: 120 },
  months: { min: 1, max: 36 },
  days: { min: 1, max: 90 },
} as const;

/** POST /api/v1/patients — front-desk / doctor manual registration (P2). */
export const createFrontDeskPatientBodySchema = z
  .object({
    name: patientNameSchema,
    phone: patientPhoneSchema,
    age: patientAgeSchema.optional(),
    ageUnit: z.enum(DESK_AGE_UNITS).optional(),
    dateOfBirth: optionalDeskDobSchema,
    gender: requiredDeskGenderSchema,
    email: patientEmailSchema.optional(),
    guardianName: patientNameSchema,
    guardianRelation: requiredGuardianRelationSchema,
    altPhone: optionalPatientPhoneSchema,
    address: optionalPatientAddressSchema,
    /** RQ5: proceed even when possible matches exist. Never auto-merge. */
    confirmNew: z.boolean().optional(),
    whatsappOptIn: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.dateOfBirth) {
      if (ageYearsFromIsoDate(data.dateOfBirth) == null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please provide a valid date of birth',
          path: ['dateOfBirth'],
        });
      }
      return;
    }
    if (data.age == null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Age or date of birth is required',
        path: ['age'],
      });
      return;
    }
    const unit = data.ageUnit ?? 'years';
    const limits = DESK_AGE_UNIT_LIMITS[unit];
    if (data.age < limits.min || data.age > limits.max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Please provide a valid age in ${unit} (${limits.min}–${limits.max})`,
        path: ['age'],
      });
    }
  });

export type CreateFrontDeskPatientBody = z.infer<typeof createFrontDeskPatientBodySchema>;

export function validateCreateFrontDeskPatientBody(body: unknown): CreateFrontDeskPatientBody {
  const result = createFrontDeskPatientBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid patient');
  }
  return result.data;
}

/** PATCH /api/v1/patients/:id — full card, same fields as create. */
export const updateFrontDeskPatientBodySchema = createFrontDeskPatientBodySchema;
export type UpdateFrontDeskPatientBody = CreateFrontDeskPatientBody;

export function validateUpdateFrontDeskPatientBody(body: unknown): UpdateFrontDeskPatientBody {
  return validateCreateFrontDeskPatientBody(body);
}

// ============================================================================
// Doctor Settings PATCH (e-task-2)
// ============================================================================

const CUSTOM_SUBSECTIONS_MAX = 20;
const CUSTOM_SUBSECTION_CHILDREN_MAX = 10;
const CUSTOM_SUBSECTION_TITLE_MAX = 200;
const CUSTOM_SUBSECTION_BODY_MAX = 2000;

const customSubsectionChildSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(CUSTOM_SUBSECTION_TITLE_MAX),
    body: z.string().max(CUSTOM_SUBSECTION_BODY_MAX).trim().optional().nullable(),
  })
  .strict();

const customSubsectionSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(CUSTOM_SUBSECTION_TITLE_MAX),
    body: z.string().max(CUSTOM_SUBSECTION_BODY_MAX).trim().optional().nullable(),
    // `.default([])` so the inferred output `children` is a non-optional
    // array — aligns with the canonical `CustomSubsection` shape consumed by
    // the prescription create/update service inputs (subj-19 type-parity).
    children: z.array(customSubsectionChildSchema).max(CUSTOM_SUBSECTION_CHILDREN_MAX).default([]),
  })
  .strict();

/** subj-19/subj-21: custom subsections tree (prescription + doctor default). */
export const subjectiveCustomSubsectionsDefaultSchema = z
  .array(customSubsectionSchema)
  .max(CUSTOM_SUBSECTIONS_MAX);

const customSubsectionsSchema = subjectiveCustomSubsectionsDefaultSchema.optional();

/** subj-24: per-doctor subjective section order (dedupe + drop unknown ids). */
export const subjectiveSectionOrderSchema = z
  .array(z.string())
  .max(SUBJECTIVE_SECTION_ORDER_MAX)
  .transform((ids) => sanitizeSubjectiveSectionOrder(ids));

/**
 * subj-28: per-doctor subjective section collapse map { [sectionId]: isOpen }.
 * Tolerant: drops unknown keys + skips non-boolean values rather than rejecting
 * (a stale/removed id must never brick a save). Caps entry count to the registry
 * size before sanitizing.
 */
export const subjectiveSectionCollapsedSchema = z
  .record(z.string(), z.unknown())
  .refine((map) => Object.keys(map).length <= SUBJECTIVE_SECTION_ORDER_MAX, {
    message: `subjective_section_collapsed exceeds ${SUBJECTIVE_SECTION_ORDER_MAX} entries`,
  })
  .transform((map) => sanitizeSubjectiveSectionCollapsed(map));

/**
 * subj-32 / subj-37: per-doctor hidden Subjective section set (delta array of
 * static or custom_block ids). Tolerant: drops unknown ids + dedupes rather
 * than rejecting (a stale/removed id must never brick a save). Caps entry count
 * to the registry size before sanitizing.
 */
export const subjectiveSectionHiddenSchema = z
  .array(z.string())
  .max(SUBJECTIVE_SECTION_ORDER_MAX)
  .transform((ids) => sanitizeSubjectiveSectionHidden(ids));

/** obj-10: per-doctor objective section order (dedupe + drop unknown ids). */
export const objectiveSectionOrderSchema = z
  .array(z.string())
  .max(OBJECTIVE_SECTION_ORDER_MAX)
  .transform((ids) => sanitizeObjectiveSectionOrder(ids));

/**
 * obj-10: per-doctor objective section collapse map { [sectionId]: isOpen }.
 * Tolerant: drops unknown keys + skips non-boolean values rather than rejecting
 * (a stale/removed id must never brick a save). Caps entry count to the registry
 * size before sanitizing.
 */
export const objectiveSectionCollapsedSchema = z
  .record(z.string(), z.unknown())
  .refine((map) => Object.keys(map).length <= OBJECTIVE_SECTION_ORDER_MAX, {
    message: `objective_section_collapsed exceeds ${OBJECTIVE_SECTION_ORDER_MAX} entries`,
  })
  .transform((map) => sanitizeObjectiveSectionCollapsed(map));

/**
 * obj-10: per-doctor hidden Objective section set (delta array of static or
 * custom_block ids). Tolerant: drops unknown ids + dedupes rather than rejecting
 * (a stale/removed id must never brick a save). Caps entry count to the registry
 * size before sanitizing.
 */
export const objectiveSectionHiddenSchema = z
  .array(z.string())
  .max(OBJECTIVE_SECTION_ORDER_MAX)
  .transform((ids) => sanitizeObjectiveSectionHidden(ids));

/** plan chrome: per-doctor Plan section order (dedupe + drop unknown ids). */
export const planSectionOrderSchema = z
  .array(z.string())
  .max(PLAN_SECTION_ORDER_MAX)
  .transform((ids) => sanitizePlanSectionOrder(ids));

/** plan chrome: per-doctor Plan section collapse map { [sectionId]: isOpen }. */
export const planSectionCollapsedSchema = z
  .record(z.string(), z.unknown())
  .refine((map) => Object.keys(map).length <= PLAN_SECTION_ORDER_MAX, {
    message: `plan_section_collapsed exceeds ${PLAN_SECTION_ORDER_MAX} entries`,
  })
  .transform((map) => sanitizePlanSectionCollapsed(map));

/** plan chrome: per-doctor hidden Plan section set (delta array). */
export const planSectionHiddenSchema = z
  .array(z.string())
  .max(PLAN_SECTION_ORDER_MAX)
  .transform((ids) => sanitizePlanSectionHidden(ids));

/** assessment chrome: per-doctor Assessment section order. */
export const assessmentSectionOrderSchema = z
  .array(z.string())
  .max(ASSESSMENT_SECTION_ORDER_MAX)
  .transform((ids) => sanitizeAssessmentSectionOrder(ids));

/** assessment chrome: per-doctor Assessment section collapse map. */
export const assessmentSectionCollapsedSchema = z
  .record(z.string(), z.unknown())
  .refine((map) => Object.keys(map).length <= ASSESSMENT_SECTION_ORDER_MAX, {
    message: `assessment_section_collapsed exceeds ${ASSESSMENT_SECTION_ORDER_MAX} entries`,
  })
  .transform((map) => sanitizeAssessmentSectionCollapsed(map));

/** assessment chrome: per-doctor hidden Assessment section set (delta array). */
export const assessmentSectionHiddenSchema = z
  .array(z.string())
  .max(ASSESSMENT_SECTION_ORDER_MAX)
  .transform((ids) => sanitizeAssessmentSectionHidden(ids));

/** prescribe-pad: how the doctor writes visits (PP-7). */
export const visitWritingModeSchema = z.enum(VISIT_WRITING_MODE_VALUES, {
  message: 'visit_writing_mode must be soap or prescribe',
});

/**
 * prescribe-pad: a list of tab-qualified Prescribe section names (PP-10).
 * Stricter than the per-tab lists: a name that is not a section is refused,
 * not dropped. Duplicates are removed, first one kept.
 */
const prescribeSectionNamesBase = z
  .array(z.string().max(100))
  .max(PRESCRIBE_SECTION_ORDER_MAX, {
    message: `Rx pad section lists hold at most ${PRESCRIBE_SECTION_ORDER_MAX} names`,
  });

/** prescribe-pad: Prescribe page section order. */
export const prescribeSectionOrderSchema = prescribeSectionNamesBase
  .refine((names) => names.every((name) => isPrescribeSectionName(name)), {
    message: 'prescribe_section_order contains a name that is not a section',
  })
  .transform((names) => sanitizePrescribeSectionNames(names));

/** prescribe-pad: Prescribe page hidden sections (delta array). */
export const prescribeSectionHiddenSchema = prescribeSectionNamesBase
  .refine((names) => names.every((name) => isPrescribeSectionName(name)), {
    message: 'prescribe_section_hidden contains a name that is not a section',
  })
  .transform((names) => sanitizePrescribeSectionNames(names));

/** Exam cards the doctor keeps on the Examination section, in order (migration 305). */
export const examCardsSchema = z
  .array(z.string())
  .max(EXAM_CARDS_MAX, { message: `exam_cards holds at most ${EXAM_CARDS_MAX} cards` })
  .refine((ids) => ids.every((id) => isExamCardId(id)), {
    message: 'exam_cards contains a name that is not an exam card',
  })
  .transform((ids) => sanitizeExamCards(ids));

/**
 * vit-07: per-doctor hidden vitals set (delta array of registry vital-key strings).
 * Tolerant: drops unknown ids + dedupes rather than rejecting (a stale/removed id
 * must never brick a save). Caps entry count to the registry size before sanitizing.
 */
export const vitalsHiddenSchema = z
  .array(z.string())
  .max(VITALS_HIDDEN_MAX)
  .transform((ids) => sanitizeVitalsHidden(ids));

/** obj-10: per-doctor default custom Objective sections (custom-subsection tree). */
export const objectiveCustomSectionsSchema = subjectiveCustomSubsectionsDefaultSchema;

/**
 * vit-14: a single per-doctor custom-vital DEFINITION (not a value). `.strict()`
 * so an unexpected key is rejected rather than silently stored; the unit is
 * normalized to `null` when blank/absent (text vitals carry no unit).
 */
const customVitalDefSchema = z
  .object({
    id: z.string().trim().min(1).max(CUSTOM_VITAL_ID_MAX),
    label: z.string().trim().min(1).max(CUSTOM_VITAL_LABEL_MAX),
    unit: z.string().trim().max(CUSTOM_VITAL_UNIT_MAX).optional().nullable(),
    kind: z.enum(CUSTOM_VITAL_KINDS),
    group: z.enum(CUSTOM_VITAL_GROUPS),
  })
  .strict()
  .transform((def) => ({
    id: def.id,
    label: def.label,
    unit: def.unit?.trim() || null,
    kind: def.kind,
    group: def.group,
  }));

/**
 * vit-14: per-doctor custom-vital definition list. Dedupes by id (last write
 * wins) and caps the list, so a malformed/duplicate entry never bricks a save.
 */
export const vitalsCustomSchema = z
  .array(customVitalDefSchema)
  .max(CUSTOM_VITALS_MAX)
  .transform((defs) => {
    const byId = new Map<string, (typeof defs)[number]>();
    for (const def of defs) {
      byId.set(def.id, def);
    }
    return [...byId.values()];
  });

const investigationCustomOrderMemberSchema = z
  .object({
    id: z.string().trim().min(1).max(INVESTIGATIONS_CUSTOM_ORDER_MEMBER_ID_MAX),
    label: z.string().trim().min(1).max(INVESTIGATIONS_CUSTOM_ORDER_MEMBER_LABEL_MAX),
    kind: z.enum(['panel', 'analyte', 'imaging', 'custom']),
  })
  .strict();

const investigationCustomOrderSchema = z
  .object({
    id: z.string().trim().min(1).max(INVESTIGATIONS_CUSTOM_ORDER_ID_MAX),
    label: z.string().trim().min(1).max(INVESTIGATIONS_CUSTOM_ORDER_LABEL_MAX),
    members: z
      .array(investigationCustomOrderMemberSchema)
      .max(INVESTIGATIONS_CUSTOM_ORDER_MEMBERS_MAX)
      .optional(),
    useCount: z.number().int().min(0).max(10_000),
    pinned: z.boolean(),
    updatedAt: z.string().trim().min(1).max(40),
  })
  .strict()
  .transform((row) => ({
    id: row.id,
    label: row.label,
    members: row.members ?? [],
    useCount: row.useCount,
    pinned: row.pinned,
    updatedAt: row.updatedAt,
  }));

/**
 * plan-investigations-library: per-doctor custom investigation order vocabulary.
 * Dedupes by id (last write wins) and caps the list.
 */
export const investigationsCustomOrdersSchema = z
  .array(investigationCustomOrderSchema)
  .max(INVESTIGATIONS_CUSTOM_ORDERS_MAX)
  .transform((rows) => {
    const byId = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      byId.set(row.id, row);
    }
    return [...byId.values()];
  });

export const patchDoctorSettingsSchema = z
  .object({
    practice_name: z.string().max(200).trim().nullable().optional(),
    public_slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(48)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'Booking link must be 3–48 characters: lowercase letters, numbers, and hyphens'
      )
      .optional(),
    timezone: z.string().max(100).trim().optional(),
    slot_interval_minutes: z.number().int().min(1).max(60).optional(),
    max_advance_booking_days: z.number().int().min(1).max(365).optional(),
    min_advance_hours: z.number().int().min(0).optional(),
    business_hours_summary: z.string().max(500).trim().nullable().optional(),
    cancellation_policy_hours: z.number().int().min(0).nullable().optional(),
    max_appointments_per_day: z.number().int().min(1).nullable().optional(),
    booking_buffer_minutes: z.number().int().min(0).nullable().optional(),
    welcome_message: z.string().max(1000).trim().nullable().optional(),
    specialty: z.string().max(200).trim().nullable().optional(),
    social_enquiries: z.enum(SOCIAL_ENQUIRIES_VALUES).optional(),
    address_summary: z.string().max(500).trim().nullable().optional(),
    share_address_on_instagram: z.boolean().nullable().optional(),
    consultation_types: z.string().max(200).trim().nullable().optional(),
    /** SFU-01 / SFU-11: catalog v1; service_id optional until merge */
    service_offerings_json: z.union([serviceCatalogIncomingSchema, z.null()]).optional(),
    /** SFU-14: user-named template library */
    service_catalog_templates_json: z
      .union([serviceCatalogTemplatesJsonSchema, z.null()])
      .optional(),
    default_notes: z.string().max(1000).trim().nullable().optional(),
    appointment_fee_minor: z.number().int().min(0).nullable().optional(),
    appointment_fee_currency: z.string().length(3).nullable().optional(),
    /** Payout schedule (e-task-6): when doctor receives payouts */
    payout_schedule: z
      .enum(['per_appointment', 'daily', 'weekly', 'monthly'])
      .nullable()
      .optional(),
    /** Min amount (paise) before payout; NULL = pay any (e-task-6) */
    payout_minor: z.number().int().min(0).nullable().optional(),
    /** OPD: fixed slots vs token queue (e-task-opd-02) */
    opd_mode: z.enum(['slot', 'queue']).optional(),
    /**
     * Optional JSON policy blob (grace minutes, reschedule policy, etc.).
     * Object keys/values are validated loosely here; doctor-settings-service applies business rules.
     */
    opd_policies: z.union([z.record(z.string(), z.any()), z.null()]).optional(),
    /** RBH-09: Pause Instagram DM + comment automation */
    instagram_receptionist_paused: z.boolean().optional(),
    instagram_receptionist_pause_message: z.string().max(500).trim().nullable().optional(),
    /**
     * Plan 03 · Task 08: how the doctor charges. `null` clears the field
     * (only meaningful for doctors who haven't picked yet). Unknown values
     * fail strict parsing. Task 09 hooks into the service layer to react to
     * this transition; this schema is strictly shape-validation.
     */
    catalog_mode: z.enum(CATALOG_MODES).nullable().optional(),
    /**
     * pf-09 (migration 098): post-wrap-up routing preference.
     * Vocab mirrors the DB CHECK constraint exactly.
     */
    patient_flow_advance: z.enum(PATIENT_FLOW_ADVANCE_VALUES).optional(),
    /**
     * pf-09 (migration 098): opt-in auto-no-show timer (minutes). `null` clears
     * the timer (= off). Range mirrors the DB CHECK constraint exactly.
     */
    auto_no_show_after_min: z
      .number()
      .int()
      .min(AUTO_NO_SHOW_AFTER_MIN_MIN)
      .max(AUTO_NO_SHOW_AFTER_MIN_MAX)
      .nullable()
      .optional(),
    /**
     * R-MOD-full (migration 106): global cockpit template pin. `null` clears
     * the override (= auto-select). Vocab mirrors the DB CHECK constraint.
     */
    cockpit_template_override: z.enum(COCKPIT_TEMPLATE_OVERRIDE_VALUES).nullable().optional(),
    /** subj-21: per-doctor default custom subjective subsections template. */
    subjective_custom_subsections: subjectiveCustomSubsectionsDefaultSchema.optional(),
    /** subj-24: per-doctor default Subjective-tab section order. */
    subjective_section_order: subjectiveSectionOrderSchema.optional(),
    /** subj-28: per-doctor default Subjective-tab section collapse map. */
    subjective_section_collapsed: subjectiveSectionCollapsedSchema.optional(),
    /** subj-32: per-doctor hidden Subjective-tab section set (delta array). */
    subjective_section_hidden: subjectiveSectionHiddenSchema.optional(),
    /** obj-10: per-doctor default Objective-tab section order. */
    objective_section_order: objectiveSectionOrderSchema.optional(),
    /** obj-10: per-doctor default Objective-tab section collapse map. */
    objective_section_collapsed: objectiveSectionCollapsedSchema.optional(),
    /** obj-10: per-doctor hidden Objective-tab section set (delta array). */
    objective_section_hidden: objectiveSectionHiddenSchema.optional(),
    /** obj-10: per-doctor default custom Objective-tab sections template. */
    objective_custom_sections: objectiveCustomSectionsSchema.optional(),
    /** plan chrome: per-doctor default Plan-tab section order. */
    plan_section_order: planSectionOrderSchema.optional(),
    /** plan chrome: per-doctor default Plan-tab section collapse map. */
    plan_section_collapsed: planSectionCollapsedSchema.optional(),
    /** plan chrome: per-doctor hidden Plan-tab section set (delta array). */
    plan_section_hidden: planSectionHiddenSchema.optional(),
    /** assessment chrome: per-doctor default Assessment-tab section order. */
    assessment_section_order: assessmentSectionOrderSchema.optional(),
    /** assessment chrome: per-doctor default Assessment-tab section collapse map. */
    assessment_section_collapsed: assessmentSectionCollapsedSchema.optional(),
    /** assessment chrome: per-doctor hidden Assessment-tab section set (delta array). */
    assessment_section_hidden: assessmentSectionHiddenSchema.optional(),
    /** prescribe-pad: Prescribe page or SOAP tabs. */
    visit_writing_mode: visitWritingModeSchema.optional(),
    /** prescribe-pad: Prescribe page section order (tab-qualified names). */
    prescribe_section_order: prescribeSectionOrderSchema.optional(),
    /** prescribe-pad: Prescribe page hidden sections (tab-qualified names). */
    prescribe_section_hidden: prescribeSectionHiddenSchema.optional(),
    /** Exam cards the doctor keeps on the Examination section, in order. */
    exam_cards: examCardsSchema.optional(),
    /** assessment-plan-custom-sections: per-doctor default custom Assessment sections template. */
    assessment_custom_sections: objectiveCustomSectionsSchema.optional(),
    /** assessment-plan-custom-sections: per-doctor default custom Plan sections template. */
    plan_custom_sections: objectiveCustomSectionsSchema.optional(),
    /** vit-14: per-doctor custom-vital definitions. */
    vitals_custom: vitalsCustomSchema.optional(),
    /** vit-07: per-doctor hidden vitals set (delta array). */
    vitals_hidden: vitalsHiddenSchema.optional(),
    /** plan-investigations-library: per-doctor custom investigation orders. */
    investigations_custom_orders: investigationsCustomOrdersSchema.optional(),
    /** clinic-branding-v1: letterhead tokens. Paths are NOT patchable. */
    qualifications: z.string().max(200).trim().nullable().optional(),
    letterhead_preset: z.enum(['classic', 'centred', 'preprinted', 'banner']).optional(),
    letterhead_accent_color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Accent colour must be #RRGGBB')
      .nullable()
      .optional(),
    letterhead_chrome_color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Header & footer colour must be #RRGGBB')
      .nullable()
      .optional(),
    letterhead_patient_color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Patient details colour must be #RRGGBB')
      .nullable()
      .optional(),
    page_size: z.enum(['a4', 'a5']).optional(),
    preprint_margin_top_mm: z.number().int().min(0).max(80).optional(),
    preprint_margin_bottom_mm: z.number().int().min(0).max(80).optional(),
    header_height_mm: z.number().int().min(15).max(80).optional(),
    footer_height_mm: z.number().int().min(10).max(60).optional(),
    page_margin_top_mm: z.number().int().min(8).max(32).optional(),
    page_margin_right_mm: z.number().int().min(8).max(32).optional(),
    page_margin_bottom_mm: z.number().int().min(8).max(32).optional(),
    page_margin_left_mm: z.number().int().min(8).max(32).optional(),
    logo_size: z.enum(['small', 'medium', 'large']).optional(),
    patient_identity_preset: z.enum(['open_letter', 'compact', 'grid']).optional(),
    show_patient_phone: z.boolean().optional(),
    show_patient_guardian: z.boolean().optional(),
    show_patient_mrn: z.boolean().optional(),
    show_patient_address: z.boolean().optional(),
    letterhead_footer_line: z.string().max(200).trim().nullable().optional(),
    hide_halo_credit: z.boolean().optional(),
    letterhead_background_preset: z.enum(['none', 'paper', 'cross', 'upload']).optional(),
    letterhead_background_opacity: z.number().int().min(0).max(40).optional(),
    letterhead_header_fit: z.enum(['fit', 'fill', 'stretch']).optional(),
    letterhead_footer_fit: z.enum(['fit', 'fill', 'stretch']).optional(),
    letterhead_background_fit: z.enum(['fit', 'fill', 'stretch']).optional(),
    letterhead_header_text_size: z.enum(['small', 'medium', 'large']).optional(),
    letterhead_patient_text_size: z.enum(['small', 'medium', 'large']).optional(),
    letterhead_body_text_size: z.enum(['small', 'medium', 'large']).optional(),
  })
  .strict()
  .refine(
    (body) => {
      if (body.header_height_mm == null || body.footer_height_mm == null) return true;
      return body.header_height_mm + body.footer_height_mm <= 100;
    },
    { message: 'Header and footer heights together must be 100 mm or less' }
  );

export type PatchDoctorSettingsBody = z.infer<typeof patchDoctorSettingsSchema>;

export function validatePatchDoctorSettings(body: unknown): PatchDoctorSettingsBody {
  const result = patchDoctorSettingsSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Availability PUT (e-task-3)
// ============================================================================

const TIME_REGEX = /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

function parseTimeToMinutes(t: string): number {
  const parts = t.split(':');
  const h = parseInt(parts[0] || '0', 10);
  const m = parseInt(parts[1] || '0', 10);
  const s = parseInt(parts[2] || '0', 10);
  return h * 3600 + m * 60 + s;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const availabilitySlotSchema = z
  .object({
    day_of_week: z.number().int().min(0).max(6, 'day_of_week must be 0-6 (Sunday-Saturday)'),
    start_time: z.string().regex(TIME_REGEX, 'start_time must be HH:MM or HH:MM:SS'),
    end_time: z.string().regex(TIME_REGEX, 'end_time must be HH:MM or HH:MM:SS'),
    in_clinic: z.boolean().optional().default(true),
    video: z.boolean().optional().default(true),
    voice: z.boolean().optional().default(true),
    text: z.boolean().optional().default(true),
  })
  .refine(
    (s) => parseTimeToMinutes(s.start_time) < parseTimeToMinutes(s.end_time),
    'start_time must be before end_time'
  )
  .refine(
    (s) => s.in_clinic || s.video || s.voice || s.text,
    'Choose at least one visit type for each block'
  );

export const putAvailabilitySchema = z.object({
  slots: z.array(availabilitySlotSchema).superRefine((slots, ctx) => {
    const visitLabels = [
      ['in_clinic', 'in-clinic'],
      ['video', 'video'],
      ['voice', 'voice'],
      ['text', 'text'],
    ] as const;
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const a = slots[i]!;
        const b = slots[j]!;
        if (a.day_of_week !== b.day_of_week) continue;
        const aStart = parseTimeToMinutes(a.start_time);
        const aEnd = parseTimeToMinutes(a.end_time);
        const bStart = parseTimeToMinutes(b.start_time);
        const bEnd = parseTimeToMinutes(b.end_time);
        if (aStart === bStart && aEnd === bEnd) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Two blocks on ${DAY_NAMES[a.day_of_week]} share the same start and end`,
          });
          return;
        }
        if (aStart < bEnd && bStart < aEnd) {
          const shared = visitLabels.find(([key]) => a[key] && b[key]);
          if (shared) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Two ${shared[1]} blocks overlap on ${DAY_NAMES[a.day_of_week]}`,
            });
            return;
          }
        }
      }
    }
  }),
});

export type PutAvailabilityBody = z.infer<typeof putAvailabilitySchema>;

export function validatePutAvailability(body: unknown): PutAvailabilityBody {
  const result = putAvailabilitySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Blocked Times (e-task-3)
// ============================================================================

export const postBlockedTimeSchema = z
  .object({
    start_time: z.string().datetime({ message: 'start_time must be ISO 8601 datetime' }),
    end_time: z.string().datetime({ message: 'end_time must be ISO 8601 datetime' }),
    reason: z.string().max(500).trim().optional(),
  })
  .refine(
    (s) => new Date(s.start_time) < new Date(s.end_time),
    'start_time must be before end_time'
  );

export type PostBlockedTimeBody = z.infer<typeof postBlockedTimeSchema>;

export function validatePostBlockedTime(body: unknown): PostBlockedTimeBody {
  const result = postBlockedTimeSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const getBlockedTimesQuerySchema = z.object({
  start_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'start_date must be YYYY-MM-DD')
    .optional(),
  end_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'end_date must be YYYY-MM-DD')
    .optional(),
});

export type GetBlockedTimesQuery = z.infer<typeof getBlockedTimesQuerySchema>;

export function validateGetBlockedTimesQuery(
  query: Record<string, string | string[] | undefined>
): GetBlockedTimesQuery {
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(query)) {
    normalized[k] = typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  }
  const result = getBlockedTimesQuerySchema.safeParse(normalized);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query';
    throw new ValidationError(message);
  }
  return result.data;
}

export const deleteBlockedTimeParamsSchema = z.object({
  id: z.string().uuid('Invalid blocked time ID'),
});

export type DeleteBlockedTimeParams = z.infer<typeof deleteBlockedTimeParamsSchema>;

export function validateDeleteBlockedTimeParams(params: unknown): DeleteBlockedTimeParams {
  const result = deleteBlockedTimeParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid blocked time ID';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Prescription Schemas (Prescription V1)
// ============================================================================

// Both texts are built from the complaint cards (up to 20, titles up to 200
// characters), so they must hold a full set of cards or the visit cannot save.
const PRESCRIPTION_CC_MAX = 10_000;
const PRESCRIPTION_HOPI_MAX = 20_000;
const PRESCRIPTION_DIAGNOSIS_MAX = 500;
const PRESCRIPTION_FIELD_MAX = 1000;
const PRESCRIPTION_SOAP_TEXT_MAX = 5000;
const PRESCRIPTION_MEDICINE_NAME_MAX = 200;
const PRESCRIPTION_MEDICINE_FIELD_MAX = 100;
const PRESCRIPTION_COMPLAINT_NAME_MAX = 200;
const PRESCRIPTION_COMPLAINT_ATTR_MAX = 200;
const PRESCRIPTION_COMPLAINT_NOTES_MAX = 500;
const PRESCRIPTION_COMPLAINT_ASSOCIATED_MAX = 20;
const PRESCRIPTION_ASSOCIATED_COMPLAINTS_MAX = 10;
const PRESCRIPTION_COMPLAINTS_MAX = 20;
const PRESCRIPTION_HISTORY_MAX = 2000;

const complaintSeveritySchema = z.union([
  // `minimal` retained for legacy stored cards; UI offers the other four.
  z.enum(['minimal', 'mild', 'moderate', 'severe', 'very_severe']),
  z.number().int().min(0).max(10),
]);

const prescriptionAssociatedComplaintSchema = z.object({
  id: z.string().uuid(),
  name: z.string().max(PRESCRIPTION_COMPLAINT_NAME_MAX).trim(),
  onset: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  duration: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  location: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  character: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  radiation: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  severity: complaintSeveritySchema.optional().nullable(),
  timing: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  aggravating: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  relieving: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  laterality: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  painScore: z.number().int().min(0).max(10).optional().nullable(),
  temperature: z.number().min(35).max(115).optional().nullable(),
  temperatureUnit: z.enum(['F', 'C']).optional().nullable(),
  feverGrade: z.enum(['mild', 'moderate', 'high', 'very_high']).optional().nullable(),
  measuredBy: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  reportedBy: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  frequency: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  color: z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim().optional().nullable(),
  associated: z
    .array(z.string().max(PRESCRIPTION_COMPLAINT_ATTR_MAX).trim())
    .max(PRESCRIPTION_COMPLAINT_ASSOCIATED_MAX)
    .optional()
    .nullable(),
  notes: z.string().max(PRESCRIPTION_COMPLAINT_NOTES_MAX).trim().optional().nullable(),
  category: z
    .enum([
      'pain',
      'fever',
      'cough',
      'git',
      'urinary',
      'respiratory',
      'ent',
      'derm',
      'eye',
      'ear',
      'cardiac',
      'dizziness',
      'gynae',
      'mental',
      'trauma',
      'default',
    ])
    .optional()
    .nullable(),
});

const prescriptionComplaintSchema = prescriptionAssociatedComplaintSchema.extend({
  associatedComplaints: z
    .array(prescriptionAssociatedComplaintSchema)
    .max(PRESCRIPTION_ASSOCIATED_COMPLAINTS_MAX)
    .optional()
    .nullable(),
});

// objective-tab / migration 150 — structured exam findings (obj-01).
const EXAM_SYSTEM_ID_MAX = 64;
const EXAM_FINDING_MAX = 200;
const EXAM_FINDINGS_MAX = 60;
const EXAM_NOTES_MAX = 1000;
const EXAM_SYSTEMS_MAX = 60;
const EXAM_STATUS_VALUES = ['normal', 'abnormal'] as const;

/**
 * Tolerant per-system exam-finding schema for `examination_json` (obj-01).
 * Mirrors the `complaints` element shape but, like the rx-template custom
 * subsections, malformed rows are DROPPED (not rejected) so one stale/partial
 * system never bricks a prescription save (P1-D contract). A missing/empty
 * `systemId` or a bad `status` drops the row; empty findings are filtered.
 */
const EXAM_FINDING_ID_MAX = 64;
const EXAM_FINDING_ATTR_KEY_MAX = 64;
const EXAM_FINDING_ATTR_VALUE_MAX = 200;

const examFindingEntrySchema = z
  .union([
    z.string().trim().max(EXAM_FINDING_MAX),
    z.object({
      findingId: z.string().trim().min(1).max(EXAM_FINDING_ID_MAX),
      attributes: z
        .record(
          z.string().trim().max(EXAM_FINDING_ATTR_KEY_MAX),
          z.string().trim().max(EXAM_FINDING_ATTR_VALUE_MAX)
        )
        .optional()
        .nullable(),
    }),
  ])
  .transform((entry) => {
    if (typeof entry === 'string') {
      const trimmed = entry.trim();
      if (!trimmed) return null;
      return {
        findingId: trimmed.toLowerCase().replace(/[\s-]+/g, '_'),
        attributes: {} as Record<string, string>,
      };
    }
    const attrs = entry.attributes ?? {};
    const cleaned: Record<string, string> = {};
    for (const [key, value] of Object.entries(attrs)) {
      const k = key.trim();
      const v = value.trim();
      if (k && v) cleaned[k] = v;
    }
    return { findingId: entry.findingId, attributes: cleaned };
  });

const examSystemFindingSchema = z
  .object({
    systemId: z.string().trim().min(1).max(EXAM_SYSTEM_ID_MAX),
    status: z.enum(EXAM_STATUS_VALUES),
    findings: z
      .array(examFindingEntrySchema.nullable().catch(null))
      .max(EXAM_FINDINGS_MAX)
      .optional()
      .nullable(),
    notes: z.string().max(EXAM_NOTES_MAX).trim().optional().nullable(),
  })
  .transform((f) => ({
    systemId: f.systemId,
    status: f.status,
    findings: (f.findings ?? []).filter(
      (entry): entry is { findingId: string; attributes: Record<string, string> } => entry !== null
    ),
    notes: f.notes ?? null,
  }));

const examinationJsonSchema = z
  .array(examSystemFindingSchema.nullable().catch(null))
  .transform((arr) =>
    arr.filter((f): f is NonNullable<typeof f> => f !== null).slice(0, EXAM_SYSTEMS_MAX)
  )
  .optional();

// objective-tab / migration 154 — structured test results (obj-20).
const TEST_RESULT_ID_MAX = 64;
const TEST_RESULT_NAME_MAX = 200;
const TEST_RESULT_VALUE_MAX = 200;
const TEST_RESULT_UNIT_MAX = 50;
const TEST_RESULT_DATE_MAX = 40;
const TEST_RESULT_NOTES_MAX = 1000;
const TEST_RESULTS_MAX = 100;
const TEST_RESULT_SOURCE_VALUES = ['patient_report', 'in_clinic_poc'] as const;
const TEST_RESULT_INTERPRETATION_VALUES = ['normal', 'high', 'low', 'abnormal'] as const;
// objective-reports / migration 159 — reference-range fields on a result row (rpt-02).
const TEST_RESULT_REPORT_ID_MAX = 64;
const TEST_RESULT_REF_TEXT_MAX = 100;
const TEST_RESULT_METHOD_MAX = 80;

/**
 * Tolerant per-row test-result schema for `test_results_json` (obj-20). Mirrors
 * the `examination_json` discipline: malformed rows are DROPPED (not rejected)
 * so one stale/partial row never bricks a prescription save (OBJ-D / P5-D
 * contract). A missing/empty `id` or `name`, or a bad `source`, drops the row;
 * empty optional strings collapse to null.
 */
const testResultRowSchema = z
  .object({
    id: z.string().trim().min(1).max(TEST_RESULT_ID_MAX),
    source: z.enum(TEST_RESULT_SOURCE_VALUES),
    name: z.string().trim().min(1).max(TEST_RESULT_NAME_MAX),
    value: z.string().trim().max(TEST_RESULT_VALUE_MAX).optional().nullable(),
    unit: z.string().trim().max(TEST_RESULT_UNIT_MAX).optional().nullable(),
    date: z.string().trim().max(TEST_RESULT_DATE_MAX).optional().nullable(),
    // Optional enum: a stale/unknown interpretation collapses to null rather
    // than dropping the whole row (matches the frontend `normalizeTestResults`).
    interpretation: z.enum(TEST_RESULT_INTERPRETATION_VALUES).optional().nullable().catch(null),
    notes: z.string().max(TEST_RESULT_NOTES_MAX).trim().optional().nullable(),
    // objective-reports / migration 159 (rpt-02) — grouping + reference range.
    // A malformed `reportId` (e.g. non-string) collapses to null (ungrouped)
    // rather than dropping the row; an unknown-but-valid id also stays ungrouped
    // at render time. Numeric range bounds coerce bad input to null.
    reportId: z.string().trim().max(TEST_RESULT_REPORT_ID_MAX).optional().nullable().catch(null),
    refLow: z.number().finite().optional().nullable().catch(null),
    refHigh: z.number().finite().optional().nullable().catch(null),
    refText: z.string().trim().max(TEST_RESULT_REF_TEXT_MAX).optional().nullable(),
    method: z.string().trim().max(TEST_RESULT_METHOD_MAX).optional().nullable(),
  })
  .transform((r) => ({
    id: r.id,
    source: r.source,
    name: r.name,
    value: r.value || null,
    unit: r.unit || null,
    date: r.date || null,
    interpretation: r.interpretation ?? null,
    notes: r.notes || null,
    reportId: r.reportId || null,
    refLow: r.refLow ?? null,
    refHigh: r.refHigh ?? null,
    refText: r.refText || null,
    method: r.method || null,
  }));

const testResultsJsonSchema = z
  .array(testResultRowSchema.nullable().catch(null))
  .transform((arr) =>
    arr.filter((r): r is NonNullable<typeof r> => r !== null).slice(0, TEST_RESULTS_MAX)
  )
  .optional();

// objective-reports / migration 159 — lab/imaging report headers (rpt-02).
const LAB_REPORT_ID_MAX = 64;
const LAB_REPORT_TITLE_MAX = 200;
const LAB_REPORT_LAB_NAME_MAX = 200;
const LAB_REPORT_DATE_MAX = 40;
const LAB_REPORT_FINDINGS_MAX = 4000;
const LAB_REPORT_ATTACHMENTS_MAX = 50;
const LAB_REPORTS_MAX = 100;
const LAB_REPORT_KIND_VALUES = ['lab', 'imaging'] as const;
const LAB_REPORT_ENTRY_METHOD_VALUES = ['manual', 'extracted'] as const;

/**
 * Tolerant per-header schema for `lab_reports_json` (rpt-02). Mirrors the
 * `test_results_json` discipline: a malformed header (missing id/title, bad
 * `kind`) is DROPPED at the array level, never rejecting the whole prescription
 * save. `entryMethod` defaults to `'manual'` when absent/unknown; empty optional
 * strings collapse to null. Report data never leaks into the derived
 * `test_results` TEXT (OBJ-D2 stays byte-identical).
 */
const labReportSchema = z
  .object({
    id: z.string().trim().min(1).max(LAB_REPORT_ID_MAX),
    kind: z.enum(LAB_REPORT_KIND_VALUES),
    title: z.string().trim().min(1).max(LAB_REPORT_TITLE_MAX),
    reportDate: z.string().trim().max(LAB_REPORT_DATE_MAX).optional().nullable(),
    labName: z.string().trim().max(LAB_REPORT_LAB_NAME_MAX).optional().nullable(),
    attachmentIds: z
      .array(z.string().trim().min(1).max(LAB_REPORT_ID_MAX))
      .max(LAB_REPORT_ATTACHMENTS_MAX)
      .optional()
      .nullable(),
    findings: z.string().max(LAB_REPORT_FINDINGS_MAX).trim().optional().nullable(),
    // Provenance metadata: a stale/unknown value collapses to the safe default
    // rather than dropping the header.
    entryMethod: z.enum(LAB_REPORT_ENTRY_METHOD_VALUES).optional().nullable().catch('manual'),
  })
  .transform((h) => ({
    id: h.id,
    kind: h.kind,
    title: h.title,
    reportDate: h.reportDate || null,
    labName: h.labName || null,
    attachmentIds: h.attachmentIds ?? [],
    findings: h.findings || null,
    entryMethod: h.entryMethod ?? 'manual',
  }));

export const labReportsJsonSchema = z
  .array(labReportSchema.nullable().catch(null))
  .transform((arr) =>
    arr.filter((h): h is NonNullable<typeof h> => h !== null).slice(0, LAB_REPORTS_MAX)
  )
  .optional();

// assessment-tab / migration 161 — structured diagnoses (asmt-03).
const DIAGNOSIS_ID_MAX = 64;
const DIAGNOSIS_LABEL_MAX = 500;
const DIAGNOSIS_NOTE_MAX = 2000;
const DIAGNOSES_MAX = 50;
// assessment-tab / asmt-06 — optional ICD-11 coding on the row (additive).
const DIAGNOSIS_CODE_MAX = 32;
const DIAGNOSIS_CODE_TITLE_MAX = 300;
const DIAGNOSIS_KIND_VALUES = ['primary', 'secondary', 'differential'] as const;
const DIAGNOSIS_CERTAINTY_VALUES = [
  'provisional',
  'rule_out', // deprecated — tolerated on ingest, mapped → provisional
  'confirmed',
  'excluded',
] as const;
const DIAGNOSIS_STATUS_VALUES = ['new', 'ongoing', 'resolved'] as const;
// assessment-tab / migration 160 — acuity enum (also used per-diagnosis on rows).
const ASSESSMENT_ACUITY_VALUES = ['improving', 'stable', 'worsening'] as const;

/**
 * Tolerant per-row schema for `diagnoses_json` (asmt-03). Malformed rows
 * (missing id/label) are DROPPED at the array level. Unknown kind/certainty/
 * status fall back to defaults. Never rejects the whole prescription save.
 */
const diagnosisRowSchema = z
  .object({
    id: z.string().trim().min(1).max(DIAGNOSIS_ID_MAX),
    label: z.string().trim().min(1).max(DIAGNOSIS_LABEL_MAX),
    kind: z.enum(DIAGNOSIS_KIND_VALUES).optional().nullable().catch('secondary'),
    certainty: z.enum(DIAGNOSIS_CERTAINTY_VALUES).optional().nullable().catch('provisional'),
    status: z.enum(DIAGNOSIS_STATUS_VALUES).optional().nullable().catch('new'),
    note: z.string().max(DIAGNOSIS_NOTE_MAX).trim().optional().nullable(),
    // Per-diagnosis acuity (replaces dormant visit-level assessment_acuity).
    // Unknown values collapse to null — never drop the diagnosis row.
    acuity: z.enum(ASSESSMENT_ACUITY_VALUES).optional().nullable().catch(null),
    // asmt-04: optional link to patient_chronic_conditions.id. Bad/unknown
    // values collapse to null — never drop the diagnosis row. Writer dormant
    // on Assessment (Known conditions zone owns condition edits).
    conditionId: z.string().uuid().optional().nullable().catch(null),
    // asmt-06: optional ICD-11 code + canonical title from diagnosis_catalog.
    // Additive metadata — bad/unknown values collapse to null, never drop the
    // row; coding is optional (uncoded rows still save, ASMT-D3).
    code: z.string().max(DIAGNOSIS_CODE_MAX).trim().optional().nullable().catch(null),
    codeTitle: z.string().max(DIAGNOSIS_CODE_TITLE_MAX).trim().optional().nullable().catch(null),
  })
  .transform((r) => ({
    id: r.id,
    label: r.label,
    kind: r.kind ?? 'secondary',
    // Deprecated `rule_out` → Working/provisional (role-gated certainty).
    certainty:
      r.certainty === 'rule_out' ? ('provisional' as const) : (r.certainty ?? 'provisional'),
    status: r.status ?? 'new',
    note: r.note || null,
    acuity: r.acuity ?? null,
    conditionId: r.conditionId ?? null,
    code: r.code || null,
    codeTitle: r.codeTitle || null,
  }));

export const diagnosesJsonSchema = z
  .array(diagnosisRowSchema.nullable().catch(null))
  .transform((arr) => {
    const kept = arr.filter((r): r is NonNullable<typeof r> => r !== null).slice(0, DIAGNOSES_MAX);
    // Enforce at most one primary among committed rows (first wins).
    // Differentials are never demoted to secondary (asmt-05).
    let hasPrimary = false;
    return kept.map((row) => {
      if (row.kind === 'differential') {
        return {
          ...row,
          kind: 'differential' as const,
          conditionId: null,
          acuity: null,
        };
      }
      if (row.kind !== 'primary') return row;
      if (hasPrimary) return { ...row, kind: 'secondary' as const };
      hasPrimary = true;
      return row;
    });
  })
  .optional();

// plan-investigations-library / migration 167 — structured investigation orders
// (inv-lib-05). Tolerant per-row: malformed rows (missing id/label) are DROPPED
// at the array level; an unknown kind falls back to 'custom'. Never rejects the
// whole prescription save. The legacy `investigations_orders` TEXT stays
// authoritative for output (INV-D8) — this column is additive metadata.
const INVESTIGATION_ORDER_ID_MAX = 64;
const INVESTIGATION_ORDER_LABEL_MAX = 200;
const INVESTIGATION_ORDERS_MAX = 40;
const INVESTIGATION_ORDER_KIND_VALUES = ['panel', 'analyte', 'imaging', 'custom'] as const;

const investigationOrderLeafSchema = z
  .object({
    id: z.string().trim().min(1).max(INVESTIGATION_ORDER_ID_MAX),
    label: z.string().trim().min(1).max(INVESTIGATION_ORDER_LABEL_MAX),
    kind: z.enum(INVESTIGATION_ORDER_KIND_VALUES).optional().nullable().catch('custom'),
  })
  .transform((r) => ({
    id: r.id,
    label: r.label,
    kind: r.kind ?? 'custom',
  }));

const INVESTIGATION_CONTRAST_VALUES = ['plain', 'contrast', 'both'] as const;
const INVESTIGATION_URGENCY_VALUES = ['routine', 'urgent'] as const;

const investigationImagingRequisitionSchema = z
  .object({
    contrast: z.enum(INVESTIGATION_CONTRAST_VALUES).optional().nullable().catch(null),
    site: z.string().trim().max(40).optional().nullable().catch(null),
    indication: z.string().trim().max(200).optional().nullable().catch(null),
    urgency: z.enum(INVESTIGATION_URGENCY_VALUES).optional().nullable().catch(null),
  })
  .transform((r) => {
    const contrast = r.contrast ?? null;
    const site = r.site?.trim() ? r.site.trim() : null;
    const indication = r.indication?.trim() ? r.indication.trim() : null;
    const urgency = r.urgency ?? null;
    if (!contrast && !site && !indication && !urgency) return null;
    return { contrast, site, indication, urgency };
  });

/** A package member may be a panel or scan with its own picks (INV-D12), one level deep. */
const investigationOrderMemberSchema = z
  .object({
    id: z.string().trim().min(1).max(INVESTIGATION_ORDER_ID_MAX),
    label: z.string().trim().min(1).max(INVESTIGATION_ORDER_LABEL_MAX),
    kind: z.enum(INVESTIGATION_ORDER_KIND_VALUES).optional().nullable().catch('custom'),
    members: z
      .array(investigationOrderLeafSchema.nullable().catch(null))
      .max(INVESTIGATION_ORDERS_MAX)
      .optional()
      .nullable()
      .catch(null),
    requisition: investigationImagingRequisitionSchema.optional().nullable().catch(null),
  })
  .transform((r) => {
    const members = (r.members ?? []).filter((m): m is NonNullable<typeof m> => m !== null);
    const requisition = r.requisition ?? null;
    return {
      id: r.id,
      label: r.label,
      kind: r.kind ?? 'custom',
      ...(members.length > 0 ? { members } : {}),
      ...(requisition ? { requisition } : {}),
    };
  });

const investigationOrderRowSchema = z
  .object({
    id: z.string().trim().min(1).max(INVESTIGATION_ORDER_ID_MAX),
    label: z.string().trim().min(1).max(INVESTIGATION_ORDER_LABEL_MAX),
    kind: z.enum(INVESTIGATION_ORDER_KIND_VALUES).optional().nullable().catch('custom'),
    sourcePanelId: z
      .string()
      .trim()
      .max(INVESTIGATION_ORDER_ID_MAX)
      .optional()
      .nullable()
      .catch(null),
    members: z
      .array(investigationOrderMemberSchema.nullable().catch(null))
      .max(INVESTIGATION_ORDERS_MAX)
      .optional()
      .nullable()
      .catch(null),
    requisition: investigationImagingRequisitionSchema.optional().nullable().catch(null),
  })
  .transform((r) => {
    const members = (r.members ?? [])
      .filter((m): m is NonNullable<typeof m> => m !== null)
      .slice(0, INVESTIGATION_ORDERS_MAX);
    const sourcePanelId = r.sourcePanelId || null;
    const requisition = r.requisition ?? null;
    return {
      id: r.id,
      label: r.label,
      kind: r.kind ?? 'custom',
      ...(sourcePanelId ? { sourcePanelId } : {}),
      ...(members.length > 0 ? { members } : {}),
      ...(requisition ? { requisition } : {}),
    };
  });

export const investigationsOrdersJsonSchema = z
  .array(investigationOrderRowSchema.nullable().catch(null))
  .transform((arr) => {
    const kept = arr.filter((r): r is NonNullable<typeof r> => r !== null);
    // Dedupe by identity (kind:id), first wins; cap the list.
    const seen = new Set<string>();
    const out: typeof kept = [];
    for (const row of kept) {
      const key = `${row.kind}:${row.id.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(row);
      if (out.length >= INVESTIGATION_ORDERS_MAX) break;
    }
    return out;
  })
  .optional();

const SOCIAL_HISTORY_STATUS_VALUES = ['never', 'current', 'ex'] as const;
const SOCIAL_HISTORY_DURATION_UNIT_VALUES = ['years', 'months', 'days'] as const;
const SOCIAL_HISTORY_ALCOHOL_PATTERN_VALUES = ['occasional', 'weekend', 'daily', 'binge'] as const;
const SOCIAL_HISTORY_TYPE_MAX = 50;
const SOCIAL_HISTORY_TYPES_MAX = 10;

const socialHistoryCageSchema = z.object({
  cutDown: z.boolean(),
  annoyed: z.boolean(),
  guilty: z.boolean(),
  eyeOpener: z.boolean(),
  enabled: z.boolean().optional().nullable(),
});

const socialHistoryAuditCAnswerSchema = z.number().int().min(0).max(4);

const socialHistoryAuditCSchema = z.object({
  frequency: socialHistoryAuditCAnswerSchema.optional().nullable(),
  typicalQuantity: socialHistoryAuditCAnswerSchema.optional().nullable(),
  bingeFrequency: socialHistoryAuditCAnswerSchema.optional().nullable(),
  enabled: z.boolean().optional().nullable(),
});

const socialHistoryAuditFullYesNoSchema = z.union([z.literal(0), z.literal(2), z.literal(4)]);

const socialHistoryAuditFullSchema = z.object({
  unableToStop: socialHistoryAuditCAnswerSchema.optional().nullable(),
  failedExpectations: socialHistoryAuditCAnswerSchema.optional().nullable(),
  morningDrink: socialHistoryAuditCAnswerSchema.optional().nullable(),
  guiltRemorse: socialHistoryAuditCAnswerSchema.optional().nullable(),
  blackout: socialHistoryAuditCAnswerSchema.optional().nullable(),
  injury: socialHistoryAuditFullYesNoSchema.optional().nullable(),
  othersConcerned: socialHistoryAuditFullYesNoSchema.optional().nullable(),
  enabled: z.boolean().optional().nullable(),
});

const TOBACCO_PRODUCT_PHASE_VALUES = ['current', 'past'] as const;

const TOBACCO_FREQUENCY_UNIT_VALUES = [
  'day',
  'week',
  'fortnight',
  'month',
  'interval',
  'occasional',
] as const;

const SOCIAL_HISTORY_TOBACCO_PRODUCT_NOTE_MAX = 200;

const tobaccoProductRowSchema = z.object({
  id: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim(),
  type: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim(),
  typeOther: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim().optional().nullable(),
  perDay: z.number().min(0).max(200).optional().nullable(),
  perDayUnit: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim().optional().nullable(),
  perDayUnitOther: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim().optional().nullable(),
  frequency: z.number().min(0).max(90).optional().nullable(),
  frequencyUnit: z.enum(TOBACCO_FREQUENCY_UNIT_VALUES).optional().nullable(),
  years: z.number().min(0).max(1200).optional().nullable(),
  yearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  phase: z.enum(TOBACCO_PRODUCT_PHASE_VALUES).optional().nullable(),
  quitYearsAgo: z.number().min(0).max(1200).optional().nullable(),
  quitYearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  note: z.string().max(SOCIAL_HISTORY_TOBACCO_PRODUCT_NOTE_MAX).trim().optional().nullable(),
});

const SOCIAL_HISTORY_TOBACCO_SECTION_NOTES_MAX = 200;

const socialHistorySmokingSectionSchema = z.object({
  status: z.enum(SOCIAL_HISTORY_STATUS_VALUES).optional().nullable(),
  products: z.array(tobaccoProductRowSchema).max(SOCIAL_HISTORY_TYPES_MAX),
  years: z.number().min(0).max(1200).optional().nullable(),
  yearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  quitYearsAgo: z.number().min(0).max(1200).optional().nullable(),
  quitYearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_TOBACCO_SECTION_NOTES_MAX).trim().optional().nullable(),
});

const socialHistorySmokelessSectionSchema = z.object({
  status: z.enum(SOCIAL_HISTORY_STATUS_VALUES).optional().nullable(),
  products: z.array(tobaccoProductRowSchema).max(SOCIAL_HISTORY_TYPES_MAX),
  years: z.number().min(0).max(1200).optional().nullable(),
  yearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  quitYearsAgo: z.number().min(0).max(1200).optional().nullable(),
  quitYearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_TOBACCO_SECTION_NOTES_MAX).trim().optional().nullable(),
});

const ALCOHOL_FREQUENCY_UNIT_VALUES = ['day', 'week', 'fortnight', 'month', 'interval'] as const;

const alcoholMaxPerSessionSchema = z.object({
  amount: z.number().min(0).max(5000),
  amountUnit: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim().optional().nullable(),
  amountUnitOther: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim().optional().nullable(),
});

const alcoholDrinkRowSchema = z.object({
  id: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim(),
  type: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim(),
  typeOther: z.string().max(SOCIAL_HISTORY_TYPE_MAX).optional().nullable(),
  amount: z.number().min(0).max(5000).optional().nullable(),
  amountUnit: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim().optional().nullable(),
  amountUnitOther: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim().optional().nullable(),
  frequency: z.number().min(0).max(90).optional().nullable(),
  frequencyUnit: z.enum(ALCOHOL_FREQUENCY_UNIT_VALUES).optional().nullable(),
  abv: z.number().min(0).max(100).optional().nullable(),
  years: z.number().min(0).max(1200).optional().nullable(),
  yearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  phase: z.enum(TOBACCO_PRODUCT_PHASE_VALUES).optional().nullable(),
  quitYearsAgo: z.number().min(0).max(1200).optional().nullable(),
  quitYearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  note: z.string().max(SOCIAL_HISTORY_TOBACCO_PRODUCT_NOTE_MAX).trim().optional().nullable(),
});

const socialHistoryAlcoholSectionSchema = z.object({
  status: z.enum(SOCIAL_HISTORY_STATUS_VALUES).optional().nullable(),
  drinks: z.array(alcoholDrinkRowSchema).max(SOCIAL_HISTORY_TYPES_MAX),
  types: z
    .array(z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim())
    .max(SOCIAL_HISTORY_TYPES_MAX)
    .optional(),
  unitsPerWeek: z.number().min(0).max(200).optional().nullable(),
  pattern: z.enum(SOCIAL_HISTORY_ALCOHOL_PATTERN_VALUES).optional().nullable(),
  cage: socialHistoryCageSchema.optional().nullable(),
  auditC: socialHistoryAuditCSchema.optional().nullable(),
  auditFull: socialHistoryAuditFullSchema.optional().nullable(),
  maxPerSession: alcoholMaxPerSessionSchema.optional().nullable(),
  quitYearsAgo: z.number().min(0).max(1200).optional().nullable(),
  quitYearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_TOBACCO_SECTION_NOTES_MAX).trim().optional().nullable(),
});

const SOCIAL_HISTORY_SUBSTANCE_ROUTE_VALUES = [
  'oral',
  'inhaled',
  'iv',
  'snorted',
  'smoked',
  'other',
] as const;
const SOCIAL_HISTORY_SUBSTANCE_LEGACY_ROUTE_VALUES = ['oral', 'inhaled', 'iv'] as const;
const SOCIAL_HISTORY_SUBSTANCE_STATUS_VALUES = ['never', 'current', 'ex'] as const;
/** @deprecated Legacy coarse frequency — still accepted for stored rows. */
const SOCIAL_HISTORY_SUBSTANCE_FREQUENCY_LEGACY_VALUES = ['daily', 'weekly', 'occasional'] as const;
const SOCIAL_HISTORY_SUBSTANCE_FREQUENCY_UNIT_VALUES = [
  'day',
  'week',
  'fortnight',
  'month',
  'interval',
  'occasional',
] as const;
const SOCIAL_HISTORY_SUBSTANCE_PHASE_VALUES = ['current', 'past'] as const;
const SOCIAL_HISTORY_SUBSTANCE_ITEMS_MAX = 10;
const SOCIAL_HISTORY_SUBSTANCE_NOTES_MAX = 500;
const SOCIAL_HISTORY_DIET_TYPE_VALUES = [
  /** @deprecated UI removed — accepted for stored rows only. */
  'regular',
  'vegetarian',
  'non-vegetarian',
  'eggetarian',
  'vegan',
  'other',
] as const;
const SOCIAL_HISTORY_CAFFEINE_SOURCE_VALUES = ['tea', 'coffee', 'energy', 'other'] as const;
const SOCIAL_HISTORY_CAFFEINE_FREQUENCY_UNIT_VALUES = [
  'day',
  'times_per_day',
  'week',
  'fortnight',
  'month',
  'interval',
  'occasional',
] as const;
const SOCIAL_HISTORY_CAFFEINE_STRENGTH_VALUES = ['light', 'regular', 'strong', 'custom'] as const;
const SOCIAL_HISTORY_CAFFEINE_NOTES_MAX = 200;
const SOCIAL_HISTORY_CAFFEINE_ITEMS_MAX = 10;
const SOCIAL_HISTORY_CAFFEINE_STATUS_VALUES = ['never', 'current', 'ex'] as const;
const SOCIAL_HISTORY_CAFFEINE_PHASE_VALUES = ['current', 'past'] as const;
const SOCIAL_HISTORY_DIET_NOTES_MAX = 200;
const SOCIAL_HISTORY_DIET_TYPE_OTHER_MAX = 100;
const SOCIAL_HISTORY_CAFFEINE_SOURCE_OTHER_MAX = 50;
const SOCIAL_HISTORY_ACTIVITY_LEVEL_VALUES = [
  'sedentary',
  'light',
  'moderate',
  'vigorous',
] as const;
const SOCIAL_HISTORY_JOB_ACTIVITY_LEVEL_VALUES = [
  'sedentary',
  'light',
  'moderate',
  'heavy',
] as const;
const SOCIAL_HISTORY_ACTIVITY_TYPE_VALUES = [
  'walking',
  'yoga',
  'gym',
  'sport',
  'household',
  'commute',
  'other',
] as const;
const SOCIAL_HISTORY_ACTIVITY_ITEMS_MAX = 8;
const SOCIAL_HISTORY_ACTIVITY_NOTES_MAX = 200;
const SOCIAL_HISTORY_ACTIVITY_BARRIERS_MAX = 200;
const SOCIAL_HISTORY_LIVING_SITUATION_VALUES = ['alone', 'with-family', 'institutional'] as const;
const SOCIAL_HISTORY_SLEEP_QUALITY_VALUES = ['good', 'fair', 'poor'] as const;
const SOCIAL_HISTORY_STRESS_LEVEL_VALUES = ['low', 'moderate', 'high'] as const;
const SOCIAL_HISTORY_STRESS_SUPPORT_VALUES = ['good', 'limited', 'none'] as const;
const SOCIAL_HISTORY_SEXUAL_PARTNERS_VALUES = ['single', 'multiple'] as const;
const SOCIAL_HISTORY_SEXUAL_PROTECTION_VALUES = ['always', 'sometimes', 'never'] as const;
const SOCIAL_HISTORY_SEXUAL_NOTES_MAX = 500;
const SOCIAL_HISTORY_OCCUPATION_TEXT_MAX = 200;
const SOCIAL_HISTORY_EXPOSURES_MAX = 10;
const SOCIAL_HISTORY_LIVING_NOTES_MAX = 500;
const SOCIAL_HISTORY_TRAVEL_PLACE_MAX = 200;
const SOCIAL_HISTORY_SICK_CONTACT_TYPE_VALUES = [
  'flu-covid-cold',
  'tb-cough',
  'measles-chickenpox',
  'gi-contact',
  'skin-scabies',
  'unknown',
  'other',
  'fever-dengue-malaria',
  'respiratory',
  'gi',
  'rash-measles',
] as const;
const SOCIAL_HISTORY_SICK_CONTACT_CONTEXT_VALUES = [
  'household',
  'workplace',
  'travel',
  'travel-companion',
  'healthcare-setting',
  'other',
] as const;
const SOCIAL_HISTORY_SICK_CONTACT_NOTES_MAX = 500;
const SOCIAL_HISTORY_SLEEP_NOTES_MAX = 500;
const SOCIAL_HISTORY_STRESS_SOURCE_VALUES = ['work', 'family', 'health', 'money', 'other'] as const;
const SOCIAL_HISTORY_STRESS_NOTES_MAX = 500;

const socialHistorySubstanceItemSchema = z.object({
  id: z.string().max(64).trim(),
  type: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim(),
  typeOther: z.string().max(200).trim().optional().nullable(),
  route: z.enum(SOCIAL_HISTORY_SUBSTANCE_ROUTE_VALUES).optional().nullable(),
  routeOther: z.string().max(200).trim().optional().nullable(),
  amount: z.number().min(0).max(999).optional().nullable(),
  amountUnit: z.string().max(32).trim().optional().nullable(),
  amountUnitOther: z.string().max(64).trim().optional().nullable(),
  frequency: z
    .union([z.enum(SOCIAL_HISTORY_SUBSTANCE_FREQUENCY_LEGACY_VALUES), z.number().min(0).max(90)])
    .optional()
    .nullable(),
  frequencyUnit: z.enum(SOCIAL_HISTORY_SUBSTANCE_FREQUENCY_UNIT_VALUES).optional().nullable(),
  years: z.number().min(0).max(100).optional().nullable(),
  yearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  phase: z.enum(SOCIAL_HISTORY_SUBSTANCE_PHASE_VALUES).optional().nullable(),
  note: z.string().max(SOCIAL_HISTORY_TOBACCO_PRODUCT_NOTE_MAX).trim().optional().nullable(),
});

const socialHistorySubstancesSectionSchema = z.object({
  status: z.enum(SOCIAL_HISTORY_SUBSTANCE_STATUS_VALUES).optional().nullable(),
  items: z
    .array(socialHistorySubstanceItemSchema)
    .max(SOCIAL_HISTORY_SUBSTANCE_ITEMS_MAX)
    .optional(),
  notes: z.string().max(SOCIAL_HISTORY_SUBSTANCE_NOTES_MAX).trim().optional().nullable(),
  /** @deprecated Legacy flat shape — still accepted for stored rows. */
  uses: z
    .array(z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim())
    .max(SOCIAL_HISTORY_TYPES_MAX)
    .optional(),
  route: z.enum(SOCIAL_HISTORY_SUBSTANCE_LEGACY_ROUTE_VALUES).optional().nullable(),
});

const socialHistoryDietSectionSchema = z.object({
  type: z.enum(SOCIAL_HISTORY_DIET_TYPE_VALUES).optional().nullable(),
  typeOther: z.string().max(SOCIAL_HISTORY_DIET_TYPE_OTHER_MAX).trim().optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_DIET_NOTES_MAX).trim().optional().nullable(),
  /** @deprecated Nested caffeine — prefer top-level caffeine. */
  caffeineAmount: z.number().min(0).max(20).optional().nullable(),
  caffeineSource: z.enum(SOCIAL_HISTORY_CAFFEINE_SOURCE_VALUES).optional().nullable(),
  caffeineSourceOther: z
    .string()
    .max(SOCIAL_HISTORY_CAFFEINE_SOURCE_OTHER_MAX)
    .trim()
    .optional()
    .nullable(),
  caffeineFrequency: z.number().min(0).max(14).optional().nullable(),
  caffeineFrequencyUnit: z
    .enum(SOCIAL_HISTORY_CAFFEINE_FREQUENCY_UNIT_VALUES)
    .optional()
    .nullable(),
  caffeineCupsPerDay: z.number().min(0).max(20).optional().nullable(),
});

const socialHistoryCaffeineItemSchema = z.object({
  id: z.string().max(64),
  type: z.enum(SOCIAL_HISTORY_CAFFEINE_SOURCE_VALUES).optional().nullable(),
  typeOther: z.string().max(SOCIAL_HISTORY_CAFFEINE_SOURCE_OTHER_MAX).trim().optional().nullable(),
  amount: z.number().min(0).max(999).optional().nullable(),
  amountUnit: z.string().max(32).optional().nullable(),
  amountUnitOther: z.string().max(32).trim().optional().nullable(),
  strength: z.enum(SOCIAL_HISTORY_CAFFEINE_STRENGTH_VALUES).optional().nullable(),
  caffeineMg: z.number().min(0).max(1000).optional().nullable(),
  frequency: z.number().min(0).max(50).optional().nullable(),
  frequencyUnit: z.enum(SOCIAL_HISTORY_CAFFEINE_FREQUENCY_UNIT_VALUES).optional().nullable(),
  years: z.number().min(0).max(100).optional().nullable(),
  yearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
  phase: z.enum(SOCIAL_HISTORY_CAFFEINE_PHASE_VALUES).optional().nullable(),
  quitYearsAgo: z.number().min(0).max(100).optional().nullable(),
  quitYearsUnit: z.enum(SOCIAL_HISTORY_DURATION_UNIT_VALUES).optional().nullable(),
});

const socialHistoryCaffeineSectionSchema = z.object({
  status: z.enum(SOCIAL_HISTORY_CAFFEINE_STATUS_VALUES).optional().nullable(),
  items: z.array(socialHistoryCaffeineItemSchema).max(SOCIAL_HISTORY_CAFFEINE_ITEMS_MAX).optional(),
  notes: z.string().max(SOCIAL_HISTORY_CAFFEINE_NOTES_MAX).trim().optional().nullable(),
  /** @deprecated Legacy flat shape — still accepted for stored rows. */
  amount: z.number().min(0).max(20).optional().nullable(),
  source: z.enum(SOCIAL_HISTORY_CAFFEINE_SOURCE_VALUES).optional().nullable(),
  sourceOther: z
    .string()
    .max(SOCIAL_HISTORY_CAFFEINE_SOURCE_OTHER_MAX)
    .trim()
    .optional()
    .nullable(),
  frequency: z.number().min(0).max(14).optional().nullable(),
  frequencyUnit: z.enum(SOCIAL_HISTORY_CAFFEINE_FREQUENCY_UNIT_VALUES).optional().nullable(),
  strength: z.enum(SOCIAL_HISTORY_CAFFEINE_STRENGTH_VALUES).optional().nullable(),
});

const socialHistoryActivityItemSchema = z.object({
  id: z.string().max(64),
  type: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim().optional().nullable(),
  typeOther: z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim().optional().nullable(),
  daysPerWeek: z.number().min(0).max(7).optional().nullable(),
  minutesPerSession: z.number().min(0).max(300).optional().nullable(),
});

const socialHistoryActivitySectionSchema = z.object({
  level: z.enum(SOCIAL_HISTORY_ACTIVITY_LEVEL_VALUES).optional().nullable(),
  jobActivity: z.enum(SOCIAL_HISTORY_JOB_ACTIVITY_LEVEL_VALUES).optional().nullable(),
  daysPerWeek: z.number().min(0).max(7).optional().nullable(),
  minutesPerSession: z.number().min(0).max(300).optional().nullable(),
  types: z
    .array(z.enum(SOCIAL_HISTORY_ACTIVITY_TYPE_VALUES))
    .max(SOCIAL_HISTORY_TYPES_MAX)
    .optional()
    .nullable(),
  items: z
    .array(socialHistoryActivityItemSchema)
    .max(SOCIAL_HISTORY_ACTIVITY_ITEMS_MAX)
    .optional()
    .nullable(),
  limitedByHealth: z.boolean().optional().nullable(),
  barriers: z.string().max(SOCIAL_HISTORY_ACTIVITY_BARRIERS_MAX).trim().optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_ACTIVITY_NOTES_MAX).trim().optional().nullable(),
});

const socialHistoryOccupationSectionSchema = z.object({
  text: z.string().max(SOCIAL_HISTORY_OCCUPATION_TEXT_MAX).trim().optional().nullable(),
  exposures: z
    .array(z.string().max(SOCIAL_HISTORY_TYPE_MAX).trim())
    .max(SOCIAL_HISTORY_EXPOSURES_MAX),
});

const socialHistoryLivingSectionSchema = z.object({
  situation: z.enum(SOCIAL_HISTORY_LIVING_SITUATION_VALUES).optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_LIVING_NOTES_MAX).trim().optional().nullable(),
});

const socialHistoryTravelSectionSchema = z.object({
  recent: z.boolean().optional().nullable(),
  place: z.string().max(SOCIAL_HISTORY_TRAVEL_PLACE_MAX).trim().optional().nullable(),
  vectorRisk: z.boolean().optional().nullable(),
});

const socialHistorySickContactSectionSchema = z.object({
  present: z.boolean().optional().nullable(),
  types: z.array(z.enum(SOCIAL_HISTORY_SICK_CONTACT_TYPE_VALUES)).max(8).optional().nullable(),
  context: z.array(z.enum(SOCIAL_HISTORY_SICK_CONTACT_CONTEXT_VALUES)).max(5).optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_SICK_CONTACT_NOTES_MAX).trim().optional().nullable(),
});

const socialHistorySleepSectionSchema = z.object({
  hoursPerNight: z.number().min(0).max(24).optional().nullable(),
  quality: z.enum(SOCIAL_HISTORY_SLEEP_QUALITY_VALUES).optional().nullable(),
  snoring: z.boolean().optional().nullable(),
  shiftWork: z.boolean().optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_SLEEP_NOTES_MAX).trim().optional().nullable(),
});

const socialHistoryStressSectionSchema = z.object({
  level: z.enum(SOCIAL_HISTORY_STRESS_LEVEL_VALUES).optional().nullable(),
  support: z.enum(SOCIAL_HISTORY_STRESS_SUPPORT_VALUES).optional().nullable(),
  sources: z.array(z.enum(SOCIAL_HISTORY_STRESS_SOURCE_VALUES)).max(5).optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_STRESS_NOTES_MAX).trim().optional().nullable(),
});

const FAMILY_HISTORY_CONDITION_VALUES = [
  'htn',
  'dm',
  'cad',
  'stroke',
  'early-cardiac-death',
  'cancer',
  'epilepsy',
  'asthma',
  'psychiatric',
  'ckd',
  'thyroid',
  'tb',
  'dyslipidemia',
  'obesity',
  'dementia',
  'autoimmune',
  'anemia',
  'gout',
] as const;
const FAMILY_HISTORY_OTHER_MAX = 500;
const FAMILY_HISTORY_RELATIVE_CONDITIONS_MAX = 15;
const FAMILY_HISTORY_CONDITION_NOTE_MAX = 200;
const FAMILY_HISTORY_CONDITION_OTHER_MAX = 120;

const familyHistorySiblingDetailSchema = z.object({
  sex: z.enum(['brother', 'sister']).optional().nullable(),
  order: z.enum(['older', 'younger', 'twin']).optional().nullable(),
});

const familyHistoryGrandparentDetailSchema = z.object({
  side: z.enum(['maternal', 'paternal']).optional().nullable(),
  sex: z.enum(['grandfather', 'grandmother']).optional().nullable(),
});

const familyHistoryEntrySchema = z.object({
  id: z.string().max(64).trim().optional().nullable(),
  condition: z.union([z.enum(FAMILY_HISTORY_CONDITION_VALUES), z.literal('other')]),
  conditionOther: z.string().max(FAMILY_HISTORY_CONDITION_OTHER_MAX).trim().optional().nullable(),
  notes: z.string().max(FAMILY_HISTORY_CONDITION_NOTE_MAX).trim().optional().nullable(),
});

const familyHistoryEntryInputSchema = z.union([
  familyHistoryEntrySchema,
  z.enum(FAMILY_HISTORY_CONDITION_VALUES),
]);

const familyHistoryRelativeEntriesSchema = z
  .array(familyHistoryEntryInputSchema)
  .max(FAMILY_HISTORY_RELATIVE_CONDITIONS_MAX)
  .transform((items) => {
    const catalogSeen = new Set<string>();
    const entries: Array<{
      id?: string;
      condition: (typeof FAMILY_HISTORY_CONDITION_VALUES)[number] | 'other';
      conditionOther?: string;
      notes?: string;
    }> = [];
    for (const item of items) {
      if (typeof item === 'string') {
        if (catalogSeen.has(item)) continue;
        catalogSeen.add(item);
        entries.push({ condition: item });
        continue;
      }
      const notes = item.notes?.trim();
      if (item.condition === 'other') {
        const conditionOther = item.conditionOther?.trim();
        entries.push({
          ...(item.id?.trim() ? { id: item.id.trim() } : {}),
          condition: 'other',
          ...(conditionOther ? { conditionOther } : {}),
          ...(notes ? { notes } : {}),
        });
        continue;
      }
      if (catalogSeen.has(item.condition)) continue;
      catalogSeen.add(item.condition);
      entries.push({
        ...(item.id?.trim() ? { id: item.id.trim() } : {}),
        condition: item.condition,
        ...(notes ? { notes } : {}),
      });
    }
    return entries;
  });

const familyHistorySiblingCardSchema = z.object({
  id: z.string().max(64).trim(),
  detail: familyHistorySiblingDetailSchema.optional().nullable(),
  entries: familyHistoryRelativeEntriesSchema,
});

const familyHistoryStructuredSchema = z
  .object({
    none: z.boolean().optional().nullable(),
    relatives: z
      .object({
        father: familyHistoryRelativeEntriesSchema.optional().nullable(),
        mother: familyHistoryRelativeEntriesSchema.optional().nullable(),
        sibling: familyHistoryRelativeEntriesSchema.optional().nullable(),
        child: familyHistoryRelativeEntriesSchema.optional().nullable(),
        grandparent: familyHistoryRelativeEntriesSchema.optional().nullable(),
      })
      .optional()
      .nullable(),
    siblings: z.array(familyHistorySiblingCardSchema).max(5).optional().nullable(),
    relativesMeta: z
      .object({
        sibling: familyHistorySiblingDetailSchema.optional().nullable(),
        grandparent: familyHistoryGrandparentDetailSchema.optional().nullable(),
      })
      .optional()
      .nullable(),
    other: z.string().max(FAMILY_HISTORY_OTHER_MAX).trim().optional().nullable(),
    otherRelativeEntries: familyHistoryRelativeEntriesSchema.optional().nullable(),
    notes: z.string().max(PRESCRIPTION_HISTORY_MAX).trim().optional().nullable(),
  })
  .optional()
  .nullable();

const socialHistorySexualSectionSchema = z.object({
  enabled: z.boolean(),
  active: z.boolean().optional().nullable(),
  partners: z.enum(SOCIAL_HISTORY_SEXUAL_PARTNERS_VALUES).optional().nullable(),
  protection: z.enum(SOCIAL_HISTORY_SEXUAL_PROTECTION_VALUES).optional().nullable(),
  notes: z.string().max(SOCIAL_HISTORY_SEXUAL_NOTES_MAX).trim().optional().nullable(),
});

export const socialHistoryStructuredSchema = z
  .object({
    smoking: socialHistorySmokingSectionSchema.optional().nullable(),
    smokeless: socialHistorySmokelessSectionSchema.optional().nullable(),
    alcohol: socialHistoryAlcoholSectionSchema.optional().nullable(),
    notes: z.string().max(PRESCRIPTION_HISTORY_MAX).trim().optional().nullable(),
    substances: socialHistorySubstancesSectionSchema.optional().nullable(),
    diet: socialHistoryDietSectionSchema.optional().nullable(),
    caffeine: socialHistoryCaffeineSectionSchema.optional().nullable(),
    activity: socialHistoryActivitySectionSchema.optional().nullable(),
    occupation: socialHistoryOccupationSectionSchema.optional().nullable(),
    living: socialHistoryLivingSectionSchema.optional().nullable(),
    travel: socialHistoryTravelSectionSchema.optional().nullable(),
    sickContact: socialHistorySickContactSectionSchema.optional().nullable(),
    sleep: socialHistorySleepSectionSchema.optional().nullable(),
    stress: socialHistoryStressSectionSchema.optional().nullable(),
    sexual: socialHistorySexualSectionSchema.optional().nullable(),
  })
  .optional()
  .nullable();

const PAST_SURGICAL_PROCEDURE_OTHER_MAX = 120;
const PAST_SURGICAL_PROCEDURE_NOTE_MAX = 200;
const PAST_SURGICAL_AGO_VALUE_MAX = 120;
const PAST_SURGICAL_PROCEDURES_MAX = 20;

const pastSurgicalProcedureEntrySchema = z.object({
  id: z.string().max(64).trim(),
  procedure: z.union([z.enum(PAST_SURGICAL_CATALOG_PROCEDURE_SLUGS), z.literal('other')]),
  procedureOther: z.string().max(PAST_SURGICAL_PROCEDURE_OTHER_MAX).trim().optional().nullable(),
  agoValue: z.number().int().min(1).max(PAST_SURGICAL_AGO_VALUE_MAX).optional().nullable(),
  agoUnit: z.enum(['days', 'weeks', 'months', 'years']).optional().nullable(),
  notes: z.string().max(PAST_SURGICAL_PROCEDURE_NOTE_MAX).trim().optional().nullable(),
});

const pastSurgicalHistoryStructuredSchema = z
  .object({
    none: z.boolean().optional().nullable(),
    procedures: z
      .array(pastSurgicalProcedureEntrySchema)
      .max(PAST_SURGICAL_PROCEDURES_MAX)
      .optional()
      .nullable(),
    notes: z.string().max(PRESCRIPTION_HISTORY_MAX).trim().optional().nullable(),
  })
  .optional()
  .nullable();

const CUSTOM_SUBSECTIONS_TEXT_MAX = PRESCRIPTION_SOAP_TEXT_MAX;

const subjectiveFieldsSchema = {
  complaints: z.array(prescriptionComplaintSchema).max(PRESCRIPTION_COMPLAINTS_MAX).optional(),
  familyHistory: z.string().max(PRESCRIPTION_HISTORY_MAX).trim().optional().nullable(),
  familyHistoryStructured: familyHistoryStructuredSchema,
  socialHistory: z.string().max(PRESCRIPTION_HISTORY_MAX).trim().optional().nullable(),
  socialHistoryStructured: socialHistoryStructuredSchema,
  pastSurgicalHistory: z.string().max(PRESCRIPTION_HISTORY_MAX).trim().optional().nullable(),
  pastSurgicalHistoryStructured: pastSurgicalHistoryStructuredSchema,
  customSubsections: customSubsectionsSchema,
  customSubsectionsText: z.string().max(CUSTOM_SUBSECTIONS_TEXT_MAX).trim().optional().nullable(),
};

// cockpit-v2 / migration 103 — structured SOAP field ranges mirror DB CHECKs.
const FOLLOW_UP_UNIT_VALUES = ['days', 'weeks', 'months', 'as_needed'] as const;

// objective-tab / migration 151 — Vitals 2.0 BP posture/limb allowed sets.
const VITALS_BP_POSTURE_VALUES = ['sitting', 'standing', 'supine'] as const;
const VITALS_BP_LIMB_VALUES = ['left_arm', 'right_arm', 'left_leg', 'right_leg'] as const;
const BP_MEASURED_BY_VALUES = ['patient', 'caregiver', 'nurse', 'physician', 'other'] as const;
const BP_METHOD_VALUES = [
  'auto_upper_arm',
  'manual_auscultatory',
  'wrist_monitor',
  'wearable',
  'kiosk',
] as const;
const BP_SETTING_VALUES = ['home', 'clinic', 'hospital', 'pharmacy', 'work'] as const;

// ----------------------------------------------------------------------------
// vitals-section / migration 156 — json-backed extended vitals (`vitals_json`).
//
// Bounds + value-sets MIRROR the frontend registry (the single source of truth:
// `frontend/lib/cockpit/{vitals-schema,categorical-vitals-schema}.ts`, vit-01).
// The backend cannot import the FE registry across the package boundary, so the
// numeric bounds + categorical enums are declared once HERE and the Zod schema
// is built from them — never hand-repeated per field. Keep in lockstep with
// vit-01 (asserted indirectly by the contract round-trip tests). Validation
// lives in Zod, not SQL (V3-D1). Out-of-bounds is REJECTED; unknown keys are
// STRIPPED (zod object default) so a stale key never bricks a save (V3-D6).
// ----------------------------------------------------------------------------

/** Numeric json-vital hard bounds (canonical units). `int` mirrors registry steps. */
const JSON_VITAL_NUMERIC_BOUNDS = {
  vitalsO2FlowLMin: { min: 0, max: 50, int: false },
  vitalsFio2Pct: { min: 21, max: 100, int: true },
  vitalsPefrLMin: { min: 0, max: 1000, int: true },
  vitalsBloodKetonesMmolL: { min: 0, max: 20, int: false },
  vitalsHipCm: { min: 20, max: 300, int: false },
  vitalsGcsE: { min: 1, max: 4, int: true },
  vitalsGcsV: { min: 1, max: 5, int: true },
  vitalsGcsM: { min: 1, max: 6, int: true },
  vitalsPupilSizeLeftMm: { min: 1, max: 15, int: false },
  vitalsPupilSizeRightMm: { min: 1, max: 15, int: false },
  vitalsCapillaryRefillS: { min: 0, max: 30, int: false },
  vitalsFetalHeartRateBpm: { min: 50, max: 250, int: true },
  vitalsFundalHeightCm: { min: 0, max: 50, int: false },
} as const;

/** Categorical json-vital allowed value-sets (store enum, not label). */
const JSON_VITAL_CATEGORICAL_VALUES = {
  vitalsO2DeliveryMethod: [
    'room_air',
    'nasal_cannula',
    'simple_mask',
    'non_rebreather',
    'venturi_mask',
    'high_flow',
    'cpap',
    'bipap',
    'mechanical_ventilation',
  ],
  vitalsGlucoseTiming: [
    'fasting',
    'random',
    'post_prandial',
    'pre_meal',
    'post_meal',
    'post_prandial_1h',
    'post_prandial_2h',
    'ogtt_0h',
    'ogtt_1h',
    'ogtt_2h',
    'ogtt_3h',
    'bedtime',
  ],
  vitalsPupilReactivityLeft: ['reactive', 'sluggish', 'non_reactive', 'fixed'],
  vitalsPupilReactivityRight: ['reactive', 'sluggish', 'non_reactive', 'fixed'],
  vitalsAvpu: ['alert', 'voice', 'pain', 'unresponsive'],
  vitalsPulseRhythm: ['regular', 'irregular', 'irregularly_irregular', 'regularly_irregular'],
  vitalsTempSite: ['oral', 'axillary', 'tympanic', 'rectal', 'temporal', 'forehead'],
  vitalsTempDevice: ['digital', 'mercury', 'ir_forehead', 'wearable'],
  vitalsSpo2Device: ['medical_oximeter', 'smartwatch', 'phone_app'],
  vitalsHrSource: ['palpation', 'oximeter', 'wearable', 'bp_cuff', 'ecg'],
  vitalsGlucoseDevice: ['glucometer', 'cgm', 'lab_venous'],
} as const;

const vitalsJsonShape = ((): Record<string, z.ZodTypeAny> => {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [key, b] of Object.entries(JSON_VITAL_NUMERIC_BOUNDS)) {
    const base = b.int ? z.number().int() : z.number();
    shape[key] = base.min(b.min).max(b.max).optional().nullable();
  }
  for (const [key, values] of Object.entries(JSON_VITAL_CATEGORICAL_VALUES)) {
    shape[key] = z
      .enum(values as unknown as [string, ...string[]])
      .optional()
      .nullable();
  }
  const bpReadingSchema = z.object({
    systolic: z.number().int().min(30).max(300).nullable(),
    diastolic: z.number().int().min(20).max(200).nullable(),
    posture: z.enum(VITALS_BP_POSTURE_VALUES).optional().nullable(),
    limb: z.enum(VITALS_BP_LIMB_VALUES).optional().nullable(),
    sequenceLabel: z.string().trim().max(24).optional().nullable(),
    note: z.string().trim().max(200).optional().nullable(),
    measuredBy: z.enum(BP_MEASURED_BY_VALUES).optional().nullable(),
    method: z.enum(BP_METHOD_VALUES).optional().nullable(),
    setting: z.enum(BP_SETTING_VALUES).optional().nullable(),
  });
  const bpContextSchema = z.object({
    measuredBy: z.enum(BP_MEASURED_BY_VALUES).optional().nullable(),
    method: z.enum(BP_METHOD_VALUES).optional().nullable(),
    setting: z.enum(BP_SETTING_VALUES).optional().nullable(),
  });
  const measurementContextSchema = z.object({
    measuredBy: z.enum(BP_MEASURED_BY_VALUES).optional().nullable(),
    setting: z.enum(BP_SETTING_VALUES).optional().nullable(),
  });
  const vitalProvenanceContextSchema = z.object({
    measuredBy: z.enum(BP_MEASURED_BY_VALUES).optional().nullable(),
    setting: z.enum(BP_SETTING_VALUES).optional().nullable(),
  });
  const VITAL_PROVENANCE_EXCLUDED = new Set([
    'vitalsBpSystolic',
    'vitalsBpDiastolic',
    'vitalsPainScore',
    'vitalsGcsE',
    'vitalsGcsV',
    'vitalsGcsM',
  ]);
  const COLUMN_VITAL_PROVENANCE_KEYS = [
    'vitalsHr',
    'vitalsRr',
    'vitalsTempC',
    'vitalsSpo2',
    'vitalsWtKg',
    'vitalsHtCm',
    'vitalsGlucoseMgDl',
    'vitalsGcsTotal',
    'vitalsHeadCircumferenceCm',
    'vitalsMuacCm',
    'vitalsWaistCm',
  ] as const;
  const vitalProvenanceShape: Record<string, z.ZodTypeAny> = {};
  for (const key of [...COLUMN_VITAL_PROVENANCE_KEYS, ...Object.keys(JSON_VITAL_NUMERIC_BOUNDS)]) {
    if (VITAL_PROVENANCE_EXCLUDED.has(key)) continue;
    if (key in vitalProvenanceShape) continue;
    vitalProvenanceShape[key] = vitalProvenanceContextSchema.optional();
  }
  shape.vitalProvenance = z.object(vitalProvenanceShape).optional().nullable();
  shape.bpReadings = z.array(bpReadingSchema).max(10).optional().nullable();
  shape.bpContext = bpContextSchema.optional().nullable();
  const glucoseReadingSchema = z.object({
    valueMgDl: z.number().min(10).max(1500).nullable(),
    timing: z.enum(JSON_VITAL_CATEGORICAL_VALUES.vitalsGlucoseTiming).optional().nullable(),
    device: z.enum(JSON_VITAL_CATEGORICAL_VALUES.vitalsGlucoseDevice).optional().nullable(),
    sequenceLabel: z.string().trim().max(24).optional().nullable(),
    note: z.string().trim().max(200).optional().nullable(),
  });
  const glucoseContextSchema = z.object({
    device: z.enum(JSON_VITAL_CATEGORICAL_VALUES.vitalsGlucoseDevice).optional().nullable(),
  });
  shape.glucoseReadings = z.array(glucoseReadingSchema).max(8).optional().nullable();
  shape.glucoseContext = glucoseContextSchema.optional().nullable();
  shape.measurementContext = measurementContextSchema.optional().nullable();
  const vitalsCustomValueEntrySchema = z.object({
    id: z.string().trim().min(1).max(CUSTOM_VITAL_ID_MAX),
    label: z.string().trim().min(1).max(CUSTOM_VITAL_LABEL_MAX),
    unit: z.string().trim().max(CUSTOM_VITAL_UNIT_MAX).optional().nullable(),
    kind: z.enum(CUSTOM_VITAL_KINDS),
    value: z.union([z.number(), z.string().trim().min(1)]),
    note: z.string().trim().max(200).optional().nullable(),
  });
  shape.vitalsCustom = z
    .array(vitalsCustomValueEntrySchema)
    .max(CUSTOM_VITALS_MAX)
    .optional()
    .nullable();
  shape.vitalNotes = z
    .record(z.string().trim().min(1).max(CUSTOM_VITAL_ID_MAX), z.string().trim().min(1).max(200))
    .optional()
    .nullable();
  shape.sectionNote = z.string().trim().max(1000).optional().nullable();
  return shape;
})();

/**
 * `vitals_json` schema (migration 156). Object of optional/nullable extended
 * vitals; unknown keys stripped (object default), out-of-bounds rejected, empty
 * `{}` valid. Defaults to `{}` so callers that omit it persist the empty object.
 */
const vitalsJsonSchema = z.object(vitalsJsonShape).optional();

const structuredSoapFieldsSchema = {
  vitalsBpSystolic: z.number().int().min(30).max(300).optional().nullable(),
  vitalsBpDiastolic: z.number().int().min(20).max(200).optional().nullable(),
  vitalsHr: z.number().int().min(20).max(250).optional().nullable(),
  vitalsTempC: z.number().min(30).max(45).optional().nullable(),
  vitalsSpo2: z.number().int().min(0).max(100).optional().nullable(),
  vitalsWtKg: z.number().min(0.5).max(500).optional().nullable(),
  vitalsHtCm: z.number().min(20).max(250).optional().nullable(),
  // objective-tab / migration 151 — Vitals 2.0 extended vitals (canonical units).
  vitalsRr: z.number().int().min(0).max(120).optional().nullable(),
  vitalsPainScore: z.number().int().min(0).max(10).optional().nullable(),
  vitalsGlucoseMgDl: z.number().min(10).max(1500).optional().nullable(),
  vitalsGcsTotal: z.number().int().min(3).max(15).optional().nullable(),
  vitalsBpPosture: z.enum(VITALS_BP_POSTURE_VALUES).optional().nullable(),
  vitalsBpLimb: z.enum(VITALS_BP_LIMB_VALUES).optional().nullable(),
  vitalsHeadCircumferenceCm: z.number().min(10).max(80).optional().nullable(),
  vitalsMuacCm: z.number().min(5).max(60).optional().nullable(),
  vitalsWaistCm: z.number().min(20).max(300).optional().nullable(),
  // vitals-section / migration 156 — json-backed extended vitals (registry bounds).
  vitalsJson: vitalsJsonSchema,
  examinationFindings: z.string().max(PRESCRIPTION_SOAP_TEXT_MAX).trim().optional().nullable(),
  // objective-tab / migration 150 — structured exam findings (tolerant; obj-01).
  examinationJson: examinationJsonSchema,
  differentialDiagnosis: z.array(z.string().trim().min(1).max(200)).max(20).optional().nullable(),
  // assessment-tab / migration 160 — clinical-impression note + visit acuity.
  // Tolerant: empty/whitespace note → null; an unknown acuity degrades to null
  // (`.catch(null)`) rather than rejecting the whole save (ASMT-D3).
  assessmentNote: z
    .string()
    .max(PRESCRIPTION_SOAP_TEXT_MAX)
    .trim()
    .transform((v) => (v.length > 0 ? v : null))
    .optional()
    .nullable(),
  assessmentAcuity: z.enum(ASSESSMENT_ACUITY_VALUES).nullable().catch(null).optional(),
  // assessment-tab / migration 161 — structured diagnoses (tolerant; asmt-03).
  diagnosesJson: diagnosesJsonSchema,
  // plan-investigations-library / migration 167 — structured orders (tolerant; inv-lib-05).
  investigationsOrdersJson: investigationsOrdersJsonSchema,
  advice: z.string().max(PRESCRIPTION_SOAP_TEXT_MAX).trim().optional().nullable(),
  followUpValue: z.number().int().min(0).max(3650).optional().nullable(),
  followUpUnit: z.enum(FOLLOW_UP_UNIT_VALUES).optional().nullable(),
  referral: z.string().max(PRESCRIPTION_SOAP_TEXT_MAX).trim().optional().nullable(),
  testResults: z.string().max(PRESCRIPTION_SOAP_TEXT_MAX).trim().optional().nullable(),
  // objective-tab / migration 154 — structured test results (tolerant; obj-20).
  testResultsJson: testResultsJsonSchema,
  // objective-reports / migration 159 — report headers (tolerant; rpt-02 save-path).
  labReportsJson: labReportsJsonSchema,
  // assessment-plan-custom-sections / migration 177 — depth-2 custom section trees.
  // Reuse the subjective custom-subsection schema (id/title/body + children).
  assessmentCustomSections: customSubsectionsSchema,
  planCustomSections: customSubsectionsSchema,
  // prescribe-pad pad-10 / migration 299 — custom Objective sections, stored on
  // their own instead of added to `examinationFindings`.
  objectiveCustomSections: customSubsectionsSchema,
};

function refineFollowUpPairing<
  T extends { followUpValue?: number | null; followUpUnit?: string | null },
>(data: T, ctx: z.RefinementCtx): void {
  const { followUpValue, followUpUnit } = data;
  if (followUpUnit === 'as_needed' && followUpValue != null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'followUpValue must be null when followUpUnit is as_needed',
      path: ['followUpValue'],
    });
  }
  if (followUpValue != null && followUpUnit == null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'followUpUnit is required when followUpValue is set',
      path: ['followUpUnit'],
    });
  }
  if (followUpUnit != null && followUpUnit !== 'as_needed' && followUpValue == null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'followUpValue is required for days, weeks, or months',
      path: ['followUpValue'],
    });
  }
}

/** Prefer `investigationsOrders` over legacy `investigations` when both are sent. */
function resolveInvestigationsField<
  T extends {
    investigations?: string | null;
    investigationsOrders?: string | null;
  },
>(data: T): Omit<T, 'investigationsOrders'> {
  const resolved =
    data.investigationsOrders !== undefined ? data.investigationsOrders : data.investigations;
  const { investigationsOrders: _drop, investigations: _legacy, ...rest } = data;
  return {
    ...rest,
    investigations: resolved,
  } as Omit<T, 'investigationsOrders'>;
}

// EHR Sub-batch B1 / T2.9 — structured-column enums. Mirror migration
// 090's CHECK constraints exactly. If the DB enum vocabulary changes,
// update both files in lockstep.
const FREQUENCY_CODE_VALUES = ['OD', 'BID', 'TID', 'QID', 'QHS', 'PRN', 'STAT', 'CUSTOM'] as const;
type RxFrequencyCode = (typeof FREQUENCY_CODE_VALUES)[number];
const FREQUENCY_CODE_SET = new Set<string>(FREQUENCY_CODE_VALUES);
/** Labels / interval codes the cockpit may send — map onto migration 090. */
const FREQUENCY_CODE_ALIASES: Record<string, RxFrequencyCode> = {
  od: 'OD',
  qd: 'OD',
  'once daily': 'OD',
  'once a day': 'OD',
  bid: 'BID',
  bd: 'BID',
  'twice daily': 'BID',
  'twice a day': 'BID',
  tid: 'TID',
  tds: 'TID',
  'three times daily': 'TID',
  'three times a day': 'TID',
  qid: 'QID',
  qds: 'QID',
  'four times daily': 'QID',
  'four times a day': 'QID',
  qhs: 'QHS',
  hs: 'QHS',
  'at bedtime': 'QHS',
  bedtime: 'QHS',
  nightly: 'QHS',
  nocte: 'QHS',
  prn: 'PRN',
  sos: 'PRN',
  'as needed': 'PRN',
  stat: 'STAT',
};

function coerceRxFrequencyCode(value: unknown): RxFrequencyCode | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') return 'CUSTOM';
  const trimmed = value.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();
  if (FREQUENCY_CODE_SET.has(upper)) return upper as RxFrequencyCode;
  const alias = FREQUENCY_CODE_ALIASES[trimmed.toLowerCase()];
  if (alias) return alias;
  return 'CUSTOM';
}

const rxFrequencyCodeSchema = z.preprocess(
  coerceRxFrequencyCode,
  z.enum(FREQUENCY_CODE_VALUES).optional().nullable()
);
const rxFrequencyCodeRequiredSchema = z.preprocess(
  coerceRxFrequencyCode,
  z.enum(FREQUENCY_CODE_VALUES).nullable()
);
/** Chart meds only — migration 136 extends patient_medications CHECK. */
const PATIENT_MED_FREQUENCY_CODE_VALUES = [
  ...FREQUENCY_CODE_VALUES,
  'Q4H',
  'Q6H',
  'Q8H',
  'Q12H',
  'Q24H',
  'QW',
] as const;
const STRENGTH_UNIT_VALUES = ['mg', 'g', 'mcg', 'iu', 'pct'] as const;
const DURATION_UNIT_VALUES = ['days', 'weeks', 'months', 'until-finished', 'continue'] as const;
const ROUTE_CODE_VALUES = [
  'oral',
  'IV',
  'IM',
  'SC',
  'topical',
  'inhaled',
  'rectal',
  'nasal',
  'sublingual',
  'other',
] as const;

// Migration 133 — dose-detail enums. Mirror the CHECK constraints exactly.
const DOSE_UNIT_VALUES = [
  'tab',
  'cap',
  'ml',
  'spoon',
  'drops',
  'puff',
  'sachet',
  'unit',
  'application',
] as const;
const FOOD_TIMING_VALUES = [
  'before_food',
  'after_food',
  'with_food',
  'empty_stomach',
  'bedtime',
] as const;

const prescriptionMedicineSchema = z.object({
  medicineName: z.string().min(1).max(PRESCRIPTION_MEDICINE_NAME_MAX).trim(),
  dosage: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  route: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  frequency: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  duration: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  instructions: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  sortOrder: z.number().int().min(0).optional(),
  // EHR Sub-batch B1 / T2.9 — additive structured fields. All optional
  // and nullable so legacy callers (older app versions) still validate.
  drugMasterId: z.string().uuid().optional().nullable(),
  frequencyCode: rxFrequencyCodeSchema,
  durationValue: z.number().int().positive().optional().nullable(),
  durationUnit: z.enum(DURATION_UNIT_VALUES).optional().nullable(),
  routeCode: z.enum(ROUTE_CODE_VALUES).optional().nullable(),
  // Migration 133 — dose details (medicine card redesign).
  doseQty: z.number().positive().max(999).optional().nullable(),
  doseUnit: z.enum(DOSE_UNIT_VALUES).optional().nullable(),
  form: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  foodTiming: z.enum(FOOD_TIMING_VALUES).optional().nullable(),
});

export const createPrescriptionBodySchema = z
  .object({
    appointmentId: z.string().uuid('appointmentId must be a valid UUID'),
    patientId: z.string().uuid().nullable().optional(),
    type: z.enum(['structured', 'photo', 'both']),
    cc: z.string().max(PRESCRIPTION_CC_MAX).trim().optional().nullable(),
    hopi: z.string().max(PRESCRIPTION_HOPI_MAX).trim().optional().nullable(),
    provisionalDiagnosis: z.string().max(PRESCRIPTION_DIAGNOSIS_MAX).trim().optional().nullable(),
    investigations: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    investigationsOrders: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    followUp: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    patientEducation: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    clinicalNotes: z.string().max(PRESCRIPTION_SOAP_TEXT_MAX).trim().optional().nullable(),
    medicines: z.array(prescriptionMedicineSchema).optional(),
    ...structuredSoapFieldsSchema,
    ...subjectiveFieldsSchema,
  })
  .superRefine(refineFollowUpPairing)
  .transform(resolveInvestigationsField);

export type CreatePrescriptionBody = z.infer<typeof createPrescriptionBodySchema>;

export function validateCreatePrescriptionBody(body: unknown): CreatePrescriptionBody {
  const result = createPrescriptionBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const updatePrescriptionBodySchema = z
  .object({
    cc: z.string().max(PRESCRIPTION_CC_MAX).trim().optional().nullable(),
    hopi: z.string().max(PRESCRIPTION_HOPI_MAX).trim().optional().nullable(),
    provisionalDiagnosis: z.string().max(PRESCRIPTION_DIAGNOSIS_MAX).trim().optional().nullable(),
    investigations: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    investigationsOrders: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    followUp: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    patientEducation: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    clinicalNotes: z.string().max(PRESCRIPTION_SOAP_TEXT_MAX).trim().optional().nullable(),
    medicines: z.array(prescriptionMedicineSchema).optional(),
    ...structuredSoapFieldsSchema,
    ...subjectiveFieldsSchema,
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field required')
  .superRefine(refineFollowUpPairing)
  .transform(resolveInvestigationsField);

export type UpdatePrescriptionBody = z.infer<typeof updatePrescriptionBodySchema>;

export function validateUpdatePrescriptionBody(body: unknown): UpdatePrescriptionBody {
  const result = updatePrescriptionBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// EHR Sub-batch B1 / T2.11 — Doctor Rx Templates validators
// ============================================================================
//
// Templates carry the same free-text Rx fields as a prescription plus a
// JSONB `medicines` payload that mirrors `MedicineInput` (camelCase).
// We reuse the structured-field length budgets above for parity with
// the live Rx surface.

const RX_TEMPLATE_NAME_MAX = 120;
const RX_TEMPLATE_DESCRIPTION_MAX = 500;

const rxTemplateMedicineSchema = z.object({
  drugMasterId: z.string().uuid().optional().nullable(),
  medicineName: z.string().min(1).max(PRESCRIPTION_MEDICINE_NAME_MAX).trim(),
  dosage: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  route: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  frequency: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  duration: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  instructions: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  sortOrder: z.number().int().min(0).optional(),
  // T2.9 structured enums — same vocab as prescription_medicines
  frequencyCode: rxFrequencyCodeSchema,
  durationValue: z.number().int().positive().optional().nullable(),
  durationUnit: z.enum(DURATION_UNIT_VALUES).optional().nullable(),
  routeCode: z.enum(ROUTE_CODE_VALUES).optional().nullable(),
  // Migration 133 — dose details
  doseQty: z.number().positive().max(999).optional().nullable(),
  doseUnit: z.enum(DOSE_UNIT_VALUES).optional().nullable(),
  form: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  foodTiming: z.enum(FOOD_TIMING_VALUES).optional().nullable(),
});

/**
 * subj-39: tolerant custom-subsection schema for template `subjective_json`.
 * Unlike the strict `customSubsectionSchema` used by doctor-settings, malformed
 * entries are DROPPED (not rejected) — a stale/partial section must never brick
 * a template save (P12-D3 / P11-D5). Children over the cap drop their parent
 * section; the section array is sliced to the cap rather than rejected.
 */
const rxTemplateCustomSubsectionChildSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(CUSTOM_SUBSECTION_TITLE_MAX),
    body: z.string().max(CUSTOM_SUBSECTION_BODY_MAX).trim().optional().nullable(),
  })
  .transform((c) => ({ id: c.id, title: c.title, body: c.body ?? null }));

const rxTemplateCustomSubsectionSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(CUSTOM_SUBSECTION_TITLE_MAX),
    body: z.string().max(CUSTOM_SUBSECTION_BODY_MAX).trim().optional().nullable(),
    children: z
      .array(rxTemplateCustomSubsectionChildSchema.nullable().catch(null))
      .max(CUSTOM_SUBSECTION_CHILDREN_MAX)
      .optional(),
  })
  .transform((s) => ({
    id: s.id,
    title: s.title,
    body: s.body ?? null,
    children: (s.children ?? []).filter((c): c is NonNullable<typeof c> => c !== null),
  }));

const rxTemplateCustomSubsectionsSchema = z
  .array(rxTemplateCustomSubsectionSchema.nullable().catch(null))
  .transform((arr) =>
    arr.filter((s): s is NonNullable<typeof s> => s !== null).slice(0, CUSTOM_SUBSECTIONS_MAX)
  )
  .optional();

const rxTemplateSubjectiveSchema = z.object({
  complaints: z.array(prescriptionComplaintSchema).max(PRESCRIPTION_COMPLAINTS_MAX).optional(),
  familyHistory: z.string().max(PRESCRIPTION_HISTORY_MAX).trim().optional().nullable(),
  familyHistoryStructured: familyHistoryStructuredSchema,
  socialHistory: z.string().max(PRESCRIPTION_HISTORY_MAX).trim().optional().nullable(),
  socialHistoryStructured: socialHistoryStructuredSchema,
  pastSurgicalHistory: z.string().max(PRESCRIPTION_HISTORY_MAX).trim().optional().nullable(),
  pastSurgicalHistoryStructured: pastSurgicalHistoryStructuredSchema,
  customSubsections: rxTemplateCustomSubsectionsSchema,
});

/**
 * obj-16: objective preset stored in `objective_json`. Mirrors
 * `rxTemplateSubjectiveSchema` discipline — drops unknown keys, bounds arrays,
 * and reuses the live Rx vitals/exam validators (`structuredSoapFieldsSchema`,
 * `examinationJsonSchema`) plus the tolerant custom-subsection validator so a
 * stale/partial preset never bricks a template save. Config, not PHI.
 */
const rxTemplateObjectiveSchema = z.object({
  examinationJson: examinationJsonSchema,
  vitalsBpSystolic: structuredSoapFieldsSchema.vitalsBpSystolic,
  vitalsBpDiastolic: structuredSoapFieldsSchema.vitalsBpDiastolic,
  vitalsHr: structuredSoapFieldsSchema.vitalsHr,
  vitalsTempC: structuredSoapFieldsSchema.vitalsTempC,
  vitalsSpo2: structuredSoapFieldsSchema.vitalsSpo2,
  vitalsWtKg: structuredSoapFieldsSchema.vitalsWtKg,
  vitalsHtCm: structuredSoapFieldsSchema.vitalsHtCm,
  vitalsRr: structuredSoapFieldsSchema.vitalsRr,
  vitalsPainScore: structuredSoapFieldsSchema.vitalsPainScore,
  vitalsGlucoseMgDl: structuredSoapFieldsSchema.vitalsGlucoseMgDl,
  vitalsGcsTotal: structuredSoapFieldsSchema.vitalsGcsTotal,
  vitalsBpPosture: structuredSoapFieldsSchema.vitalsBpPosture,
  vitalsBpLimb: structuredSoapFieldsSchema.vitalsBpLimb,
  vitalsHeadCircumferenceCm: structuredSoapFieldsSchema.vitalsHeadCircumferenceCm,
  vitalsMuacCm: structuredSoapFieldsSchema.vitalsMuacCm,
  vitalsWaistCm: structuredSoapFieldsSchema.vitalsWaistCm,
  testResults: structuredSoapFieldsSchema.testResults,
  // obj-23: structured result-row presets (reuses the live Rx test-results validator).
  testResultsJson: structuredSoapFieldsSchema.testResultsJson,
  customSections: rxTemplateCustomSubsectionsSchema,
});

const RX_TEMPLATE_PMH_ROWS_MAX = 100;
const RX_TEMPLATE_CHART_FIELD_MAX = 200;
const RX_TEMPLATE_CHART_NOTE_MAX = 2000;

const rxTemplatePmhConditionSchema = z.object({
  condition: z.string().min(1).max(RX_TEMPLATE_CHART_FIELD_MAX).trim(),
  status: z.enum(['active', 'resolved']).optional(),
  note: z.string().max(RX_TEMPLATE_CHART_NOTE_MAX).trim().optional().nullable(),
});

const rxTemplatePmhMedicationSchema = z.object({
  drugName: z.string().min(1).max(RX_TEMPLATE_CHART_FIELD_MAX).trim(),
  dose: z.string().max(RX_TEMPLATE_CHART_FIELD_MAX).trim().optional().nullable(),
  strength: z.string().max(RX_TEMPLATE_CHART_FIELD_MAX).trim().optional().nullable(),
  frequency: z.string().max(RX_TEMPLATE_CHART_FIELD_MAX).trim().optional().nullable(),
  status: z.enum(['active', 'past']).optional(),
  form: z.string().max(RX_TEMPLATE_CHART_FIELD_MAX).trim().optional().nullable(),
  note: z.string().max(RX_TEMPLATE_CHART_NOTE_MAX).trim().optional().nullable(),
});

const rxTemplatePmhSchema = z.object({
  conditions: z.array(rxTemplatePmhConditionSchema).max(RX_TEMPLATE_PMH_ROWS_MAX).optional(),
  medications: z.array(rxTemplatePmhMedicationSchema).max(RX_TEMPLATE_PMH_ROWS_MAX).optional(),
});

const rxTemplateAllergyEntrySchema = z.object({
  allergen: z.string().min(1).max(RX_TEMPLATE_CHART_FIELD_MAX).trim(),
  severity: z.enum(['mild', 'moderate', 'severe', 'unknown']).optional(),
  reaction: z.string().max(RX_TEMPLATE_CHART_FIELD_MAX).trim().optional().nullable(),
});

const rxTemplateAllergiesSchema = z.object({
  allergies: z.array(rxTemplateAllergyEntrySchema).max(RX_TEMPLATE_PMH_ROWS_MAX).optional(),
});

/** Plan preset stored in `plan_json` — advice / follow-up / referral / clinical notes. */
const RX_TEMPLATE_REFERRAL_SPECIALTIES_MAX = 20;
const RX_TEMPLATE_REFERRAL_LABEL_MAX = 120;
const rxTemplatePlanSchema = z.object({
  advice: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
  followUp: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
  followUpValue: z.number().int().min(0).max(3650).optional().nullable(),
  followUpUnit: z.enum(FOLLOW_UP_UNIT_VALUES).optional().nullable(),
  referral: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
  referralUrgency: z.string().max(RX_TEMPLATE_REFERRAL_LABEL_MAX).trim().optional().nullable(),
  referralSpecialties: z
    .array(z.string().max(RX_TEMPLATE_REFERRAL_LABEL_MAX).trim())
    .max(RX_TEMPLATE_REFERRAL_SPECIALTIES_MAX)
    .optional(),
  referralReason: z.string().max(RX_TEMPLATE_REFERRAL_LABEL_MAX).trim().optional().nullable(),
  clinicalNotes: z.string().max(5000).trim().optional().nullable(),
});

/**
 * Assessment preset stored in `assessment_json` — diagnoses + notes + optional
 * visit-level acuity. Reuses diagnosesJsonSchema for row tolerance.
 */
const rxTemplateAssessmentSchema = z.object({
  diagnoses: diagnosesJsonSchema.optional(),
  assessmentNote: z.string().max(5000).trim().optional().nullable(),
  assessmentAcuity: z.enum(ASSESSMENT_ACUITY_VALUES).optional().nullable(),
  knownConditions: z
    .array(
      z.object({
        condition: z.string().min(1).max(200).trim(),
        status: z.enum(['active', 'resolved']).optional(),
        note: z.string().max(2000).trim().optional().nullable(),
        code: z.string().max(64).trim().optional().nullable(),
        codeTitle: z.string().max(500).trim().optional().nullable(),
      })
    )
    .max(100)
    .optional(),
});

export const rxTemplateScopeSchema = z.enum(RX_TEMPLATE_SCOPE_VALUES);

export const createRxTemplateBodySchema = z.object({
  name: z.string().min(1, 'Template name is required').max(RX_TEMPLATE_NAME_MAX).trim(),
  description: z.string().max(RX_TEMPLATE_DESCRIPTION_MAX).trim().optional().nullable(),
  cc: z.string().max(PRESCRIPTION_CC_MAX).trim().optional().nullable(),
  hopi: z.string().max(PRESCRIPTION_HOPI_MAX).trim().optional().nullable(),
  provisionalDiagnosis: z.string().max(PRESCRIPTION_DIAGNOSIS_MAX).trim().optional().nullable(),
  investigations: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
  followUp: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
  patientEducation: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
  clinicalNotes: z.string().max(5000).trim().optional().nullable(),
  medicines: z.array(rxTemplateMedicineSchema).optional(),
  subjective: rxTemplateSubjectiveSchema.optional(),
  objective: rxTemplateObjectiveSchema.optional(),
  plan: rxTemplatePlanSchema.optional(),
  assessment: rxTemplateAssessmentSchema.optional(),
  pmh: rxTemplatePmhSchema.optional(),
  allergies: rxTemplateAllergiesSchema.optional(),
  scope: rxTemplateScopeSchema.optional().default('subjective_full'),
});

export type CreateRxTemplateBody = z.infer<typeof createRxTemplateBodySchema>;

export function validateCreateRxTemplateBody(body: unknown): CreateRxTemplateBody {
  const result = createRxTemplateBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const updateRxTemplateBodySchema = z
  .object({
    name: z.string().min(1).max(RX_TEMPLATE_NAME_MAX).trim().optional(),
    description: z.string().max(RX_TEMPLATE_DESCRIPTION_MAX).trim().optional().nullable(),
    cc: z.string().max(PRESCRIPTION_CC_MAX).trim().optional().nullable(),
    hopi: z.string().max(PRESCRIPTION_HOPI_MAX).trim().optional().nullable(),
    provisionalDiagnosis: z.string().max(PRESCRIPTION_DIAGNOSIS_MAX).trim().optional().nullable(),
    investigations: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    followUp: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    patientEducation: z.string().max(PRESCRIPTION_FIELD_MAX).trim().optional().nullable(),
    clinicalNotes: z.string().max(5000).trim().optional().nullable(),
    medicines: z.array(rxTemplateMedicineSchema).optional(),
    subjective: rxTemplateSubjectiveSchema.optional(),
    objective: rxTemplateObjectiveSchema.optional(),
    plan: rxTemplatePlanSchema.optional(),
    assessment: rxTemplateAssessmentSchema.optional(),
    pmh: rxTemplatePmhSchema.optional(),
    allergies: rxTemplateAllergiesSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field required');

export type UpdateRxTemplateBody = z.infer<typeof updateRxTemplateBodySchema>;

export function validateUpdateRxTemplateBody(body: unknown): UpdateRxTemplateBody {
  const result = updateRxTemplateBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const rxTemplateParamsSchema = z.object({
  id: z.string().uuid('Invalid template ID'),
});

export type RxTemplateParams = z.infer<typeof rxTemplateParamsSchema>;

export function validateRxTemplateParams(params: unknown): RxTemplateParams {
  const result = rxTemplateParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid template ID';
    throw new ValidationError(message);
  }
  return result.data;
}

export const listRxTemplatesQuerySchema = z.object({
  scope: rxTemplateScopeSchema.optional(),
});

export type ListRxTemplatesQuery = z.infer<typeof listRxTemplatesQuerySchema>;

export function validateListRxTemplatesQuery(query: unknown): ListRxTemplatesQuery {
  const raw = query as Record<string, unknown>;
  const result = listRxTemplatesQuerySchema.safeParse({
    scope: typeof raw.scope === 'string' ? raw.scope : undefined,
  });
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

export const prescriptionParamsSchema = z.object({
  id: z.string().uuid('Invalid prescription ID'),
});

export type PrescriptionParams = z.infer<typeof prescriptionParamsSchema>;

export function validatePrescriptionParams(params: unknown): PrescriptionParams {
  const result = prescriptionParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid prescription ID';
    throw new ValidationError(message);
  }
  return result.data;
}

const prescriptionPdfMedicineKeySchema = z
  .string()
  .regex(/^[A-Za-z0-9+/]*={0,2}$/, 'Invalid medicine key')
  .max(24_000);

/**
 * Optional print fingerprint. Absent means the caller did not ask for a
 * match check. Present (including empty) is base64 of the ordered names.
 * Returns the decoded key, or undefined when the header was not sent.
 */
export function validatePrescriptionPdfMedicineKeyHeader(raw: unknown): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value === null) return undefined;
  const parsed = prescriptionPdfMedicineKeySchema.safeParse(value);
  if (!parsed.success) {
    throw new ValidationError('Invalid medicine key');
  }
  const buf = Buffer.from(parsed.data, 'base64');
  const roundTrip = buf.toString('base64').replace(/=+$/, '');
  const given = parsed.data.replace(/=+$/, '');
  if (roundTrip !== given) {
    throw new ValidationError('Invalid medicine key');
  }
  const decoded = buf.toString('utf8');
  if (decoded.length > 16_000) {
    throw new ValidationError('Invalid medicine key');
  }
  return decoded;
}

export const reissuePrescriptionBodySchema = z
  .object({
    reason: z.enum(REVISION_REASONS),
  })
  .strict();

export type ReissuePrescriptionBody = z.infer<typeof reissuePrescriptionBodySchema>;

export function validateReissuePrescriptionBody(body: unknown): ReissuePrescriptionBody {
  const result = reissuePrescriptionBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Revision reason is required');
  }
  return result.data;
}

export const listPrescriptionsQuerySchema = z
  .object({
    appointmentId: z.string().uuid().optional(),
    patientId: z.string().uuid().optional(),
  })
  .refine((data) => data.appointmentId || data.patientId, 'appointmentId or patientId required');

export type ListPrescriptionsQuery = z.infer<typeof listPrescriptionsQuerySchema>;

export function validateListPrescriptionsQuery(
  query: Record<string, string | string[] | undefined>
): ListPrescriptionsQuery {
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(query)) {
    normalized[k] = typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  }
  const result = listPrescriptionsQuerySchema.safeParse(normalized);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid query';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Prescription Attachment Schemas (Prescription V1 - e-task-3)
// ============================================================================

const ATTACHMENT_ALLOWED_MIME = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;
const ATTACHMENT_FILENAME_MAX = 200;
const ATTACHMENT_CAPTION_MAX = 500;
// objective-tab / P5-D4 (obj-22): context tag carried as a storage path segment, NOT a
// new column. `objective` routes wound/rash/ECG/report-scan media to the Objective tab's
// media strip; absence keeps the legacy photo-Rx path byte-identical.
// soap-data-placement / P2 (sdp-02): `subjective` pins symptom media to a complaint via an
// optional opaque `complaintId` (sanitized into a folder segment by the service, P2-D2).
const ATTACHMENT_CATEGORY_VALUES = ['objective', 'subjective', 'advice'] as const;
const ATTACHMENT_COMPLAINT_ID_MAX = 64;

export const createUploadUrlBodySchema = z.object({
  filename: z.string().max(ATTACHMENT_FILENAME_MAX).trim().optional().default('file'),
  contentType: z
    .enum(ATTACHMENT_ALLOWED_MIME as unknown as [string, ...string[]])
    .optional()
    .default('image/jpeg'),
  category: z.enum(ATTACHMENT_CATEGORY_VALUES).optional(),
  complaintId: z.string().max(ATTACHMENT_COMPLAINT_ID_MAX).trim().optional(),
});

export type CreateUploadUrlBody = z.infer<typeof createUploadUrlBodySchema>;

export function validateCreateUploadUrlBody(body: unknown): CreateUploadUrlBody {
  const result = createUploadUrlBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const registerAttachmentBodySchema = z.object({
  filePath: z.string().min(1, 'filePath is required').max(500).trim(),
  fileType: z.enum(ATTACHMENT_ALLOWED_MIME as unknown as [string, ...string[]]),
  caption: z.string().max(ATTACHMENT_CAPTION_MAX).trim().optional().nullable(),
});

export type RegisterAttachmentBody = z.infer<typeof registerAttachmentBodySchema>;

export function validateRegisterAttachmentBody(body: unknown): RegisterAttachmentBody {
  const result = registerAttachmentBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid request body';
    throw new ValidationError(message);
  }
  return result.data;
}

export const prescriptionAttachmentParamsSchema = z.object({
  id: z.string().uuid('Invalid prescription ID'),
  attachmentId: z.string().uuid('Invalid attachment ID'),
});

export type PrescriptionAttachmentParams = z.infer<typeof prescriptionAttachmentParamsSchema>;

export function validatePrescriptionAttachmentParams(
  params: unknown
): PrescriptionAttachmentParams {
  const result = prescriptionAttachmentParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first?.message ?? 'Invalid params';
    throw new ValidationError(message);
  }
  return result.data;
}

// ============================================================================
// Patient Chart Context (EHR Sub-batch A / T1.2)
// ============================================================================
// Validators for the three resource groups exposed under
//   /api/v1/patients/:patientId/chart/{allergies,conditions,vitals}
// All three share:
//   - patientId comes from URL params (UUID); validated via
//     patientChartParentParamsSchema in the route handler
//   - id (resource id) on PATCH validated via patientChartChildParamsSchema
//   - bodies are camelCase and minimal (V1: no fancy validation beyond bounds
//     mirroring the migration 087 CHECK constraints)

const PATIENT_CHART_TEXT_MAX = 1000;
const PATIENT_CHART_ALLERGEN_MAX = 200;
const PATIENT_CHART_CONDITION_MAX = 200;

const patientAllergySeveritySchema = z.enum(['mild', 'moderate', 'severe', 'unknown']);

// ---- params ----------------------------------------------------------------

export const patientChartParentParamsSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
});

export type PatientChartParentParams = z.infer<typeof patientChartParentParamsSchema>;

export function validatePatientChartParentParams(params: unknown): PatientChartParentParams {
  const result = patientChartParentParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid patient ID');
  }
  return result.data;
}

function firstQueryString(query: unknown): Record<string, string | undefined> {
  if (!query || typeof query !== 'object') return {};
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
    if (typeof value === 'string' && value.length > 0) out[key] = value;
    else if (Array.isArray(value) && typeof value[0] === 'string' && value[0].length > 0) {
      out[key] = value[0];
    }
  }
  return out;
}

export const lastInEpisodeQuerySchema = z.object({
  appointmentId: z.string().uuid('appointmentId must be a valid UUID'),
  excludePrescriptionId: z.string().uuid().optional(),
});

export type LastInEpisodeQuery = z.infer<typeof lastInEpisodeQuerySchema>;

export function validateLastInEpisodeQuery(query: unknown): LastInEpisodeQuery {
  const result = lastInEpisodeQuerySchema.safeParse(firstQueryString(query));
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

export const lastSubjectiveQuerySchema = z.object({
  patientId: z.string().uuid('patientId must be a valid UUID'),
  appointmentId: z.string().uuid('appointmentId must be a valid UUID'),
  excludePrescriptionId: z.string().uuid().optional(),
});

export type LastSubjectiveQuery = z.infer<typeof lastSubjectiveQuerySchema>;

export function validateLastSubjectiveQuery(query: unknown): LastSubjectiveQuery {
  const result = lastSubjectiveQuerySchema.safeParse(firstQueryString(query));
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

export const lastVisitSummaryQuerySchema = z.object({
  appointmentId: z.string().uuid('appointmentId must be a valid UUID'),
});

export type LastVisitSummaryQuery = z.infer<typeof lastVisitSummaryQuerySchema>;

export function validateLastVisitSummaryQuery(query: unknown): LastVisitSummaryQuery {
  const result = lastVisitSummaryQuerySchema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

export const patientChartChildParamsSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
  id: z.string().uuid('Invalid resource ID'),
});

export type PatientChartChildParams = z.infer<typeof patientChartChildParamsSchema>;

export function validatePatientChartChildParams(params: unknown): PatientChartChildParams {
  const result = patientChartChildParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid params');
  }
  return result.data;
}

// ---- allergies -------------------------------------------------------------

export const createPatientAllergyBodySchema = z.object({
  allergen: z.string().min(1, 'allergen is required').max(PATIENT_CHART_ALLERGEN_MAX).trim(),
  severity: patientAllergySeveritySchema.optional().default('unknown'),
  reaction: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
  note: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
});

export type CreatePatientAllergyBody = z.infer<typeof createPatientAllergyBodySchema>;

export function validateCreatePatientAllergyBody(body: unknown): CreatePatientAllergyBody {
  const result = createPatientAllergyBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const updatePatientAllergyBodySchema = z
  .object({
    allergen: z.string().min(1).max(PATIENT_CHART_ALLERGEN_MAX).trim().optional(),
    severity: patientAllergySeveritySchema.optional(),
    reaction: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
    note: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
    archivedAt: z
      .union([z.string().datetime({ offset: true }), z.literal('now'), z.null()])
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field required');

export type UpdatePatientAllergyBody = z.infer<typeof updatePatientAllergyBodySchema>;

export function validateUpdatePatientAllergyBody(body: unknown): UpdatePatientAllergyBody {
  const result = updatePatientAllergyBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

// ---- chronic conditions ----------------------------------------------------

const isoDateOnlyRegex = /^\d{4}-\d{2}-\d{2}$/;
const diagnosedOnSchema = z
  .string()
  .refine((s) => isoDateOnlyRegex.test(s), 'diagnosedOn must be ISO date YYYY-MM-DD')
  .nullable()
  .optional();
const patientConditionStatusSchema = z.enum(['active', 'resolved']);
const PATIENT_CONDITION_AGO_VALUE_MAX = 120;
const patientConditionAgoValueSchema = z
  .number()
  .int()
  .min(1)
  .max(PATIENT_CONDITION_AGO_VALUE_MAX)
  .nullable()
  .optional();
const patientConditionAgoUnitSchema = z
  .enum(['days', 'weeks', 'months', 'years'])
  .nullable()
  .optional();
const patientConditionAcuitySchema = z
  .enum(['improving', 'stable', 'worsening'])
  .nullable()
  .optional();

export const createPatientConditionBodySchema = z.object({
  condition: z.string().min(1, 'condition is required').max(PATIENT_CHART_CONDITION_MAX).trim(),
  status: patientConditionStatusSchema.optional().default('active'),
  diagnosedOn: diagnosedOnSchema,
  diagnosedAgoValue: patientConditionAgoValueSchema,
  diagnosedAgoUnit: patientConditionAgoUnitSchema,
  resolvedAgoValue: patientConditionAgoValueSchema,
  resolvedAgoUnit: patientConditionAgoUnitSchema,
  onTreatment: z.boolean().nullable().optional(),
  acuity: patientConditionAcuitySchema,
  code: z.string().max(32).trim().optional().nullable(),
  codeTitle: z.string().max(300).trim().optional().nullable(),
  note: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
});

export type CreatePatientConditionBody = z.infer<typeof createPatientConditionBodySchema>;

export function validateCreatePatientConditionBody(body: unknown): CreatePatientConditionBody {
  const result = createPatientConditionBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const updatePatientConditionBodySchema = z
  .object({
    condition: z.string().min(1).max(PATIENT_CHART_CONDITION_MAX).trim().optional(),
    status: patientConditionStatusSchema.optional(),
    diagnosedOn: diagnosedOnSchema,
    diagnosedAgoValue: patientConditionAgoValueSchema,
    diagnosedAgoUnit: patientConditionAgoUnitSchema,
    resolvedAgoValue: patientConditionAgoValueSchema,
    resolvedAgoUnit: patientConditionAgoUnitSchema,
    onTreatment: z.boolean().nullable().optional(),
    acuity: patientConditionAcuitySchema,
    code: z.string().max(32).trim().optional().nullable(),
    codeTitle: z.string().max(300).trim().optional().nullable(),
    note: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
    archivedAt: z
      .union([z.string().datetime({ offset: true }), z.literal('now'), z.null()])
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field required');

export type UpdatePatientConditionBody = z.infer<typeof updatePatientConditionBodySchema>;

export function validateUpdatePatientConditionBody(body: unknown): UpdatePatientConditionBody {
  const result = updatePatientConditionBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

// ---- medications -----------------------------------------------------------

const PATIENT_CHART_DRUG_NAME_MAX = 200;
const PATIENT_CHART_DOSE_MAX = 100;
const PATIENT_CHART_FREQUENCY_MAX = 100;
const patientMedicationStatusSchema = z.enum(['active', 'past']);
const patientMedicationIntakePatternSchema = z.enum(['regular', 'irregular', 'prn']);
const patientMedicationSourceSchema = z.enum(['prescribed', 'self', 'otc']);
const patientMedicationStopReasonSchema = z.enum([
  'resolved',
  'side_effects',
  'cost',
  'patient_choice',
  'other',
]);
const patientMedicationStoppedAgoUnitSchema = z.enum(['days', 'weeks', 'months', 'years']);
const medicationDateSchema = z
  .string()
  .refine((s) => isoDateOnlyRegex.test(s), 'date must be ISO date YYYY-MM-DD')
  .nullable()
  .optional();

// Migration 138 — fixed-dose-combination strength (one entry per ingredient).
const strengthComponentSchema = z.object({
  value: z.number().positive().max(999999),
  unit: z.enum(STRENGTH_UNIT_VALUES).optional().nullable(),
  ingredient: z.string().max(PATIENT_CHART_DRUG_NAME_MAX).trim().optional().nullable(),
});

const chartMedicationStructuredFields = {
  strength: z.string().max(PATIENT_CHART_DOSE_MAX).trim().optional().nullable(),
  strengthValue: z.number().positive().max(999999).optional().nullable(),
  strengthUnit: z.enum(STRENGTH_UNIT_VALUES).optional().nullable(),
  strengthComponents: z.array(strengthComponentSchema).min(2).max(6).optional().nullable(),
  doseQty: z.number().positive().max(999).optional().nullable(),
  doseUnit: z.enum(DOSE_UNIT_VALUES).optional().nullable(),
  frequencyCode: z.enum(PATIENT_MED_FREQUENCY_CODE_VALUES).optional().nullable(),
  form: z.string().max(PATIENT_CHART_DOSE_MAX).trim().optional().nullable(),
  drugMasterId: z.string().uuid().optional().nullable(),
  stoppedAgoValue: z.number().int().positive().optional().nullable(),
  stoppedAgoUnit: patientMedicationStoppedAgoUnitSchema.optional().nullable(),
  startedAgoValue: z.number().int().positive().optional().nullable(),
  startedAgoUnit: patientMedicationStoppedAgoUnitSchema.optional().nullable(),
  stopReason: patientMedicationStopReasonSchema.optional().nullable(),
  doseSchedule: z
    .string()
    .max(20)
    .regex(/^[0-9]+(-[0-9]+)+$/, 'doseSchedule must look like 1-0-1')
    .optional()
    .nullable(),
  foodTiming: z.enum(FOOD_TIMING_VALUES).optional().nullable(),
};

export const createPatientMedicationBodySchema = z.object({
  drugName: z.string().min(1, 'drugName is required').max(PATIENT_CHART_DRUG_NAME_MAX).trim(),
  dose: z.string().max(PATIENT_CHART_DOSE_MAX).trim().optional().nullable(),
  frequency: z.string().max(PATIENT_CHART_FREQUENCY_MAX).trim().optional().nullable(),
  status: patientMedicationStatusSchema.optional().default('active'),
  intakePattern: patientMedicationIntakePatternSchema.optional().nullable(),
  source: patientMedicationSourceSchema.optional().nullable(),
  startedOn: medicationDateSchema,
  stoppedOn: medicationDateSchema,
  note: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
  conditionIds: z.array(z.string().uuid()).max(20).optional(),
  ...chartMedicationStructuredFields,
});

export type CreatePatientMedicationBody = z.infer<typeof createPatientMedicationBodySchema>;

export function validateCreatePatientMedicationBody(body: unknown): CreatePatientMedicationBody {
  const result = createPatientMedicationBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const updatePatientMedicationBodySchema = z
  .object({
    drugName: z.string().min(1).max(PATIENT_CHART_DRUG_NAME_MAX).trim().optional(),
    dose: z.string().max(PATIENT_CHART_DOSE_MAX).trim().optional().nullable(),
    frequency: z.string().max(PATIENT_CHART_FREQUENCY_MAX).trim().optional().nullable(),
    status: patientMedicationStatusSchema.optional(),
    intakePattern: patientMedicationIntakePatternSchema.optional().nullable(),
    source: patientMedicationSourceSchema.optional().nullable(),
    startedOn: medicationDateSchema,
    stoppedOn: medicationDateSchema,
    note: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
    archivedAt: z
      .union([z.string().datetime({ offset: true }), z.literal('now'), z.null()])
      .optional(),
    ...chartMedicationStructuredFields,
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field required');

export type UpdatePatientMedicationBody = z.infer<typeof updatePatientMedicationBodySchema>;

export function validateUpdatePatientMedicationBody(body: unknown): UpdatePatientMedicationBody {
  const result = updatePatientMedicationBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const linkConditionMedicationBodySchema = z.object({
  conditionId: z.string().uuid('conditionId must be a valid UUID'),
  medicationId: z.string().uuid('medicationId must be a valid UUID'),
});

export type LinkConditionMedicationBody = z.infer<typeof linkConditionMedicationBodySchema>;

export function validateLinkConditionMedicationBody(body: unknown): LinkConditionMedicationBody {
  const result = linkConditionMedicationBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

const PATIENT_MEDICAL_BACKGROUND_NOTES_MAX = 2000;

export const updateMedicalBackgroundNotesBodySchema = z.object({
  notes: z.string().max(PATIENT_MEDICAL_BACKGROUND_NOTES_MAX).trim().optional().nullable(),
});

export type UpdateMedicalBackgroundNotesBody = z.infer<
  typeof updateMedicalBackgroundNotesBodySchema
>;

export function validateUpdateMedicalBackgroundNotesBody(
  body: unknown
): UpdateMedicalBackgroundNotesBody {
  const result = updateMedicalBackgroundNotesBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

const PATIENT_ALLERGIES_SECTION_NOTES_MAX = 2000;

export const updateAllergySectionNotesBodySchema = z.object({
  notes: z.string().max(PATIENT_ALLERGIES_SECTION_NOTES_MAX).trim().optional().nullable(),
  noKnownAllergies: z.boolean().optional(),
});

export type UpdateAllergySectionNotesBody = z.infer<typeof updateAllergySectionNotesBodySchema>;

export function validateUpdateAllergySectionNotesBody(
  body: unknown
): UpdateAllergySectionNotesBody {
  const result = updateAllergySectionNotesBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

// ---- vitals ----------------------------------------------------------------
// Bounds mirror the CHECK constraints in migration 087. The DB is the second
// line of defense; this is the first.
const intInRange = (min: number, max: number, label: string) =>
  z
    .number()
    .int(`${label} must be an integer`)
    .min(min, `${label} must be >= ${min}`)
    .max(max, `${label} must be <= ${max}`)
    .nullable()
    .optional();

const numInRange = (min: number, max: number, label: string) =>
  z
    .number()
    .min(min, `${label} must be >= ${min}`)
    .max(max, `${label} must be <= ${max}`)
    .nullable()
    .optional();

export const createPatientVitalsBodySchema = z.object({
  appointmentId: z.string().uuid().nullable().optional(),
  bpSystolic: intInRange(40, 300, 'bpSystolic'),
  bpDiastolic: intInRange(20, 200, 'bpDiastolic'),
  heartRate: intInRange(20, 250, 'heartRate'),
  temperatureC: numInRange(30, 45, 'temperatureC'),
  spo2: intInRange(50, 100, 'spo2'),
  weightKg: numInRange(0, 500, 'weightKg'),
  heightCm: numInRange(0, 300, 'heightCm'),
  bmi: numInRange(0, 200, 'bmi'),
  note: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
  recordedAt: z.string().datetime({ offset: true }).optional().nullable(),
});

export type CreatePatientVitalsBody = z.infer<typeof createPatientVitalsBodySchema>;

export function validateCreatePatientVitalsBody(body: unknown): CreatePatientVitalsBody {
  const result = createPatientVitalsBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

/** Optional front-desk intake after check-in. At least one vital; BP is a pair. */
export const deskVitalsBodySchema = z
  .object({
    bpSystolic: intInRange(40, 300, 'bpSystolic'),
    bpDiastolic: intInRange(20, 200, 'bpDiastolic'),
    heartRate: intInRange(20, 250, 'heartRate'),
    temperatureC: numInRange(30, 45, 'temperatureC'),
    spo2: intInRange(50, 100, 'spo2'),
    weightKg: numInRange(0, 500, 'weightKg'),
    heightCm: numInRange(0, 300, 'heightCm'),
    note: z.string().max(1000).nullable().optional(),
  })
  .strict()
  .refine((data) => {
    const hasVital =
      data.bpSystolic != null ||
      data.bpDiastolic != null ||
      data.heartRate != null ||
      data.temperatureC != null ||
      data.spo2 != null ||
      data.weightKg != null ||
      data.heightCm != null;
    const hasNote = typeof data.note === 'string' && data.note.trim().length > 0;
    return hasVital || hasNote;
  }, 'Enter at least one vital')
  .refine((data) => (data.bpSystolic == null) === (data.bpDiastolic == null), {
    message: 'Blood pressure needs both systolic and diastolic',
    path: ['bpSystolic'],
  });

export type DeskVitalsBody = z.infer<typeof deskVitalsBodySchema>;

export function validateDeskVitalsBody(body: unknown): DeskVitalsBody {
  const result = deskVitalsBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

// ============================================================================
// Visit documents (desk-visit-prep P1)
// ============================================================================

const VISIT_DOCUMENT_TYPES = [
  'lab_report',
  'imaging',
  'discharge_summary',
  'old_prescription',
  'referral_letter',
  'other',
] as const;
const VISIT_DOCUMENT_ORDERED_BY = ['us', 'outside'] as const;
const VISIT_ISO_DATE = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'reportDate must be YYYY-MM-DD')
  .nullable();

export const visitDocumentUploadUrlBodySchema = z.object({
  filename: z.string().max(200).trim().optional().default('file'),
  contentType: z
    .enum(ATTACHMENT_ALLOWED_MIME as unknown as [string, ...string[]])
    .optional()
    .default('image/jpeg'),
});

export type VisitDocumentUploadUrlBody = z.infer<typeof visitDocumentUploadUrlBodySchema>;

export function validateVisitDocumentUploadUrlBody(body: unknown): VisitDocumentUploadUrlBody {
  const result = visitDocumentUploadUrlBodySchema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const createVisitDocumentBodySchema = z
  .object({
    documentType: z.enum(VISIT_DOCUMENT_TYPES).optional().default('other'),
    reportDate: VISIT_ISO_DATE.optional(),
    orderedBy: z.enum(VISIT_DOCUMENT_ORDERED_BY).optional().default('outside'),
    filePath: z.string().min(1).max(500).trim(),
    fileType: z.enum(ATTACHMENT_ALLOWED_MIME as unknown as [string, ...string[]]),
  })
  .strict();

export type CreateVisitDocumentBody = z.infer<typeof createVisitDocumentBodySchema>;

export function validateCreateVisitDocumentBody(body: unknown): CreateVisitDocumentBody {
  const result = createVisitDocumentBodySchema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const addVisitDocumentPageBodySchema = z
  .object({
    filePath: z.string().min(1).max(500).trim(),
    fileType: z.enum(ATTACHMENT_ALLOWED_MIME as unknown as [string, ...string[]]),
  })
  .strict();

export type AddVisitDocumentPageBody = z.infer<typeof addVisitDocumentPageBodySchema>;

export function validateAddVisitDocumentPageBody(body: unknown): AddVisitDocumentPageBody {
  const result = addVisitDocumentPageBodySchema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const updateVisitDocumentBodySchema = z
  .object({
    documentType: z.enum(VISIT_DOCUMENT_TYPES).optional(),
    reportDate: VISIT_ISO_DATE.optional(),
    orderedBy: z.enum(VISIT_DOCUMENT_ORDERED_BY).optional(),
  })
  .strict();

export type UpdateVisitDocumentBody = z.infer<typeof updateVisitDocumentBodySchema>;

export function validateUpdateVisitDocumentBody(body: unknown): UpdateVisitDocumentBody {
  const result = updateVisitDocumentBodySchema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const visitDocumentParamsSchema = z.object({
  id: z.string().uuid('Invalid appointment ID'),
  documentId: z.string().uuid('Invalid document ID'),
});

export type VisitDocumentParams = z.infer<typeof visitDocumentParamsSchema>;

export function validateVisitDocumentParams(params: unknown): VisitDocumentParams {
  const result = visitDocumentParamsSchema.safeParse(params);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? 'Invalid params');
  }
  return result.data;
}

export const visitDocumentPageParamsSchema = visitDocumentParamsSchema.extend({
  pageId: z.string().uuid('Invalid page ID'),
});

export type VisitDocumentPageParams = z.infer<typeof visitDocumentPageParamsSchema>;

export function validateVisitDocumentPageParams(params: unknown): VisitDocumentPageParams {
  const result = visitDocumentPageParamsSchema.safeParse(params);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? 'Invalid params');
  }
  return result.data;
}

// ============================================================================
// History submissions (desk-visit-prep P2)
// ============================================================================

const HISTORY_WHY_TODAY_MAX = 280;
const HISTORY_LIST_MAX = 20;
const HISTORY_NOTICE_VERSION_MAX = 40;

const historyAllergyItemSchema = z
  .object({
    name: z.string().min(1).max(PATIENT_CHART_ALLERGEN_MAX).trim(),
    reaction: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
  })
  .strict();

const historyMedicineItemSchema = z
  .object({
    name: z.string().min(1).max(PATIENT_CHART_DRUG_NAME_MAX).trim(),
    dose: z.string().max(PATIENT_CHART_DOSE_MAX).trim().optional().nullable(),
  })
  .strict();

const historyConditionItemSchema = z
  .object({
    name: z.string().min(1).max(PATIENT_CHART_CONDITION_MAX).trim(),
    code: z.string().max(32).trim().optional().nullable(),
    codeTitle: z.string().max(300).trim().optional().nullable(),
  })
  .strict();

function historyNoneOrListSchema<T extends z.ZodTypeAny>(
  itemSchema: T
): z.ZodType<{ none: boolean; items: z.infer<T>[] }> {
  return z
    .object({
      none: z.boolean(),
      items: z.array(itemSchema).max(HISTORY_LIST_MAX).optional().default([]),
    })
    .strict()
    .superRefine((data, ctx) => {
      if (data.none && data.items.length > 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Clear names when marking none' });
      }
    });
}

export const upsertHistorySubmissionBodySchema = z
  .object({
    whyToday: z.string().max(HISTORY_WHY_TODAY_MAX).trim().optional().default(''),
    allergies: historyNoneOrListSchema(historyAllergyItemSchema),
    medicines: historyNoneOrListSchema(historyMedicineItemSchema),
    conditions: historyNoneOrListSchema(historyConditionItemSchema),
    noticeVersion: z.string().max(HISTORY_NOTICE_VERSION_MAX).trim().optional().nullable(),
  })
  .strict();

export type UpsertHistorySubmissionBody = z.infer<typeof upsertHistorySubmissionBodySchema>;

export function validateUpsertHistorySubmissionBody(body: unknown): UpsertHistorySubmissionBody {
  const result = upsertHistorySubmissionBodySchema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const acceptHistorySubmissionBodySchema = z
  .object({
    field: z.enum(['why_today', 'allergies', 'medicines', 'conditions']),
    index: z
      .number()
      .int()
      .min(0)
      .max(HISTORY_LIST_MAX - 1)
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.field === 'why_today' && data.index !== undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Why today does not take an index' });
    }
  });

export type AcceptHistorySubmissionBody = z.infer<typeof acceptHistorySubmissionBodySchema>;

export function validateAcceptHistorySubmissionBody(body: unknown): AcceptHistorySubmissionBody {
  const result = acceptHistorySubmissionBodySchema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const updatePatientVitalsBodySchema = z
  .object({
    appointmentId: z.string().uuid().nullable().optional(),
    bpSystolic: intInRange(40, 300, 'bpSystolic'),
    bpDiastolic: intInRange(20, 200, 'bpDiastolic'),
    heartRate: intInRange(20, 250, 'heartRate'),
    temperatureC: numInRange(30, 45, 'temperatureC'),
    spo2: intInRange(50, 100, 'spo2'),
    weightKg: numInRange(0, 500, 'weightKg'),
    heightCm: numInRange(0, 300, 'heightCm'),
    bmi: numInRange(0, 200, 'bmi'),
    note: z.string().max(PATIENT_CHART_TEXT_MAX).trim().optional().nullable(),
    recordedAt: z.string().datetime({ offset: true }).optional().nullable(),
    archivedAt: z
      .union([z.string().datetime({ offset: true }), z.literal('now'), z.null()])
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field required');

export type UpdatePatientVitalsBody = z.infer<typeof updatePatientVitalsBodySchema>;

export function validateUpdatePatientVitalsBody(body: unknown): UpdatePatientVitalsBody {
  const result = updatePatientVitalsBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

// ============================================================================
// Service staff review (ARM-06)
// ============================================================================

const SERVICE_STAFF_REVIEW_NOTE_MAX = 2000;

/** List inbox: `cancelled` = both staff-cancelled and SLA timeout rows. */
export const listServiceStaffReviewsQueryStatusSchema = z.enum([
  'pending',
  'confirmed',
  'reassigned',
  'cancelled_by_staff',
  'cancelled_timeout',
  'cancelled',
]);

export const listServiceStaffReviewsQuerySchema = z.object({
  status: listServiceStaffReviewsQueryStatusSchema.optional().default('pending'),
});

export type ListServiceStaffReviewsQuery = z.infer<typeof listServiceStaffReviewsQuerySchema>;

export function validateListServiceStaffReviewsQuery(
  query: Record<string, string | string[] | undefined>
): ListServiceStaffReviewsQuery {
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(query)) {
    normalized[k] = typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  }
  const result = listServiceStaffReviewsQuerySchema.safeParse(normalized);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

export const serviceStaffReviewIdParamsSchema = z.object({
  id: z.string().uuid('Invalid review ID'),
});

export type ServiceStaffReviewIdParams = z.infer<typeof serviceStaffReviewIdParamsSchema>;

export function validateServiceStaffReviewIdParams(params: unknown): ServiceStaffReviewIdParams {
  const result = serviceStaffReviewIdParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid review ID');
  }
  return result.data;
}

const serviceStaffResolutionNoteSchema = z
  .string()
  .max(SERVICE_STAFF_REVIEW_NOTE_MAX)
  .trim()
  .optional();

export const confirmServiceStaffReviewBodySchema = z
  .object({
    note: serviceStaffResolutionNoteSchema,
  })
  .strict();

export type ConfirmServiceStaffReviewBody = z.infer<typeof confirmServiceStaffReviewBodySchema>;

export function validateConfirmServiceStaffReviewBody(
  body: unknown
): ConfirmServiceStaffReviewBody {
  const result = confirmServiceStaffReviewBodySchema.safeParse(body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

/**
 * Append-patch shape for doctor catalog `matcher_hints`. All fields are optional; empty
 * / whitespace-only fields are treated as "no change". Unlike the old replace payload,
 * this never clears existing hints — it only appends (semicolon-separated, schema-capped
 * server-side via `appendMatcherHintFields`). Plan 01 / Task 03.
 */
const reassignMatcherHintAppendSchema = z
  .object({
    keywords: z.string().max(400).optional(),
    include_when: z.string().max(800).optional(),
    exclude_when: z.string().max(800).optional(),
  })
  .strict();

export const reassignServiceStaffReviewBodySchema = z
  .object({
    catalogServiceKey: z.string().min(1).max(64).trim(),
    catalogServiceId: z.string().uuid().optional(),
    consultationModality: z.enum(['text', 'voice', 'video']).optional(),
    /**
     * Fragments to APPEND to the reassigned-TO service's matcher hints. Optional;
     * omit (or send all-empty fields) to skip hint learning on the destination service.
     */
    correctServiceHintAppend: reassignMatcherHintAppendSchema.optional(),
    /**
     * Fragments to APPEND to the reassigned-FROM service's matcher hints. Typically an
     * `exclude_when` signal saying "this patient's reason should NOT route here". Optional.
     */
    wrongServiceHintAppend: reassignMatcherHintAppendSchema.optional(),
  })
  .strict();

export type ReassignServiceStaffReviewBody = z.infer<typeof reassignServiceStaffReviewBodySchema>;

export function validateReassignServiceStaffReviewBody(
  body: unknown
): ReassignServiceStaffReviewBody {
  const result = reassignServiceStaffReviewBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const cancelServiceStaffReviewBodySchema = z
  .object({
    note: serviceStaffResolutionNoteSchema,
  })
  .strict();

export type CancelServiceStaffReviewBody = z.infer<typeof cancelServiceStaffReviewBodySchema>;

export function validateCancelServiceStaffReviewBody(body: unknown): CancelServiceStaffReviewBody {
  const result = cancelServiceStaffReviewBodySchema.safeParse(body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

// --- learn-04: service match learning policy suggestions ---

export const policySuggestionIdParamsSchema = z.object({
  id: z.string().uuid('Invalid suggestion ID'),
});

export type PolicySuggestionIdParams = z.infer<typeof policySuggestionIdParamsSchema>;

export function validatePolicySuggestionIdParams(params: unknown): PolicySuggestionIdParams {
  const result = policySuggestionIdParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid suggestion ID');
  }
  return result.data;
}

const listPolicySuggestionsQuerySchema = z.object({
  status: z.enum(['pending', 'declined', 'accepted', 'snoozed', 'superseded', 'all']).optional(),
});

export type ListPolicySuggestionsQuery = z.infer<typeof listPolicySuggestionsQuerySchema>;

export function validateListPolicySuggestionsQuery(
  query: Record<string, string | string[] | undefined>
): ListPolicySuggestionsQuery {
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(query)) {
    normalized[k] = typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  }
  const result = listPolicySuggestionsQuerySchema.safeParse(normalized);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

const listAutobookPoliciesQuerySchema = z.object({
  activeOnly: z.enum(['true', 'false']).optional(),
});

export type ListAutobookPoliciesQuery = z.infer<typeof listAutobookPoliciesQuerySchema>;

export function validateListAutobookPoliciesQuery(
  query: Record<string, string | string[] | undefined>
): ListAutobookPoliciesQuery {
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(query)) {
    normalized[k] = typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  }
  const result = listAutobookPoliciesQuerySchema.safeParse(normalized);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

export const snoozePolicySuggestionBodySchema = z
  .object({
    snoozeDays: z.coerce.number().int().min(1).max(365).optional(),
  })
  .strict();

export type SnoozePolicySuggestionBody = z.infer<typeof snoozePolicySuggestionBodySchema>;

export function validateSnoozePolicySuggestionBody(body: unknown): SnoozePolicySuggestionBody {
  const result = snoozePolicySuggestionBodySchema.safeParse(body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const autobookPolicyIdParamsSchema = z.object({
  id: z.string().uuid('Invalid autobook policy ID'),
});

export type AutobookPolicyIdParams = z.infer<typeof autobookPolicyIdParamsSchema>;

export function validateAutobookPolicyIdParams(params: unknown): AutobookPolicyIdParams {
  const result = autobookPolicyIdParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid policy ID');
  }
  return result.data;
}

// ============================================================================
// OPD mode_schedule (pdm-07 / DL-9)
// ============================================================================

export function validateModeSchedule(
  input: unknown
): { ok: true; value: ModeSchedule } | { ok: false; error: string } {
  if (input === null || input === undefined) return { ok: true, value: {} };
  if (typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'mode_schedule must be an object' };
  }
  const obj = input as Record<string, unknown>;

  if (
    obj.default_mode !== undefined &&
    obj.default_mode !== 'slot' &&
    obj.default_mode !== 'queue'
  ) {
    return { ok: false, error: 'default_mode must be "slot" or "queue"' };
  }

  if (obj.weekly_overrides !== undefined) {
    if (typeof obj.weekly_overrides !== 'object' || Array.isArray(obj.weekly_overrides)) {
      return { ok: false, error: 'weekly_overrides must be an object' };
    }
    const wd = obj.weekly_overrides as Record<string, unknown>;
    for (const key of Object.keys(wd)) {
      if (!['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].includes(key)) {
        return { ok: false, error: `weekly_overrides has unknown key: ${key}` };
      }
      if (wd[key] !== 'slot' && wd[key] !== 'queue') {
        return { ok: false, error: `weekly_overrides[${key}] must be "slot" or "queue"` };
      }
    }
  }

  if (obj.date_range_overrides !== undefined) {
    if (!Array.isArray(obj.date_range_overrides)) {
      return { ok: false, error: 'date_range_overrides must be an array' };
    }
    for (let i = 0; i < obj.date_range_overrides.length; i += 1) {
      const r = obj.date_range_overrides[i] as Record<string, unknown>;
      if (typeof r.from !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.from)) {
        return { ok: false, error: `date_range_overrides[${i}].from must be YYYY-MM-DD` };
      }
      if (typeof r.to !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.to)) {
        return {
          ok: false,
          error: `date_range_overrides[${i}].to is required (DL-9: no open-ended ranges; use default_mode for forever-from-X)`,
        };
      }
      if (r.from > r.to) {
        return { ok: false, error: `date_range_overrides[${i}].from > .to` };
      }
      if (r.mode !== 'slot' && r.mode !== 'queue') {
        return { ok: false, error: `date_range_overrides[${i}].mode must be "slot" or "queue"` };
      }
    }
  }

  if (obj.date_overrides !== undefined) {
    if (!Array.isArray(obj.date_overrides)) {
      return { ok: false, error: 'date_overrides must be an array' };
    }
    for (let i = 0; i < obj.date_overrides.length; i += 1) {
      const d = obj.date_overrides[i] as Record<string, unknown>;
      if (typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) {
        return { ok: false, error: `date_overrides[${i}].date must be YYYY-MM-DD` };
      }
      if (d.mode !== 'slot' && d.mode !== 'queue') {
        return { ok: false, error: `date_overrides[${i}].mode must be "slot" or "queue"` };
      }
    }
  }

  return { ok: true, value: obj as ModeSchedule };
}

// ============================================================================
// Patients list query (pr-02 / DL-4)
// ============================================================================

/** 400 with stable `error.code` for patients list query validation. */
export class PatientListQueryError extends ValidationError {
  constructor(code: string, message: string) {
    super(message);
    this.name = code;
  }
}

export function validateOptionalString(
  value: unknown,
  options: { maxLength: number }
): string | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new PatientListQueryError('invalid_query', 'Query parameter must be a string');
  }
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > options.maxLength) {
    throw new PatientListQueryError(
      'query_too_long',
      `Query parameter must be at most ${options.maxLength} characters`
    );
  }
  return trimmed;
}

export function validateOptionalEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  errorCode: string
): T | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new PatientListQueryError(errorCode, 'Query parameter must be a string');
  }
  if (!(allowed as readonly string[]).includes(value)) {
    throw new PatientListQueryError(errorCode, `Invalid value: ${value}`);
  }
  return value as T;
}

export function validateOptionalIntegerInRange(
  value: unknown,
  options: { min: number; max: number; default: number }
): number {
  if (value === undefined || value === null || value === '') {
    return options.default;
  }
  const raw = typeof value === 'string' ? value.trim() : String(value);
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || String(n) !== raw) {
    throw new PatientListQueryError('invalid_query', 'Query parameter must be an integer');
  }
  if (n < options.min || n > options.max) {
    if (options.max === 200 && n > 200) {
      throw new PatientListQueryError('page_size_too_large', 'pageSize must be at most 200');
    }
    throw new PatientListQueryError(
      'invalid_query',
      `Query parameter must be between ${options.min} and ${options.max}`
    );
  }
  return n;
}

export function hasPatientListQueryParams(
  query: Record<string, string | string[] | undefined>
): boolean {
  return (
    query.q !== undefined ||
    query.name !== undefined ||
    query.guardianName !== undefined ||
    query.age !== undefined ||
    query.gender !== undefined ||
    query.segment !== undefined ||
    query.tag !== undefined ||
    query.sort !== undefined ||
    query.page !== undefined ||
    query.pageSize !== undefined ||
    query.includeArchived !== undefined ||
    query.lean !== undefined
  );
}

export function validatePatientListQuery(
  query: Record<string, string | string[] | undefined>
): PatientListFilters {
  const pick = (key: string): string | undefined => {
    const v = query[key];
    return typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  };

  const segment = validateOptionalEnum<PatientSegmentId>(
    pick('segment'),
    PATIENT_SEGMENT_IDS,
    'invalid_segment'
  );

  if (segment === 'at-risk-followup' && !PRESCRIPTION_FOLLOW_UP_VALUE_SUPPORTED) {
    throw new PatientListQueryError(
      'segment_unsupported_on_current_schema',
      'The at-risk-followup segment requires follow_up_value on prescriptions'
    );
  }

  const ageRaw = pick('age');
  const age =
    ageRaw === undefined || ageRaw.trim() === ''
      ? undefined
      : validateOptionalIntegerInRange(ageRaw, { min: 0, max: 130, default: 0 });

  return {
    q: validateOptionalString(pick('q'), { maxLength: 100 }),
    name: validateOptionalString(pick('name'), { maxLength: 200 }),
    guardianName: validateOptionalString(pick('guardianName'), { maxLength: 200 }),
    age,
    gender: validateOptionalEnum<(typeof DESK_GENDERS)[number]>(
      pick('gender'),
      DESK_GENDERS,
      'invalid_query'
    ),
    segment,
    tag: validateOptionalString(pick('tag'), { maxLength: 64 }),
    sort: validateOptionalEnum<PatientListSortId>(
      pick('sort'),
      PATIENT_LIST_SORT_IDS,
      'invalid_sort'
    ),
    page: validateOptionalIntegerInRange(pick('page'), { min: 1, max: 10_000, default: 1 }),
    pageSize: validateOptionalIntegerInRange(pick('pageSize'), {
      min: 1,
      max: 200,
      default: 50,
    }),
    includeArchived: pick('includeArchived') === 'true' ? true : undefined,
    lean: pick('lean') === 'true' ? true : undefined,
  };
}

const bulkTagPatientsBodySchema = z
  .object({
    ids: z.array(z.string().uuid()).min(1).max(200),
    /** Legacy single-tag replace (`null` = clear). */
    tag: z.string().max(64).nullable().optional(),
    tags: z.array(z.string().max(64)).max(8).optional(),
    op: z.enum(['add', 'remove', 'set', 'clear']).optional(),
  })
  .superRefine((val, ctx) => {
    const hasLegacy = val.tag !== undefined;
    const hasOp = val.op !== undefined;
    if (!hasLegacy && !hasOp) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide tag (legacy) or op',
      });
    }
    if (hasOp && val.op !== 'clear' && (!val.tags || val.tags.length === 0) && !hasLegacy) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'tags required for add/remove/set',
        path: ['tags'],
      });
    }
  });

export type BulkTagPatientsBody = {
  ids: string[];
  op: 'add' | 'remove' | 'set' | 'clear';
  tags: string[];
};

export function validateBulkTagPatientsBody(body: unknown): BulkTagPatientsBody {
  const result = bulkTagPatientsBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid bulk-tag body');
  }
  const raw = result.data;
  // Legacy { tag } → set/clear
  if (raw.op === undefined) {
    const legacy = raw.tag?.trim() ? raw.tag.trim() : null;
    return {
      ids: raw.ids,
      op: legacy ? 'set' : 'clear',
      tags: legacy ? [legacy] : [],
    };
  }
  const fromTags = raw.tags ?? [];
  const fromLegacy = raw.tag?.trim() ? [raw.tag.trim()] : [];
  const combined = fromTags.length > 0 ? fromTags : fromLegacy;
  // Normalize after Zod so whitespace-only tags cannot sneak through as a
  // non-empty array and become an accidental clear/no-op.
  const tags = normalizeTagList(combined);
  if (raw.op !== 'clear' && tags.length === 0) {
    throw new ValidationError('tags required for add/remove/set');
  }
  return {
    ids: raw.ids,
    op: raw.op,
    tags,
  };
}

// rx-polish-favorites · rxf-04 — MedicineRowValue-shaped favorite template
const DOCTOR_DRUG_FAVORITE_NAME_MAX = 60;

export const medicineRowValueSchema = z.object({
  medicineName: z.string().min(1).max(PRESCRIPTION_MEDICINE_NAME_MAX).trim(),
  dosage: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim(),
  route: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim(),
  frequency: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim(),
  duration: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim(),
  instructions: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim(),
  drugMasterId: z.string().uuid().nullable(),
  frequencyCode: rxFrequencyCodeRequiredSchema,
  durationValue: z.number().int().positive().nullable(),
  durationUnit: z.enum(DURATION_UNIT_VALUES).nullable(),
  routeCode: z.enum(ROUTE_CODE_VALUES).nullable(),
  // Migration 133 — dose details. Optional so favorites saved before the
  // medicine card redesign keep validating.
  doseQty: z.number().positive().max(999).optional().nullable(),
  doseUnit: z.enum(DOSE_UNIT_VALUES).optional().nullable(),
  form: z.string().max(PRESCRIPTION_MEDICINE_FIELD_MAX).trim().optional().nullable(),
  foodTiming: z.enum(FOOD_TIMING_VALUES).optional().nullable(),
});

export const createDoctorDrugFavoriteBodySchema = z.object({
  name: z.string().min(1, 'Favorite name is required').max(DOCTOR_DRUG_FAVORITE_NAME_MAX).trim(),
  template: medicineRowValueSchema,
});

export type CreateDoctorDrugFavoriteBody = z.infer<typeof createDoctorDrugFavoriteBodySchema>;

export function validateCreateDoctorDrugFavoriteBody(body: unknown): CreateDoctorDrugFavoriteBody {
  const result = createDoctorDrugFavoriteBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const updateDoctorDrugFavoriteBodySchema = z
  .object({
    name: z.string().min(1).max(DOCTOR_DRUG_FAVORITE_NAME_MAX).trim().optional(),
    template: medicineRowValueSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one field required');

export type UpdateDoctorDrugFavoriteBody = z.infer<typeof updateDoctorDrugFavoriteBodySchema>;

export function validateUpdateDoctorDrugFavoriteBody(body: unknown): UpdateDoctorDrugFavoriteBody {
  const result = updateDoctorDrugFavoriteBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const doctorDrugFavoriteParamsSchema = z.object({
  id: z.string().uuid('Invalid favorite ID'),
});

export type DoctorDrugFavoriteParams = z.infer<typeof doctorDrugFavoriteParamsSchema>;

export function validateDoctorDrugFavoriteParams(params: unknown): DoctorDrugFavoriteParams {
  const result = doctorDrugFavoriteParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid favorite ID');
  }
  return result.data;
}

// =============================================================================
// Doctor note favorites (subjective-tab · subj-06)
// =============================================================================

const NOTE_FAVORITE_VALUE_MAX = 500;

export const noteFavoriteFieldKeySchema = z.enum([
  'complaint_name',
  'family_history',
  'social_history',
  'past_surgical_history',
  'complaint_associated',
]);

export const createDoctorNoteFavoriteBodySchema = z.object({
  fieldKey: noteFavoriteFieldKeySchema,
  value: z.string().min(1).max(NOTE_FAVORITE_VALUE_MAX).trim(),
});

export type CreateDoctorNoteFavoriteBody = z.infer<typeof createDoctorNoteFavoriteBodySchema>;

export function validateCreateDoctorNoteFavoriteBody(body: unknown): CreateDoctorNoteFavoriteBody {
  const result = createDoctorNoteFavoriteBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const recordDoctorNoteFavoriteUseBodySchema = createDoctorNoteFavoriteBodySchema;

export type RecordDoctorNoteFavoriteUseBody = z.infer<typeof recordDoctorNoteFavoriteUseBodySchema>;

export function validateRecordDoctorNoteFavoriteUseBody(
  body: unknown
): RecordDoctorNoteFavoriteUseBody {
  const result = recordDoctorNoteFavoriteUseBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const doctorNoteFavoriteParamsSchema = z.object({
  id: z.string().uuid('Invalid favorite ID'),
});

export type DoctorNoteFavoriteParams = z.infer<typeof doctorNoteFavoriteParamsSchema>;

export function validateDoctorNoteFavoriteParams(params: unknown): DoctorNoteFavoriteParams {
  const result = doctorNoteFavoriteParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid favorite ID');
  }
  return result.data;
}

export const listDoctorNoteFavoritesQuerySchema = z.object({
  fieldKey: noteFavoriteFieldKeySchema.optional(),
});

export type ListDoctorNoteFavoritesQuery = z.infer<typeof listDoctorNoteFavoritesQuerySchema>;

export function validateListDoctorNoteFavoritesQuery(query: unknown): ListDoctorNoteFavoritesQuery {
  const raw = query as Record<string, unknown>;
  const result = listDoctorNoteFavoritesQuerySchema.safeParse({
    fieldKey: typeof raw.fieldKey === 'string' ? raw.fieldKey : undefined,
  });
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

// =============================================================================
// Web Push subscriptions (task-text-D6b)
// =============================================================================

export const pushSubscribeBodySchema = z.object({
  endpoint: z.string().url('endpoint must be a valid URL').min(1),
  p256dhKey: z.string().min(1, 'p256dhKey is required'),
  authKey: z.string().min(1, 'authKey is required'),
  userAgent: z.string().max(512).optional(),
});

export type PushSubscribeBody = z.infer<typeof pushSubscribeBodySchema>;

export function validatePushSubscribeBody(body: unknown): PushSubscribeBody {
  const result = pushSubscribeBodySchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid request body');
  }
  return result.data;
}

export const pushSubscriptionParamsSchema = z.object({
  id: z.string().uuid('Invalid subscription ID'),
});

export type PushSubscriptionParams = z.infer<typeof pushSubscriptionParamsSchema>;

export function validatePushSubscriptionParams(params: unknown): PushSubscriptionParams {
  const result = pushSubscriptionParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid subscription ID');
  }
  return result.data;
}

// =============================================================================
// AI free-text complaint parse (subjective-tab · subj-14)
// POST /api/v1/complaints/parse — gated, server-side, suggestion-only.
// =============================================================================

const COMPLAINT_PARSE_TEXT_MAX = 2000;
const COMPLAINT_PARSE_FIELDSPEC_MAX = 40;
const COMPLAINT_PARSE_CHIPS_MAX = 60;

const complaintParseFieldSpecSchema = z.object({
  key: z.string().min(1).max(40),
  label: z.string().min(1).max(120),
  type: z.enum(['text', 'severity', 'chips', 'duration', 'painscale', 'temperature']),
  chips: z.array(z.string().min(1).max(80)).max(COMPLAINT_PARSE_CHIPS_MAX).optional(),
});

export const parseComplaintRequestSchema = z.object({
  text: z.string().min(1, 'text is required').max(COMPLAINT_PARSE_TEXT_MAX).trim(),
  category: z.string().min(1).max(40).optional(),
  fieldSpec: z
    .array(complaintParseFieldSpecSchema)
    .min(1, 'fieldSpec must list at least one field')
    .max(COMPLAINT_PARSE_FIELDSPEC_MAX),
  tier: z.enum(['default', 'escalation']).optional(),
  patientId: z.string().uuid().optional(),
});

export type ParseComplaintRequestBody = z.infer<typeof parseComplaintRequestSchema>;

export function validateParseComplaintRequest(body: unknown): ParseComplaintRequestBody {
  const result = parseComplaintRequestSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first ? first.path.join('.') : 'body';
    const why = first?.message ?? 'invalid request';
    throw new ValidationError(`Invalid complaint-parse request at ${where}: ${why}`);
  }
  return result.data;
}

// ---------------------------------------------------------------------------
// Chart medicine free-text parse (medical-history med redesign) — gated AI.
// The body is intentionally tiny: only the doctor's typed line + tier. The
// output vocabulary is fixed server-side (see medicine-parse-service), so unlike
// the complaint parse there is no client-supplied field spec to validate.
// ---------------------------------------------------------------------------

const MEDICINE_PARSE_TEXT_MAX = 2000;

export const parseMedicineRequestSchema = z.object({
  text: z.string().min(1, 'text is required').max(MEDICINE_PARSE_TEXT_MAX).trim(),
  tier: z.enum(['default', 'escalation']).optional(),
  patientId: z.string().uuid().optional(),
});

export type ParseMedicineRequestBody = z.infer<typeof parseMedicineRequestSchema>;

export function validateParseMedicineRequest(body: unknown): ParseMedicineRequestBody {
  const result = parseMedicineRequestSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first ? first.path.join('.') : 'body';
    const why = first?.message ?? 'invalid request';
    throw new ValidationError(`Invalid medicine-parse request at ${where}: ${why}`);
  }
  return result.data;
}

// ---------------------------------------------------------------------------
// AI ICD-11 diagnosis resolver (assessment-tab · asmt-07) — gated AI.
// Tiny body: only the doctor's free-text diagnosis line + tier. The output
// vocabulary is fixed server-side (every suggestion is re-resolved against
// `diagnosis_catalog`), so there is no client-supplied field spec to validate.
// ---------------------------------------------------------------------------

const DIAGNOSIS_RESOLVE_TEXT_MAX = 200;

export const resolveDiagnosisRequestSchema = z.object({
  text: z.string().min(1, 'text is required').max(DIAGNOSIS_RESOLVE_TEXT_MAX).trim(),
  tier: z.enum(['default', 'escalation']).optional(),
  patientId: z.string().uuid().optional(),
});

export type ResolveDiagnosisRequestBody = z.infer<typeof resolveDiagnosisRequestSchema>;

export function validateResolveDiagnosisRequest(body: unknown): ResolveDiagnosisRequestBody {
  const result = resolveDiagnosisRequestSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first ? first.path.join('.') : 'body';
    const why = first?.message ?? 'invalid request';
    throw new ValidationError(`Invalid diagnosis-resolve request at ${where}: ${why}`);
  }
  return result.data;
}

// ---------------------------------------------------------------------------
// AI investigation order resolver (plan-investigations-library · inv-lib-04) —
// gated AI. Tiny body: only the doctor's free-text order line + tier. The
// output is a normalized term list; the FRONTEND static catalog re-resolves
// every term, so there is no client-supplied field spec to validate.
// ---------------------------------------------------------------------------

const INVESTIGATION_RESOLVE_TEXT_MAX = 200;

export const resolveInvestigationRequestSchema = z.object({
  text: z.string().min(1, 'text is required').max(INVESTIGATION_RESOLVE_TEXT_MAX).trim(),
  tier: z.enum(['default', 'escalation']).optional(),
  patientId: z.string().uuid().optional(),
});

export type ResolveInvestigationRequestBody = z.infer<typeof resolveInvestigationRequestSchema>;

export function validateResolveInvestigationRequest(
  body: unknown
): ResolveInvestigationRequestBody {
  const result = resolveInvestigationRequestSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first ? first.path.join('.') : 'body';
    const why = first?.message ?? 'invalid request';
    throw new ValidationError(`Invalid investigation-resolve request at ${where}: ${why}`);
  }
  return result.data;
}

// ============================================================================
// Interactions Inbox (ibi-03+)
// ============================================================================

export const interactionIdParamsSchema = z.object({
  id: z.string().uuid('Invalid interaction ID'),
});

export type InteractionIdParams = z.infer<typeof interactionIdParamsSchema>;

export function validateInteractionIdParams(params: unknown): InteractionIdParams {
  const result = interactionIdParamsSchema.safeParse(params);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid interaction ID');
  }
  return result.data;
}

const interactionFusedStatusSchema = z.enum([
  'new_lead',
  'in_conversation',
  'needs_review',
  'booking_pending',
  'booked',
  'paid',
  'cancelled',
  'no_show',
]);

/** ISO datetime or date-only YYYY-MM-DD (normalized to UTC day bounds in service via FE ISO). */
const interactionDateBoundSchema = z
  .string()
  .min(10)
  .max(40)
  .refine(
    (v) => !Number.isNaN(Date.parse(v)),
    'dateFrom/dateTo must be a valid ISO date or datetime'
  );

/** Inbox list: max window / lookback (1 year). */
export const INTERACTIONS_MAX_RANGE_MS = 365 * 24 * 60 * 60 * 1000;
const INTERACTIONS_DEFAULT_RANGE_MS = 30 * 24 * 60 * 60 * 1000;

export const listInteractionsQuerySchema = z.object({
  scope: z.enum(['signal', 'all']).optional().default('signal'),
  channel: z.enum(['instagram', 'facebook', 'whatsapp']).optional(),
  /** Single status, or comma-separated multi (ibi-12). */
  status: z.string().min(1).max(200).optional(),
  dateFrom: interactionDateBoundSchema.optional(),
  dateTo: interactionDateBoundSchema.optional(),
  cursor: z.string().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  /** Query string boolean — skip full-window stage scan on polls. */
  includeCounts: z.enum(['true', 'false']).optional(),
});

export type ListInteractionsQueryInput = {
  scope: 'signal' | 'all';
  channel?: 'instagram' | 'facebook' | 'whatsapp';
  status?: z.infer<typeof interactionFusedStatusSchema>;
  statuses?: Array<z.infer<typeof interactionFusedStatusSchema>>;
  dateFrom: string;
  dateTo: string;
  cursor?: string;
  limit?: number;
  includeCounts?: boolean;
};

export function validateListInteractionsQuery(
  query: Record<string, string | string[] | undefined>
): ListInteractionsQueryInput {
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(query)) {
    normalized[k] = typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  }
  const result = listInteractionsQuerySchema.safeParse(normalized);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }

  const raw = result.data;
  let status: ListInteractionsQueryInput['status'];
  let statuses: ListInteractionsQueryInput['statuses'];

  if (raw.status) {
    const parts = raw.status
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsed: Array<z.infer<typeof interactionFusedStatusSchema>> = [];
    for (const p of parts) {
      const one = interactionFusedStatusSchema.safeParse(p);
      if (!one.success) {
        throw new ValidationError(`Invalid status: ${p}`);
      }
      parsed.push(one.data);
    }
    if (parsed.length === 1) {
      status = parsed[0];
    } else if (parsed.length > 1) {
      statuses = parsed;
    }
  }

  const now = Date.now();
  let dateFrom = raw.dateFrom;
  let dateTo = raw.dateTo;

  if (!dateFrom && !dateTo) {
    dateTo = new Date(now).toISOString();
    dateFrom = new Date(now - INTERACTIONS_DEFAULT_RANGE_MS).toISOString();
  } else if (dateFrom && !dateTo) {
    dateTo = new Date(now).toISOString();
  } else if (!dateFrom && dateTo) {
    throw new ValidationError('dateFrom is required when dateTo is set');
  }

  const fromMs = Date.parse(dateFrom!);
  const toMs = Date.parse(dateTo!);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) {
    throw new ValidationError('dateFrom/dateTo must be a valid ISO date or datetime');
  }
  if (toMs < fromMs) {
    throw new ValidationError('dateTo must be on or after dateFrom');
  }
  if (toMs - fromMs > INTERACTIONS_MAX_RANGE_MS) {
    throw new ValidationError('Date range cannot exceed 365 days');
  }
  // Lookback ceiling: Inbox is not an archive (1-day slack for clock/TZ).
  if (fromMs < now - INTERACTIONS_MAX_RANGE_MS - 24 * 60 * 60 * 1000) {
    throw new ValidationError('dateFrom cannot be more than 1 year ago');
  }

  return {
    scope: raw.scope,
    channel: raw.channel,
    status,
    statuses,
    dateFrom: dateFrom!,
    dateTo: dateTo!,
    cursor: raw.cursor,
    limit: raw.limit,
    includeCounts:
      raw.includeCounts === 'true' ? true : raw.includeCounts === 'false' ? false : undefined,
  };
}

export const listInteractionMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  /** ISO datetime — load messages strictly older than this (scroll-up). */
  before: interactionDateBoundSchema.optional(),
});

export type ListInteractionMessagesQueryInput = z.infer<typeof listInteractionMessagesQuerySchema>;

export function validateListInteractionMessagesQuery(
  query: Record<string, string | string[] | undefined>
): ListInteractionMessagesQueryInput {
  const normalized: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(query)) {
    normalized[k] = typeof v === 'string' ? v : Array.isArray(v) ? String(v[0]) : undefined;
  }
  const result = listInteractionMessagesQuerySchema.safeParse(normalized);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ValidationError(first?.message ?? 'Invalid query');
  }
  return result.data;
}

export const extractVisitNarrativeRequestSchema = z.object({
  consultationSessionId: z.string().uuid('consultationSessionId must be a valid UUID'),
});

export type ExtractVisitNarrativeRequestBody = z.infer<typeof extractVisitNarrativeRequestSchema>;

export function validateExtractVisitNarrativeRequest(
  body: unknown
): ExtractVisitNarrativeRequestBody {
  const result = extractVisitNarrativeRequestSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first ? first.path.join('.') : 'body';
    const why = first?.message ?? 'invalid request';
    throw new ValidationError(`Invalid visit-narrative extract request at ${where}: ${why}`);
  }
  return result.data;
}

export const recordVisitNarrativeProvenanceRequestSchema = z
  .object({
    consultationSessionId: z.string().uuid('consultationSessionId must be a valid UUID'),
    transcriptId: z.string().uuid('transcriptId must be a valid UUID'),
    spanStart: z.number().int().min(0),
    spanEnd: z.number().int().positive(),
    targetKind: z.enum(['subjective', 'vitals', 'assessment', 'investigations', 'plan', 'prose']),
    createdRowId: z.string().uuid().optional(),
  })
  .refine((value) => value.spanEnd > value.spanStart, {
    message: 'spanEnd must be greater than spanStart',
    path: ['spanEnd'],
  });

export type RecordVisitNarrativeProvenanceRequestBody = z.infer<
  typeof recordVisitNarrativeProvenanceRequestSchema
>;

export function validateRecordVisitNarrativeProvenanceRequest(
  body: unknown
): RecordVisitNarrativeProvenanceRequestBody {
  const result = recordVisitNarrativeProvenanceRequestSchema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first ? first.path.join('.') : 'body';
    const why = first?.message ?? 'invalid request';
    throw new ValidationError(`Invalid visit-narrative provenance request at ${where}: ${why}`);
  }
  return result.data;
}
