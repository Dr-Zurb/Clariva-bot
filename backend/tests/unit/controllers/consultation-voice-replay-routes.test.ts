/**
 * browser-recording bvr-16 §4.2 — replay of kept browser voice through the
 * real route handlers and the real access service. Only the edges are
 * faked: the database tables, our storage, and the notice senders.
 *
 *   - a link is made, the granted audit row exists first, the notice fires once
 *   - the status route reports browser voice truthfully
 *   - refusals map to their HTTP codes and are audited
 *   - the replay mint limiter caps links at 10 an hour per consult (§2.3);
 *     browser voice is minted through the same route, so the same limiter
 *
 * Dummy ids only.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import type { Request, Response } from 'express';
import type { AddressInfo } from 'net';

jest.mock('../../../src/config/env', () => ({
  env: { TWILIO_ACCOUNT_SID: 'AC_test', TWILIO_AUTH_TOKEN: 'tok_test' },
}));
jest.mock('../../../src/config/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
  supabase: { auth: { getUser: jest.fn() } },
}));
jest.mock('../../../src/utils/audit-logger', () => ({
  logSecurityEvent: jest.fn(async () => undefined),
}));
jest.mock('../../../src/services/appointment-service', () => ({
  startConsultation: jest.fn(),
  startVoiceConsultation: jest.fn(),
  getConsultationToken: jest.fn(),
  getConsultationTokenForPatient: jest.fn(),
}));
jest.mock('../../../src/services/notification-service', () => ({
  sendConsultationReadyToPatient: jest.fn(),
  notifyPatientOfDoctorReplay: jest.fn(),
  notifyDoctorOfPatientReplay: jest.fn(),
}));
jest.mock('../../../src/services/transcript-pdf-service', () => ({
  renderConsultTranscriptPdf: jest.fn(),
  TranscriptExportError: class TranscriptExportError extends Error {
    constructor(public readonly code: string, message: string) {
      super(message);
      this.name = 'TranscriptExportError';
    }
  },
}));
jest.mock('../../../src/services/consultation-session-service', () => ({
  findSessionById: jest.fn(),
  createSession: jest.fn(),
  getJoinToken: jest.fn(),
  getJoinTokenForAppointment: jest.fn(),
  markParticipantJoined: jest.fn(),
  updateSessionStatus: jest.fn(),
}));
jest.mock('../../../src/services/supabase-jwt-mint', () => {
  const actual = jest.requireActual('../../../src/services/supabase-jwt-mint') as Record<string, unknown>;
  return { ...actual, verifyScopedConsultationJwt: jest.fn() };
});
jest.mock('../../../src/services/regulatory-retention-service', () => ({
  resolveRetentionPolicy: jest.fn(),
}));
jest.mock('../../../src/services/recording-compose-on-demand-service', () => ({
  ensureCompositionForSession: jest.fn(),
}));
jest.mock('../../../src/services/recording-gap-service', () => ({
  listRecordingGaps: jest.fn(),
}));
jest.mock('../../../src/services/recording-pause-service', () => ({
  pauseRecording: jest.fn(),
  resumeRecording: jest.fn(),
  extendRecordingPause: jest.fn(),
  getCurrentRecordingState: jest.fn(),
  resolveRecordingCaller: jest.fn(),
  isSessionParticipant: jest.fn(),
}));

import * as database from '../../../src/config/database';
import * as sessionSvc from '../../../src/services/consultation-session-service';
import * as retentionSvc from '../../../src/services/regulatory-retention-service';
import * as notificationService from '../../../src/services/notification-service';
import * as jwtMint from '../../../src/services/supabase-jwt-mint';
import { __setOverridesForTests } from '../../../src/services/twilio-compositions';
import {
  __setVoiceReplayStoreForTests,
  type VoiceReplaySource,
  type VoiceReplayStore,
} from '../../../src/services/consult-voice/replay-store';
import { getReplayStatusHandler, mintReplayUrlHandler } from '../../../src/controllers/consultation-controller';
import { replayMintLimiter } from '../../../src/middleware/rate-limiters';

const mockedDb = database as jest.Mocked<typeof database>;
const mockedSession = sessionSvc as jest.Mocked<typeof sessionSvc>;
const mockedRetention = retentionSvc as jest.Mocked<typeof retentionSvc>;
const mockedNotify = notificationService as jest.Mocked<typeof notificationService>;
const mockedJwt = jwtMint as jest.Mocked<typeof jwtMint>;

const SESSION_ID = '11111111-1111-4111-8111-111111111111';
const DOCTOR_ID = '22222222-2222-4222-8222-222222222222';
const PATIENT_ID = '33333333-3333-4333-8333-333333333333';
const ARTIFACT_ID = '55555555-5555-4555-8555-555555555555';
const DAY_MS = 24 * 60 * 60 * 1000;

let events: string[];
let auditRows: Array<Record<string, unknown>>;
let voiceSource: VoiceReplaySource;

const store: VoiceReplayStore = {
  loadSource: async () => voiceSource,
  listRevocationPrefixes: async () => [],
  hasOpenAccountDeletion: async () => false,
  objectExists: async () => true,
  createSignedUrl: async (objectPath, ttlSec) => {
    events.push('sign');
    return `https://storage.example/signed/${objectPath}?ttl=${ttlSec}`;
  },
};

function admin(): { from: (table: string) => unknown } {
  return {
    from: (table: string): unknown => {
      if (table === 'consultation_sessions') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { actual_ended_at: new Date(Date.now() - 3 * DAY_MS).toISOString() },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'doctor_settings') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
        };
      }
      if (table === 'recording_access_audit') {
        return {
          insert: (row: Record<string, unknown>) => {
            // The audit table is append-only: a row exists from here on.
            auditRows.push(row);
            events.push(`audit:${(row.metadata as { outcome: string }).outcome}`);
            return {
              select: () => ({ single: async () => ({ data: { id: `audit-${auditRows.length}` }, error: null }) }),
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };
}

function makeRes(): { res: Response; out: { statusCode: number; body: unknown } } {
  const out: { statusCode: number; body: unknown } = { statusCode: 0, body: undefined };
  const res = {
    status: (code: number) => {
      out.statusCode = code;
      return res;
    },
    json: (body: unknown) => {
      out.body = body;
      return res;
    },
  } as unknown as Response;
  return { res, out };
}

function makeReq(token: string): Request {
  const headers = { authorization: `Bearer ${token}` };
  return {
    body: {},
    query: {},
    params: { sessionId: SESSION_ID },
    headers,
    header: (name: string) => (headers as Record<string, string>)[name.toLowerCase()],
    correlationId: 'cid-bvr-16-int',
  } as unknown as Request;
}

async function invoke(
  handler: (req: Request, res: Response, next: (err?: unknown) => void) => unknown,
  req: Request,
  res: Response,
): Promise<unknown> {
  let captured: unknown;
  await handler(req, res, (err?: unknown) => {
    captured = err;
  });
  await new Promise((resolve) => setImmediate(resolve));
  return captured;
}

function asDoctor(): void {
  mockedJwt.verifyScopedConsultationJwt.mockImplementation(() => {
    throw new Error('not scoped');
  });
  (database.supabase.auth.getUser as jest.Mock).mockResolvedValue({
    data: { user: { id: DOCTOR_ID } },
    error: null,
  } as never);
}

function asPatient(): void {
  mockedJwt.verifyScopedConsultationJwt.mockReturnValue({
    aud: 'authenticated',
    role: 'authenticated',
    sub: 'patient:appt-dummy',
    exp: 9_999_999_999,
    iat: 1,
    session_id: SESSION_ID,
    consult_role: 'patient',
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  events = [];
  auditRows = [];
  voiceSource = {
    capture: {
      state: 'kept',
      patient_answer: 'yes',
      keep: true,
      choice_locks_at: new Date(Date.now() - 2 * DAY_MS).toISOString(),
      capture_started_at: new Date(Date.now() - 3 * DAY_MS).toISOString(),
      capture_ended_at: new Date(Date.now() - 3 * DAY_MS + 300_000).toISOString(),
      duration_seconds: 300,
      has_gaps: false,
      gap_seconds: 0,
      deleted_reason: null,
    },
    artifacts: [{ id: ARTIFACT_ID, storageUri: `consult-voice/${SESSION_ID}/voice.m4a`, deleted: false }],
  };
  __setVoiceReplayStoreForTests(store);
  mockedDb.getSupabaseAdminClient.mockReturnValue(admin() as never);
  mockedSession.findSessionById.mockResolvedValue({
    id: SESSION_ID,
    appointmentId: 'appt-dummy',
    doctorId: DOCTOR_ID,
    patientId: PATIENT_ID,
  } as never);
  mockedRetention.resolveRetentionPolicy.mockResolvedValue({
    retentionYears: 3,
    retentionUntilAge: 21,
    patientSelfServeDays: 90,
    source: 'test seed',
    policyId: 'pol-dummy',
    matchedTier: 'global',
    matchedCountry: '*',
    matchedSpecialty: '*',
  } as never);
  mockedNotify.notifyPatientOfDoctorReplay.mockImplementation(async () => {
    events.push('notify:patient');
    return { skipped: true, reason: 'test_stub' } as never;
  });
  mockedNotify.notifyDoctorOfPatientReplay.mockImplementation(async () => {
    events.push('notify:doctor');
    return { skipped: true, reason: 'test_stub' } as never;
  });
  __setOverridesForTests({
    fetchMetadata: async () => {
      throw new Error('Twilio must not be called for browser voice');
    },
    mintSignedUrl: async () => {
      throw new Error('Twilio must not be called for browser voice');
    },
    listByRoom: async () => {
      throw new Error('Twilio must not be called for browser voice');
    },
  });
});

describe('bvr-16 · POST /replay/audio/mint for browser voice', () => {
  it('doctor: link made, audit row first, the patient is told once', async () => {
    asDoctor();
    const { res, out } = makeRes();
    const err = await invoke(mintReplayUrlHandler, makeReq('doctor.supabase.jwt'), res);

    expect(err).toBeUndefined();
    expect(out.statusCode).toBe(200);
    const data = (out.body as { data: Record<string, unknown> }).data;
    expect(data).toMatchObject({ artifactRef: ARTIFACT_ID, artifactKind: 'audio' });
    expect(String(data.signedUrl)).toContain(`${SESSION_ID}/voice.m4a`);
    expect(Date.parse(String(data.expiresAt)) - Date.now()).toBeLessThanOrEqual(15 * 60 * 1000);

    expect(events).toEqual(['audit:granted', 'sign', 'notify:patient']);
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]).toMatchObject({
      accessed_by: DOCTOR_ID,
      accessed_by_role: 'doctor',
      metadata: { outcome: 'granted', artifact_source: 'consult_voice' },
    });
    expect(mockedNotify.notifyPatientOfDoctorReplay).toHaveBeenCalledTimes(1);
    expect(mockedNotify.notifyDoctorOfPatientReplay).not.toHaveBeenCalled();
  });

  it('patient: link made, audit row first, the doctor dashboard is told once', async () => {
    asPatient();
    const { res, out } = makeRes();
    await invoke(mintReplayUrlHandler, makeReq('scoped.patient.jwt'), res);

    expect(out.statusCode).toBe(200);
    expect(events).toEqual(['audit:granted', 'sign', 'notify:doctor']);
    expect(mockedNotify.notifyDoctorOfPatientReplay).toHaveBeenCalledTimes(1);
    expect(mockedNotify.notifyPatientOfDoctorReplay).not.toHaveBeenCalled();
  });

  it.each([
    ['patient before the lock', 'voice_choice_open', 409, { state: 'awaiting_choice' as const }],
    ['not kept', 'voice_not_kept', 404, { state: 'pending_deletion' as const, keep: false }],
    ['erased', 'voice_deleted', 410, { state: 'deleted' as const, deleted_reason: 'patient_erasure' as never }],
  ])('%s → %s (%i), audited, no link', async (_label, code, status, overrides) => {
    asPatient();
    voiceSource = { ...voiceSource, capture: { ...voiceSource.capture, ...overrides } };
    const { res, out } = makeRes();
    await invoke(mintReplayUrlHandler, makeReq('scoped.patient.jwt'), res);

    expect(out.statusCode).toBe(status);
    expect(out.body).toMatchObject({ error: { code } });
    expect(events).toEqual(['audit:denied']);
  });
});

describe('bvr-16 · the doctor unticked before the lock', () => {
  it('mint → 409 voice_keep_open with details.locksAt; status → keepLocksAt', async () => {
    asDoctor();
    const locksAt = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
    voiceSource = {
      ...voiceSource,
      capture: { ...voiceSource.capture, state: 'awaiting_choice', keep: false, choice_locks_at: locksAt },
    };
    const mintRes = makeRes();
    await invoke(mintReplayUrlHandler, makeReq('doctor.supabase.jwt'), mintRes.res);
    expect(mintRes.out.statusCode).toBe(409);
    expect(mintRes.out.body).toMatchObject({ error: { code: 'voice_keep_open', details: { locksAt } } });
    expect(events).toEqual(['audit:denied']);

    const statusRes = makeRes();
    await invoke(getReplayStatusHandler, makeReq('doctor.supabase.jwt'), statusRes.res);
    expect((statusRes.out.body as { data: unknown }).data).toMatchObject({
      available: false,
      reason: 'voice_keep_open',
      source: 'consult_voice',
      keepLocksAt: locksAt,
    });
  });
});

describe('bvr-16 · GET /replay/status for browser voice', () => {
  it('reports the source and the file facts, writes no audit row', async () => {
    asPatient();
    const { res, out } = makeRes();
    await invoke(getReplayStatusHandler, makeReq('scoped.patient.jwt'), res);

    expect(out.statusCode).toBe(200);
    expect((out.body as { data: unknown }).data).toMatchObject({
      available: true,
      source: 'consult_voice',
      voice: { durationSeconds: 300, hasGaps: false, gapSeconds: 0 },
      hasVideo: false,
      audioCompositions: [],
    });
    expect(auditRows).toHaveLength(0);
  });
});

describe('bvr-16 · replay mint limiter (§2.3)', () => {
  it('allows 10 links an hour per consult and refuses the 11th with 429', async () => {
    const app = express();
    let reached = 0;
    app.post('/:sessionId/replay/audio/mint', replayMintLimiter, (_req, res) => {
      reached += 1;
      res.status(200).json({ ok: true });
    });
    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const statuses: number[] = [];
      for (let i = 0; i < 11; i += 1) {
        const r = await fetch(`http://127.0.0.1:${port}/${SESSION_ID}/replay/audio/mint`, { method: 'POST' });
        statuses.push(r.status);
      }
      expect(statuses.slice(0, 10)).toEqual(Array(10).fill(200));
      expect(statuses[10]).toBe(429);
      expect(reached).toBe(10);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
