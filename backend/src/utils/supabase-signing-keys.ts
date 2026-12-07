/**
 * Public keys of this project's Supabase JWT signing keys (asymmetric).
 *
 * np-02 verified access tokens locally with the legacy HS256 secret and sent
 * asymmetric tokens to the remote `getUser` check. The project now signs with
 * an ES256 signing key, so every request was paying that remote trip. These
 * public keys (from the project's public JWKS endpoint) let the verifier check
 * those tokens locally too (np-02 follow-up, 2026-12-07; NP-Q2: verify with
 * whatever scheme the project uses).
 *
 * Fail-safe, never fail-open: when a key is not known yet, or the keys could
 * not be refreshed for KEYS_HARD_EXPIRY_MS, `getSigningKey` returns null and
 * the verifier answers `inconclusive`, so the caller uses the remote check.
 * A key removed from the JWKS (revoked) stops verifying after the next refresh.
 *
 * Public keys only; nothing secret is fetched or logged.
 */

import { createPublicKey, type KeyObject } from 'crypto';
import { env } from '../config/env';

export type SigningKey = { alg: 'ES256' | 'RS256'; key: KeyObject };

/** Algorithms `jsonwebtoken` can verify that Supabase signing keys use. */
const SUPPORTED_ALGS = new Set<SigningKey['alg']>(['ES256', 'RS256']);

/** Refresh in the background once keys are this old (picks up revocations). */
const KEYS_REFRESH_AFTER_MS = 5 * 60_000;
/** Stop trusting keys that could not be refreshed for this long. */
const KEYS_HARD_EXPIRY_MS = 60 * 60_000;
/** At most one fetch attempt per this window (unknown kids cannot hammer it). */
const MIN_REFRESH_GAP_MS = 30_000;
const FETCH_TIMEOUT_MS = 3_000;

let keys = new Map<string, SigningKey>();
let loadedAt = 0;
let lastAttemptAt = 0;
let inFlight: Promise<void> | null = null;

/** Loaded lazily: auth must not depend on logger setup, and logging never breaks it. */
function log(level: 'info' | 'warn', fields: Record<string, unknown>, message: string): void {
  import('../config/logger')
    .then(({ logger }) => logger[level](fields, message))
    .catch(() => undefined);
}

function jwksUrl(): string {
  return `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`;
}

function parseKeys(body: unknown): Map<string, SigningKey> {
  const next = new Map<string, SigningKey>();
  const list = body && typeof body === 'object' ? (body as { keys?: unknown }).keys : undefined;
  if (!Array.isArray(list)) return next;
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const jwk = raw as Record<string, unknown>;
    const kid = jwk.kid;
    const alg = jwk.alg;
    if (typeof kid !== 'string' || !kid) continue;
    if (typeof alg !== 'string' || !SUPPORTED_ALGS.has(alg as SigningKey['alg'])) continue;
    if (jwk.use !== undefined && jwk.use !== 'sig') continue;
    // Public half only, even if a private member were ever present.
    const { d: _d, p: _p, q: _q, dp: _dp, dq: _dq, qi: _qi, ...publicJwk } = jwk;
    try {
      const key = createPublicKey({ key: publicJwk as never, format: 'jwk' });
      next.set(kid, { alg: alg as SigningKey['alg'], key });
    } catch {
      // Unusable key entry: skip it; tokens signed with it use the remote check.
    }
  }
  return next;
}

async function fetchKeys(): Promise<void> {
  try {
    const res = await fetch(jwksUrl(), { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) {
      log('warn', { status: res.status }, 'supabase signing keys: fetch failed');
      return;
    }
    keys = parseKeys(await res.json());
    loadedAt = Date.now();
    log('info', { count: keys.size }, 'supabase signing keys loaded');
  } catch (error) {
    log(
      'warn',
      { reason: error instanceof Error ? error.name : 'unknown' },
      'supabase signing keys: fetch failed'
    );
  }
}

/** Fetch the JWKS now unless a fetch is running or one was tried very recently. */
export function refreshSigningKeys(): Promise<void> {
  if (inFlight) return inFlight;
  if (Date.now() - lastAttemptAt < MIN_REFRESH_GAP_MS) return Promise.resolve();
  lastAttemptAt = Date.now();
  inFlight = fetchKeys().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

/**
 * The public key for `kid`, or null when it is not known (yet) or the key set
 * is too old to trust. Never waits on the network: a miss or a stale set
 * starts a background refresh and the caller falls back to the remote check.
 */
export function getSigningKey(kid: string | undefined): SigningKey | null {
  const age = Date.now() - loadedAt;
  if (age > KEYS_REFRESH_AFTER_MS) {
    void refreshSigningKeys();
  }
  if (!kid || loadedAt === 0 || age > KEYS_HARD_EXPIRY_MS) {
    return null;
  }
  const hit = keys.get(kid) ?? null;
  if (!hit) {
    void refreshSigningKeys();
  }
  return hit;
}

/** @internal Reset module state between tests. */
export function resetSigningKeysForTests(): void {
  keys = new Map();
  loadedAt = 0;
  lastAttemptAt = 0;
  inFlight = null;
}
