/**
 * POST /cron/social-card-nudge refuses a missing secret.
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
jest.mock('../../../src/services/social-card-publish-service', () => ({
  runSocialCardPublishJob: jest.fn(),
}));
jest.mock('../../../src/workers/outbound-spike-cron', () => ({
  runOutboundSpikeJob: jest.fn(),
}));
jest.mock('../../../src/workers/ghost-account-sweep-cron', () => ({
  runGhostAccountSweepJob: jest.fn(),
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

const mockRunJob = jest.fn<(...args: unknown[]) => Promise<{ sent: number }>>();
jest.mock('../../../src/services/social-card-nudge-service', () => ({
  runSocialCardNudgeJob: (...args: unknown[]) => mockRunJob(...args),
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
  const layer = stack.find(
    (item) => item.route?.path === '/social-card-nudge' && item.route.methods.post === true
  );
  if (!layer?.route?.stack[0]?.handle) {
    throw new Error('POST /social-card-nudge handler not found');
  }
  return layer.route.stack[0].handle as (req: Request, res: Response) => Promise<unknown>;
}

function makeRes(): { res: Response; getStatus: () => number; getPayload: () => unknown } {
  const out = { statusCode: 0, payload: undefined as unknown };
  const res = {
    status(code: number) {
      out.statusCode = code;
      return res;
    },
    json(body: unknown) {
      out.payload = body;
      return res;
    },
  } as unknown as Response;
  return {
    res,
    getStatus: () => out.statusCode,
    getPayload: () => out.payload,
  };
}

describe('POST /cron/social-card-nudge', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRunJob.mockResolvedValue({ sent: 1 });
  });

  it('returns 401 when the cron secret is missing', async () => {
    const box = makeRes();
    await getHandler()({ headers: {} } as Request, box.res);
    expect(box.getStatus()).toBe(401);
    expect(mockRunJob).not.toHaveBeenCalled();
  });

  it('runs the job when the secret matches', async () => {
    const box = makeRes();
    await getHandler()(
      { headers: { authorization: 'Bearer test-cron-secret' } } as Request,
      box.res
    );
    expect(box.getStatus()).toBe(200);
    expect(box.getPayload()).toEqual({ success: true, data: { sent: 1 } });
    expect(mockRunJob).toHaveBeenCalledTimes(1);
  });
});
