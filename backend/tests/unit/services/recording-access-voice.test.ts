/**
 * browser-recording bvr-16 — replay of kept browser voice from our storage.
 *
 * Pins (task §4.1):
 *   - who may play: the doctor while the tick is on (BP-2), the patient
 *     once the choice is locked and within the window (BP-3), nobody else
 *   - not kept, deleted, erased at the patient's request, never captured
 *   - revocation, fail-closed
 *   - every play and every refusal is audited; the granted row comes
 *     before the link; the notice fires
 *   - the link lives no longer than 15 minutes
 *   - no Twilio call and no "being prepared" state for browser voice
 *   - the status preflight answers truthfully and writes no audit row
 *
 * Dummy ids only. No real patient data.
 */

import { afterAll, beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../src/config/env', () => ({
  env: { TWILIO_ACCOUNT_SID: 'AC_test', TWILIO_AUTH_TOKEN: 'tok_test', RECORDING_COMPOSE_ON_DEMAND: true },
}));
jest.mock('../../../src/config/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
}));
jest.mock('../../../src/services/consultation-session-service', () => ({
  findSessionById: jest.fn(),
}));
jest.mock('../../../src/services/regulatory-retention-service', () => ({
  resolveRetentionPolicy: jest.fn(),
}));
jest.mock('../../../src/services/recording-compose-on-demand-service', () => ({
  ensureCompositionForSession: jest.fn(),
}));
jest.mock('../../../src/services/notification-service', () => ({
  notifyPatientOfDoctorReplay: jest.fn(),
  notifyDoctorOfPatientReplay: jest.fn(),
}));

import * as database from '../../../src/config/database';
import { logger } from '../../../src/config/logger';
import * as sessionSvc from '../../../src/services/consultation-session-service';
import * as retentionSvc from '../../../src/services/regulatory-retention-service';
import * as notificationService from '../../../src/services/notification-service';
import * as composeOnDemand from '../../../src/services/recording-compose-on-demand-service';
import { __setOverridesForTests } from '../../../src/services/twilio-compositions';
import {
  __setVoiceReplayStoreForTests,
  type VoiceReplayCapture,
  type VoiceReplaySource,
  type VoiceReplayStore,
} from '../../../src/services/consult-voice/replay-store';
import {
  decideVoiceReplay,
  getReplayAvailability,
  mintReplayUrl,
  MintReplayError,
  type ReplayCallerRole,
} from '../../../src/services/recording-access-service';

const mockedDb = database as jest.Mocked<typeof database>;
const mockedSessionSvc = sessionSvc as jest.Mocked<typeof sessionSvc>;
const mockedRetention = retentionSvc as jest.Mocked<typeof retentionSvc>;
const mockedNotify = notificationService as jest.Mocked<typeof notificationService>;
const mockedCompose = composeOnDemand as jest.Mocked<typeof composeOnDemand>;

// ---------------------------------------------------------------------------
// Dummy fixture ids
// ---------------------------------------------------------------------------

const SESSION_ID = '11111111-1111-4111-8111-111111111111';
const DOCTOR_ID = '22222222-2222-4222-8222-222222222222';
const PATIENT_ID = '33333333-3333-4333-8333-333333333333';
const OTHER_DOCTOR_ID = '44444444-4444-4444-8444-444444444444';
const ARTIFACT_ID = '55555555-5555-4555-8555-555555555555';
const FILE_URI = `consult-voice/${SESSION_ID}/voice.m4a`;
const OBJECT_PATH = `${SESSION_ID}/voice.m4a`;
const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/** Order of side effects across the audit table and the store. */
let events: string[];
let auditRows: Array<Record<string, unknown>>;
let endedAt: string | null;

function buildAdmin(): { from: (table: string) => unknown } {
  return {
    from: (table: string): unknown => {
      if (table === 'consultation_sessions') {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: { actual_ended_at: endedAt }, error: null }) }),
          }),
        };
      }
      if (table === 'doctor_settings') {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: { country: 'IN', specialty: null }, error: null }) }),
          }),
        };
      }
      if (table === 'recording_access_audit') {
        return {
          insert: (row: Record<string, unknown>) => {
            auditRows.push(row);
            events.push(`audit:${(row.metadata as { outcome: string }).outcome}`);
            return {
              select: () => ({
                single: async () => ({ data: { id: `audit-${auditRows.length}` }, error: null }),
              }),
            };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };
}

interface FakeStoreState {
  source: VoiceReplaySource | null;
  revocationPrefixes: string[];
  openDeletionFor: Set<string>;
  objectPresent: boolean;
  revocationFails: boolean;
}

let storeState: FakeStoreState;

const fakeStore: VoiceReplayStore & { calls: string[] } = {
  calls: [],
  async loadSource() {
    fakeStore.calls.push('loadSource');
    return storeState.source;
  },
  async listRevocationPrefixes() {
    fakeStore.calls.push('listRevocationPrefixes');
    if (storeState.revocationFails) throw new Error('db down');
    return storeState.revocationPrefixes;
  },
  async hasOpenAccountDeletion(patientId) {
    fakeStore.calls.push('hasOpenAccountDeletion');
    if (storeState.revocationFails) throw new Error('db down');
    return storeState.openDeletionFor.has(patientId);
  },
  async objectExists(objectPath) {
    fakeStore.calls.push(`objectExists:${objectPath}`);
    return storeState.objectPresent;
  },
  async createSignedUrl(objectPath, ttlSec) {
    fakeStore.calls.push(`createSignedUrl:${objectPath}:${ttlSec}`);
    events.push('sign');
    return `https://storage.example/signed/${objectPath}?ttl=${ttlSec}`;
  },
};

function capture(overrides: Partial<VoiceReplayCapture> = {}): VoiceReplayCapture {
  return {
    state: 'kept',
    patient_answer: 'yes',
    keep: true,
    choice_locks_at: new Date(Date.now() - DAY_MS).toISOString(),
    capture_started_at: new Date(Date.now() - 3 * DAY_MS).toISOString(),
    capture_ended_at: new Date(Date.now() - 3 * DAY_MS + 600_000).toISOString(),
    duration_seconds: 600,
    has_gaps: true,
    gap_seconds: 15,
    deleted_reason: null,
    ...overrides,
  };
}

function source(
  captureOverrides: Partial<VoiceReplayCapture> = {},
  artifacts = [{ id: ARTIFACT_ID, storageUri: FILE_URI, deleted: false }],
): VoiceReplaySource {
  return { capture: capture(captureOverrides), artifacts };
}

function mint(role: ReplayCallerRole, userId: string, extra: Record<string, unknown> = {}) {
  return mintReplayUrl({
    sessionId: SESSION_ID,
    artifactKind: 'audio',
    requestingUserId: userId,
    requestingRole: role,
    correlationId: 'cid-bvr-16',
    ...extra,
  });
}

async function expectDenied(promise: Promise<unknown>, code: string, kind: 'audio' | 'video' = 'audio'): Promise<void> {
  const signsBefore = events.filter((e) => e === 'sign').length;
  const auditsBefore = auditRows.length;
  await expect(promise).rejects.toMatchObject({ name: 'MintReplayError', code });
  // Exactly one new audit row, a denial, and no new link.
  expect(auditRows).toHaveLength(auditsBefore + 1);
  expect(auditRows[auditRows.length - 1]).toMatchObject({
    session_id: SESSION_ID,
    artifact_kind: kind,
    metadata: { outcome: 'denied', deny_reason: code },
  });
  expect(events.filter((e) => e === 'sign')).toHaveLength(signsBefore);
}

const flush = (): Promise<void> => new Promise((r) => setImmediate(r));

beforeEach(() => {
  jest.clearAllMocks();
  events = [];
  auditRows = [];
  fakeStore.calls = [];
  endedAt = new Date(Date.now() - 3 * DAY_MS).toISOString();
  storeState = {
    source: source(),
    revocationPrefixes: [],
    openDeletionFor: new Set(),
    objectPresent: true,
    revocationFails: false,
  };
  __setVoiceReplayStoreForTests(fakeStore);
  mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdmin() as never);
  mockedSessionSvc.findSessionById.mockResolvedValue({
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
    matchedTier: 'country',
    matchedCountry: 'IN',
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
  // Any Twilio call is a bug for browser voice.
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

afterAll(() => {
  __setVoiceReplayStoreForTests(null);
});

// ===========================================================================
// §1.1 / §1.2 — who may play
// ===========================================================================

describe('bvr-16 — the doctor', () => {
  it('plays a kept recording: audit first, then a 15-minute link, then the patient is told', async () => {
    const result = await mint('doctor', DOCTOR_ID);
    const after = Date.now();

    expect(result.artifactRef).toBe(ARTIFACT_ID);
    expect(result.signedUrl).toContain(OBJECT_PATH);
    expect(result.expiresAt.getTime() - after).toBeLessThanOrEqual(15 * 60 * 1000);
    expect(fakeStore.calls).toContain(`createSignedUrl:${OBJECT_PATH}:900`);

    await flush();
    expect(events).toEqual(['audit:granted', 'sign', 'notify:patient']);
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]).toMatchObject({
      session_id: SESSION_ID,
      artifact_ref: ARTIFACT_ID,
      artifact_kind: 'audio',
      access_type: 'audio_only',
      accessed_by: DOCTOR_ID,
      accessed_by_role: 'doctor',
      metadata: {
        outcome: 'granted',
        ttl_seconds: 900,
        url_prefix: `consult-voice/${SESSION_ID}/`,
        artifact_source: 'consult_voice',
        voice_state: 'kept',
      },
    });
    expect(mockedNotify.notifyPatientOfDoctorReplay).toHaveBeenCalledTimes(1);
    expect(mockedNotify.notifyPatientOfDoctorReplay).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION_ID, artifactType: 'audio', recordingAccessAuditId: 'audit-1' }),
    );
    expect(mockedCompose.ensureCompositionForSession).not.toHaveBeenCalled();
  });

  it('never logs the link', async () => {
    await mint('doctor', DOCTOR_ID);
    const logged = JSON.stringify((logger.info as jest.Mock).mock.calls);
    expect(logged).not.toContain('storage.example');
    expect(logged).not.toContain('signed');
  });

  it('plays before the lock while the tick is on (BP-2)', async () => {
    storeState.source = source({
      state: 'awaiting_choice',
      keep: true,
      choice_locks_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    });
    await expect(mint('doctor', DOCTOR_ID)).resolves.toMatchObject({ artifactRef: ARTIFACT_ID });
    expect(auditRows[0]).toMatchObject({ metadata: { outcome: 'granted', voice_state: 'awaiting_choice' } });
  });

  it('tick off before the lock: refused as "choice still open", with the lock time', async () => {
    const locksAt = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();
    storeState.source = source({ state: 'awaiting_choice', keep: false, choice_locks_at: locksAt });
    const attempt = mint('doctor', DOCTOR_ID);
    await expect(attempt).rejects.toMatchObject({ code: 'voice_keep_open', details: { locksAt } });
    expect(auditRows[0]).toMatchObject({ metadata: { outcome: 'denied', deny_reason: 'voice_keep_open' } });
    expect(events).not.toContain('sign');
  });

  it('tick off after the lock time (job not yet run): refused as not kept', async () => {
    storeState.source = source({
      state: 'awaiting_choice',
      keep: false,
      choice_locks_at: new Date(Date.now() - 60_000).toISOString(),
    });
    await expectDenied(mint('doctor', DOCTOR_ID), 'voice_not_kept');
  });

  it('ticked then unticked: the earlier play stays logged and notified; the next is refused', async () => {
    const locksAt = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();
    storeState.source = source({ state: 'awaiting_choice', keep: true, choice_locks_at: locksAt });
    await mint('doctor', DOCTOR_ID);
    await flush();
    storeState.source = source({ state: 'awaiting_choice', keep: false, choice_locks_at: locksAt });
    await expectDenied(mint('doctor', DOCTOR_ID), 'voice_keep_open');

    expect(auditRows.map((r) => (r.metadata as { outcome: string }).outcome)).toEqual(['granted', 'denied']);
    expect(mockedNotify.notifyPatientOfDoctorReplay).toHaveBeenCalledTimes(1);
  });

  it('has no time limit (doctor bypasses the patient window)', async () => {
    endedAt = new Date(Date.now() - 400 * DAY_MS).toISOString();
    await expect(mint('doctor', DOCTOR_ID)).resolves.toBeDefined();
  });

  it('another doctor is refused before anything about the recording is read', async () => {
    await expectDenied(mint('doctor', OTHER_DOCTOR_ID), 'not_a_participant');
    expect(fakeStore.calls).toEqual([]);
  });
});

describe('bvr-16 — the patient', () => {
  it('plays a kept recording after the lock; the doctor dashboard is told', async () => {
    const result = await mint('patient', PATIENT_ID);
    expect(result.artifactRef).toBe(ARTIFACT_ID);
    await flush();
    expect(events).toEqual(['audit:granted', 'sign', 'notify:doctor']);
    expect(auditRows[0]).toMatchObject({
      accessed_by_role: 'patient',
      metadata: { outcome: 'granted', policy_id: 'pol-dummy', self_serve_window_ends_at: expect.any(String) },
    });
    expect(mockedNotify.notifyDoctorOfPatientReplay).toHaveBeenCalledTimes(1);
    expect(mockedNotify.notifyDoctorOfPatientReplay).toHaveBeenCalledWith(
      expect.objectContaining({ accessedByRole: 'patient', accessedByUserId: PATIENT_ID, recordingAccessAuditId: 'audit-1' }),
    );
  });

  it('is refused before the lock, without learning how the tick stands', async () => {
    for (const keep of [true, false]) {
      storeState.source = source({
        state: 'awaiting_choice',
        keep,
        choice_locks_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      });
      await expectDenied(mint('patient', PATIENT_ID), 'voice_choice_open');
    }
  });

  it('is refused while the file is still being joined, as "not available yet"', async () => {
    storeState.source = source({ state: 'capturing', keep: true }, []);
    await expectDenied(mint('patient', PATIENT_ID), 'voice_choice_open');
  });

  it('asking before the consult ended is "not available yet", never "being prepared"', async () => {
    endedAt = null;
    storeState.source = source({ state: 'capturing' }, []);
    await expectDenied(mint('patient', PATIENT_ID), 'voice_choice_open');
    expect(auditRows[0]).toMatchObject({ metadata: { artifact_source: 'consult_voice' } });
  });

  it('day 89 plays', async () => {
    endedAt = new Date(Date.now() - 89 * DAY_MS).toISOString();
    await expect(mint('patient', PATIENT_ID)).resolves.toBeDefined();
  });

  it('day 91 is refused: the 90 days have ended', async () => {
    endedAt = new Date(Date.now() - 91 * DAY_MS).toISOString();
    await expectDenied(mint('patient', PATIENT_ID), 'beyond_self_serve_window');
  });

  it('another patient is refused', async () => {
    await expectDenied(mint('patient', '66666666-6666-4666-8666-666666666666'), 'not_a_participant');
    expect(fakeStore.calls).toEqual([]);
  });
});

describe('bvr-16 — support staff', () => {
  it('cannot play browser voice (only the doctor and the patient)', async () => {
    await expectDenied(
      mint('support_staff', 'support-dummy', { escalationReason: 'Dummy ticket for a test case' }),
      'not_a_participant',
    );
  });
});

// ===========================================================================
// §1.3 — nobody plays what was not kept, was deleted, or never existed
// ===========================================================================

describe('bvr-16 — nothing to play', () => {
  it.each([
    ['not kept: waiting to be deleted', { state: 'pending_deletion' as const, keep: false }, 'voice_not_kept'],
    ['not kept: deleted by the 24-hour job', { state: 'deleted' as const, keep: false, deleted_reason: 'not_kept' as const }, 'voice_not_kept'],
    [
      'patient withdrew',
      { state: 'deleted' as const, patient_answer: 'withdrawn' as const, keep: false, deleted_reason: 'patient_withdrew' as const },
      'voice_not_kept',
    ],
    [
      'erased at the patient\'s request',
      { state: 'deleted' as const, deleted_reason: 'patient_erasure' as never },
      'voice_deleted',
    ],
    ['deleted at the end of retention', { state: 'deleted' as const, deleted_reason: 'retention_expired' as never }, 'voice_deleted'],
    ['patient said no', { state: 'declined' as const, patient_answer: 'no' as const, keep: false }, 'artifact_not_found'],
    ['nothing was captured', { state: 'not_captured' as const, keep: false }, 'artifact_not_found'],
  ])('%s → %s for the doctor and the patient', async (_label, overrides, code) => {
    storeState.source = source(overrides);
    await expectDenied(mint('doctor', DOCTOR_ID), code);
    await expectDenied(mint('patient', PATIENT_ID), code);
  });

  it('a kept recording whose index entry is marked deleted is refused as deleted', async () => {
    storeState.source = source({}, [{ id: ARTIFACT_ID, storageUri: FILE_URI, deleted: true }]);
    await expectDenied(mint('doctor', DOCTOR_ID), 'voice_deleted');
  });

  it('a kept recording with no index entry is refused as not found', async () => {
    storeState.source = source({}, []);
    await expectDenied(mint('doctor', DOCTOR_ID), 'artifact_not_found');
  });

  it('a kept recording whose object is gone is refused as not found, with no link', async () => {
    storeState.objectPresent = false;
    await expectDenied(mint('doctor', DOCTOR_ID), 'artifact_not_found');
    expect(auditRows[0]).toMatchObject({ artifact_ref: ARTIFACT_ID });
  });

  it('an index entry naming any other path is never signed', async () => {
    const otherSession = '77777777-7777-4777-8777-777777777777';
    storeState.source = source({}, [
      { id: ARTIFACT_ID, storageUri: `consult-voice/${otherSession}/voice.m4a`, deleted: false },
    ]);
    await expectDenied(mint('doctor', DOCTOR_ID), 'artifact_not_found');
    expect(fakeStore.calls.some((c) => c.startsWith('objectExists'))).toBe(false);
  });

  it('a consult with no capture record at all uses the Twilio path unchanged', async () => {
    storeState.source = null;
    mockedCompose.ensureCompositionForSession.mockResolvedValue({ state: 'unavailable', reason: 'disabled' } as never);
    // The Twilio path reads its own tables; the admin fake does not
    // serve them, so a throw here proves the request left the voice branch.
    await expect(mint('doctor', DOCTOR_ID)).rejects.toThrow(/unexpected table recording_artifact_index/);
  });
});

describe('bvr-16 — Twilio-only requests on a browser voice consult', () => {
  it('video is refused: no video is saved (no code check for voice)', async () => {
    await expectDenied(
      mintReplayUrl({
        sessionId: SESSION_ID,
        artifactKind: 'video',
        requestingUserId: PATIENT_ID,
        requestingRole: 'patient',
        correlationId: 'cid',
      }),
      'no_video_artifact',
      'video',
    );
  });

  it('a Composition id names nothing in our storage', async () => {
    await expectDenied(mint('doctor', DOCTOR_ID, { compositionSid: 'CJ0123456789abcdef' }), 'artifact_not_found');
  });
});

// ===========================================================================
// §2.5 — revocation
// ===========================================================================

describe('bvr-16 — revocation', () => {
  it('a patient whose account is marked for deletion cannot get a link', async () => {
    storeState.openDeletionFor.add(PATIENT_ID);
    await expectDenied(mint('patient', PATIENT_ID), 'revoked');
    expect(auditRows[0]).toMatchObject({ artifact_ref: ARTIFACT_ID });
  });

  it('the account-deletion prefix for the patient cuts the patient off', async () => {
    storeState.revocationPrefixes = [`recordings/patient_${PATIENT_ID}/`];
    await expectDenied(mint('patient', PATIENT_ID), 'revoked');
  });

  it('the doctor keeps access while the patient\'s erasure request waits (BR-18, BP-8)', async () => {
    storeState.openDeletionFor.add(PATIENT_ID);
    storeState.revocationPrefixes = [`recordings/patient_${PATIENT_ID}/`];
    await expect(mint('doctor', DOCTOR_ID)).resolves.toBeDefined();
  });

  it.each([
    [`consult-voice/${SESSION_ID}/`],
    [FILE_URI],
    ['consult-voice/'],
    [`sessions/${SESSION_ID}/`],
  ])('a revocation entry %s refuses everyone', async (prefix) => {
    storeState.revocationPrefixes = [prefix];
    await expectDenied(mint('doctor', DOCTOR_ID), 'revoked');
    await expectDenied(mint('patient', PATIENT_ID), 'revoked');
  });

  it('an unrelated entry does not refuse', async () => {
    storeState.revocationPrefixes = ['consult-voice/88888888-8888-4888-8888-888888888888/', 'recordings/patient_someone-else/'];
    await expect(mint('patient', PATIENT_ID)).resolves.toBeDefined();
  });

  it('fails closed when the lists cannot be read', async () => {
    storeState.revocationFails = true;
    await expectDenied(mint('doctor', DOCTOR_ID), 'revoked');
    await expectDenied(mint('patient', PATIENT_ID), 'revoked');
  });
});

// ===========================================================================
// §3.3 — the status preflight
// ===========================================================================

describe('bvr-16 — status', () => {
  const status = (role: ReplayCallerRole, userId: string) =>
    getReplayAvailability({ sessionId: SESSION_ID, requestingUserId: userId, requestingRole: role });

  it('a playable recording: source, length and gaps; no composition list; no audit row', async () => {
    const result = await status('patient', PATIENT_ID);
    expect(result).toMatchObject({
      available: true,
      source: 'consult_voice',
      voice: { durationSeconds: 600, hasGaps: true, gapSeconds: 15 },
      hasVideo: false,
      audioCompositions: [],
      videoCompositions: [],
    });
    expect(result.selfServeExpiresAt).toBeInstanceOf(Date);
    expect(auditRows).toHaveLength(0);
    expect(fakeStore.calls.some((c) => c.startsWith('createSignedUrl'))).toBe(false);
  });

  it.each([
    ['patient before the lock', 'patient' as const, { state: 'awaiting_choice' as const }, 'voice_choice_open'],
    ['not kept', 'doctor' as const, { state: 'pending_deletion' as const, keep: false }, 'voice_not_kept'],
    ['erased', 'doctor' as const, { state: 'deleted' as const, deleted_reason: 'patient_erasure' as never }, 'voice_deleted'],
    ['never captured', 'patient' as const, { state: 'not_captured' as const, keep: false }, 'artifact_not_found'],
  ])('%s → %s, never "not ready"', async (_label, role, overrides, reason) => {
    storeState.source = source(overrides);
    const result = await status(role, role === 'doctor' ? DOCTOR_ID : PATIENT_ID);
    expect(result).toEqual({ available: false, reason, source: 'consult_voice' });
    expect(auditRows).toHaveLength(0);
  });

  it('doctor, tick off before the lock → voice_keep_open with keepLocksAt, no audit row', async () => {
    const locksAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    storeState.source = source({ state: 'awaiting_choice', keep: false, choice_locks_at: locksAt });
    const result = await status('doctor', DOCTOR_ID);
    expect(result).toEqual({
      available: false,
      reason: 'voice_keep_open',
      source: 'consult_voice',
      keepLocksAt: new Date(locksAt),
    });
    expect(auditRows).toHaveLength(0);
  });

  it('patient, tick off before the lock → still only "not available yet"', async () => {
    storeState.source = source({
      state: 'awaiting_choice',
      keep: false,
      choice_locks_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    });
    await expect(status('patient', PATIENT_ID)).resolves.toEqual({
      available: false,
      reason: 'voice_choice_open',
      source: 'consult_voice',
    });
  });

  it('consult not ended, patient → "not available yet" for browser voice', async () => {
    endedAt = null;
    storeState.source = source({ state: 'capturing' }, []);
    await expect(status('patient', PATIENT_ID)).resolves.toEqual({
      available: false,
      reason: 'voice_choice_open',
      source: 'consult_voice',
    });
  });

  it('revoked and missing object answer truthfully', async () => {
    storeState.openDeletionFor.add(PATIENT_ID);
    await expect(status('patient', PATIENT_ID)).resolves.toMatchObject({ available: false, reason: 'revoked' });
    storeState.openDeletionFor.clear();
    storeState.objectPresent = false;
    await expect(status('doctor', DOCTOR_ID)).resolves.toMatchObject({ available: false, reason: 'artifact_not_found' });
  });

  it('day 91 → beyond the window', async () => {
    endedAt = new Date(Date.now() - 91 * DAY_MS).toISOString();
    await expect(status('patient', PATIENT_ID)).resolves.toMatchObject({
      available: false,
      reason: 'beyond_self_serve_window',
    });
  });
});

// ===========================================================================
// The rule on its own
// ===========================================================================

describe('decideVoiceReplay', () => {
  it('awaiting_choice with the tick on but a withdrawn answer is not playable', () => {
    const decision = decideVoiceReplay(
      source({ state: 'awaiting_choice', keep: true, patient_answer: 'withdrawn' }),
      'doctor',
      SESSION_ID,
    );
    expect(decision).toMatchObject({ ok: false, code: 'voice_not_kept' });
  });

  it('picks the live entry for this consult\'s file', () => {
    const decision = decideVoiceReplay(
      source({}, [
        { id: 'old', storageUri: FILE_URI, deleted: true },
        { id: ARTIFACT_ID, storageUri: FILE_URI, deleted: false },
      ]),
      'patient',
      SESSION_ID,
    );
    expect(decision).toEqual({
      ok: true,
      artifact: { id: ARTIFACT_ID, storageUri: FILE_URI, deleted: false },
      objectPath: OBJECT_PATH,
    });
  });

  it('MintReplayError carries the code for the player', () => {
    const err = new MintReplayError('voice_choice_open', 'x');
    expect(err.code).toBe('voice_choice_open');
  });
});
