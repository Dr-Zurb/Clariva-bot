/**
 * Every 10 minutes: tells the team about help requests nobody was emailed about
 * yet, and deletes old ones. Runs in production only.
 */

import { env } from '../config/env';
import { logger } from '../config/logger';
import {
  deleteOldSupportRequests,
  tellTeamWhatIsWaiting,
} from '../services/support-notify-service';

const INTERVAL_MS = 10 * 60 * 1000;
const FIRST_RUN_MS = 60 * 1000;

export interface SupportDeskWorkerHandle {
  stop: () => void;
}

export async function runSupportDeskJob(correlationId: string): Promise<void> {
  const failed = (err: unknown): void =>
    logger.error(
      { correlationId, err: err instanceof Error ? err.message : 'unknown' },
      'help requests: the job failed'
    );
  await tellTeamWhatIsWaiting(correlationId).catch(failed);
  await deleteOldSupportRequests(correlationId).catch(failed);
}

export function startSupportDeskWorker(): SupportDeskWorkerHandle {
  if (env.NODE_ENV !== 'production') return { stop: () => undefined };

  const tick = (): void => void runSupportDeskJob(`support-desk-${Date.now()}`);
  const first = setTimeout(tick, FIRST_RUN_MS);
  const timer = setInterval(tick, INTERVAL_MS);
  first.unref();
  timer.unref();
  return {
    stop: (): void => {
      clearTimeout(first);
      clearInterval(timer);
    },
  };
}
