/**
 * Every 6 hours, deletes My notes pictures that have been on no page for a day,
 * so what a doctor deletes is really gone. Runs in production only.
 */

import { env } from '../config/env';
import { logger } from '../config/logger';
import { deleteUnusedNotePictures } from '../services/own-note-picture-service';

const INTERVAL_MS = 6 * 60 * 60 * 1000;
const FIRST_RUN_MS = 60 * 1000;

export interface NotePictureCleanupHandle {
  stop: () => void;
}

export function startNotePictureCleanupWorker(): NotePictureCleanupHandle {
  if (env.NODE_ENV !== 'production') return { stop: () => undefined };

  const tick = (): void => {
    const correlationId = `note-picture-cleanup-${Date.now()}`;
    void deleteUnusedNotePictures(correlationId).catch((err: unknown) => {
      logger.error(
        { correlationId, err: err instanceof Error ? err.message : 'unknown' },
        'note pictures: clean-up failed'
      );
    });
  };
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
