/**
 * Booking Controller (e-task-3)
 *
 * Handles slot picker API: day-slots, select-slot, slot-page-info.
 * Token-based auth (no user session).
 */

import { Request, Response } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { successResponse } from '../utils/response';
import { verifyBookingToken, verifyBookingTokenAllowExpired } from '../utils/booking-token';
import {
  validateDaySlotsQuery,
  validatePublicClinicCheckoutBody,
  validatePublicClinicDaySlotsQuery,
  validatePublicClinicPageQuery,
  validatePublicChatVisitsQuery,
  validateSelectSlotAndPayBody,
  validateSelectSlotBody,
  validateSlotPageInfoQuery,
} from '../utils/validation';
import { getDaySlotsWithStatus } from '../services/availability-service';
import { previewQueueDay } from '../services/opd/opd-queue-service';
import {
  processRescheduleSlotSelection,
  processSlotSelection,
  processSlotSelectionAndPay,
  getRedirectUrlForDoctor,
  getBookingPageCatalogPayload,
} from '../services/slot-selection-service';
import { getSupabaseAdminClient } from '../config/database';
import { getDoctorSettings } from '../services/doctor-settings-service';
import { getRecordingMode } from '../services/recording-mode';
import { resolveSessionDayMode } from '../services/opd/opd-mode-service';
import { getConversationState } from '../services/conversation-service';
import { ConflictError } from '../utils/errors';
import { errorResponse } from '../utils/response';
import {
  deriveSlotPageBookingHints,
  narrowSlotPageBookingHintsToCatalog,
} from '../utils/slot-page-booking-hints';
import { evaluatePublicBookingPaymentGate } from '../utils/public-booking-payment-gate';
import { isDoctorVerified } from '../services/doctor-verification-service';
import {
  getPublicClinicDaySlots,
  getPublicClinicPageInfo,
  listUpcomingChatVisits,
} from '../services/public-clinic-booking-service';
import { processPublicClinicCheckout } from '../services/public-clinic-checkout-service';

/**
 * GET /api/v1/bookings/day-slots?token=X&date=YYYY-MM-DD
 *
 * Returns all slots for the day with status (available | booked).
 */
export const getDaySlotsHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const query = req.query as Record<string, string | string[] | undefined>;
  const normalized: Record<string, string | undefined> = {
    token: typeof query.token === 'string' ? query.token : Array.isArray(query.token) ? query.token[0] : undefined,
    date: typeof query.date === 'string' ? query.date : Array.isArray(query.date) ? query.date[0] : undefined,
  };

  const { token, date, visit } = validateDaySlotsQuery({
    ...normalized,
    visit: typeof query.visit === 'string' ? query.visit : undefined,
  });
  const { doctorId } = verifyBookingToken(token);

  const doctorSettings = await getDoctorSettings(doctorId);
  const timezone = doctorSettings?.timezone ?? 'Asia/Kolkata';
  const slotInterval = doctorSettings?.slot_interval_minutes;
  const minAdvanceHours = doctorSettings?.min_advance_hours ?? 0;

  const { slots, timezone: tz } = await getDaySlotsWithStatus(
    doctorId,
    date,
    correlationId,
    { timezone, slotIntervalMinutes: slotInterval, minAdvanceHours, visitType: visit }
  );

  const admin = getSupabaseAdminClient();
  const resolved =
    admin != null
      ? await resolveSessionDayMode(admin, doctorId, date)
      : { mode: doctorSettings?.opd_mode ?? ('slot' as const) };
  const opdMode = resolved.mode;
  const queue =
    opdMode === 'queue'
      ? await previewQueueDay({
          doctorId,
          date,
          timezone: tz,
          correlationId,
        })
      : null;

  res.status(200).json(
    successResponse({ slots, timezone: tz, opdMode, ...(queue ? { queue } : {}) }, req)
  );
});

/**
 * POST /api/v1/bookings/select-slot
 *
 * Body: { token, slotStart }
 * Saves selection, sends proactive message, returns redirectUrl.
 */
export const selectSlotHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const body = validateSelectSlotBody(req.body);

  const result = await processSlotSelection(body.token, body.slotStart, correlationId);

  res.status(200).json(
    successResponse({ redirectUrl: result.redirectUrl }, req)
  );
});

/**
 * GET /api/v1/bookings/slot-page-info?token=X
 *
 * Returns doctorId and practiceName for the slot picker page header.
 */
export const getSlotPageInfoHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const query = req.query as Record<string, string | string[] | undefined>;
  const normalized: Record<string, string | undefined> = {
    token: typeof query.token === 'string' ? query.token : Array.isArray(query.token) ? query.token[0] : undefined,
  };

  const { token } = validateSlotPageInfoQuery(normalized);
  const { conversationId, doctorId, appointmentId } = verifyBookingToken(token);

  const doctorSettings = await getDoctorSettings(doctorId);
  const convState = await getConversationState(conversationId, correlationId);
  const practiceName = doctorSettings?.practice_name?.trim() || 'Halo Aid';
  const mode = appointmentId ? ('reschedule' as const) : ('book' as const);
  const timezone = doctorSettings?.timezone ?? 'Asia/Kolkata';
  const todayYmd = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const admin = getSupabaseAdminClient();
  const resolved =
    admin != null
      ? await resolveSessionDayMode(admin, doctorId, todayYmd)
      : { mode: doctorSettings?.opd_mode ?? ('slot' as const) };
  const opdMode = resolved.mode;
  const serviceCatalog =
    convState.booking?.consultationType === 'in_clinic'
      ? null
      : getBookingPageCatalogPayload(doctorSettings, mode);

  const bookingHintsRaw = deriveSlotPageBookingHints(convState);
  const allowedKeys =
    serviceCatalog && serviceCatalog.services.length > 0
      ? new Set(serviceCatalog.services.map((s) => String(s.service_key).trim().toLowerCase()))
      : null;
  const bookingHints =
    allowedKeys && allowedKeys.size > 0
      ? narrowSlotPageBookingHintsToCatalog(bookingHintsRaw, allowedKeys)
      : {};

  const doctorVerified =
    mode === 'book' ? await isDoctorVerified(doctorId, correlationId) : true;
  const bookingGate =
    mode === 'book'
      ? evaluatePublicBookingPaymentGate(convState, doctorSettings, {
          doctorVerified,
        })
      : ({ allowed: true as const });
  const bookingAllowed = bookingGate.allowed;
  const bookingBlockedReason = bookingGate.allowed ? undefined : bookingGate.reason;

  res.status(200).json(
    successResponse(
      {
        doctorId,
        practiceName,
        conversationId,
        mode,
        appointmentId: appointmentId ?? undefined,
        opdMode,
        bookingAllowed,
        ...(bookingBlockedReason ? { bookingBlockedReason } : {}),
        ...(serviceCatalog ? { serviceCatalog } : {}),
        ...(Object.keys(bookingHints).length > 0 ? bookingHints : {}),
        // browser-recording bvr-04: the booking page shows the recording
        // line only when consults are recorded.
        recordingMode: getRecordingMode(),
      },
      req
    )
  );
});

/**
 * POST /api/v1/bookings/select-slot-and-pay
 *
 * Body: { token, slotStart } plus optional owned-page intake (mca-13).
 * Creates appointment + payment link in one call. Returns paymentUrl (or null when fee=0) and redirectUrl.
 */
export const selectSlotAndPayHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const body = validateSelectSlotAndPayBody(req.body);
  const { appointmentId } = verifyBookingToken(body.token);

  try {
    if (appointmentId) {
      const result = await processRescheduleSlotSelection(body.token, body.slotStart, correlationId);
      res.status(200).json(
        successResponse(
          {
            paymentUrl: null,
            redirectUrl: result.redirectUrl,
            appointmentId: result.appointmentId,
            mode: 'reschedule',
          },
          req
        )
      );
    } else {
      const result = await processSlotSelectionAndPay(
        body.token,
        body.slotStart,
        correlationId,
        {
          catalogServiceKey: body.catalogServiceKey,
          catalogServiceId: body.catalogServiceId,
          consultationModality: body.consultationModality,
          patientName: body.patientName,
          patientPhone: body.patientPhone,
          reasonForVisit: body.reasonForVisit,
          consentGranted: body.consentGranted,
          isReschedule: false,
        }
      );
      res.status(200).json(
        successResponse(
          {
            paymentUrl: result.paymentUrl,
            redirectUrl: result.redirectUrl,
            appointmentId: result.appointmentId,
            mode: 'book',
            opdMode: result.opdMode,
            ...(result.tokenNumber != null ? { tokenNumber: result.tokenNumber } : {}),
          },
          req
        )
      );
    }
  } catch (err) {
    if (err instanceof ConflictError) {
      const message =
        err.message && err.message.trim().length > 0
          ? err.message
          : 'This slot was just taken. Please pick another.';
      const isSessionCap =
        message.toLowerCase().includes('maximum appointments') ||
        message.toLowerCase().includes('reached the maximum');
      res.status(409).json(
        errorResponse(
          {
            code: isSessionCap ? 'OPD_SESSION_FULL' : 'CONFLICT',
            message,
            statusCode: 409,
          },
          req
        )
      );
      return;
    }
    throw err;
  }
});

/**
 * GET /api/v1/bookings/redirect-url?token=X
 *
 * Returns Instagram DM redirect URL for success page. Allows expired token (user may have paid after token expiry).
 */
export const getRedirectUrlHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as Record<string, string | string[] | undefined>;
  const normalized: Record<string, string | undefined> = {
    token: typeof query.token === 'string' ? query.token : Array.isArray(query.token) ? query.token[0] : undefined,
  };

  const { token } = validateSlotPageInfoQuery(normalized);
  const { doctorId } = verifyBookingTokenAllowExpired(token);

  const redirectUrl = await getRedirectUrlForDoctor(doctorId);
  res.status(200).json(successResponse({ redirectUrl }, req));
});

function firstQueryString(
  query: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const value = query[key];
  return typeof value === 'string' ? value : Array.isArray(value) ? value[0] : undefined;
}

/**
 * GET /api/v1/bookings/public/page-info?slug=
 * Practice header for /d/:slug. No conversation and no patient fields.
 */
export const getPublicClinicPageInfoHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const query = req.query as Record<string, string | string[] | undefined>;
  const { slug } = validatePublicClinicPageQuery({
    slug: firstQueryString(query, 'slug'),
  });
  const data = await getPublicClinicPageInfo(slug, correlationId);
  // browser-recording bvr-04: see getSlotPageInfoHandler.
  res.status(200).json(successResponse({ ...data, recordingMode: getRecordingMode() }, req));
});

/**
 * GET /api/v1/bookings/public/day-slots?slug=&date=
 * Day slots for the practice the slug resolves. Same payload as the token day-slot read.
 */
export const getPublicClinicDaySlotsHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const query = req.query as Record<string, string | string[] | undefined>;
  const { slug, date, visit } = validatePublicClinicDaySlotsQuery({
    slug: firstQueryString(query, 'slug'),
    date: firstQueryString(query, 'date'),
    visit: firstQueryString(query, 'visit'),
  });
  const data = await getPublicClinicDaySlots(slug, date, correlationId, visit);
  res.status(200).json(successResponse(data, req));
});

/**
 * GET /api/v1/bookings/public/chat-visits?slug=&c=
 * Upcoming visits booked from this chat. Date and token only.
 */
export const getPublicChatVisitsHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const query = req.query as Record<string, string | string[] | undefined>;
  const { slug, c } = validatePublicChatVisitsQuery({
    slug: firstQueryString(query, 'slug'),
    c: firstQueryString(query, 'c'),
  });
  const data = await listUpcomingChatVisits(slug, c, correlationId);
  res.status(200).json(successResponse(data, req));
});

/**
 * POST /api/v1/bookings/public/checkout
 * Creates a patient and appointment for the slug. No conversation token.
 */
export const postPublicClinicCheckoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const body = validatePublicClinicCheckoutBody(req.body);
  try {
    const result = await processPublicClinicCheckout(body, correlationId);
    res.status(200).json(
      successResponse(
        {
          paymentUrl: result.paymentUrl,
          redirectUrl: result.redirectUrl,
          appointmentId: result.appointmentId,
          mode: 'book',
          opdMode: result.opdMode,
          ...(result.tokenNumber != null ? { tokenNumber: result.tokenNumber } : {}),
          ...(result.prepPath ? { prepPath: result.prepPath } : {}),
        },
        req
      )
    );
  } catch (err) {
    if (err instanceof ConflictError) {
      const message =
        err.message && err.message.trim().length > 0
          ? err.message
          : 'This slot was just taken. Please pick another.';
      const isSessionCap =
        message.toLowerCase().includes('maximum appointments') ||
        message.toLowerCase().includes('reached the maximum');
      res.status(409).json(
        errorResponse(
          {
            code: isSessionCap ? 'OPD_SESSION_FULL' : 'CONFLICT',
            message,
            statusCode: 409,
          },
          req
        )
      );
      return;
    }
    throw err;
  }
});
