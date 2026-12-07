/**
 * Cron Routes (e-task-5)
 *
 * HTTP endpoints for scheduled jobs (e.g. Render Cron).
 * Secured by CRON_SECRET (Authorization: Bearer <secret> or X-Cron-Secret header).
 */

import { Router, Request, Response } from 'express';
import { DateTime } from 'luxon';
import { env } from '../config/env';
import { processBatchedPayouts } from '../services/payout-service';
import { runStaffReviewTimeoutJob } from '../services/service-staff-review-service';
import { runBookingReviewSlaAlertJob } from '../services/booking-review-sla-alert-service';
import { runStablePatternDetectionJob } from '../services/service-match-learning-policy-service';
import { runAbandonedBookingReminderJob } from '../services/abandoned-booking-reminder';
import { runConsultationPrePingJob } from '../services/consultation-pre-ping-job';
import { runConsultationCheckinJob } from '../services/consultation-checkin-job';
import { runAccountDeletionFinalizeJob } from '../workers/account-deletion-cron';
import { runRecordingArchivalJob } from '../workers/recording-archival-cron';
import { runDashboardEventsRetentionJob } from '../workers/dashboard-events-retention-cron';
import { deleteExpiredPatientMessageRecords } from '../services/patient-message-record-service';
import { runInstagramTokenHealthJob } from '../workers/instagram-token-health-cron';
import { runSocialCardPublishJob } from '../services/social-card-publish-service';
import { runOutboundSpikeJob } from '../workers/outbound-spike-cron';
import { runGhostAccountSweepJob } from '../workers/ghost-account-sweep-cron';
import { runVoiceTranscriptionJob } from '../workers/voice-transcription-worker';
import { runVideoEscalationTimeoutJob } from '../workers/video-escalation-timeout-worker';
import { runVideoGrantExpiryJob } from '../workers/video-grant-expiry-worker';
import { runVoiceCaptureFinishJob } from '../services/consult-voice/service';
import { runVoiceCleanupJob } from '../workers/consult-voice-cleanup-worker';
import { runRecordingAutoResumeJob } from '../workers/recording-auto-resume-worker';
import { runRecordingOrphanReconcileJob } from '../workers/recording-orphan-reconciliation-worker';
import { runModalityPendingTimeoutJob } from '../workers/modality-pending-timeout-worker';
import { runModalityRefundRetryJob } from '../workers/modality-refund-retry-worker';
import { logger } from '../config/logger';

const router = Router();
const IST = 'Asia/Kolkata';

function axiosStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { status?: number } }).response;
    return response?.status;
  }
  return undefined;
}

function verifyCronAuth(req: Request): boolean {
  const secret = env.CRON_SECRET;
  if (!secret) {
    return false;
  }
  const authHeader = req.headers.authorization;
  const cronSecret = req.headers['x-cron-secret'] as string | undefined;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : cronSecret;
  return !!token && token === secret;
}

/**
 * POST /cron/payouts/schedule/:schedule
 *
 * Deprecated no-op (billing P0). Service returns skipped: deprecated.
 * Route stays mounted so external cron does not 404.
 */
router.post('/payouts/schedule/:schedule', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const schedule = req.params.schedule as 'daily' | 'weekly' | 'monthly';
  if (!['daily', 'weekly', 'monthly'].includes(schedule)) {
    return res.status(400).json({
      success: false,
      error: { code: 'ValidationError', message: 'schedule must be daily, weekly, or monthly' },
    });
  }

  const correlationId = `cron-${schedule}-${Date.now()}`;

  try {
    const result = await processBatchedPayouts(schedule, correlationId);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, schedule, error: msg }, 'Cron payout schedule failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Batch payout failed' },
    });
  }
});

/**
 * POST /cron/payouts
 *
 * Deprecated no-op (billing P0). Still auth-gated; service does not transfer.
 */
router.post('/payouts', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-${Date.now()}`;
  const now = DateTime.now().setZone(IST);
  const isMonday = now.weekday === 1;
  const isFirstOfMonth = now.day === 1;

  const schedules: Array<'daily' | 'weekly' | 'monthly'> = ['daily'];
  if (isMonday) schedules.push('weekly');
  if (isFirstOfMonth) schedules.push('monthly');

  const results: Array<{
    schedule: string;
    doctorsProcessed: number;
    paymentsProcessed: number;
    paymentsSkipped: number;
    paymentsFailed: number;
  }> = [];

  try {
    for (const schedule of schedules) {
      const r = await processBatchedPayouts(schedule, correlationId);
      results.push(r);
    }

    return res.status(200).json({
      success: true,
      data: {
        ranAt: now.toISO(),
        schedulesProcessed: schedules,
        results,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron payouts failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Batch payout failed' },
    });
  }
});

/**
 * POST /cron/staff-review-timeouts
 *
 * ARM-08: close expired pending staff service-review rows and send at-most-once Instagram notify where applicable.
 * Schedule externally (e.g. every 15 minutes UTC) with same CRON_SECRET as payouts.
 */
router.post('/staff-review-timeouts', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-staff-review-timeout-${Date.now()}`;

  try {
    const data = await runStaffReviewTimeoutJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron staff review timeouts failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Staff review timeout job failed' },
    });
  }
});

/**
 * POST /cron/booking-review-sla-alerts
 *
 * Alerts v2 · alr2-04 (OQ-2 LOCKED: cron route, not in-process interval).
 * Notify-only scan: emit `booking_review_sla_breach` for pending reviews
 * past `sla_deadline_at`. Does NOT close/timeout the review (that stays
 * on `/cron/staff-review-timeouts`).
 * Schedule externally every ~15 minutes UTC with the same CRON_SECRET.
 */
router.post('/booking-review-sla-alerts', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-booking-review-sla-alert-${Date.now()}`;

  try {
    const data = await runBookingReviewSlaAlertJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron booking-review SLA alerts failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Booking-review SLA alert job failed' },
    });
  }
});

/**
 * POST /cron/dashboard-events-retention
 *
 * Alerts v2 · alr2-05 (ALR2-D8 / OQ-3 LOCKED: 90 days).
 * Deletes acknowledged `doctor_dashboard_events` older than
 * `DASHBOARD_EVENTS_RETENTION_DAYS`. Unread rows always survive.
 * Service-role delete (admin client bypasses RLS; no DELETE policy).
 * Schedule externally **once per day** (e.g. ~03:00 IST) with the
 * same CRON_SECRET as payouts.
 */
router.post('/dashboard-events-retention', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-dashboard-events-retention-${Date.now()}`;

  try {
    const data = await runDashboardEventsRetentionJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron dashboard-events retention failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Dashboard-events retention job failed' },
    });
  }
});

/**
 * POST /cron/patient-message-retention
 * Deletes message metadata older than PATIENT_MESSAGE_RECORD_RETENTION_DAYS.
 */
router.post('/patient-message-retention', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }
  const correlationId = `cron-patient-message-retention-${Date.now()}`;
  try {
    const deleted = await deleteExpiredPatientMessageRecords(env.PATIENT_MESSAGE_RECORD_RETENTION_DAYS);
    logger.info({ correlationId, deleted }, 'Patient message retention finished');
    return res.status(200).json({ success: true, data: { deleted } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Patient message retention failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Patient message retention failed' },
    });
  }
});

/**
 * POST /cron/instagram-token-health
 *
 * ilr-04: Proactive Instagram token health sweep for connected doctors + email
 * reconnect nudge on transition into reconnectRecommended.
 * Schedule externally **once per day** with the same CRON_SECRET.
 */
router.post('/instagram-token-health', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-instagram-token-health-${Date.now()}`;

  try {
    const data = await runInstagramTokenHealthJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron Instagram token health failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Instagram token health job failed' },
    });
  }
});

/**
 * POST /cron/social-card-publish
 *
 * Sends Ready cards whose time has arrived. Schedule every minute with CRON_SECRET.
 * Logs counts and status codes only.
 */
router.post('/social-card-publish', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-social-card-publish-${Date.now()}`;

  try {
    const data = await runSocialCardPublishJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const status = axiosStatus(err);
    logger.error({ correlationId, status }, 'Cron social card publish failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Social card publish job failed' },
    });
  }
});

/**
 * POST /cron/social-card-nudge
 *
 * Emails a person when a review line has sat unread for 10 minutes.
 * Schedule every 5 minutes with CRON_SECRET. Logs the count only.
 */
router.post('/social-card-nudge', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-social-card-nudge-${Date.now()}`;

  try {
    const { runSocialCardNudgeJob } = await import('../services/social-card-nudge-service');
    const data = await runSocialCardNudgeJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const status = axiosStatus(err);
    logger.error({ correlationId, status }, 'Cron social card nudge failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Social card nudge job failed' },
    });
  }
});

/**
 * POST /cron/outbound-spike
 *
 * Count recent Meta send_message failures per doctor. Email founder and
 * optionally auto-pause that doctor's Instagram receptionist.
 * Schedule externally **every 10 minutes** with the same CRON_SECRET.
 */
router.post('/outbound-spike', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-outbound-spike-${Date.now()}`;

  try {
    const data = await runOutboundSpikeJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron outbound spike failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Outbound spike job failed' },
    });
  }
});

/**
 * POST /cron/ghost-account-sweep
 *
 * auth-v2 · Model C. Prunes abandoned `auth.users` rows created by the single
 * passwordless door (Google / Email OTP create-on-first-auth) that never
 * completed onboarding, never engaged verification, and hold no data. Ships
 * DARK — dry-run unless `GHOST_ACCOUNT_SWEEP_ENABLED === 'true'`. Deletion is
 * irreversible (service-role `auth.admin.deleteUser`, FK CASCADE). Schedule
 * externally **once per day** (off-peak) with the same CRON_SECRET.
 */
router.post('/ghost-account-sweep', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-ghost-account-sweep-${Date.now()}`;

  try {
    const data = await runGhostAccountSweepJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron ghost-account sweep failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Ghost-account sweep job failed' },
    });
  }
});

/**
 * POST /cron/learning-policy-detection
 *
 * learn-04: RPC stable_reassignment_pattern_candidates + insert pending policy suggestions.
 * Schedule daily (or weekly) with same CRON_SECRET as payouts.
 */
router.post('/learning-policy-detection', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-learning-policy-${Date.now()}`;

  try {
    const data = await runStablePatternDetectionJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron learning policy detection failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Learning policy detection job failed' },
    });
  }
});

/**
 * POST /cron/abandoned-booking-reminders
 *
 * Send one-time reminder DM ~1 hour after booking link was sent with no payment.
 * Schedule externally (e.g. every 10 minutes) with same CRON_SECRET.
 */
/**
 * POST /cron/consultation-pre-ping
 *
 * Plan 04 · Task 18 — Pre-consult provisioning + patient fan-out for text
 * consults. Schedule externally **every minute** with the same
 * CRON_SECRET as payouts.
 *
 * Each tick: looks at text appointments inside the next
 * `CONSULTATION_PRE_PING_LEAD_MINUTES` window (default 5 min), creates a
 * `consultation_sessions` row via the facade if missing, and fires
 * `sendConsultationReadyToPatient` (DM + email + SMS, with dedup so
 * re-runs don't spam).
 *
 * Idempotent — safe to re-run / overlap. See `consultation-pre-ping-job.ts`.
 */
router.post('/consultation-pre-ping', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-consult-pre-ping-${Date.now()}`;

  try {
    const data = await runConsultationPrePingJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron consultation pre-ping failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Consultation pre-ping job failed' },
    });
  }
});

/**
 * POST /cron/consultation-checkin
 *
 * Pre-visit ladder (crc-03 + reminders):
 *   T−24h soft reminder (no link), T−30 check-in, T−15 / T−5 nudges,
 *   T=0 starting-now (link; skip if patient already Waiting).
 * Also driven in-process by `startPrevisitNotifyWorker` (prod default on;
 * `PREVISIT_NOTIFY_WORKER_ENABLED=true` locally). This HTTP route remains
 * for Render Cron / manual ops. Does not create Twilio rooms.
 */
router.post('/consultation-checkin', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-consult-checkin-${Date.now()}`;

  try {
    const data = await runConsultationCheckinJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron consultation check-in failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Consultation check-in job failed' },
    });
  }
});

router.post('/abandoned-booking-reminders', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-abandoned-booking-${Date.now()}`;

  try {
    const data = await runAbandonedBookingReminderJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron abandoned booking reminders failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Abandoned booking reminder job failed' },
    });
  }
});

/**
 * POST /cron/account-deletion-finalize
 *
 * Plan 02 · Task 33 — finalize patient account-deletion requests whose
 * grace window has expired. Writes `signed_url_revocation` rows,
 * scrubs patient PII, sends the explainer DM, and stamps the audit
 * row. Idempotent per patient. Schedule externally **once per day**
 * (e.g. 02:30 IST) with the same CRON_SECRET as the payouts job.
 *
 * A per-row error is logged and counted in `failed`; the job as a
 * whole returns HTTP 200 unless the initial scan itself fails. Ops
 * dashboards should alert on `data.failed > 0`.
 */
router.post('/account-deletion-finalize', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-account-deletion-${Date.now()}`;

  try {
    const data = await runAccountDeletionFinalizeJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron account-deletion finalize failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Account-deletion finalize job failed' },
    });
  }
});

/**
 * POST /cron/recording-archival
 *
 * Plan 02 · Task 34 — nightly two-phase archival.
 *
 *   1. Hide phase: flips `patient_self_serve_visible` FALSE on
 *      artifacts past their 90-day TTL. Always real.
 *   2. Hard-delete phase: removes storage objects past the regulatory
 *      retention window. Dry-run unless
 *      `ARCHIVAL_HARD_DELETE_ENABLED === 'true'`.
 *
 * Per-row failures are counted in the response payload. Schedule
 * externally ~02:45 IST daily with the same CRON_SECRET as the other
 * cron routes. Ops alerts on `hidePhase.error` or `deletePhase.error`
 * being present, or on candidates-without-matching-mutations
 * (`hide.candidates > 0 && hide.hidden == 0`) once hard-delete is
 * enabled.
 */
router.post('/recording-archival', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-recording-archival-${Date.now()}`;

  try {
    const data = await runRecordingArchivalJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron recording archival failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Recording archival job failed' },
    });
  }
});

/**
 * POST /cron/voice-transcription
 *
 * Plan 05 · Task 25 — post-consult voice transcription polling worker.
 *
 * Each tick:
 *   1. Pulls up to `VOICE_TRANSCRIPTION_WORKER_BATCH_SIZE` queued rows
 *      (oldest first, backoff-aware).
 *   2. Resolves the Twilio audio Composition; rows whose Composition
 *      hasn't been finalised yet are left queued and counted in
 *      `notYetReady`.
 *   3. Runs the selected provider (Whisper / Deepgram), persists the
 *      transcript + cost telemetry, and emits the structured
 *      `'voice-transcription: completed'` log line.
 *
 * Schedule externally **every minute** (or every 30s if latency matters)
 * with the same CRON_SECRET as the other cron routes. Per-row failures
 * are counted in the response; the HTTP call returns 200 with totals so
 * Render Cron doesn't spam alerts on transient provider blips. Ops
 * dashboards alert on `failed > 0 && processed === 0` or on the
 * `'voice-transcription-worker: retry cap hit'` log signal.
 */
router.post('/voice-transcription', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-voice-transcription-${Date.now()}`;

  try {
    const data = await runVoiceTranscriptionJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron voice transcription failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Voice transcription job failed' },
    });
  }
});

/**
 * POST /cron/video-escalation-timeout
 *
 * Plan 08 · Task 41 — close `video_escalation_audit` rows whose 60s
 * patient-consent window has elapsed without a response (flips
 * `patient_response` to `'timeout'`). Designed to be safe under
 * concurrent runs (atomic UPDATE with `patient_response IS NULL`
 * predicate); cron ticks every 5s so timeouts fire at 60–65s worst
 * case. Same CRON_SECRET gating as the other jobs.
 */
router.post('/video-escalation-timeout', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-video-escalation-timeout-${Date.now()}`;

  try {
    const data = await runVideoEscalationTimeoutJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron video escalation timeout failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Video escalation timeout job failed' },
    });
  }
});

/**
 * POST /cron/video-grant-expiry
 *
 * rec-22 — auto-revert elapsed video grants to audio-only. Tick every
 * 5s next to the consent-timeout job. Concurrent ticks are safe
 * (atomic stamp on `revoked_at IS NULL` + `grant_expires_at <= cutoff`).
 * Same CRON_SECRET gate.
 */
router.post('/video-grant-expiry', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-video-grant-expiry-${Date.now()}`;

  try {
    const data = await runVideoGrantExpiryJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron video grant expiry failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Video grant expiry job failed' },
    });
  }
});

/**
 * POST /cron/voice-capture-finish
 *
 * browser-recording bvr-09 §4.2 — join the pieces of captures whose
 * consult ended more than two minutes ago and that nobody finished.
 * Tick every minute. No-op unless RECORDING_MODE=browser. Concurrent
 * ticks are safe (state moves capturing → awaiting_choice only once).
 */
router.post('/voice-capture-finish', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-voice-capture-finish-${Date.now()}`;

  try {
    const data = await runVoiceCaptureFinishJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron voice capture finish failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Voice capture finish job failed' },
    });
  }
});

/**
 * POST /cron/voice-cleanup
 *
 * browser-recording bvr-14 — the 24-hour clean-up of consult voice: lock
 * choices whose 24 hours are up, delete for real every file the doctor did
 * not keep or the patient withdrew, finish abandoned captures, sweep
 * leftover pieces, and log an error for any not-kept file still held 26
 * hours after its consult (BC-10). Never touches a kept file.
 *
 * Tick every 15 minutes (at least hourly). Locking and deleting run in
 * every RECORDING_MODE; only finishing captures needs browser mode. Does
 * not read ARCHIVAL_HARD_DELETE_ENABLED (BC-9). Concurrent ticks are safe. Answers 500 when a whole step failed,
 * so the scheduler shows the failure.
 */
router.post('/voice-cleanup', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-voice-cleanup-${Date.now()}`;

  try {
    const data = await runVoiceCleanupJob(correlationId);
    if (data.phaseErrors.length > 0) {
      return res.status(500).json({
        success: false,
        error: { code: 'InternalError', message: 'Voice clean-up job failed' },
      });
    }
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron voice clean-up failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Voice clean-up job failed' },
    });
  }
});

/**
 * POST /cron/recording-auto-resume
 *
 * rec-16 — resume open pauses whose `auto_resume_at` has passed.
 * Tick every 15s (`RECORDING_AUTO_RESUME_TICK_SECONDS`). The policy
 * bound is 5 minutes, so worst-case overshoot is one tick (5:00–5:15).
 * Coarser than the 5s escalation worker because a late resume is
 * recoverable and a 5s poll of a growing governance table is not
 * justified. Same CRON_SECRET gate. Concurrent ticks are safe
 * (atomic claim; loser counts as `raced`).
 */
router.post('/recording-auto-resume', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-recording-auto-resume-${Date.now()}`;

  try {
    const data = await runRecordingAutoResumeJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron recording auto-resume failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Recording auto-resume job failed' },
    });
  }
});

/**
 * POST /cron/recording-orphan-reconcile
 *
 * rec-20 — close orphan `attempted` ledger rows older than the
 * 5-minute SLA (`RECORDING_AUDIT_ORPHAN_SLA_MS`). Tick every 60s
 * (`RECORDING_ORPHAN_RECONCILE_TICK_SECONDS`). Worst-case lag after
 * the SLA is one tick (5:00–6:00). Far coarser than the 5s
 * escalation worker: this job reads Twilio once per orphan and
 * sweeps a growing governance table. Same CRON_SECRET gate.
 * Concurrent ticks are safe (atomic claim; loser counts as `raced`).
 * Observe-only — no Recording Rules writes.
 */
router.post('/recording-orphan-reconcile', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-recording-orphan-reconcile-${Date.now()}`;

  try {
    const data = await runRecordingOrphanReconcileJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron recording orphan reconcile failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Recording orphan reconcile job failed' },
    });
  }
});

/**
 * POST /cron/modality-pending-timeout
 *
 * Plan 09 · Task 47 — close `modality_change_pending_requests` rows
 * whose 90s (patient-upgrade) or 60s (doctor-upgrade) window has
 * elapsed without a counter-party response (flips `response` to
 * `'timeout'`). Safe under concurrent runs (atomic UPDATE with
 * `response IS NULL` predicate); schedule every 5s so timeouts fire
 * at 60-65s / 90-95s worst case. Same CRON_SECRET gating as the
 * other jobs.
 */
router.post('/modality-pending-timeout', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-modality-pending-timeout-${Date.now()}`;

  try {
    const data = await runModalityPendingTimeoutJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron modality pending timeout failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Modality pending timeout job failed' },
    });
  }
});

/**
 * POST /cron/modality-refund-retry
 *
 * Plan 09 Task 49 refund retry worker. Run every 15 minutes by the
 * cron provider. Scans `consultation_modality_history` rows where
 * `billing_action='auto_refund_downgrade' AND razorpay_refund_id IS NULL`
 * and retries the Razorpay refund with exponential backoff
 * (1m → 5m → 15m → 1h → 6h → 24h). After 6 failed attempts the row is
 * sentinelled (`refund_retry_count=99`) + an `admin_payment_alerts`
 * row is written for ops follow-up.
 */
router.post('/modality-refund-retry', async (req: Request, res: Response) => {
  if (!verifyCronAuth(req)) {
    return res.status(401).json({
      success: false,
      error: { code: 'Unauthorized', message: 'Invalid or missing cron secret' },
    });
  }

  const correlationId = `cron-modality-refund-retry-${Date.now()}`;

  try {
    const data = await runModalityRefundRetryJob(correlationId);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error({ correlationId, error: msg }, 'Cron modality refund retry failed');
    return res.status(500).json({
      success: false,
      error: { code: 'InternalError', message: 'Modality refund retry job failed' },
    });
  }
});

export default router;
