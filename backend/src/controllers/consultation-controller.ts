/**
 * Consultation Controller (e-task-3)
 *
 * Handles HTTP requests for video consultation endpoints.
 * POST /api/v1/consultation/start - Start consultation (auth required)
 * GET /api/v1/consultation/token - Get Video access token (doctor: auth; patient: token param)
 *
 * No PHI in logs or response.
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/async-handler';
import { isRecordingPauseReasonCode } from '../types/consultation-recording-audit';
import { successResponse, errorResponse } from '../utils/response';
import {
  startConsultation,
  startVoiceConsultation,
  getConsultationToken,
  getConsultationTokenForPatient,
} from '../services/appointment-service';
import {
  createSession as facadeCreateSession,
  getJoinToken as facadeGetJoinToken,
  findSessionById,
  markParticipantJoined,
  updateSessionStatus,
} from '../services/consultation-session-service';
import {
  pauseRecording,
  resumeRecording,
  extendRecordingPause,
  getCurrentRecordingState,
  resolveRecordingCaller,
  isSessionParticipant,
} from '../services/recording-pause-service';
import { listRecordingGaps } from '../services/recording-gap-service';
import {
  requestVideoEscalation,
  patientResponseToEscalation,
  patientRevokeVideoMidCall,
  offerVideoRecording,
  pauseVideoGrant,
  resumeVideoGrant,
  getVideoEscalationStateForSession,
  extendVideoGrant,
  isSessionParticipantForRequest,
  AlreadyRecordingVideoError,
  CooldownInProgressError,
  MaxAttemptsReachedError,
  PendingRequestExistsError,
  SessionNotActiveError,
} from '../services/recording-escalation-service';
import {
  mintReplayUrl,
  getReplayAvailability,
  MintReplayError,
  VideoOtpRequiredError,
  type MintReplayErrorCode,
  type ReplayArtifactKind,
  type ReplayCallerRole,
} from '../services/recording-access-service';
import {
  isVideoOtpRequired,
  sendVideoReplayOtp,
  verifyVideoReplayOtp,
  VideoOtpRateLimitError,
  VideoOtpSmsUnavailableError,
} from '../services/video-replay-otp-service';
import {
  renderConsultTranscriptPdf,
  TranscriptExportError,
  type TranscriptExportErrorCode,
} from '../services/transcript-pdf-service';
import {
  mintScopedConsultationJwt,
  verifyScopedConsultationJwt,
  buildPatientSub,
} from '../services/supabase-jwt-mint';
import { supabase } from '../config/database';
import { sendConsultationReadyToPatient } from '../services/notification-service';
import { verifyConsultationToken } from '../utils/consultation-token';
import {
  validateStartConsultationBody,
  validateGetConsultationTokenQuery,
} from '../utils/validation';
import { assertDoctorRecordingAttestation } from '../services/doctor-recording-attestation-service';
import {
  ForbiddenError,
  InternalError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../utils/errors';
import { getSupabaseAdminClient } from '../config/database';
import { env } from '../config/env';
import { logger } from '../config/logger';
import {
  mintAttachmentSignedUrls,
  textSessionSupabaseAdapter,
} from '../services/text-session-supabase';
import { submitSnapshot } from '../services/snapshot-storage-service';
import { postQuickActionBanner } from '../services/consultation-quick-actions-service';
import { postAutoFallbackBanner } from '../services/consultation-auto-fallback-service';
import { postMuteChanged } from '../services/consultation-mute-service';
import { postHoldChanged } from '../services/consultation-hold-service';
import { ingestVideoQualitySamples } from '../services/video-call-quality-service';
import { ingestVoiceQualitySamples } from '../services/voice-call-quality-service';
import { getPostCallSummary } from '../services/post-call-summary-service';
import {
  attachSnapshotToSection,
  discardSnapshot,
  isClinicalSection,
  listSnapshots,
} from '../services/snapshot-review-service';
import {
  createInvite as createExtraParticipantInvite,
  exchangeInviteToken as exchangeExtraParticipantInvite,
  listInvitesForSession as listExtraParticipantInvites,
  recordParticipantLeft as recordExtraParticipantLeft,
  revokeInvite as revokeExtraParticipantInvite,
} from '../services/consultation-extra-participant-service';

// ============================================================================
// Companion-capable modalities allow-list (Plan 06 Decision 9 / voice-0A)
//
// `exchangeTextConsultTokenHandler` is the patient-side mint path for the
// companion chat channel. The chat channel ships on every voice / video
// consult (alongside the call channel) AND on text-only consults, so the
// allow-list covers all three. Any future modality (e.g. an async
// chat-only-without-realtime mode) deliberately falls through to the
// 400-rejection branch — adding it here is an explicit, audited decision.
// ============================================================================
const COMPANION_CAPABLE_MODALITIES = ['text', 'voice', 'video'] as const;
type CompanionCapableModality = (typeof COMPANION_CAPABLE_MODALITIES)[number];

/**
 * Start consultation
 * POST /api/v1/consultation/start
 *
 * Body: { appointmentId }
 * Auth: Required (doctor).
 */
export const startConsultationHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const userId = req.user?.id;

  if (!userId) {
    throw new UnauthorizedError('Authentication required');
  }

  const { appointmentId } = validateStartConsultationBody(req.body);
  await assertDoctorRecordingAttestation(userId);
  const result = await startConsultation(appointmentId, correlationId, userId);

  res.status(200).json(successResponse(result, req));
});

/**
 * Get consultation token
 * GET /api/v1/consultation/token?appointmentId=xxx&token=xxx (patient)
 * GET /api/v1/consultation/token?appointmentId=xxx (doctor, auth required)
 *
 * Doctor path: auth required, returns doctor Video token.
 * Patient path: token query param required, returns patient Video token.
 */
export const getConsultationTokenHandler = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  const userId = req.user?.id;

  const query = validateGetConsultationTokenQuery(
    req.query as Record<string, string | string[] | undefined>
  );

  let result: Awaited<ReturnType<typeof getConsultationToken>>;
  if (userId && query.appointmentId) {
    result = await getConsultationToken(query.appointmentId, correlationId, { userId });
  } else if (query.token) {
    result = await getConsultationTokenForPatient(query.token, correlationId);
  } else {
    throw new UnauthorizedError('Authentication or consultation token required');
  }
  res.status(200).json(successResponse(result, req));
});

// ============================================================================
// Plan 04 · Task 18 — text-consult endpoints
// ============================================================================

/**
 * Start a text consultation (doctor-side entry point).
 * POST /api/v1/consultation/start-text
 *
 * Body: `{ appointmentId }`
 * Auth: doctor (Supabase auth).
 *
 * Creates a `consultation_sessions` row via the facade (idempotent on
 * `appointment_id`), fires the patient-side fan-out (DM + email + SMS),
 * and returns `{ sessionId }` so the doctor's `<TextConsultRoom>` can
 * subscribe to Realtime channel `consultation:{sessionId}`.
 *
 * Mirrors `startConsultationHandler` (video) but routes through the
 * modality-blind facade rather than `appointment-service.startConsultation`
 * (which is video-specific and out of scope for Task 18 to refactor —
 * see the task's "Out of scope" section).
 */
export const startTextConsultationHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required');
    }

    const { appointmentId } = validateStartConsultationBody(req.body);

    const admin = getSupabaseAdminClient();
    if (!admin) {
      throw new InternalError('Service role client not available');
    }

    const { data: appointment, error } = await admin
      .from('appointments')
      .select('id, doctor_id, patient_id, appointment_date')
      .eq('id', appointmentId)
      .maybeSingle();

    if (error || !appointment) {
      throw new NotFoundError('Appointment not found');
    }
    if (appointment.doctor_id !== userId) {
      throw new UnauthorizedError('You are not the doctor for this appointment');
    }

    const scheduledStartAt = new Date(appointment.appointment_date as string);
    const expectedEndAt = new Date(
      scheduledStartAt.getTime() + env.SLOT_INTERVAL_MINUTES * 60 * 1000,
    );

    const session = await facadeCreateSession(
      {
        appointmentId: appointment.id as string,
        doctorId:      appointment.doctor_id as string,
        patientId:     (appointment.patient_id as string | null) ?? null,
        modality:      'text',
        scheduledStartAt,
        expectedEndAt,
      },
      correlationId,
    );

    // Text consults have no Twilio room, so there's no
    // `mirrorJoinEventToSession` webhook callback that flips the session
    // status from `scheduled → live` on doctor-join (see
    // `consultation-verification-service.ts`). Doctor hitting "Start text"
    // is the explicit "we are live now" signal — without this bump the
    // patient page (`/c/text/[sessionId]`) stays on its holding screen
    // forever because it polls for `sessionStatus === 'live'` before
    // mounting `<TextConsultRoom>`.
    //
    // `updateSessionStatus` is called ONLY when the row is still
    // `scheduled` so idempotent rejoin requests (Plan 01's facade
    // short-circuits on existing session rows) can't resurrect an
    // ended / cancelled session. `markParticipantJoined` is already
    // `IS NULL`-guarded at the SQL layer (first write wins).
    let liveStatus: typeof session.status = session.status;
    if (session.status === 'scheduled') {
      const startedAt = new Date();
      try {
        await updateSessionStatus(session.id, 'live', { actualStartedAt: startedAt });
        await markParticipantJoined(session.id, 'doctor', startedAt);
        liveStatus = 'live';
      } catch (err) {
        logger.warn(
          {
            correlationId,
            sessionId: session.id,
            error: err instanceof Error ? err.message : String(err),
          },
          'start-text: live-transition write failed (doctor still receives sessionId; patient may see holding screen briefly)',
        );
      }
    } else if (session.status === 'live') {
      // Idempotent rejoin on an already-live row. Still stamp
      // `doctor_joined_at` in case the previous start-text call crashed
      // mid-flight before that column was written. `markParticipantJoined`
      // is first-write-wins so this is a no-op on the happy rejoin.
      try {
        await markParticipantJoined(session.id, 'doctor', new Date());
      } catch (err) {
        logger.warn(
          {
            correlationId,
            sessionId: session.id,
            error: err instanceof Error ? err.message : String(err),
          },
          'start-text: doctor_joined_at stamp on rejoin failed (non-fatal)',
        );
      }
    }

    // Fire patient fan-out (best-effort — doctor still gets sessionId
    // even if fan-out fails).
    try {
      await sendConsultationReadyToPatient({
        sessionId:     session.id,
        correlationId,
      });
    } catch (err) {
      logger.warn(
        {
          correlationId,
          sessionId: session.id,
          error: err instanceof Error ? err.message : String(err),
        },
        'start-text: patient fan-out failed (doctor still receives sessionId)',
      );
    }

    res.status(200).json(
      successResponse(
        {
          sessionId: session.id,
          modality:  session.modality,
          status:    liveStatus,
        },
        req,
      ),
    );
  },
);

/**
 * Exchange the HMAC consultation-token (from the patient join URL) for a
 * scoped Supabase JWT plus the session metadata the frontend needs to
 * render the right state (holding screen vs live chat vs ended notice).
 * POST /api/v1/consultation/:sessionId/text-token
 *
 * Body: `{ token }` — the HMAC consultation-token minted by
 * `text-session-supabase.buildPatientJoinUrl`.
 * Auth: none (the consultation-token is itself the proof of authority).
 *
 * Response shape (Plan 04 · Task 19 extension):
 *   {
 *     token:            string|null,  // Supabase JWT scoped to this
 *                                     // session — null on ended/cancelled
 *     expiresAt:        ISO|null,     // when the JWT dies — null when
 *                                     // token is null
 *     currentUserId:    UUID,         // sender_id to use on inserts
 *                                     // (and for self-vs-counterparty
 *                                     // bubble alignment); see
 *                                     // derivation note below
 *     sessionStatus:    SessionStatus,
 *     scheduledStartAt: ISO,
 *     expectedEndAt:    ISO,
 *     practiceName?:    string,       // for the chat header — falls
 *                                     // back to "Your doctor" client-side
 *                                     // if absent
 *   }
 *
 * `currentUserId` derivation: bot patients (no `auth.users` row) cannot
 * present a real `auth.uid()` to RLS. The patient JWT's `sub` is
 * `patient:{appointmentId}` (synthetic, NOT a UUID). The migration-052
 * patient-branch INSERT policy doesn't constrain `sender_id` — but the
 * column is `UUID NOT NULL`, so we must hand the frontend *some* UUID to
 * use. We pick `consultation_sessions.patient_id` when present (mirrors
 * the existing `patients.id` UUID space), and fall back to
 * `consultation_sessions.appointment_id` (always non-null) when it isn't.
 * Doctor IDs and patient/appointment IDs come from independent UUID
 * generation, so collision risk between the two sides is statistically
 * zero — bubble alignment stays correct.
 *
 * Doctors do NOT use this endpoint — they use their existing Supabase
 * auth session for RLS (the doctor branch keys on `auth.uid() =
 * doctor_id`) and read session status from `consultation_sessions`
 * directly.
 */
export const exchangeTextConsultTokenHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const body = req.body as { token?: unknown } | undefined;
    const consultationToken = typeof body?.token === 'string' ? body.token.trim() : '';
    if (!consultationToken) {
      throw new ValidationError('Body { token } is required');
    }

    // Verify HMAC consultation-token. Throws UnauthorizedError on failure
    // (signature mismatch, expired, malformed) — propagates as 401 via
    // the central error handler.
    const verified = verifyConsultationToken(consultationToken);

    const session = await findSessionById(sessionId);
    if (!session) {
      throw new NotFoundError('Consultation session not found');
    }
    if (session.appointmentId !== verified.appointmentId) {
      // The token is valid for SOME session (its appointmentId), but the
      // URL is asking for a different session. Don't leak which exists —
      // just refuse.
      throw new UnauthorizedError('Token does not authorize this session');
    }
    if (
      !COMPANION_CAPABLE_MODALITIES.includes(
        session.modality as CompanionCapableModality,
      )
    ) {
      // Error message intentionally preserved verbatim ("Cannot exchange
      // text-token for {modality} session") so any Sentry rule / log
      // alert that grepped on the prior text keeps firing for genuinely
      // unsupported modalities.
      throw new ValidationError(
        `Cannot exchange text-token for ${session.modality} session`,
      );
    }

    // Mint the JWT only when the session is still joinable. For ended /
    // cancelled sessions we still return the response (so the frontend
    // can render its post-session state) but skip the mint — the patient
    // can't write anyway and reads of past messages are a Plan 07
    // concern.
    let token: string | null = null;
    let expiresAtIso: string | null = null;
    if (session.status !== 'ended' && session.status !== 'cancelled') {
      // This endpoint's contract is "mint the chat-channel token",
      // regardless of the session modality. Voice/video sessions still
      // need a Supabase JWT for their companion chat (Plan 06 Decision
      // 9), but `facadeGetJoinToken` would dispatch by `session.modality`
      // and return a Twilio access token for voice/video — wrong shape
      // entirely for the chat layer. Calling the text adapter directly
      // pins the contract: chat-channel token, no matter the call
      // modality. Do NOT "fix" this back to the facade.
      //
      // We pass the adapter input that the facade would have synthesized
      // (it re-reads the row internally; we already have it in scope, so
      // we save the round-trip).
      const joinToken = await textSessionSupabaseAdapter.getJoinToken(
        {
          appointmentId:     session.appointmentId,
          doctorId:          session.doctorId,
          role:              'patient',
          providerSessionId: session.providerSessionId,
          sessionId:         session.id,
        },
        correlationId,
      );
      token = joinToken.token;
      expiresAtIso = joinToken.expiresAt.toISOString();
    }

    // Best-effort look-up of practice name for the chat header. The
    // project doesn't ship a public-facing doctor `full_name` column —
    // patients see the practice (clinic) name via `doctor_settings`
    // (same convention as the existing IG / SMS / email fan-outs). On
    // lookup failure we fall back silently and the frontend renders a
    // generic "Your doctor" header. Service-role client used because the
    // patient JWT can't read this table under RLS.
    let practiceName: string | undefined;
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const { data: settings } = await admin
          .from('doctor_settings')
          .select('practice_name')
          .eq('doctor_id', session.doctorId)
          .maybeSingle();
        const pn = (settings as { practice_name?: string | null } | null)?.practice_name;
        if (pn && pn.trim().length > 0) {
          practiceName = pn.trim();
        }
      } catch (err) {
        logger.warn(
          { correlationId, sessionId, error: err instanceof Error ? err.message : String(err) },
          'exchange-text-token: practice name lookup failed (non-fatal)',
        );
      }
    }

    // sender_id derivation (see header doc above).
    const currentUserId = session.patientId ?? session.appointmentId;

    res.status(200).json(
      successResponse(
        {
          token,
          expiresAt:        expiresAtIso,
          currentUserId,
          sessionStatus:    session.status,
          scheduledStartAt: session.scheduledStartAt.toISOString(),
          expectedEndAt:    session.expectedEndAt.toISOString(),
          practiceName,
        },
        req,
      ),
    );
  },
);

// ============================================================================
// Plan 06 · attachment signed-URL minting
//
// Why a backend route instead of `client.storage.createSignedUrl()` from
// the chat UI: the patient JWT carries a synthetic `sub`
// (`patient:{appointmentId}`) which the storage-api auth layer doesn't
// always honor the same way PostgREST does, even though the
// `storage.objects` RLS policy (migration 079) green-lights the patient
// branch. Routing through service-role here is the bulletproof fix —
// session membership is re-enforced in `mintAttachmentSignedUrls` from
// the same JWT claims the storage RLS would key on, so the security
// surface is unchanged.
//
// POST /api/v1/consultation/:sessionId/attachments/sign
// Auth: Bearer JWT (doctor's Supabase auth JWT OR our patient-scoped
//       JWT minted by `mintScopedConsultationJwt`). The handler
//       verifies-and-decides which branch applies; no separate
//       middleware needed.
// Body: { paths: string[] } — storage object keys, each must start
//       with `${sessionId}/`. Bad paths are silently dropped.
// Returns: { urls: { [path]: signedUrl } } — only successfully-minted
//       paths appear in the map.
// ============================================================================

export const mintAttachmentSignedUrlsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const body = req.body as { paths?: unknown } | undefined;
    if (!body || !Array.isArray(body.paths)) {
      throw new ValidationError('Body { paths: string[] } is required');
    }
    const paths: string[] = body.paths.filter(
      (p): p is string => typeof p === 'string',
    );

    const result = await mintAttachmentSignedUrls({
      sessionId,
      paths,
      bearerJwt,
      correlationId,
    });

    res.status(200).json(successResponse(result, req));
  },
);

// ============================================================================
// Sub-batch C · task-video-C3 — in-call snapshot capture
//
// POST /api/v1/consultation/:sessionId/snapshots
//
// Auth — same shape as `mintAttachmentSignedUrlsHandler`: a Bearer JWT
//        in the Authorization header, branched by `consult_role` claim
//        (doctor's Supabase auth JWT OR our scoped patient JWT). The
//        service does the verification + session-membership re-check.
//
// Body — JSON envelope (NOT multipart). The original task draft asked
//        for multipart/form-data; we ship JSON+base64 instead because:
//
//          1. No new dependency. Multipart parsing requires `multer`
//             or similar; JSON+base64 fits the existing
//             `express.json()` body parser at a 10 MB cap.
//          2. PHI hygiene — the JPEG round-trip stays in one Buffer
//             (decode base64 → service buffer → storage upload), no
//             temp-file landing on the disk.
//          3. v1 snapshots are <1 MB at 1080p; the ~33% base64 overhead
//             keeps the payload comfortably inside the 10 MB body cap.
//
//        Multipart can be added additively later (the service's input
//        already takes a `Buffer`; the handler is the only thing that
//        couples to the wire shape).
//
//        Required fields:
//          - `jpegBase64`:   base64-encoded JPEG bytes (no data: prefix).
//          - `target`:       'self' | 'remote' (visibility metadata key).
//          - `dimensions`:   { width: number, height: number } in px.
//
// Returns — { snapshotId, url, attachmentPath } per the service contract.
//
// Errors —
//   400 ValidationError    — bad payload (missing fields, oversized,
//                            non-JPEG bytes, dimensions out of range)
//   401 UnauthorizedError  — bad / missing / mismatched bearer
//   403 ForbiddenError     — patient lacks recording consent
//   404 NotFoundError      — session row missing
//   500 InternalError      — storage / DB failure
// ============================================================================

const SNAPSHOT_BASE64_REGEX = /^[A-Za-z0-9+/=\r\n]+$/;

export const postSnapshotHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const body = req.body as
      | {
          jpegBase64?: unknown;
          target?: unknown;
          dimensions?: unknown;
          // Sub-batch C · task-video-C4 — optional annotation overlay
          // metadata. The JPEG payload is already composited (annotations
          // burned into the raster); this field is the structured
          // companion record. Strict shape validation lives in the
          // service layer (`validateAnnotations`) so the contract is
          // unified across this route and any future caller.
          annotations?: unknown;
        }
      | undefined;
    if (!body || typeof body !== 'object') {
      throw new ValidationError('JSON body is required');
    }

    const jpegBase64 = body.jpegBase64;
    if (typeof jpegBase64 !== 'string' || jpegBase64.length === 0) {
      throw new ValidationError('jpegBase64 must be a non-empty string');
    }
    // Defensive shape check — keeps obvious garbage out before we
    // call Buffer.from() (which silently produces garbage on bad
    // input rather than throwing).
    if (!SNAPSHOT_BASE64_REGEX.test(jpegBase64)) {
      throw new ValidationError('jpegBase64 contains non-base64 characters');
    }

    const target = body.target;
    if (target !== 'self' && target !== 'remote') {
      throw new ValidationError("target must be 'self' or 'remote'");
    }

    const dimensions = body.dimensions as
      | { width?: unknown; height?: unknown }
      | undefined;
    if (
      !dimensions ||
      typeof dimensions !== 'object' ||
      typeof dimensions.width !== 'number' ||
      typeof dimensions.height !== 'number'
    ) {
      throw new ValidationError('dimensions { width, height } must be numbers');
    }

    let jpegBytes: Buffer;
    try {
      jpegBytes = Buffer.from(jpegBase64, 'base64');
    } catch (err) {
      throw new ValidationError(
        `jpegBase64 decode failed: ${err instanceof Error ? err.message : 'unknown'}`,
      );
    }

    // Sub-batch C · task-video-C4 — pass annotations through opaquely;
    // `submitSnapshot` runs `validateAnnotations` on whatever shape the
    // client sends, so we don't double-validate at the route boundary.
    // Distinguish "field omitted" (undefined → no annotation work) from
    // "field present but malformed" (passed through → validator throws
    // ValidationError with the precise field path).
    const annotations =
      body.annotations === undefined ? undefined : body.annotations;

    const result = await submitSnapshot({
      sessionId,
      bearerJwt,
      jpegBytes,
      target,
      dimensions: {
        width: dimensions.width,
        height: dimensions.height,
      },
      correlationId,
      annotations,
    });

    res.status(201).json(successResponse(result, req));
  },
);

// ============================================================================
// Sub-batch C · task-video-C6 — In-call quick-action banner
// POST /api/v1/consultation/:sessionId/quick-action-banner
//
// Doctor-only. Posts a `'rx_sent'` or `'follow_up_scheduled'` system row
// into the consultation chat AFTER the doctor has used the in-call
// action panel to send a prescription / schedule a follow-up. The
// underlying clinical action (Rx send via `sendPrescriptionToPatient`,
// appointment create via `createAppointment`) is performed by the
// frontend through its existing dashboard API helpers — this endpoint
// only exists to mint the in-channel banner row that the existing flows
// don't know about.
//
// Request body:
//   { kind: 'rx_sent', prescriptionId: string }
// or:
//   { kind: 'follow_up_scheduled', appointmentId: string, scheduledAt: ISO }
//
// Auth: doctor Supabase JWT (patient JWTs are 403'd at the service gate).
//
// Response: { kind, emittedAt }
//
// @see backend/src/services/consultation-quick-actions-service.ts
// @see docs/Work/Daily-plans/April 2026/28-04-2026/Tasks/task-video-C6-in-call-quick-actions.md
// ============================================================================

export const postQuickActionBannerHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    // Pass the body through opaquely to the service-layer validator —
    // narrow `unknown` -> typed action there so the validation rules
    // are co-located (same shape `postSnapshotHandler` uses for
    // annotations).
    const result = await postQuickActionBanner({
      sessionId,
      bearerJwt,
      action: req.body,
      correlationId,
    });

    res.status(201).json(successResponse(result, req));
  },
);

// ============================================================================
// Sub-batch E · task-video-E2 — Auto audio-only fallback lifecycle banner
// POST /api/v1/consultation/:sessionId/auto-fallback-banner
//
// Doctor-only. Posts an `auto_audio_fallback` (engaged) or
// `auto_audio_recovered` (restored) system row into the consultation
// chat after the local <VideoRoom>'s adaptive controller has either
// engaged audio-only fallback (E1's "very low" floor breach) or the
// doctor has clicked "Try video again" to restore video.
//
// The on-screen <AudioFallbackBanner> over the video canvas is the
// local immediate UI; this row is the in-channel transcript record
// that survives recording / replay AND is visible to the patient via
// their existing chat companion (so they understand WHY the camera
// went dark — the A2 camera-off avatar alone doesn't disambiguate
// "manual camera toggle" from "auto-fallback because of bandwidth").
//
// Request body (one of):
//   { kind: 'engaged',  attempt: number, thresholdLevel: number }
//   { kind: 'restored', attempt: number, durationSeconds: number }
//
// Auth: doctor Supabase JWT (patient JWTs are 403'd at the service gate).
//
// Response: { kind, emittedAt }
//
// @see backend/src/services/consultation-auto-fallback-service.ts
// @see frontend/components/consultation/VideoRoom.tsx (the caller)
// @see frontend/lib/video/adaptive-bitrate.ts (the decision engine)
// @see docs/Work/Daily-plans/April 2026/28-04-2026/Tasks/task-video-E2-auto-audio-fallback.md
// ============================================================================

export const postAutoFallbackBannerHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const result = await postAutoFallbackBanner({
      sessionId,
      bearerJwt,
      action: req.body,
      correlationId,
    });

    res.status(201).json(successResponse(result, req));
  },
);

// ============================================================================
// Sub-batch A · voice T1.8 / task-voice-A7 — counterparty mute notification
// POST /api/v1/consultation/:sessionId/mute-changed
//
// Doctor OR patient companion JWT. Body: { muted: boolean, actorName?: string }.
// Emits a `mute_changed` system row visible to both parties via Realtime.
//
// @see backend/src/services/consultation-mute-service.ts
// ============================================================================

export const postMuteChangedHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const result = await postMuteChanged({
      sessionId,
      bearerJwt,
      body: req.body,
      correlationId,
    });

    res.status(201).json(successResponse(result, req));
  },
);

// ============================================================================
// Sub-batch B · voice T2.11 / task-voice-B3 — hold / resume notification
// POST /api/v1/consultation/:sessionId/hold-changed
//
// Doctor OR patient companion JWT. Body: { onHold: boolean, actorName?: string }.
// Emits a `hold_changed` system row visible to both parties via Realtime.
//
// @see backend/src/services/consultation-hold-service.ts
// ============================================================================

export const postHoldChangedHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const result = await postHoldChanged({
      sessionId,
      bearerJwt,
      body: req.body,
      correlationId,
    });

    res.status(201).json(successResponse(result, req));
  },
);

// ============================================================================
// Sub-batch E · task-video-E6 — QoS health metrics ingest.
//
// POST /api/v1/consultation/:sessionId/video-quality
//
// Body: { samples: VideoQualitySample[] } — see
//   `backend/src/services/video-call-quality-service.ts` for the
//   `VideoQualitySample` shape (mirrors the column names in
//   `video_call_quality` table — Migration 086).
//
// Auth: doctor Supabase JWT OR patient companion JWT (the Supabase JWT
//   minted by the text-token exchange — same JWT the patient already
//   uses for the chat companion). The service layer routes on the
//   `consult_role` claim shape.
//
// Response: { inserted: number, sessionId: string, role: 'doctor' | 'patient' | 'extra_participant' }
//
// Fire-and-forget from the frontend reporter. Failures bubble as 500
// so the reporter retries on the next 60s flush; the call itself is
// never affected by a metrics POST failure (the reporter's `.catch`
// handler swallows network errors silently — see
// `frontend/lib/video/quality-reporter.ts`).
//
// @see backend/migrations/086_video_call_quality.sql
// @see backend/src/services/video-call-quality-service.ts
// @see frontend/lib/video/quality-reporter.ts (the caller)
// @see docs/Work/Daily-plans/April 2026/28-04-2026/Tasks/task-video-E6-qos-health-metrics.md
// ============================================================================

export const postVideoQualityHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const result = await ingestVideoQualitySamples({
      sessionId,
      bearerJwt,
      body: req.body,
      correlationId,
    });

    res.status(201).json(successResponse(result, req));
  },
);

// ============================================================================
// Sub-batch C · task-voice-C2 — VOICE QoS health metrics ingest.
//
// Endpoint: POST /api/v1/consultation/:sessionId/voice-quality
//
// Auth: doctor Supabase JWT OR patient companion JWT (the Supabase JWT
//   minted by the text-token exchange — same JWT the patient already
//   uses for the chat companion). The service layer routes on the
//   `consult_role` claim shape.
//
// Response: { inserted: number, sessionId: string, role: 'doctor' | 'patient' | 'extra_participant' }
//
// Mirrors the video-quality handler one-for-one (Migration 086 / video
// E6); voice samples just have fewer columns (no resolution / fps /
// kbps). Fire-and-forget from the frontend reporter — failures bubble
// as 500 so the reporter retries on the next 60s flush; the call
// itself is never affected by a metrics POST failure.
//
// @see backend/migrations/105_voice_call_quality.sql
// @see backend/src/services/voice-call-quality-service.ts
// @see frontend/lib/voice/quality-reporter.ts (the caller)
// @see docs/Work/Daily-plans/April 2026/28-04-2026/Tasks/voice/task-voice-C2-qos-health-metrics.md
// ============================================================================

export const postVoiceQualityHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const result = await ingestVoiceQualitySamples({
      sessionId,
      bearerJwt,
      body: req.body,
      correlationId,
    });

    res.status(201).json(successResponse(result, req));
  },
);

// ============================================================================
// Sub-batch C · task-video-C8 — three-way / multi-participant call
//
// Four endpoints round out the third-party invite lifecycle:
//
//   POST   /api/v1/consultation/:sessionId/extra-participants
//          → createExtraParticipantInviteHandler
//          Doctor-only. Body: { displayName, roleLabel? }. Returns
//          { participantId, inviteToken, inviteUrl, invitedAt }.
//
//   POST   /api/v1/consultation/extra-participant-exchange
//          → exchangeExtraParticipantInviteHandler
//          PUBLIC (no JWT). Body: { inviteToken }. Returns the
//          short-lived Supabase JWT + Twilio access token + the
//          room name to `connect()` to.
//
//   POST   /api/v1/consultation/:sessionId/extra-participants/:participantId/revoke
//          → revokeExtraParticipantInviteHandler
//          Doctor-only. Stamps `revoked_at` (and `left_at` if the
//          third party had joined).
//
//   GET    /api/v1/consultation/:sessionId/extra-participants
//          → listExtraParticipantInvitesHandler
//          Doctor-only. Returns the doctor's panel list.
//
//   POST   /api/v1/consultation/extra-participants/leave
//          → recordExtraParticipantLeftHandler
//          Extra-participant-JWT-only. Stamps `left_at` + emits
//          `participant_left` system banner. Idempotent.
//
// @see backend/src/services/consultation-extra-participant-service.ts
// @see backend/migrations/085_consultation_extra_participants.sql
// @see docs/Work/Daily-plans/April 2026/28-04-2026/Tasks/task-video-C8-three-way-call.md
// ============================================================================

export const createExtraParticipantInviteHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const body = (req.body ?? {}) as {
      displayName?: unknown;
      roleLabel?: unknown;
    };
    if (typeof body.displayName !== 'string') {
      throw new ValidationError('Field `displayName` is required and must be a string');
    }
    if (
      body.roleLabel !== undefined &&
      body.roleLabel !== null &&
      typeof body.roleLabel !== 'string'
    ) {
      throw new ValidationError('Field `roleLabel` must be a string when present');
    }

    const result = await createExtraParticipantInvite({
      sessionId,
      bearerJwt,
      displayName: body.displayName,
      roleLabel: (body.roleLabel as string | null | undefined) ?? null,
      correlationId,
    });

    res.status(201).json(successResponse(result, req));
  },
);

export const exchangeExtraParticipantInviteHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const body = (req.body ?? {}) as { inviteToken?: unknown };
    if (typeof body.inviteToken !== 'string') {
      throw new ValidationError('Field `inviteToken` is required and must be a string');
    }

    const result = await exchangeExtraParticipantInvite({
      inviteToken: body.inviteToken,
      correlationId,
    });

    // 200 (not 201) — the resource (extra-participant row) was
    // created by the doctor's POST; this endpoint only updates
    // (`joined_at`) and mints tokens.
    res.status(200).json(successResponse(result, req));
  },
);

export const revokeExtraParticipantInviteHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const params = req.params as { sessionId?: string; participantId?: string };
    const sessionId = params.sessionId?.trim();
    const participantId = params.participantId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }
    if (!participantId) {
      throw new ValidationError('participantId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const result = await revokeExtraParticipantInvite({
      sessionId,
      bearerJwt,
      participantId,
      correlationId,
    });

    res.status(200).json(successResponse(result, req));
  },
);

export const listExtraParticipantInvitesHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const rows = await listExtraParticipantInvites({
      sessionId,
      bearerJwt,
      correlationId,
    });

    res.status(200).json(successResponse({ invites: rows }, req));
  },
);

export const recordExtraParticipantLeftHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';

    const authHeader = req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const result = await recordExtraParticipantLeft({
      bearerJwt,
      correlationId,
    });

    res.status(200).json(successResponse(result, req));
  },
);

// ============================================================================
// Plan 07 · Task 31 — post-consult chat-history token exchange
// ============================================================================

/**
 * 90 days, in seconds. Mirrors the patient-self-serve replay TTL from
 * Plan 07 · Task 29 — same mental model for both readonly artifacts.
 * Used both for the HMAC's `expiresInSeconds` upper-bound (so a stale
 * DM link can be re-tapped any time within 90 days to obtain a fresh
 * JWT without needing support to re-mint) and for the minted JWT
 * itself.
 *
 * The *access right* is indefinite per Decision 1 sub-decision LOCKED;
 * the *self-serve link* is bounded to 90 days. After 90 days the
 * patient contacts support, who re-mints a fresh HMAC link, which
 * exchanges to a fresh 90-day JWT.
 */
const POST_CONSULT_CHAT_HISTORY_JWT_TTL_SECONDS = 90 * 24 * 60 * 60;

/**
 * Exchange the HMAC consultation-token (from the post-consult chat
 * history DM link) for a patient-scoped Supabase JWT good for reading
 * the conversation thread.
 * POST /api/v1/consultation/:sessionId/chat-history-token
 *
 * Body: `{ hmacToken: string }` — the HMAC consultation-token minted
 * by `sendPostConsultChatHistoryDm` (90-day TTL upstream).
 * Auth: none (the HMAC is the proof of authority).
 *
 * Response:
 *   {
 *     accessToken: string,  // Supabase JWT scoped to (session_id,
 *                           //   consult_role: 'patient'); 90-day TTL
 *     expiresAt:   ISO,     // when the JWT dies
 *   }
 *
 * Mirrors `exchangeTextConsultTokenHandler` (live consults) and
 * `exchangeReplayTokenHandler` (Task 29 replay) but issues a long-TTL
 * JWT scoped to readonly chat-history reads. Plan 04 Migration 052's
 * patient-branch SELECT policy on `consultation_messages` keys on
 * (`consult_role`, `session_id`) — NOT on session status — so the
 * minted JWT can read messages even after the session is `ended`.
 *
 * Doctors do NOT use this endpoint — they navigate from the dashboard
 * and use their evergreen Supabase auth session (RLS doctor branch
 * keys on `auth.uid() = doctor_id`).
 *
 * @see backend/src/services/notification-service.ts#sendPostConsultChatHistoryDm
 * @see docs/Work/Daily-plans/April 2026/19-04-2026/Tasks/task-31-post-consult-chat-history-surface.md
 */
export const exchangeChatHistoryTokenHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const body = req.body as { hmacToken?: unknown } | undefined;
    const hmacToken =
      typeof body?.hmacToken === 'string' ? body.hmacToken.trim() : '';
    if (!hmacToken) {
      throw new ValidationError('Body { hmacToken } is required');
    }

    // Verify the HMAC. Throws UnauthorizedError on signature mismatch /
    // expiry / malformed. Propagates as 401 via the global error handler.
    const verified = verifyConsultationToken(hmacToken);

    const session = await findSessionById(sessionId);
    if (!session) {
      throw new NotFoundError('Consultation session not found');
    }
    if (session.appointmentId !== verified.appointmentId) {
      // Token is valid for *some* session but not this one. Refuse without
      // leaking which session the token was minted for.
      throw new UnauthorizedError('Token does not authorize this session');
    }

    // Mint a 90-day patient-scoped JWT. The patient `sub` is synthetic
    // (`patient:{appointmentId}`) — bot patients have no `auth.users`
    // row; Migration 052's RLS branch for patients keys on the custom
    // claims, NOT on `auth.uid()`.
    const expiresAt = new Date(
      Date.now() + POST_CONSULT_CHAT_HISTORY_JWT_TTL_SECONDS * 1000,
    );
    const minted = mintScopedConsultationJwt({
      sub:       buildPatientSub(session.appointmentId),
      role:      'patient',
      sessionId: session.id,
      expiresAt,
    });

    // Best-effort enrichment: the patient page needs a few extra
    // fields to mount the readonly room without round-tripping a
    // second endpoint (`currentUserId` for self-vs-counterparty bubble
    // alignment, `actualEndedAt` for the "view of your consultation on
    // {date}" watermark, `practiceName` for the bot-side header).
    // Mirrors `exchangeTextConsultTokenHandler` (live consults), which
    // also returns these fields out of the same exchange call. None of
    // them are sensitive — sender_id IS public per consultation_messages
    // RLS, and practice_name is part of the public DM body anyway.
    let practiceName: string | undefined;
    let actualEndedAt: string | null = null;
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const { data: row } = await admin
          .from('consultation_sessions')
          .select('actual_ended_at')
          .eq('id', session.id)
          .maybeSingle();
        actualEndedAt =
          (row as { actual_ended_at?: string | null } | null)?.actual_ended_at ?? null;
      } catch (err) {
        logger.warn(
          {
            correlationId,
            sessionId,
            error: err instanceof Error ? err.message : String(err),
          },
          'chat-history-token: actual_ended_at lookup failed (non-fatal)',
        );
      }
      try {
        const { data: settings } = await admin
          .from('doctor_settings')
          .select('practice_name')
          .eq('doctor_id', session.doctorId)
          .maybeSingle();
        const pn = (settings as { practice_name?: string | null } | null)?.practice_name;
        if (pn && pn.trim().length > 0) {
          practiceName = pn.trim();
        }
      } catch (err) {
        logger.warn(
          {
            correlationId,
            sessionId,
            error: err instanceof Error ? err.message : String(err),
          },
          'chat-history-token: practice name lookup failed (non-fatal)',
        );
      }
    }

    // sender_id derivation: same convention as the live text-token path.
    const currentUserId = session.patientId ?? session.appointmentId;

    logger.info(
      { correlationId, sessionId },
      'chat-history-token: minted patient-scoped 90-day JWT',
    );

    res.status(200).json(
      successResponse(
        {
          accessToken:    minted.token,
          expiresAt:      minted.expiresAt.toISOString(),
          currentUserId,
          sessionStatus:  session.status,
          consultEndedAt: actualEndedAt,
          practiceName,
        },
        req,
      ),
    );
  },
);

// ============================================================================
// Plan 05 · Task 24 — voice-consult endpoints
// ============================================================================

/**
 * Start a voice consultation (doctor-side entry point).
 * POST /api/v1/consultation/start-voice
 *
 * Body: `{ appointmentId }`
 * Auth: doctor (Supabase auth).
 *
 * Returns the same shape as `POST /start` (video) — the frontend voice
 * branch in `<ConsultationLauncher>` uses the same `VideoSession`-ish
 * local state, with the only difference being that the token connects to
 * an audio-only Twilio Video room (Recording Rules enforced by the
 * voice adapter; camera track never published by `<VoiceConsultRoom>`).
 */
export const startVoiceConsultationHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required');
    }

    const { appointmentId } = validateStartConsultationBody(req.body);
    await assertDoctorRecordingAttestation(userId);
    const result = await startVoiceConsultation(appointmentId, correlationId, userId);

    res.status(200).json(successResponse(result, req));
  },
);

/**
 * Exchange the HMAC consultation-token (from the voice patient join URL)
 * for a Twilio Video access token plus session metadata.
 * POST /api/v1/consultation/:sessionId/voice-token
 *
 * Body: `{ token }` — HMAC consultation-token.
 * Auth: none (the HMAC is the proof of authority).
 *
 * Response:
 *   {
 *     token:            string|null,  // Twilio access token — null on ended
 *     roomName:         string,       // `appointment-voice-{appointmentId}`
 *     expiresAt:        ISO|null,     // Twilio token expiry
 *     sessionStatus:    SessionStatus,
 *     scheduledStartAt: ISO,
 *     expectedEndAt:    ISO,
 *     practiceName?:    string,
 *   }
 */
export const exchangeVoiceConsultTokenHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const body = req.body as { token?: unknown } | undefined;
    const consultationToken = typeof body?.token === 'string' ? body.token.trim() : '';
    if (!consultationToken) {
      throw new ValidationError('Body { token } is required');
    }

    const verified = verifyConsultationToken(consultationToken);

    const session = await findSessionById(sessionId);
    if (!session) {
      throw new NotFoundError('Consultation session not found');
    }
    if (session.appointmentId !== verified.appointmentId) {
      throw new UnauthorizedError('Token does not authorize this session');
    }
    if (session.modality !== 'voice') {
      throw new ValidationError(
        `Cannot exchange voice-token for ${session.modality} session`,
      );
    }

    const roomName = `appointment-voice-${session.appointmentId}`;

    let token: string | null = null;
    let expiresAtIso: string | null = null;
    if (session.status !== 'ended' && session.status !== 'cancelled') {
      const joinToken = await facadeGetJoinToken(sessionId, 'patient', correlationId);
      token = joinToken.token;
      expiresAtIso = joinToken.expiresAt.toISOString();
    }

    let practiceName: string | undefined;
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const { data: settings } = await admin
          .from('doctor_settings')
          .select('practice_name')
          .eq('doctor_id', session.doctorId)
          .maybeSingle();
        const pn = (settings as { practice_name?: string | null } | null)?.practice_name;
        if (pn && pn.trim().length > 0) {
          practiceName = pn.trim();
        }
      } catch (err) {
        logger.warn(
          { correlationId, sessionId, error: err instanceof Error ? err.message : String(err) },
          'exchange-voice-token: practice name lookup failed (non-fatal)',
        );
      }
    }

    res.status(200).json(
      successResponse(
        {
          token,
          roomName,
          expiresAt:        expiresAtIso,
          sessionStatus:    session.status,
          scheduledStartAt: session.scheduledStartAt.toISOString(),
          expectedEndAt:    session.expectedEndAt.toISOString(),
          practiceName,
        },
        req,
      ),
    );
  },
);

/**
 * Re-send the patient join link for a voice/video consultation.
 * POST /api/v1/consultation/:sessionId/resend-link
 *
 * Body: `{ channel?: 'sms' | 'ig_dm' | 'email' }` (currently advisory —
 * v1 fans out to all configured channels; the `channel` hint is logged
 * for audit and will narrow the dispatch in a later refinement).
 * Auth: doctor (Supabase auth). Must own the session.
 *
 * The `force: true` option on `sendConsultationReadyToPatient` bypasses
 * the 60s dedup window so the doctor's explicit resend always fires.
 * Return shape: `{ sent: boolean, reason?: string }`.
 */
export const resendConsultationLinkHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required');
    }

    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const body = req.body as { channel?: unknown } | undefined;
    const channelRaw = typeof body?.channel === 'string' ? body.channel.trim() : '';
    const channel =
      channelRaw === 'sms' || channelRaw === 'ig_dm' || channelRaw === 'email'
        ? channelRaw
        : undefined;

    const session = await findSessionById(sessionId);
    if (!session) {
      throw new NotFoundError('Consultation session not found');
    }
    if (session.doctorId !== userId) {
      throw new UnauthorizedError('Not authorized to resend for this session');
    }

    logger.info(
      { correlationId, sessionId, channelHint: channel ?? 'all' },
      'resend-link: doctor triggered patient join-link resend',
    );

    const result = await sendConsultationReadyToPatient({
      sessionId,
      correlationId,
      force: true,
    });

    res.status(200).json(
      successResponse(
        {
          sent: result.anySent,
          reason: result.reason,
        },
        req,
      ),
    );
  },
);

// ============================================================================
// Plan 07 · Task 28 — recording pause / resume / inspect (Decision 4 LOCKED)
// ============================================================================

/**
 * Dual-bearer extract (rec-17). Same shape as
 * `mintAttachmentSignedUrlsHandler`: no `authenticateToken`; the
 * service discriminates scoped consult JWT vs Supabase access token.
 * A doctor still has to present a valid Supabase JWT.
 */
async function requirePatientRecordingCaller(
  req: Request,
  sessionId: string,
): Promise<{ actorId: string }> {
  const bearerJwt = requireRecordingBearerJwt(req);
  const caller = await resolveRecordingCaller(sessionId, bearerJwt);
  if (caller.role !== 'patient') {
    throw new ForbiddenError('Only the session patient can perform this action');
  }
  return caller;
}

function requireRecordingBearerJwt(req: Request): string {
  const authHeader = req.header('authorization') || req.header('Authorization');
  if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
    throw new UnauthorizedError('Bearer token is required');
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new UnauthorizedError('Bearer token is required');
  }
  return token;
}

/**
 * POST /api/v1/consultation/:sessionId/recording/pause
 *
 * Body: doctor — `{ reasonCode }` one of the five REC-D14 presets.
 *       patient — empty; reason is always `patient_request`.
 * Auth: Bearer JWT (doctor Supabase access token OR patient scoped
 *       consult JWT). Same URL as the doctor path; doctor credential
 *       is unchanged. Returns 204 on success.
 */
export const pauseRecordingBodySchema = z.object({
  reasonCode: z
    .string()
    .refine(isRecordingPauseReasonCode, {
      message: 'reasonCode must be one of the five preset pause reasons',
    })
    .optional(),
});

export const pauseRecordingHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const bearerJwt = requireRecordingBearerJwt(req);

    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const { reasonCode } = pauseRecordingBodySchema.parse(req.body ?? {});

    await pauseRecording({
      sessionId,
      bearerJwt,
      reasonCode,
      correlationId,
    });

    res.status(204).send();
  },
);

/**
 * POST /api/v1/consultation/:sessionId/recording/resume
 *
 * No body. Dual-bearer, same as pause. The service refuses a
 * counterparty resume with a typed error. 204 on success.
 */
export const resumeRecordingHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const bearerJwt = requireRecordingBearerJwt(req);

    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    await resumeRecording({
      sessionId,
      bearerJwt,
      correlationId,
    });

    res.status(204).send();
  },
);

/**
 * POST /api/v1/consultation/:sessionId/recording/pause/extend
 *
 * Doctor-only. Extends an open pause by the single 5-minute bound
 * exactly once. Empty body. 200 with the new server deadline.
 * A race with the auto-resume worker is a no-op (the claim wins).
 */
export const extendRecordingPauseHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required');
    }

    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const result = await extendRecordingPause({
      sessionId,
      doctorId: userId,
      correlationId,
    });

    res.status(200).json(
      successResponse(
        {
          autoResumeAt: result.autoResumeAt.toISOString(),
          autoResumeExtensionsUsed: result.autoResumeExtensionsUsed,
        },
        req,
      ),
    );
  },
);

/**
 * GET /api/v1/consultation/:sessionId/recording/state
 *
 * Read-only state inspector. Dual-bearer (rec-17): a scoped consult
 * JWT is enough for the patient countdown to rehydrate. Extra
 * participants are refused. Doctor still presents a Supabase JWT.
 */
export const getRecordingStateHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const bearerJwt = requireRecordingBearerJwt(req);

    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    await resolveRecordingCaller(sessionId, bearerJwt);

    const state = await getCurrentRecordingState(sessionId);

    res.status(200).json(
      successResponse(
        {
          sessionId:    state.sessionId,
          paused:       state.paused,
          pausedAt:     state.pausedAt ? state.pausedAt.toISOString() : undefined,
          pausedBy:     state.pausedBy,
          pausedByRole: state.pausedByRole,
          pauseReason:  state.pauseReason,
          resumedAt:    state.resumedAt ? state.resumedAt.toISOString() : undefined,
          autoResumeAt: state.autoResumeAt ? state.autoResumeAt.toISOString() : undefined,
          autoResumeExtensionsUsed: state.autoResumeExtensionsUsed,
          autoResumeBoundMs: state.autoResumeBoundMs,
        },
        req,
      ),
    );
  },
);

// ============================================================================
// Plan 07 · Task 29 — recording replay (patient self-serve + doctor review)
// Decision 4 + Decision 10 LOCKED.
// ============================================================================

/**
 * Map a MintReplayError code → HTTP status. Pinned by the route unit
 * test so any future code addition is forced to declare its mapping.
 */
function replayErrorStatus(code: MintReplayErrorCode): number {
  switch (code) {
    case 'not_a_participant':
      return 403;
    // bvr-16 browser voice: voice_not_kept has nothing to play (404);
    // voice_choice_open is the patient asking before the keep choice
    // locked, and voice_keep_open is the doctor with the tick off before
    // the lock (409); voice_deleted was kept, then deleted by retention or
    // erasure, and will not return (410).
    case 'artifact_not_found':
    case 'no_video_artifact':
    case 'voice_not_kept':
      return 404;
    case 'artifact_not_ready':
    case 'beyond_self_serve_window':
    case 'voice_choice_open':
    case 'voice_keep_open':
      return 409;
    case 'revoked':
    case 'voice_deleted':
      return 410;
    default:
      return 500;
  }
}

interface ReplayCaller {
  role:             ReplayCallerRole;
  /** Effective user id passed to the access service. */
  userId:           string;
  /** Set when the caller is a patient — the JWT's sessionId claim, used to bind. */
  jwtSessionId?:    string;
}

/**
 * Resolve the caller for a replay route. Tries (in order):
 *   1. Scoped consultation JWT (patient): verifies via the project's
 *      JWT secret with `verifyScopedConsultationJwt`. The patient's
 *      synthetic `sub` is mapped to the session's real `patient_id`
 *      after a session lookup so the access service's authZ check
 *      (which compares against `consultation_sessions.patient_id`)
 *      sees a real UUID.
 *   2. Standard Supabase Auth (doctor): same `authenticateToken` path
 *      as the rest of the doctor surface; `req.user.id` is the
 *      doctor's UUID.
 *
 * Returns the resolved caller or throws `UnauthorizedError`. Never
 * promotes a doctor to a patient (or vice versa) — the caller's
 * declared role is bound to which auth path matched.
 */
async function resolveReplayCaller(
  req: Request,
  urlSessionId: string,
): Promise<ReplayCaller> {
  const authHeader = typeof req.headers.authorization === 'string'
    ? req.headers.authorization
    : '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or invalid authorization header');
  }
  const token = authHeader.substring(7).trim();
  if (!token) {
    throw new UnauthorizedError('Missing or invalid authorization header');
  }

  // Path 1: scoped consultation JWT (patient).
  try {
    const claims = verifyScopedConsultationJwt(token);
    if (claims.consult_role === 'patient') {
      if (claims.session_id !== urlSessionId) {
        throw new UnauthorizedError('Token is not scoped to this session');
      }
      const session = await findSessionById(urlSessionId);
      if (!session) {
        throw new NotFoundError('Consultation session not found');
      }
      if (!session.patientId) {
        throw new ForbiddenError('Patient replay not available for guest sessions');
      }
      return {
        role:          'patient',
        userId:        session.patientId,
        jwtSessionId:  claims.session_id,
      };
    }
    // Doctor scoped JWT — fall through to Path 2 to canonicalise via Supabase.
  } catch (err) {
    if (err instanceof UnauthorizedError || err instanceof NotFoundError || err instanceof ForbiddenError) {
      throw err;
    }
    // Not a scoped consultation JWT (signature/shape mismatch). Fall
    // through and let Supabase try.
  }

  // Path 2: standard Supabase JWT (doctor).
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) {
    throw new UnauthorizedError('Invalid or expired token');
  }
  return { role: 'doctor', userId: user.id };
}

/**
 * POST /api/v1/consultation/:sessionId/replay-token
 *
 * Patient HMAC-exchange. Body: `{ token }` (the HMAC consultation-token
 * from the patient join URL). Verifies the HMAC, asserts the session's
 * `appointmentId` matches the token's, and mints a 15-min Supabase JWT
 * scoped to this session (`consult_role: patient`, `session_id`).
 *
 * **15-min TTL is intentional** (vs Task 31's 90-day chat-history
 * JWT). Replay is a single-click event; chat-history is a multi-visit
 * read surface. Shorter TTL = smaller blast radius if the JWT leaks.
 *
 * Auth: HMAC token in the body (no Authorization header needed). Same
 * pattern as the text/voice token-exchange routes.
 */
export const exchangeReplayTokenHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }
    const body = req.body as { token?: unknown } | undefined;
    const consultationToken = typeof body?.token === 'string' ? body.token.trim() : '';
    if (!consultationToken) {
      throw new ValidationError('Body { token } is required');
    }

    const verified = verifyConsultationToken(consultationToken);

    const session = await findSessionById(sessionId);
    if (!session) {
      throw new NotFoundError('Consultation session not found');
    }
    if (session.appointmentId !== verified.appointmentId) {
      throw new UnauthorizedError('Token does not authorize this session');
    }

    // 15 min TTL per task-29 acceptance criteria + Note #7.
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const minted = mintScopedConsultationJwt({
      sub:       buildPatientSub(session.appointmentId),
      role:      'patient',
      sessionId: session.id,
      expiresAt,
    });

    logger.info(
      { correlationId, sessionId },
      'replay-token: minted patient-scoped 15-min JWT',
    );

    res.status(200).json(
      successResponse(
        {
          token:     minted.token,
          expiresAt: minted.expiresAt.toISOString(),
        },
        req,
      ),
    );
  },
);

/**
 * POST /api/v1/consultation/:sessionId/replay/audio/mint
 *
 * Body: `{}` (no body needed; session from URL, role from auth).
 * Auth: doctor (Supabase Auth) OR patient (scoped JWT from
 * `replay-token` exchange).
 *
 * Returns `{ signedUrl, expiresAt, artifactRef }` on 200. Maps
 * `MintReplayError` codes to 403 / 404 / 409 / 410 per
 * `replayErrorStatus`. `ValidationError` (e.g. support-staff missing
 * reason) maps to 400 via the global error handler.
 *
 * bvr-16: for a consult whose voice was captured in the doctor's browser
 * the same route returns a 15-minute link to our own storage, and
 * `artifactRef` is the voice file's index entry id. The Composition id
 * check below applies only when a `compositionSid` is sent.
 *
 * Rate limiting is applied at the route layer (10 req/hr per IP — see
 * `replayMintLimiter` in `routes/api/v1/consultation.ts`).
 */
export const mintReplayUrlHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    // Plan 08 · Task 44 · Decision 10 LOCKED.
    //
    // `artifactKind` comes in as an optional query param. Default
    // `'audio'` preserves the Task 29 baseline (the player calls this
    // route with no query param for the audio-only default state).
    // When the patient toggles "Show video", the frontend re-calls
    // the same route with `?artifactKind=video`. Accepting it as a
    // query (vs body) keeps the route idempotent-at-URL for debug
    // replay + curl sanity checks.
    const rawKind = (req.query as { artifactKind?: unknown })?.artifactKind;
    const kindStr = typeof rawKind === 'string' ? rawKind.trim().toLowerCase() : '';
    let artifactKind: ReplayArtifactKind;
    if (!kindStr || kindStr === 'audio') {
      artifactKind = 'audio';
    } else if (kindStr === 'video') {
      artifactKind = 'video';
    } else {
      throw new ValidationError(
        `artifactKind must be 'audio' or 'video' (got '${kindStr}')`,
      );
    }

    const mintQuery = z
      .object({
        compositionSid: z
          .string()
          .regex(/^CJ[A-Za-z0-9]{2,32}$/, 'compositionSid is not a valid Composition SID')
          .optional(),
      })
      .safeParse({
        compositionSid:
          typeof (req.query as { compositionSid?: unknown }).compositionSid === 'string'
            ? (req.query as { compositionSid: string }).compositionSid.trim()
            : undefined,
      });
    if (!mintQuery.success) {
      throw new ValidationError(
        mintQuery.error.issues[0]?.message ?? 'Invalid compositionSid',
      );
    }

    const caller = await resolveReplayCaller(req, sessionId);

    try {
      const result = await mintReplayUrl({
        sessionId,
        artifactKind,
        compositionSid: mintQuery.data.compositionSid,
        requestingUserId: caller.userId,
        requestingRole:   caller.role,
        correlationId,
      });
      res.status(200).json(
        successResponse(
          {
            signedUrl:    result.signedUrl,
            expiresAt:    result.expiresAt.toISOString(),
            artifactRef:  result.artifactRef,
            artifactKind,
          },
          req,
        ),
      );
    } catch (err) {
      if (err instanceof MintReplayError) {
        const status = replayErrorStatus(err.code);
        res.status(status).json(
          errorResponse(
            {
              code: err.code,
              message: err.message,
              statusCode: status,
              // bvr-16: `voice_keep_open` carries `{ locksAt }`.
              ...(err.details ? { details: { ...err.details } } : {}),
            },
            req,
          ),
        );
        return;
      }
      if (err instanceof VideoOtpRequiredError) {
        // Decision 10 friction gate: the client renders the OTP modal
        // on this response shape. 403 is semantically "forbidden until
        // you prove presence". `lastVerifiedAt` is an ISO timestamp or
        // null (never verified) so the UI can render "last verified
        // N days ago" copy.
        const statusCode = 403;
        res.status(statusCode).json(
          errorResponse(
            {
              code:       'video_otp_required',
              message:    err.message,
              statusCode,
              details:    {
                lastVerifiedAt: err.lastVerifiedAt ? err.lastVerifiedAt.toISOString() : null,
              },
            },
            req,
          ),
        );
        return;
      }
      throw err;
    }
  },
);

// ============================================================================
// Plan 08 · Task 44 — video-replay OTP handlers (Decision 10 LOCKED)
// ============================================================================

/**
 * Shared helper: resolve the caller's patient-scoped identity for the
 * video-OTP routes. Patients call these three endpoints via their
 * Task-29 scoped JWT (same one the replay/mint route accepts).
 * Doctors do not call these routes — the friction gate exists to
 * protect patient self-serve replay. Passing a doctor JWT returns
 * 403 with `forbidden_role`.
 */
async function resolvePatientReplayCaller(
  req: Request,
  urlSessionId: string,
): Promise<{ patientId: string; sessionId: string }> {
  const caller = await resolveReplayCaller(req, urlSessionId);
  if (caller.role !== 'patient') {
    throw new ForbiddenError(
      'Video replay OTP endpoints are patient-only (doctor JWTs are not accepted)',
    );
  }
  return { patientId: caller.userId, sessionId: urlSessionId };
}

/**
 * GET /api/v1/consultation/:sessionId/video-replay-otp/state
 *
 * Returns `{ required: boolean, lastVerifiedAt: ISO | null }`. Read-
 * only preflight the UI hits before showing the warning modal, so the
 * client can skip the OTP step entirely when the patient is inside
 * their 30-day window.
 */
export const getVideoReplayOtpStateHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }
    const caller = await resolvePatientReplayCaller(req, sessionId);
    const state = await isVideoOtpRequired({ patientId: caller.patientId });
    res.status(200).json(
      successResponse(
        {
          required:        state.required,
          lastVerifiedAt:  state.lastVerifiedAt ? state.lastVerifiedAt.toISOString() : null,
        },
        req,
      ),
    );
  },
);

/**
 * POST /api/v1/consultation/:sessionId/video-replay-otp/send
 *
 * Body: `{}` — the server derives the patient phone from the on-file
 * `patients.phone` (never trust a client-supplied recipient for an
 * OTP; a compromised session must not be able to redirect the code).
 *
 * Returns `{ otpId, expiresAt, sent: true }` on 201.
 *
 * Error cases:
 *   - 403 `no_patient_phone_on_file`    — patient row has no phone.
 *   - 409 `already_verified`            — the patient is inside their
 *                                         30-day skip window; the UI
 *                                         should proceed directly
 *                                         without prompting for OTP.
 *   - 429 `rate_limited`                — >= 3 sends in the last hour;
 *                                         `retry_after_seconds` included.
 *   - 502 `sms_unavailable`             — Twilio rejected or SMS isn't
 *                                         configured (the DB row is
 *                                         rolled back via consumed_at).
 */
export const sendVideoReplayOtpHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }
    const caller = await resolvePatientReplayCaller(req, sessionId);

    // Fast path — if the patient is already inside the window, short
    // circuit: no point sending an OTP for a check that would have
    // passed. Saves an SMS spend + a rate-limit slot.
    const state = await isVideoOtpRequired({ patientId: caller.patientId });
    if (!state.required) {
      res.status(409).json(
        errorResponse(
          {
            code:       'already_verified',
            message:    'Patient is inside the 30-day OTP skip window; no OTP needed',
            statusCode: 409,
            details: {
              lastVerifiedAt: state.lastVerifiedAt ? state.lastVerifiedAt.toISOString() : null,
            },
          },
          req,
        ),
      );
      return;
    }

    // Resolve the authoritative phone. Never trust a client-supplied
    // number — this is the "OTP redirection via compromised session"
    // prevention.
    const admin = getSupabaseAdminClient();
    if (!admin) {
      throw new InternalError('Supabase admin client unavailable');
    }
    const { data: patientRow, error: patientErr } = await admin
      .from('patients')
      .select('phone')
      .eq('id', caller.patientId)
      .maybeSingle();
    if (patientErr) {
      throw new InternalError(`Patient lookup failed: ${patientErr.message}`);
    }
    const phone = (patientRow as { phone: string | null } | null)?.phone?.trim();
    if (!phone) {
      res.status(403).json(
        errorResponse(
          {
            code:       'no_patient_phone_on_file',
            message:    'Patient has no phone number on file for OTP',
            statusCode: 403,
          },
          req,
        ),
      );
      return;
    }

    try {
      const result = await sendVideoReplayOtp({
        patientId:      caller.patientId,
        phone,
        correlationId,
      });
      res.status(201).json(
        successResponse(
          {
            otpId:      result.otpId,
            expiresAt:  result.expiresAt.toISOString(),
            sent:       true,
          },
          req,
        ),
      );
    } catch (err) {
      if (err instanceof VideoOtpRateLimitError) {
        res.status(429).json(
          errorResponse(
            {
              code:       'rate_limited',
              message:    err.message,
              statusCode: 429,
              details:    { retry_after_seconds: err.retryAfterSeconds },
            },
            req,
          ),
        );
        return;
      }
      if (err instanceof VideoOtpSmsUnavailableError) {
        res.status(502).json(
          errorResponse(
            {
              code:       'sms_unavailable',
              message:    err.message,
              statusCode: 502,
            },
            req,
          ),
        );
        return;
      }
      throw err;
    }
  },
);

/**
 * POST /api/v1/consultation/:sessionId/video-replay-otp/verify
 *
 * Body: `{ otpId: string, code: string }`.
 *
 * Returns `{ verified: true }` (200) on success. On failure returns
 * 200 with `{ verified: false, reason }` where reason is one of
 * `'expired' | 'too_many_attempts' | 'wrong_code'` — the client maps
 * the reason to per-field error copy in the modal. Intentionally NOT
 * using HTTP 4xx here: a wrong OTP isn't a client contract violation,
 * it's expected user state. Rate-limit / malformed-input denials
 * still surface through the normal 4xx path.
 */
export const verifyVideoReplayOtpHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }
    const caller = await resolvePatientReplayCaller(req, sessionId);

    const body = req.body as { otpId?: unknown; code?: unknown } | undefined;
    const otpId = typeof body?.otpId === 'string' ? body.otpId.trim() : '';
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    if (!otpId) {
      throw new ValidationError('Body { otpId } is required');
    }
    if (!code) {
      throw new ValidationError('Body { code } is required');
    }

    const result = await verifyVideoReplayOtp({
      otpId,
      code,
      patientId:     caller.patientId,
      correlationId,
    });

    if (result.verified) {
      res.status(200).json(
        successResponse({ verified: true }, req),
      );
      return;
    }
    res.status(200).json(
      successResponse(
        {
          verified: false,
          reason:   result.reason ?? 'wrong_code',
        },
        req,
      ),
    );
  },
);

/**
 * GET /api/v1/consultation/:sessionId/replay/status
 *
 * Returns `ReplayAvailability` shape:
 *   { available: boolean, reason?: string, source: 'twilio' | 'consult_voice',
 *     voice?: { durationSeconds, hasGaps, gapSeconds }, selfServeExpiresAt?: ISO, … }
 * bvr-16: browser voice answers from our storage; it is never "not ready".
 *
 * Same auth model as the mint route. Read-only; does NOT write an
 * audit row (preflight for the player UI).
 */
export const getReplayStatusHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const caller = await resolveReplayCaller(req, sessionId);

    const result = await getReplayAvailability({
      sessionId,
      requestingUserId: caller.userId,
      requestingRole:   caller.role,
    });

    res.status(200).json(
      successResponse(
        {
          available:           result.available,
          reason:              result.reason,
          // bvr-16: 'consult_voice' for browser voice from our storage.
          source:              result.source ?? 'twilio',
          voice:               result.voice,
          keepLocksAt:         result.keepLocksAt
            ? result.keepLocksAt.toISOString()
            : undefined,
          selfServeExpiresAt:  result.selfServeExpiresAt
            ? result.selfServeExpiresAt.toISOString()
            : undefined,
          hasVideo:            result.hasVideo ?? false,
          audioCompositions:   (result.audioCompositions ?? []).map((row) => ({
            compositionSid: row.compositionSid,
            startedAt: row.startedAt.toISOString(),
            durationSeconds: row.durationSeconds,
          })),
          videoCompositions:   (result.videoCompositions ?? []).map((row) => ({
            compositionSid: row.compositionSid,
            startedAt: row.startedAt.toISOString(),
            durationSeconds: row.durationSeconds,
          })),
        },
        req,
      ),
    );
  },
);

/**
 * GET /api/v1/consultation/:sessionId/replay/gaps
 *
 * rec-18 — ledger-derived gap list for the replay player. Dual-bearer
 * via `resolveReplayCaller` (same as status/mint). Both participants
 * may read. No writes.
 */
export const getRecordingGapsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const caller = await resolveReplayCaller(req, sessionId);
    const membership = await isSessionParticipant(sessionId, caller.userId);
    if (!membership.isParticipant) {
      throw new ForbiddenError('Not authorized to read this session');
    }

    const result = await listRecordingGaps(sessionId);

    res.status(200).json(successResponse(result, req));
  },
);

// ============================================================================
// Plan 07 · Task 32 — transcript PDF export
// ============================================================================

/**
 * Map `TranscriptExportErrorCode` to an HTTP status for the 
 * GET /transcript.pdf denial path.
 *
 *   - `not_a_participant`          → 403 (same as audio replay)
 *   - `session_not_ended`          → 409 (the resource is pre-terminal;
 *                                   retry when the consult ends)
 *   - `beyond_self_serve_window`   → 409 (temporally unavailable —
 *                                   contact support)
 *   - `revoked`                    → 410 Gone (regulatory tombstone;
 *                                   will not return)
 */
function transcriptErrorStatus(code: TranscriptExportErrorCode): number {
  switch (code) {
    case 'not_a_participant':
      return 403;
    case 'session_not_ended':
    case 'beyond_self_serve_window':
      return 409;
    case 'revoked':
      return 410;
    default:
      return 500;
  }
}

/**
 * POST /api/v1/consultation/:sessionId/transcript-token
 *
 * Body: `{ hmacToken }` (the HMAC consultation-token from the patient
 *                        join URL or the post-consult chat-history URL).
 * Auth: HMAC-only (no Authorization header needed); the HMAC IS the
 *       proof of authority. Same pattern as `replay-token` + 
 *       `chat-history-token` — verifies the HMAC, asserts the session's
 *       `appointmentId` matches, and mints a short-TTL (15 min)
 *       patient-scoped Supabase JWT that can access the transcript
 *       download route.
 *
 * **15-min TTL** (not 90-day like chat-history): transcript download is
 * a one-shot click event — not a readonly-browse surface. A short TTL
 * shrinks the blast radius if the JWT is captured by a share-link leak
 * (patient pastes the PDF URL into a group chat, etc.). Patients who
 * want to re-download after 15 min re-exchange from the original HMAC.
 *
 * Returns: `{ accessToken, expiresAt }`.
 *
 * @see `exchangeChatHistoryTokenHandler` — parallel design.
 */
export const exchangeTranscriptTokenHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const body = req.body as { hmacToken?: unknown; token?: unknown } | undefined;
    // Accept either `hmacToken` (Task 31 convention) or `token` (Task 29
    // convention) — the patient clients that already exist were built
    // against the Task 29 name. Taking both keeps the API palatable
    // without forcing a frontend bump.
    const rawToken = typeof body?.hmacToken === 'string'
      ? body.hmacToken
      : typeof body?.token === 'string'
        ? body.token
        : '';
    const hmacToken = rawToken.trim();
    if (!hmacToken) {
      throw new ValidationError('Body { hmacToken | token } is required');
    }

    const verified = verifyConsultationToken(hmacToken);

    const session = await findSessionById(sessionId);
    if (!session) {
      throw new NotFoundError('Consultation session not found');
    }
    if (session.appointmentId !== verified.appointmentId) {
      throw new UnauthorizedError('Token does not authorize this session');
    }

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const minted = mintScopedConsultationJwt({
      sub:       buildPatientSub(session.appointmentId),
      role:      'patient',
      sessionId: session.id,
      expiresAt,
    });

    logger.info(
      { correlationId, sessionId },
      'transcript-token: minted patient-scoped 15-min JWT',
    );

    res.status(200).json(
      successResponse(
        {
          accessToken: minted.token,
          expiresAt:   minted.expiresAt.toISOString(),
        },
        req,
      ),
    );
  },
);

/**
 * GET /api/v1/consultation/:sessionId/transcript.pdf
 *
 * Auth: doctor (Supabase Auth) OR patient (scoped JWT from
 *       `transcript-token` exchange). `resolveReplayCaller` handles
 *       both paths — Task 32 reuses Task 29's resolver verbatim because
 *       the auth surface is identical.
 *
 * Behaviour: calls `renderConsultTranscriptPdf` which runs the policy
 * pipeline → cache check → compose-if-miss → upload → mint signed URL
 * → write audit → fire notification. On success, returns JSON
 * `{ signedUrl, expiresAt, cacheHit, filename }`. The frontend does
 * `window.location.assign(signedUrl)` to trigger the download.
 *
 * Why JSON instead of a 302 redirect: this route is Bearer-authed. A
 * browser-initiated navigation (which is how downloads trigger save-
 * to-disk) does NOT replay the `Authorization` header, so sending the
 * user through this endpoint via `location.assign(thisUrl)` would fail
 * 401. Returning the signed URL as JSON lets the frontend navigate
 * directly to Supabase Storage, which doesn't need the Bearer header
 * (the signed URL carries its own token).
 *
 * On denial, returns a JSON error body — the frontend renders a toast
 * / empty state from the machine-readable code.
 *
 * Rate limiting: intentionally not added in v1. The service itself
 * cache-fronts heavy renders, and the abuse surface is limited (only
 * session participants can reach the service). A follow-up can add a
 * per-IP limiter if we see cost pressure.
 */
export const downloadTranscriptPdfHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const caller = await resolveReplayCaller(req, sessionId);

    try {
      const result = await renderConsultTranscriptPdf({
        sessionId,
        requestingUserId: caller.userId,
        requestingRole:   caller.role,
        correlationId,
      });
      res.status(200).json(
        successResponse(
          {
            signedUrl: result.signedUrl,
            expiresAt: result.expiresAt.toISOString(),
            cacheHit:  result.cacheHit,
            filename:  result.filename,
          },
          req,
        ),
      );
    } catch (err) {
      if (err instanceof TranscriptExportError) {
        const status = transcriptErrorStatus(err.code);
        res.status(status).json(
          errorResponse(
            { code: err.code, message: err.message, statusCode: status },
            req,
          ),
        );
        return;
      }
      throw err;
    }
  },
);

// ============================================================================
// Plan 08 · Task 41 — video-escalation HTTP surface
// ============================================================================

/**
 * POST /api/v1/consultation/:sessionId/video-escalation/request
 *
 * Doctor-only. Body: `{ presetReasonCode }` (optional informational
 * `doctorId` — must match the bearer JWT if present). A leftover `reason`
 * field is ignored — the service writes a server-authored canonical
 * string so doctor free text never lands in `video_escalation_audit`.
 * Returns `{ requestId, expiresAt, correlationId, attemptsUsed }` on 200.
 *
 * Error mapping (driven by the AppError subclass thrown by the service;
 * the global error handler already maps `statusCode` for anything not
 * caught here):
 *   · `AlreadyRecordingVideoError` / `SessionNotActiveError` → 409
 *   · `MaxAttemptsReachedError` / `CooldownInProgressError` /
 *     `PendingRequestExistsError`                            → 429
 *
 * The 429 for `CooldownInProgressError` includes `availableAt` so the
 * doctor UI can skip the round-trip to GET /video-escalation-state
 * right after the error.
 */
const requestVideoEscalationBodySchema = z.object({
  doctorId: z.string().trim().min(1).optional(),
  presetReasonCode: z.enum([
    'visible_symptom',
    'document_procedure',
    'patient_request',
    'other',
  ]),
  reason: z.string().optional(),
});

export const requestVideoEscalationHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required');
    }

    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const body = requestVideoEscalationBodySchema.parse(req.body ?? {});
    if (body.doctorId && body.doctorId !== userId) {
      throw new ForbiddenError('doctorId in body does not match authenticated user');
    }

    try {
      const result = await requestVideoEscalation({
        sessionId,
        doctorId:         userId,
        presetReasonCode: body.presetReasonCode,
        correlationId,
      });
      res.status(200).json(
        successResponse(
          {
            requestId:     result.requestId,
            expiresAt:     result.expiresAt,
            correlationId: result.correlationId,
            attemptsUsed:  result.attemptsUsed,
          },
          req,
        ),
      );
    } catch (err) {
      if (err instanceof CooldownInProgressError) {
        res.status(429).json(
          errorResponse(
            {
              code:       'CooldownInProgressError',
              message:    err.message,
              statusCode: 429,
            },
            req,
            { availableAt: err.availableAt },
          ),
        );
        return;
      }
      if (err instanceof MaxAttemptsReachedError) {
        res.status(429).json(
          errorResponse(
            { code: 'MaxAttemptsReachedError', message: err.message, statusCode: 429 },
            req,
          ),
        );
        return;
      }
      if (err instanceof PendingRequestExistsError) {
        res.status(429).json(
          errorResponse(
            { code: 'PendingRequestExistsError', message: err.message, statusCode: 429 },
            req,
          ),
        );
        return;
      }
      if (err instanceof AlreadyRecordingVideoError) {
        res.status(409).json(
          errorResponse(
            { code: 'AlreadyRecordingVideoError', message: err.message, statusCode: 409 },
            req,
          ),
        );
        return;
      }
      if (err instanceof SessionNotActiveError) {
        res.status(409).json(
          errorResponse(
            { code: 'SessionNotActiveError', message: err.message, statusCode: 409 },
            req,
          ),
        );
        return;
      }
      throw err;
    }
  },
);

/**
 * POST /api/v1/consultation/video-escalation-requests/:requestId/respond
 *
 * Patient-only. Body: `{ decision: 'allow' | 'decline' }`. Returns
 * `{ accepted, reason? }`. Uses the bearer JWT's `sub` as the patient
 * id; the service cross-checks against `session.patient_id` and
 * returns `{ accepted: false, reason: 'not_a_participant' }` on
 * mismatch.
 *
 * Always 200 — the response body's `accepted` field is the success
 * discriminator. The frontend uses this endpoint to collapse its own
 * modal state, not to make a product decision, so 200 with
 * `{ accepted: false, reason: 'already_timed_out' }` is more useful
 * than a 409 for error-surface simplicity.
 */
const respondVideoEscalationBodySchema = z.object({
  decision: z.enum(['allow', 'decline']),
});

export const respondVideoEscalationHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const bearerJwt = requireRecordingBearerJwt(req);

    const requestId = (req.params as { requestId?: string }).requestId?.trim();
    if (!requestId) {
      throw new ValidationError('requestId path param is required');
    }

    const { decision } = respondVideoEscalationBodySchema.parse(req.body ?? {});

    const result = await patientResponseToEscalation({
      requestId,
      bearerJwt,
      decision,
      correlationId,
    });

    res.status(200).json(successResponse(result, req));
  },
);

/**
 * GET /api/v1/consultation/:sessionId/video-escalation-state
 *
 * Doctor OR patient participant. Returns derived state
 * `{ state, recent }`. Read-only — no audit side effects.
 */
export const getVideoEscalationStateHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const bearerJwt = requireRecordingBearerJwt(req);
    await resolveRecordingCaller(sessionId, bearerJwt);

    const { state, recent } = await getVideoEscalationStateForSession({ sessionId });
    res.status(200).json(successResponse({ state, recent }, req));
  },
);

// Keep the request-level RBAC helper addressable for a future tightening
// pass (e.g. deriving sessionId from requestId without a second lookup).
// v1's respond-handler uses the service's internal `patientId` check.
void isSessionParticipantForRequest;

/**
 * POST /api/v1/consultation/:sessionId/video-escalation/revoke
 *
 * Plan 08 · Task 42 · Decision 10 LOCKED — patient-initiated revoke of
 * an in-flight video recording. Dual-bearer (rec-17): scoped consult
 * JWT or Supabase patient session. No `authenticateToken` — that
 * middleware cannot resolve `patient:{appointmentId}` subjects.
 *
 * Body: empty. Returns
 * `{ correlationId, status: 'revoked' | 'already_audio_only' }`.
 */
export const patientRevokeVideoHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';

    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const caller = await requirePatientRecordingCaller(req, sessionId);

    const result = await patientRevokeVideoMidCall({
      sessionId,
      patientId: caller.actorId,
      correlationId,
    });

    res.status(200).json(
      successResponse(
        {
          correlationId: result.correlationId,
          status:        result.status,
        },
        req,
      ),
    );
  },
);

const videoGrantPatientParamsSchema = z.object({
  sessionId: z.string().min(1),
});

/**
 * POST /api/v1/consultation/:sessionId/video-escalation/pause
 *
 * rec-24 — patient pauses video on the existing grant. Empty body.
 */
export const pauseVideoGrantHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const { sessionId } = videoGrantPatientParamsSchema.parse(req.params);
    const caller = await requirePatientRecordingCaller(req, sessionId);
    const result = await pauseVideoGrant({
      sessionId,
      patientId: caller.actorId,
      correlationId,
    });
    res.status(200).json(successResponse(result, req));
  },
);

/**
 * POST /api/v1/consultation/:sessionId/video-escalation/resume
 *
 * rec-24 — resume the same grant. No consent, no new row.
 */
export const resumeVideoGrantHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const { sessionId } = videoGrantPatientParamsSchema.parse(req.params);
    const caller = await requirePatientRecordingCaller(req, sessionId);
    const result = await resumeVideoGrant({
      sessionId,
      patientId: caller.actorId,
      correlationId,
    });
    res.status(200).json(successResponse(result, req));
  },
);

const offerVideoRecordingParamsSchema = z.object({
  sessionId: z.string().min(1),
});

/**
 * POST /api/v1/consultation/:sessionId/video-escalation/offer
 *
 * rec-25 / REC-D12 — patient offers video without being asked.
 * Self-consenting: no modal. Empty body. Service re-checks the caller
 * is the session patient. Returns 200 with
 * `{ status: 'started' | 'already_recording', ... }`.
 */
export const offerVideoRecordingHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const { sessionId } = offerVideoRecordingParamsSchema.parse(req.params);
    const caller = await requirePatientRecordingCaller(req, sessionId);

    const result = await offerVideoRecording({
      sessionId,
      patientId: caller.actorId,
      correlationId,
    });

    res.status(200).json(successResponse(result, req));
  },
);

const extendVideoGrantParamsSchema = z.object({
  sessionId: z.string().min(1),
});

/**
 * POST /api/v1/consultation/:sessionId/video-escalation/extend
 *
 * rec-22 — doctor spends the single 120s grant extension. Empty body.
 * Server is the gate (atomic `grant_extended_at IS NULL`).
 */
export const extendVideoGrantHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required');
    }

    const { sessionId } = extendVideoGrantParamsSchema.parse(req.params);

    const result = await extendVideoGrant({
      sessionId,
      doctorId: userId,
      correlationId,
    });

    res.status(200).json(successResponse(result, req));
  },
);

// ============================================================================
// Sub-batch D · task-video-D1 — post-call summary aggregator.
//
//   GET    /api/v1/consultation/:sessionId/post-call-summary
//          → getPostCallSummaryHandler
//
// Auth: Bearer JWT — accepts EITHER a doctor's Supabase JWT OR a
// scoped patient/extra_participant JWT whose `session_id` claim
// matches the path-param. The service layer (`resolveCaller` in
// `post-call-summary-service.ts`) does the discrimination.
//
// Returns: PostCallSummaryDto (modality / status / duration /
// counterparty / attachments + snapshots counts / Rx-sent + id /
// recording status).
//
// @see backend/src/services/post-call-summary-service.ts
// @see docs/Work/Daily-plans/April 2026/28-04-2026/Tasks/task-video-D1-post-call-summary.md
// ============================================================================

export const getPostCallSummaryHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }

    const authHeader =
      req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const summary = await getPostCallSummary({
      sessionId,
      bearerJwt,
      correlationId,
    });

    res.status(200).json(successResponse(summary, req));
  },
);

// ============================================================================
// Sub-batch D · task-video-D3 — snapshot review-and-attach handlers
//
// Three doctor-only endpoints under the existing consultation router:
//
//   GET    /api/v1/consultation/:sessionId/snapshots
//          → listSnapshotsHandler — gallery feed for <SnapshotReviewPanel>.
//
//   POST   /api/v1/consultation/:sessionId/snapshots/:snapshotId/attach-to-section
//          → attachSnapshotToSectionHandler — assigns a canonical
//            SOAP-style section to the snapshot row's metadata.
//
//   POST   /api/v1/consultation/:sessionId/snapshots/:snapshotId/discard
//          → discardSnapshotHandler — soft-deletes via metadata.discarded_at.
//
// Auth — doctor's Supabase JWT only. The service layer
// (`snapshot-review-service.ts#resolveDoctorForSession`) rejects any
// non-doctor caller, so we don't need a separate auth gate at the
// route level. Why not register this on the existing
// `authenticateToken` middleware? Two reasons:
//
//   1. The neighboring snapshot-capture route (POST snapshots) does
//      its own auth at the service boundary (because patients are
//      allowed to capture their own tile and they carry our scoped
//      JWT, not a real Supabase user JWT). Keeping the review path
//      symmetrical with capture means one auth model per resource.
//
//   2. Doctor-only is enforced inside the service, not at the
//      middleware, so there's only one source of truth on who-can-do-
//      what. If a future patient self-serve "discard my own snapshot"
//      affordance lands, we relax in one place.
// ============================================================================

export const listSnapshotsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const sessionId = (req.params as { sessionId?: string }).sessionId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }
    const authHeader =
      req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    // Default `includeDiscarded=true` so the doctor can see soft-
    // discarded rows + (in a future v2) restore them. Frontend can
    // pass `?includeDiscarded=false` to hide the discarded subset
    // for the gallery render path.
    const includeDiscardedRaw = (req.query.includeDiscarded ?? '') as string;
    const includeDiscarded =
      includeDiscardedRaw === ''
        ? true
        : includeDiscardedRaw === 'true' || includeDiscardedRaw === '1';

    const items = await listSnapshots({
      sessionId,
      bearerJwt,
      correlationId,
      includeDiscarded,
    });
    res.status(200).json(successResponse({ items }, req));
  },
);

export const attachSnapshotToSectionHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const params = req.params as {
      sessionId?: string;
      snapshotId?: string;
    };
    const sessionId = params.sessionId?.trim();
    const snapshotId = params.snapshotId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }
    if (!snapshotId) {
      throw new ValidationError('snapshotId path param is required');
    }

    const body = req.body as { section?: unknown } | undefined;
    if (!body || typeof body !== 'object') {
      throw new ValidationError('JSON body is required');
    }
    if (!isClinicalSection(body.section)) {
      throw new ValidationError(
        "section must be 'Subjective' | 'Objective' | 'Assessment' | 'Plan' | 'Attachments'",
      );
    }

    const authHeader =
      req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const updated = await attachSnapshotToSection({
      sessionId,
      snapshotId,
      section: body.section,
      bearerJwt,
      correlationId,
    });
    res.status(200).json(successResponse(updated, req));
  },
);

export const discardSnapshotHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const correlationId = req.correlationId || 'unknown';
    const params = req.params as {
      sessionId?: string;
      snapshotId?: string;
    };
    const sessionId = params.sessionId?.trim();
    const snapshotId = params.snapshotId?.trim();
    if (!sessionId) {
      throw new ValidationError('sessionId path param is required');
    }
    if (!snapshotId) {
      throw new ValidationError('snapshotId path param is required');
    }

    const authHeader =
      req.header('authorization') || req.header('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedError('Bearer token is required');
    }
    const bearerJwt = authHeader.slice(7).trim();

    const updated = await discardSnapshot({
      sessionId,
      snapshotId,
      bearerJwt,
      correlationId,
    });
    res.status(200).json(successResponse(updated, req));
  },
);
