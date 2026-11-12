/**
 * Health Service
 *
 * Provides health check data (database connectivity, etc.) for the health controller.
 * Controllers must not import config/database directly per ARCHITECTURE; this service
 * performs the connection test and returns results.
 *
 * MUST: Services may import config/database; controllers call this service only.
 */

import { testConnection } from '../config/database';

/**
 * How long a successful probe is reused. Render hits `/health` about every
 * 5 seconds; each probe used to call the Supabase API, which is the log
 * line `GET /rest/v1/_connection_test`. A live result stays fresh for a
 * clinic glance, and a dead database still surfaces within this window.
 */
const OK_TTL_MS = 5 * 60 * 1000;

/** A failed probe is retried sooner so a blip does not stick for five minutes. */
const FAIL_TTL_MS = 30 * 1000;

export interface DatabaseHealth {
  connected: boolean;
  /** Duration of the probe that produced this result, including a reused one. */
  responseTimeMs: number;
}

type CacheEntry = DatabaseHealth & { expiresAt: number };

let cache: CacheEntry | null = null;
let inflight: Promise<DatabaseHealth> | null = null;

/**
 * Database reachability for `/health`.
 *
 * Reuses the last probe so an uptime checker does not write a Supabase API
 * log on every tick. One in-flight probe is shared if several checks overlap.
 */
export async function checkDatabaseConnection(): Promise<DatabaseHealth> {
  const now = Date.now();
  if (cache && cache.expiresAt > now) {
    return { connected: cache.connected, responseTimeMs: cache.responseTimeMs };
  }

  if (!inflight) {
    const started = Date.now();
    inflight = testConnection()
      .then((connected) => {
        const result: DatabaseHealth = {
          connected,
          responseTimeMs: Date.now() - started,
        };
        cache = {
          ...result,
          expiresAt: Date.now() + (connected ? OK_TTL_MS : FAIL_TTL_MS),
        };
        return result;
      })
      .finally(() => {
        inflight = null;
      });
  }

  return inflight;
}

/** Test-only. Drops the reused probe so the next call hits the database. */
export function resetDatabaseHealthCache(): void {
  cache = null;
  inflight = null;
}
