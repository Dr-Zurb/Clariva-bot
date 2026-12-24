/**
 * AxoAid's weekly ideas. Looks once an hour for a doctor whose week is due, and
 * moves ideas nobody touched to the bin.
 * Unset `SOCIAL_IDEAS_WORKER_ENABLED` is on in production only.
 */

import { env } from '../config/env';
import { logger } from '../config/logger';
import { runWeeklyIdeas } from '../services/social-next-ideas-service';

const INTERVAL_MS = 60 * 60 * 1000;
const FIRST_TICK_MS = 90_000;

export interface SocialIdeasWorkerHandle {
  stop: () => void;
}

function isWorkerEnabled(): boolean {
  if (env.SOCIAL_IDEAS_WORKER_ENABLED === true) return true;
  if (env.SOCIAL_IDEAS_WORKER_ENABLED === false) return false;
  return env.NODE_ENV === 'production';
}

export function startSocialIdeasWorker(): SocialIdeasWorkerHandle {
  if (!isWorkerEnabled()) {
    logger.info('weekly ideas: disabled by env');
    return { stop: () => undefined };
  }

  let stopped = false;
  let tickInFlight = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const scheduledTick = (): void => {
    if (stopped || tickInFlight) return;
    tickInFlight = true;
    const correlationId = `weekly-ideas-${Date.now()}`;
    void runWeeklyIdeas(correlationId)
      .catch(() => {
        logger.warn({ correlationId }, 'weekly ideas: tick skipped');
      })
      .finally(() => {
        tickInFlight = false;
      });
  };

  logger.info({ intervalMs: INTERVAL_MS }, 'weekly ideas: started');
  const bootTimer = setTimeout(scheduledTick, FIRST_TICK_MS);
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

export const __testInternals = { isWorkerEnabled };
