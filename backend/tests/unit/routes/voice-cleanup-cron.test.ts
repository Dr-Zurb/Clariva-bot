/**
 * Cron route tests for POST /cron/voice-cleanup (browser-recording bvr-14).
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Request, Response } from 'express';

jest.mock('../../../src/config/env', () => ({
  env: { CRON_SECRET: 'test-cron-secret' },
}));

jest.mock('../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

jest.mock('../../../src/services/payout-service', () => ({
  processBatchedPayouts: jest.fn(),
}));
jest.mock('../../../src/services/service-staff-review-service', () => ({
  runStaffReviewTimeoutJob: jest.fn(),
}));
jest.mock('../../../src/services/booking-review-sla-alert-service', () => ({
  runBookingReviewSlaAlertJob: jest.fn(),
}));
jest.mock('../../../src/services/service-match-learning-policy-service', () => ({
  runStablePatternDetectionJob: jest.fn(),
}));
jest.mock('../../../src/services/abandoned-booking-reminder', () => ({
  runAbandonedBookingReminderJob: jest.fn(),
}));
jest.mock('../../../src/services/consultation-pre-ping-job', () => ({
  runConsultationPrePingJob: jest.fn(),
}));
jest.mock('../../../src/services/consultation-checkin-job', () => ({
  runConsultationCheckinJob: jest.fn(),
}));
jest.mock('../../../src/workers/recording-auto-resume-worker', () => ({
  runRecordingAutoResumeJob: jest.fn(),
}));
jest.mock('../../../src/workers/recording-orphan-reconciliation-worker', () => ({
  runRecordingOrphanReconcileJob: jest.fn(),
}));
jest.mock('../../../src/workers/account-deletion-cron', () => ({
  runAccountDeletionFinalizeJob: jest.fn(),
}));
jest.mock('../../../src/workers/recording-archival-cron', () => ({
  runRecordingArchivalJob: jest.fn(),
}));
jest.mock('../../../src/workers/dashboard-events-retention-cron', () => ({
  runDashboardEventsRetentionJob: jest.fn(),
}));
jest.mock('../../../src/workers/instagram-token-health-cron', () => ({
  runInstagramTokenHealthJob: jest.fn(),
}));
jest.mock('../../../src/workers/outbound-spike-cron', () => ({
  runOutboundSpikeJob: jest.fn(),
}));
jest.mock('../../../src/workers/ghost-account-sweep-cron', () => ({
  runGhostAccountSweepJob: jest.fn(),
}));
jest.mock('../../../src/services/patient-message-record-service', () => ({
  deleteExpiredPatientMessageRecords: jest.fn(),
}));
jest.mock('../../../src/services/social-card-publish-service', () => ({
  runSocialCardPublishJob: jest.fn(),
}));
jest.mock('../../../src/services/consult-voice/service', () => ({
  runVoiceCaptureFinishJob: jest.fn(),
}));
const mockRunJob = jest.fn<(...args: unknown[]) => Promise<{ phaseErrors: string[]; deleted: { notKept: number } }>>();
jest.mock('../../../src/workers/consult-voice-cleanup-worker', () => ({
  runVoiceCleanupJob: (...a: unknown[]) => mockRunJob(...a),
}));
jest.mock('../../../src/workers/voice-transcription-worker', () => ({
  runVoiceTranscriptionJob: jest.fn(),
}));
jest.mock('../../../src/workers/video-escalation-timeout-worker', () => ({
  runVideoEscalationTimeoutJob: jest.fn(),
}));
jest.mock('../../../src/workers/video-grant-expiry-worker', () => ({
  runVideoGrantExpiryJob: jest.fn(),
}));
jest.mock('../../../src/workers/modality-pending-timeout-worker', () => ({
  runModalityPendingTimeoutJob: jest.fn(),
}));
jest.mock('../../../src/workers/modality-refund-retry-worker', () => ({
  runModalityRefundRetryJob: jest.fn(),
}));

import cronRouter from '../../../src/routes/cron';

type Layer = {
  route?: {
    path: string;
    methods: Record<string, boolean>;
    stack: Array<{ handle: (req: Request, res: Response) => unknown }>;
  };
};

function getHandler(): (req: Request, res: Response) => Promise<unknown> {
  const stack = (cronRouter as unknown as { stack: Layer[] }).stack;
  const layer = stack.find((l) => l.route?.path === '/voice-cleanup' && l.route.methods.post === true);
  if (!layer?.route?.stack[0]?.handle) throw new Error('POST /voice-cleanup handler not found');
  return layer.route.stack[0].handle as (req: Request, res: Response) => Promise<unknown>;
}

function call(headers: Record<string, string>) {
  const out = { status: 0, body: undefined as unknown };
  const res = {
    status(code: number) {
      out.status = code;
      return res;
    },
    json(body: unknown) {
      out.body = body;
      return res;
    },
  } as unknown as Response;
  const req = { headers, method: 'POST', url: '/cron/voice-cleanup' } as unknown as Request;
  return getHandler()(req, res).then(() => out);
}

describe('POST /cron/voice-cleanup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRunJob.mockResolvedValue({ phaseErrors: [], deleted: { notKept: 1 } });
  });

  it('refuses a missing or wrong cron secret and does not run the job', async () => {
    expect((await call({})).status).toBe(401);
    expect((await call({ authorization: 'Bearer wrong' })).status).toBe(401);
    expect(mockRunJob).not.toHaveBeenCalled();
  });

  it('runs the job and returns its totals', async () => {
    const out = await call({ authorization: 'Bearer test-cron-secret' });
    expect(out.status).toBe(200);
    expect(out.body).toEqual({ success: true, data: { phaseErrors: [], deleted: { notKept: 1 } } });
    expect(String(mockRunJob.mock.calls[0]?.[0])).toMatch(/^cron-voice-cleanup-/);
  });

  it('answers 500 when a whole step failed, so the scheduler shows it', async () => {
    mockRunJob.mockResolvedValue({ phaseErrors: ['delete'], deleted: { notKept: 0 } });
    const out = await call({ authorization: 'Bearer test-cron-secret' });
    expect(out.status).toBe(500);
    expect(out.body).toMatchObject({ success: false, error: { code: 'InternalError' } });
  });

  it('answers 500 when the job throws', async () => {
    mockRunJob.mockRejectedValue(new Error('boom'));
    expect((await call({ authorization: 'Bearer test-cron-secret' })).status).toBe(500);
  });
});
