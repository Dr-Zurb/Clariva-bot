/**
 * Local Supabase access-token verifier — token battery (np-02, task 4.1).
 *
 * Pins the fail-closed contract of `verifySupabaseAccessToken`:
 *   - valid          → `verified` + reconstructed `req.user` shape (id = sub)
 *   - expired        → `rejected`  (never accepted)
 *   - wrong signature→ `rejected`
 *   - wrong audience → `rejected`
 *   - malformed      → `rejected`
 *   - alg:none       → `rejected`  (unsigned tokens never accepted)
 *   - missing subject→ `rejected`
 *   - empty          → `rejected`
 *   - secret unset   → `inconclusive` (rollout fallback)
 *   - asymmetric alg → `inconclusive` (scheme-migration fallback)
 *   - wrong issuer / our own scoped consult JWT → `inconclusive`
 *     (deferred to the authoritative remote check — parity with getUser,
 *     which rejects these)
 *
 * The signing scheme under test is the project's legacy HS256 shared secret
 * (`SUPABASE_JWT_SECRET`). See `utils/supabase-token-verifier.ts` header.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import jwt from 'jsonwebtoken';

const SECRET = 'unit-test-supabase-jwt-secret-at-least-16';
const SUPABASE_URL = 'https://test.supabase.co';
const EXPECTED_ISS = `${SUPABASE_URL}/auth/v1`;
const USER_ID = '00000000-0000-0000-0000-0000000000aa';

// The factory is hoisted above imports, so it cannot close over the consts
// above — the literals are mirrored here and asserted-by-construction via the
// `SECRET` / `SUPABASE_URL` consts used in the token builders below. We import
// the created `env` object and mutate it per-test (see beforeEach).
jest.mock('../../../src/config/env', () => ({
  env: {
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_JWT_SECRET: 'unit-test-supabase-jwt-secret-at-least-16',
  },
}));

import { generateKeyPairSync, type KeyObject } from 'crypto';
import { env as mockEnv } from '../../../src/config/env';
import { verifySupabaseAccessToken } from '../../../src/utils/supabase-token-verifier';
import {
  refreshSigningKeys,
  resetSigningKeysForTests,
} from '../../../src/utils/supabase-signing-keys';

// ---------------------------------------------------------------------------
// Token builders
// ---------------------------------------------------------------------------

function signToken(
  payloadOverrides: Record<string, unknown> = {},
  opts: { secret?: string; alg?: jwt.Algorithm } = {},
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: Record<string, unknown> = {
    sub: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    iss: EXPECTED_ISS,
    email: 'doctor@example.test',
    phone: '',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { full_name: 'Test Doctor' },
    iat: nowSec,
    exp: nowSec + 3600,
    ...payloadOverrides,
  };
  return jwt.sign(payload, opts.secret ?? SECRET, { algorithm: opts.alg ?? 'HS256' });
}

/** Craft a structurally-valid JWT with an arbitrary header alg (no real signature). */
function craftTokenWithAlg(alg: string): string {
  const b64 = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString('base64url');
  const header = b64({ alg, typ: 'JWT' });
  const body = b64({ sub: USER_ID, aud: 'authenticated', iss: EXPECTED_ISS });
  const sig = Buffer.from('not-a-real-signature').toString('base64url');
  return `${header}.${body}.${sig}`;
}

// ES256 signing key (Supabase JWT signing keys), published via a mocked JWKS.
const KID = 'test-signing-key';
const signingPair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const otherPair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const PUBLIC_JWK = { ...signingPair.publicKey.export({ format: 'jwk' }), kid: KID, alg: 'ES256', use: 'sig' };

function signEs256(
  payloadOverrides: Record<string, unknown> = {},
  opts: { key?: KeyObject; kid?: string; expiresIn?: number } = {},
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: Record<string, unknown> = {
    sub: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    iss: EXPECTED_ISS,
    app_metadata: { role: 'receptionist' },
    iat: nowSec,
    exp: nowSec + (opts.expiresIn ?? 3600),
    ...payloadOverrides,
  };
  return jwt.sign(payload, opts.key ?? signingPair.privateKey, {
    algorithm: 'ES256',
    keyid: opts.kid ?? KID,
  });
}

const fetchMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
function jwksResponse(keys: unknown[]) {
  return { ok: true, status: 200, json: async () => ({ keys }) };
}

beforeEach(() => {
  mockEnv.SUPABASE_URL = SUPABASE_URL;
  mockEnv.SUPABASE_JWT_SECRET = SECRET;
  resetSigningKeysForTests();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(jwksResponse([PUBLIC_JWK]));
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

// ---------------------------------------------------------------------------
// Verified (accepted) — the hot path
// ---------------------------------------------------------------------------

describe('verifySupabaseAccessToken — verified', () => {
  it('accepts a valid HS256 access token and reconstructs the req.user shape', () => {
    const result = verifySupabaseAccessToken(signToken());

    expect(result.status).toBe('verified');
    if (result.status !== 'verified') return; // type narrow
    expect(result.user.id).toBe(USER_ID);
    expect(result.user.aud).toBe('authenticated');
    expect(result.user.role).toBe('authenticated');
    expect(result.user.email).toBe('doctor@example.test');
    expect(result.user.app_metadata).toEqual({ provider: 'email', providers: ['email'] });
    expect(result.user.user_metadata).toEqual({ full_name: 'Test Doctor' });
    // created_at is not a JWT claim; left empty (no consumer reads it).
    expect(result.user.created_at).toBe('');
  });

  it('accepts an aud array that includes "authenticated"', () => {
    const result = verifySupabaseAccessToken(signToken({ aud: ['authenticated', 'other'] }));
    expect(result.status).toBe('verified');
  });

  it('tolerates a trailing slash on SUPABASE_URL when computing the issuer', () => {
    mockEnv.SUPABASE_URL = `${SUPABASE_URL}/`;
    const result = verifySupabaseAccessToken(signToken());
    expect(result.status).toBe('verified');
  });
});

// ---------------------------------------------------------------------------
// Rejected (fail closed) — must never become "authenticated"
// ---------------------------------------------------------------------------

describe('verifySupabaseAccessToken — rejected (fail closed)', () => {
  it('rejects an expired token', () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const result = verifySupabaseAccessToken(signToken({ iat: nowSec - 7200, exp: nowSec - 60 }));
    expect(result).toEqual({ status: 'rejected', reason: 'verification_failed' });
  });

  it('rejects a token signed with the wrong secret', () => {
    const result = verifySupabaseAccessToken(
      signToken({}, { secret: 'a-totally-different-secret-value-1234' }),
    );
    expect(result).toEqual({ status: 'rejected', reason: 'verification_failed' });
  });

  it('rejects a token with the wrong audience', () => {
    const result = verifySupabaseAccessToken(signToken({ aud: 'anon' }));
    expect(result).toEqual({ status: 'rejected', reason: 'verification_failed' });
  });

  it('rejects a malformed token', () => {
    expect(verifySupabaseAccessToken('not-a-jwt')).toEqual({
      status: 'rejected',
      reason: 'malformed_token',
    });
    expect(verifySupabaseAccessToken('aaa.bbb.ccc')).toEqual({
      status: 'rejected',
      reason: 'malformed_token',
    });
  });

  it('rejects an unsigned (alg:none) token', () => {
    const result = verifySupabaseAccessToken(craftTokenWithAlg('none'));
    expect(result).toEqual({ status: 'rejected', reason: 'unsupported_alg' });
  });

  it('rejects a token missing the subject claim', () => {
    const result = verifySupabaseAccessToken(signToken({ sub: undefined }));
    expect(result).toEqual({ status: 'rejected', reason: 'missing_subject' });
  });

  it('rejects an empty token', () => {
    expect(verifySupabaseAccessToken('')).toEqual({ status: 'rejected', reason: 'empty_token' });
    expect(verifySupabaseAccessToken('   ')).toEqual({ status: 'rejected', reason: 'empty_token' });
  });
});

// ---------------------------------------------------------------------------
// Inconclusive — defer to the authoritative remote getUser check
// ---------------------------------------------------------------------------

describe('verifySupabaseAccessToken — inconclusive (remote fallback)', () => {
  it('is inconclusive when the JWT secret is not configured', () => {
    mockEnv.SUPABASE_JWT_SECRET = undefined;
    const result = verifySupabaseAccessToken(signToken());
    expect(result).toEqual({ status: 'inconclusive', reason: 'jwt_secret_not_configured' });
  });

  it('is inconclusive for an asymmetric-alg token whose signing key is not loaded', () => {
    const result = verifySupabaseAccessToken(craftTokenWithAlg('RS256'));
    expect(result).toEqual({ status: 'inconclusive', reason: 'signing_key_unavailable' });
  });

  it('is inconclusive for a validly-signed token with an unexpected issuer', () => {
    const result = verifySupabaseAccessToken(signToken({ iss: 'https://evil.example/auth/v1' }));
    expect(result).toEqual({ status: 'inconclusive', reason: 'unexpected_issuer' });
  });

  it('is inconclusive for our own scoped consult JWT (no iss) — parity with getUser', () => {
    // Mirrors `mintScopedConsultationJwt`: same secret, aud=authenticated,
    // synthetic patient sub, NO iss claim. getUser rejects these (synthetic
    // sub is not a real user); we must not accept them on the fast path.
    const consultToken = signToken({
      sub: 'patient:appt-1',
      consult_role: 'patient',
      session_id: '11111111-1111-1111-1111-111111111111',
      iss: undefined,
      role: undefined,
      email: undefined,
    });
    const result = verifySupabaseAccessToken(consultToken);
    expect(result).toEqual({ status: 'inconclusive', reason: 'unexpected_issuer' });
  });
});

// ---------------------------------------------------------------------------
// ES256 signing keys (project JWKS) — 2026-12-07 follow-up
// ---------------------------------------------------------------------------

describe('verifySupabaseAccessToken — ES256 signing keys', () => {
  it('falls back to the remote check until the keys are loaded, and starts loading them', async () => {
    const result = verifySupabaseAccessToken(signEs256());
    expect(result).toEqual({ status: 'inconclusive', reason: 'signing_key_unavailable' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`);
  });

  it('verifies a valid ES256 access token locally once keys are loaded', async () => {
    await refreshSigningKeys();
    const result = verifySupabaseAccessToken(signEs256());
    expect(result.status).toBe('verified');
    if (result.status !== 'verified') return;
    expect(result.user.id).toBe(USER_ID);
    expect(result.user.app_metadata).toEqual({ role: 'receptionist' });
  });

  it('verifies without the legacy HS256 secret configured', async () => {
    mockEnv.SUPABASE_JWT_SECRET = undefined as unknown as string;
    await refreshSigningKeys();
    expect(verifySupabaseAccessToken(signEs256()).status).toBe('verified');
  });

  it('rejects a token signed by a different key under the same kid', async () => {
    await refreshSigningKeys();
    const forged = signEs256({}, { key: otherPair.privateKey });
    expect(verifySupabaseAccessToken(forged)).toEqual({
      status: 'rejected',
      reason: 'verification_failed',
    });
  });

  it('rejects an expired ES256 token', async () => {
    await refreshSigningKeys();
    expect(verifySupabaseAccessToken(signEs256({}, { expiresIn: -60 }))).toEqual({
      status: 'rejected',
      reason: 'verification_failed',
    });
  });

  it('rejects an ES256 token with the wrong audience', async () => {
    await refreshSigningKeys();
    expect(verifySupabaseAccessToken(signEs256({ aud: 'anon' }))).toEqual({
      status: 'rejected',
      reason: 'verification_failed',
    });
  });

  it('rejects an ES256 token with no subject', async () => {
    await refreshSigningKeys();
    expect(verifySupabaseAccessToken(signEs256({ sub: '' }))).toEqual({
      status: 'rejected',
      reason: 'missing_subject',
    });
  });

  it('defers a validly-signed ES256 token from another issuer to the remote check', async () => {
    await refreshSigningKeys();
    expect(verifySupabaseAccessToken(signEs256({ iss: 'https://evil.example/auth/v1' }))).toEqual({
      status: 'inconclusive',
      reason: 'unexpected_issuer',
    });
  });

  it('never verifies a token whose header alg differs from the published key alg', async () => {
    await refreshSigningKeys();
    const b64 = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString('base64url');
    const token = `${b64({ alg: 'RS256', typ: 'JWT', kid: KID })}.${b64({ sub: USER_ID, aud: 'authenticated', iss: EXPECTED_ISS })}.${Buffer.from('x').toString('base64url')}`;
    expect(verifySupabaseAccessToken(token)).toEqual({
      status: 'inconclusive',
      reason: 'signing_key_unavailable',
    });
  });

  it('defers an unknown kid to the remote check and does not refetch on every request', async () => {
    await refreshSigningKeys();
    fetchMock.mockClear();
    const unknown = signEs256({}, { kid: 'rotated-key' });
    expect(verifySupabaseAccessToken(unknown).status).toBe('inconclusive');
    expect(verifySupabaseAccessToken(unknown).status).toBe('inconclusive');
    expect(fetchMock).toHaveBeenCalledTimes(0); // last fetch was just now: throttled
  });

  it('stays on the remote check when the key list cannot be fetched', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));
    await refreshSigningKeys();
    expect(verifySupabaseAccessToken(signEs256()).status).toBe('inconclusive');
  });

  it('stops trusting a key once it is removed from the published list', async () => {
    const realNow = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(realNow);
    try {
      await refreshSigningKeys();
      expect(verifySupabaseAccessToken(signEs256()).status).toBe('verified');

      // Key revoked: the next refresh (after 5 min) publishes no keys.
      fetchMock.mockResolvedValue(jwksResponse([]));
      clock.mockReturnValue(realNow + 6 * 60_000);
      await refreshSigningKeys();
      expect(verifySupabaseAccessToken(signEs256()).status).toBe('inconclusive');
    } finally {
      clock.mockRestore();
    }
  });

  it('stops trusting keys that could not be refreshed for an hour', async () => {
    const realNow = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(realNow);
    try {
      await refreshSigningKeys();
      fetchMock.mockRejectedValue(new Error('network down'));
      clock.mockReturnValue(realNow + 61 * 60_000);
      const token = signEs256({ iat: Math.floor((realNow + 61 * 60_000) / 1000), exp: Math.floor((realNow + 61 * 60_000) / 1000) + 3600 });
      expect(verifySupabaseAccessToken(token).status).toBe('inconclusive');
    } finally {
      clock.mockRestore();
    }
  });

  it('ignores published keys for algorithms it cannot verify', async () => {
    fetchMock.mockResolvedValue(jwksResponse([{ ...PUBLIC_JWK, alg: 'ES512' }]));
    await refreshSigningKeys();
    expect(verifySupabaseAccessToken(signEs256()).status).toBe('inconclusive');
  });
});
