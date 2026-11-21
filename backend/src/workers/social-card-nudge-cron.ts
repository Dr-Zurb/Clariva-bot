/**
 * Looks for an unread review line every 5 minutes.
 * Unset `SOCIAL_CARD_NUDGE_WORKER_ENABLED` is on in production only.
 * POST /cron/social-card-nudge still runs the job.
 */

import { env } from '../config/env';
import { logger } from '../config/logger';
import { runSocialCardNudgeJob } from '../services/social-card-nudge-service';

const INTERVAL_MS = 5 * 60 * 1000;

export interface SocialCardNudgeWorkerHandle {
  stop: () => void;
}

function isWorkerEnabled(): boolean {
  if (env.SOCIAL_CARD_NUDGE_WORKER_ENABLED === true) return true;
  if (env.SOCIAL_CARD_NUDGE_WORKER_ENABLED === false) return false;
  return env.NODE_ENV === 'production';
}

export function startSocialCardNudgeWorker(): SocialCardNudgeWorkerHandle {
  if (!isWorkerEnabled()) {
    logger.info('social card nudge: disabled by env');
    return { stop: () => undefined };
  }

  let stopped = false;
  let tickInFlight = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const scheduledTick = (): void => {
    if (stopped || tickInFlight) return;
    tickInFlight = true;
    const correlationId = `social-card-nudge-${Date.now()}`;
    void runSocialCardNudgeJob(correlationId)
      .catch((err: unknown) => {
        logger.error(
          { correlationId, err: err instanceof Error ? err.message : String(err) },
          'social card nudge: tick threw'
        );
      })
      .finally(() => {
        tickInFlight = false;
      });
  };

  logger.info({ intervalMs: INTERVAL_MS }, 'social card nudge: started');
  const bootTimer = setTimeout(scheduledTick, 2_000);
  if (typeof bootTimer.unref === 'function') bootTimer.unref();
  timer = setInterval(scheduledTick, INTERVAL_MS);
  if (typeof timer.unref === 'function') timer.unref();

  return {
    stop: (): void => {
      if (stopped) return;
      stopped = true;
      clearTimeout(bootTimer);
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    },
  };
}

export const __testInternals = { isWorkerEnabled, INTERVAL_MS };
