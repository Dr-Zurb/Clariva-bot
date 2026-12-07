/**
 * Unit tests for `workers/recording-archival-worker.ts` (Plan 02 · Task 34).
 *
 * Covers:
 *   - Hide phase identifies artifacts past patient-self-serve TTL.
 *   - Hide phase in dry-run mode does not mutate.
 *   - Hide phase is idempotent: a second real-run finds no candidates.
 *   - Hard-delete phase respects the per-policy retention_years.
 *   - Hard-delete phase respects retention_until_age for pediatrics when
 *     the patient DOB is known.
 *   - Hard-delete phase writes archival_history + stamps hard_deleted_at.
 *   - Hard-delete phase in dry-run mode does not call storage, does not
 *     insert archival_history, does not mutate the index.
 *   - Scan helpers (scanHideCandidates / scanDeleteCandidates) surface
 *     the same metadata the admin-preview API exposes.
 */

import { describe, expect, it, jest, beforeEach } from '@jest/globals';

// ---------------------------------------------------------------------------
// Mocks — declared before the SUT import.
// ---------------------------------------------------------------------------

jest.mock('../../../src/config/logger', () => ({
  logger: {
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
  },
}));

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
}));

jest.mock('../../../src/services/regulatory-retention-service', () => ({
  resolveRetentionPolicy: jest.fn(),
}));

jest.mock('../../../src/services/storage-service', () => {
  const actual = jest.requireActual(
    '../../../src/services/storage-service',
  ) as typeof import('../../../src/services/storage-service');
  return {
    ...actual,
    deleteObject: jest.fn().mockReturnValue(Promise.resolve(true)),
  };
});

jest.mock('../../../src/services/twilio-compositions', () => ({
  deleteComposition: jest.fn().mockReturnValue(Promise.resolve()),
}));

jest.mock('../../../src/services/twilio-recordings', () => ({
  deleteRecording: jest.fn().mockReturnValue(Promise.resolve()),
}));

// bvr-18: the kept-voice module has its own tests (consult-voice/kept-voice.test.ts).
// Here only the worker's routing is under test.
jest.mock('../../../src/services/consult-voice/kept-voice', () => ({
  voiceRetentionGate: jest.fn(),
  deleteKeptVoice: jest.fn(),
}));

import {
  runHardDeletePhase,
  runHidePhase,
  scanDeleteCandidates,
  scanHideCandidates,
} from '../../../src/workers/recording-archival-worker';
import * as keptVoice from '../../../src/services/consult-voice/kept-voice';
import * as database from '../../../src/config/database';
import * as retention from '../../../src/services/regulatory-retention-service';
import * as storage from '../../../src/services/storage-service';
import * as twilioCompositions from '../../../src/services/twilio-compositions';
import * as twilioRecordings from '../../../src/services/twilio-recordings';
import { logger } from '../../../src/config/logger';
import { ConflictError, InternalError, NotFoundError } from '../../../src/utils/errors';

const mockedDb = database as jest.Mocked<typeof database>;
const mockedRetention = retention as jest.Mocked<typeof retention>;
const mockedStorage = storage as jest.Mocked<typeof storage>;
const mockedTwilio = twilioCompositions as jest.Mocked<typeof twilioCompositions>;
const mockedTwilioRecordings = twilioRecordings as jest.Mocked<typeof twilioRecordings>;
const mockedKeptVoice = keptVoice as jest.Mocked<typeof keptVoice>;

beforeEach(() => {
  jest.clearAllMocks();
  mockedStorage.deleteObject.mockReturnValue(Promise.resolve(true));
  mockedTwilio.deleteComposition.mockReturnValue(Promise.resolve());
  mockedTwilioRecordings.deleteRecording.mockReturnValue(Promise.resolve());
});

// ---------------------------------------------------------------------------
// Fixtures + mock harness
// ---------------------------------------------------------------------------

const MS_PER_DAY = 24 * 60 * 60 * 1000;

type Row = Record<string, unknown>;

interface HarnessState {
  /** Rows returned by the artifact scan. */
  artifacts: Row[];
  /** doctor_id → { country, specialty } */
  doctors: Record<string, { country: string | null; specialty: string | null }>;
  /** patient_id → { date_of_birth } */
  patients: Record<string, { date_of_birth: string | null }>;
  /** Rows in signed_url_revocation. */
  revocations: Row[];
  /** Mutation log — tests assert against this. */
  calls: {
    archivalHistoryInserts: Row[];
    indexUpdates: Array<{ id: string; update: Row }>;
    revocationDeletes: string[];
  };
  stampFailuresRemaining: number;
  historyFailuresRemaining: number;
}

function makeState(): HarnessState {
  return {
    artifacts: [],
    doctors: {},
    patients: {},
    revocations: [],
    calls: {
      archivalHistoryInserts: [],
      indexUpdates: [],
      revocationDeletes: [],
    },
    stampFailuresRemaining: 0,
    historyFailuresRemaining: 0,
  };
}

function buildAdminClient(
  state: HarnessState,
): ReturnType<typeof mockedDb.getSupabaseAdminClient> {
  // Each `.from(table)` returns an object exposing the select / update /
  // insert / delete shape the SUT chains against. Chain calls return
  // self-proxies until a terminal (maybeSingle / thenable / .select with
  // head:true).
  const from = jest.fn((table: string) => {
    if (table === 'recording_artifact_index') {
      // The SUT uses two paths:
      //   1. SELECT ... .is('hard_deleted_at', null) — live-scan (returns array)
      //   2. SELECT ... .eq('id', x).is('hard_deleted_at', null).maybeSingle()
      //      — re-verify inside the delete loop.
      //   3. UPDATE ... .eq('id', x).eq('patient_self_serve_visible', true) — hide
      //   4. UPDATE ... .eq('id', x).is('hard_deleted_at', null) — stamp hard_deleted
      //   5. SELECT id with head:true, count:'exact' — revocation cleanup count
      return indexTable(state);
    }
    if (table === 'doctor_settings') return doctorSettingsTable(state);
    if (table === 'patients') return patientsTable(state);
    if (table === 'archival_history') return archivalHistoryTable(state);
    if (table === 'signed_url_revocation') return revocationTable(state);
    throw new Error(`unexpected table ${table}`);
  });
  return { from } as unknown as ReturnType<
    typeof mockedDb.getSupabaseAdminClient
  >;
}

function indexTable(state: HarnessState) {
  // Fluent chain. Collect applied filters until a terminal is called.
  const filters: Record<string, unknown> = {};
  const updatePayload: { value: Row | null } = { value: null };

  const chain = {
    select: jest.fn((_cols: string, opts?: { count?: string; head?: boolean }) => {
      if (opts?.head) {
        // Count path (revocation cleanup). Matches on .like('storage_uri', prefix%).
        return countChain(state, filters);
      }
      return chain;
    }),
    eq: jest.fn((col: string, val: unknown) => {
      filters[col] = val;
      return chain;
    }),
    is: jest.fn((col: string, val: unknown) => {
      filters[`${col}__is`] = val;
      return chain;
    }),
    maybeSingle: jest.fn(() => {
      const id = filters.id as string | undefined;
      if (!id) return Promise.resolve({ data: null, error: null });
      const row = state.artifacts.find((a) => a.id === id);
      if (!row) return Promise.resolve({ data: null, error: null });
      if (row.hard_deleted_at != null) {
        return Promise.resolve({ data: null, error: null });
      }
      return Promise.resolve({ data: row, error: null });
    }),
    update: jest.fn((payload: Row) => {
      updatePayload.value = payload;
      return {
        eq: jest.fn((col: string, val: unknown) => {
          filters[col] = val;
          return {
            eq: jest.fn((col2: string, val2: unknown) => {
              filters[col2] = val2;
              return {
                select: jest.fn(() => {
                  const id = filters.id as string;
                  if (filters.patient_self_serve_visible !== true) {
                    return Promise.resolve({ data: [], error: null });
                  }
                  const row = state.artifacts.find((a) => a.id === id);
                  if (!row || row.patient_self_serve_visible !== true) {
                    return Promise.resolve({ data: [], error: null });
                  }
                  Object.assign(row, updatePayload.value);
                  state.calls.indexUpdates.push({
                    id,
                    update: updatePayload.value!,
                  });
                  return Promise.resolve({ data: [{ id }], error: null });
                }),
              };
            }),
            is: jest.fn((col2: string, val2: unknown) => {
              filters[`${col2}__is`] = val2;
              const id = filters.id as string;
              if (state.stampFailuresRemaining > 0) {
                state.stampFailuresRemaining -= 1;
                return Promise.resolve({
                  data: null,
                  error: { message: 'stamp failed' },
                });
              }
              const row = state.artifacts.find((a) => a.id === id);
              if (!row || row.hard_deleted_at != null) {
                return Promise.resolve({ data: null, error: null });
              }
              Object.assign(row, updatePayload.value);
              state.calls.indexUpdates.push({
                id,
                update: updatePayload.value!,
              });
              return Promise.resolve({ data: null, error: null });
            }),
          };
        }),
      };
    }),
    then: (resolve: (v: unknown) => void) => {
      // Terminal: the artifact-scan SELECT resolves here.
      const rows = state.artifacts
        .filter((a) => a.hard_deleted_at == null)
        .map((a) => ({
          ...a,
          consultation_sessions: (a as Row)['consultation_sessions'],
        }));
      resolve({ data: rows, error: null });
      return undefined;
    },
  };
  return chain;
}

function countChain(state: HarnessState, filters: Record<string, unknown>) {
  return {
    is: jest.fn((col: string, val: unknown) => {
      filters[`${col}__is`] = val;
      return {
        like: jest.fn((_col: string, pattern: string) => {
          const prefix = pattern.replace(/%$/, '');
          const count = state.artifacts.filter(
            (a) =>
              a.hard_deleted_at == null &&
              typeof a.storage_uri === 'string' &&
              (a.storage_uri as string).startsWith(prefix),
          ).length;
          return Promise.resolve({ count, error: null });
        }),
      };
    }),
  };
}

function doctorSettingsTable(state: HarnessState) {
  const filters: Record<string, unknown> = {};
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn((col: string, val: unknown) => {
      filters[col] = val;
      return chain;
    }),
    maybeSingle: jest.fn(() => {
      const doctorId = filters.doctor_id as string;
      const row = state.doctors[doctorId];
      if (!row) return Promise.resolve({ data: null, error: null });
      return Promise.resolve({ data: row, error: null });
    }),
  };
  return chain;
}

function patientsTable(state: HarnessState) {
  const filters: Record<string, unknown> = {};
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn((col: string, val: unknown) => {
      filters[col] = val;
      return chain;
    }),
    maybeSingle: jest.fn(() => {
      const id = filters.id as string;
      const row = state.patients[id];
      if (!row) return Promise.resolve({ data: null, error: null });
      return Promise.resolve({ data: row, error: null });
    }),
  };
  return chain;
}

function archivalHistoryTable(state: HarnessState) {
  return {
    insert: jest.fn((payload: Row) => {
      if (state.historyFailuresRemaining > 0) {
        state.historyFailuresRemaining -= 1;
        return Promise.resolve({
          data: null,
          error: { message: 'history failed' },
        });
      }
      state.calls.archivalHistoryInserts.push(payload);
      return Promise.resolve({ data: null, error: null });
    }),
  };
}

function revocationTable(state: HarnessState) {
  const filters: Record<string, unknown> = {};
  const chain = {
    select: jest.fn(() => Promise.resolve({ data: state.revocations, error: null })),
    delete: jest.fn(() => ({
      eq: jest.fn((col: string, val: unknown) => {
        filters[col] = val;
        state.revocations = state.revocations.filter(
          (r) => (r.url_prefix as string) !== (val as string),
        );
        state.calls.revocationDeletes.push(val as string);
        return Promise.resolve({ data: null, error: null });
      }),
    })),
  };
  return chain;
}

// ---------------------------------------------------------------------------
// Fixture helpers
// ---------------------------------------------------------------------------

function makeArtifact(overrides: {
  id: string;
  sessionId: string;
  doctorId: string;
  patientId?: string | null;
  endedAt: Date | null;
  storageUri?: string;
  visible?: boolean;
  hardDeleted?: boolean;
  bytes?: number | null;
  kind?: string;
}): Row {
  return {
    id: overrides.id,
    session_id: overrides.sessionId,
    artifact_kind: overrides.kind ?? 'audio_composition',
    storage_uri:
      overrides.storageUri ?? `recordings/patient_${overrides.patientId ?? 'x'}/sess_${overrides.sessionId}/audio.mp4`,
    bytes: overrides.bytes ?? 1024,
    patient_self_serve_visible: overrides.visible ?? true,
    hard_deleted_at: overrides.hardDeleted ? new Date().toISOString() : null,
    consultation_sessions: {
      id: overrides.sessionId,
      actual_ended_at: overrides.endedAt ? overrides.endedAt.toISOString() : null,
      doctor_id: overrides.doctorId,
      patient_id: overrides.patientId ?? null,
    },
  };
}

function mockPolicy(overrides?: Partial<ReturnType<typeof makePolicyValue>>) {
  mockedRetention.resolveRetentionPolicy.mockReset();
  mockedRetention.resolveRetentionPolicy.mockReturnValue(
    Promise.resolve(makePolicyValue(overrides)),
  );
}

function makePolicyValue(
  overrides?: Partial<ReturnType<typeof basePolicy>>,
): ReturnType<typeof basePolicy> {
  return { ...basePolicy(), ...(overrides ?? {}) };
}

function basePolicy() {
  return {
    retentionYears: 3,
    retentionUntilAge: null as number | null,
    patientSelfServeDays: 90,
    source: 'test-source',
    policyId: 'policy-1',
    matchedTier: 'exact' as 'exact' | 'country' | 'global',
    matchedCountry: 'IN',
    matchedSpecialty: '*',
  };
}

// ---------------------------------------------------------------------------
// Hide phase
// ---------------------------------------------------------------------------

describe('runHidePhase', () => {
  it('identifies artifacts past patientSelfServeDays and hides them', async () => {
    const state = makeState();
    // Artifact ended 120 days ago — past the 90-day TTL.
    const endedAt = new Date(Date.now() - 120 * MS_PER_DAY);
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();

    const result = await runHidePhase({ dryRun: false, correlationId: 'c' });
    expect(result.candidates).toBe(1);
    expect(result.hidden).toBe(1);
    expect(state.calls.indexUpdates).toHaveLength(1);
    expect(state.calls.indexUpdates[0]!.update.patient_self_serve_visible).toBe(
      false,
    );
    expect(state.calls.indexUpdates[0]!.update.patient_self_serve_hidden_at).toBeDefined();
  });

  it('does not identify artifacts still within the self-serve window', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 30 * MS_PER_DAY); // only 30 days ago
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();

    const result = await runHidePhase({ dryRun: false, correlationId: 'c' });
    expect(result.candidates).toBe(0);
    expect(result.hidden).toBe(0);
    expect(state.calls.indexUpdates).toHaveLength(0);
  });

  // bvr-18 §4.1: the hide phase reads the same window as replay
  // (`recording-replay-window.ts`), including its 90-day default.
  it('uses the replay window: a policy with no self-serve days falls back to 90, not 0', async () => {
    const state = makeState();
    state.artifacts.push(
      makeArtifact({ id: 'a-1', sessionId: 's-1', doctorId: 'd-1', patientId: 'pat-1', endedAt: new Date(Date.now() - 30 * MS_PER_DAY) }),
      makeArtifact({ id: 'a-2', sessionId: 's-2', doctorId: 'd-1', patientId: 'pat-1', endedAt: new Date(Date.now() - 91 * MS_PER_DAY) }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ patientSelfServeDays: 0 });

    const result = await runHidePhase({ dryRun: false, correlationId: 'c' });
    expect(result.candidates).toBe(1);
    expect(state.calls.indexUpdates).toHaveLength(1);
  });

  it('dry-run identifies candidates but does not mutate', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 120 * MS_PER_DAY);
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();

    const result = await runHidePhase({ dryRun: true, correlationId: 'c' });
    expect(result.candidates).toBe(1);
    expect(result.hidden).toBe(0);
    expect(state.calls.indexUpdates).toHaveLength(0);
  });

  it('is idempotent: a second run after the first finds no new candidates', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 120 * MS_PER_DAY);
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();

    const first = await runHidePhase({ dryRun: false, correlationId: 'c' });
    expect(first.hidden).toBe(1);
    // Between runs, the first mutation flipped visible = false.
    const second = await runHidePhase({ dryRun: false, correlationId: 'c' });
    expect(second.candidates).toBe(0);
    expect(second.hidden).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// scanHideCandidates / scanDeleteCandidates — admin preview surface
// ---------------------------------------------------------------------------

describe('scan helpers', () => {
  it('scanHideCandidates surfaces policy metadata for admin preview', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 120 * MS_PER_DAY);
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();

    const candidates = await scanHideCandidates();
    expect(candidates).toHaveLength(1);
    expect(candidates[0]!.sessionId).toBe('s-1');
    expect(candidates[0]!.artifactKind).toBe('audio_composition');
    expect(candidates[0]!.ageDays).toBeGreaterThanOrEqual(119);
    expect(candidates[0]!.policy.patientSelfServeDays).toBe(90);
    expect(candidates[0]!.policy.matchedTier).toBe('exact');
  });

  it('scanDeleteCandidates includes retentionCutoffAt + policy source', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 4 * 365 * MS_PER_DAY); // 4 years ago
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ retentionYears: 3 });

    const candidates = await scanDeleteCandidates();
    expect(candidates).toHaveLength(1);
    expect(candidates[0]!.policy.retentionYears).toBe(3);
    expect(candidates[0]!.policy.source).toBe('test-source');
    expect(candidates[0]!.retentionCutoffAt).toBeDefined();
    expect(candidates[0]!.storageHost).toBe('supabase_storage');
  });
});

// ---------------------------------------------------------------------------
// Hard-delete phase
// ---------------------------------------------------------------------------

describe('runHardDeletePhase', () => {
  it('deletes storage object, writes archival_history, and stamps hard_deleted_at', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 4 * 365 * MS_PER_DAY);
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
        bytes: 2048,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ retentionYears: 3 });

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });
    expect(result.candidates).toBe(1);
    expect(result.deleted).toBe(1);
    expect(result.bytesFreed).toBe(2048);
    expect(mockedStorage.deleteObject).toHaveBeenCalledTimes(1);
    expect(state.calls.archivalHistoryInserts).toHaveLength(1);

    const history = state.calls.archivalHistoryInserts[0]!;
    expect(history.session_id).toBe('s-1');
    expect(history.artifact_kind).toBe('audio_composition');
    expect(history.deletion_reason).toContain('_provider=supabase_storage');
    expect(history.policy_id).toBe('policy-1');
    expect(result.deletedSupabase).toBe(1);
    expect(result.deletedTwilio).toBe(0);
    expect(mockedTwilio.deleteComposition).not.toHaveBeenCalled();

    // Hard_deleted_at was stamped on the index row.
    expect(state.artifacts[0]!.hard_deleted_at).not.toBeNull();
  });

  it('respects retention_years — artifact within the window is not deleted', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 1 * 365 * MS_PER_DAY); // 1 year ago
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ retentionYears: 3 });

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });
    expect(result.candidates).toBe(0);
    expect(result.deleted).toBe(0);
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    expect(state.calls.archivalHistoryInserts).toHaveLength(0);
  });

  it('dry-run does NOT call storage or insert archival_history', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 4 * 365 * MS_PER_DAY);
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ retentionYears: 3 });

    const result = await runHardDeletePhase({
      dryRun: true,
      correlationId: 'c',
    });
    expect(result.candidates).toBe(1);
    expect(result.deleted).toBe(0);
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    expect(mockedTwilio.deleteComposition).not.toHaveBeenCalled();
    expect(state.calls.archivalHistoryInserts).toHaveLength(0);
    expect(state.artifacts[0]!.hard_deleted_at).toBeNull();
  });

  it('respects retention_until_age for pediatrics — an artifact whose patient is still under-age is NOT deleted', async () => {
    const state = makeState();
    // Session ended 5 years ago (past retention_years = 3) but patient is
    // currently only 15 — retention_until_age = 21 means the artifact
    // must stay. pediatric branch wins.
    const endedAt = new Date(Date.now() - 5 * 365 * MS_PER_DAY);
    const dob = new Date(Date.now() - 15 * 365 * MS_PER_DAY); // age 15
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: 'pediatrics' };
    state.patients['pat-1'] = { date_of_birth: dob.toISOString() };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({
      retentionYears: 3,
      retentionUntilAge: 21,
      matchedSpecialty: 'pediatrics',
    });

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });
    expect(result.candidates).toBe(0);
    expect(result.deleted).toBe(0);
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
  });

  it('retention_until_age — when patient has reached the age, the artifact IS deleted', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 5 * 365 * MS_PER_DAY);
    const dob = new Date(Date.now() - 25 * 365 * MS_PER_DAY); // age 25
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: 'pediatrics' };
    state.patients['pat-1'] = { date_of_birth: dob.toISOString() };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({
      retentionYears: 3,
      retentionUntilAge: 21,
      matchedSpecialty: 'pediatrics',
    });

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });
    expect(result.candidates).toBe(1);
    expect(result.deleted).toBe(1);
  });

  it('retention_until_age with unknown DOB falls back to retention_years — 5y past 3y retention IS deleted', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 5 * 365 * MS_PER_DAY);
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: 'pediatrics' };
    state.patients['pat-1'] = { date_of_birth: null }; // DOB unknown
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({
      retentionYears: 3,
      retentionUntilAge: 21,
      matchedSpecialty: 'pediatrics',
    });

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });
    expect(result.candidates).toBe(1);
    expect(result.deleted).toBe(1);
  });
});

const TWILIO_SID = 'CJaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const TWILIO_URI = `twilio-composition:${TWILIO_SID}`;
const RECORDING_SID = 'RTaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const RECORDING_URI = `twilio-recording:${RECORDING_SID}`;

describe('runHardDeletePhase — rec-31 provider routing', () => {
  function setupExpired(state: ReturnType<typeof makeState>, storageUri: string) {
    const endedAt = new Date(Date.now() - 4 * 365 * MS_PER_DAY);
    state.artifacts.push(
      makeArtifact({
        id: 'a-1',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
        storageUri,
        bytes: 4096,
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ retentionYears: 3 });
    return state;
  }

  it('Twilio-hosted URI → composition delete, one history row with provider, stamp', async () => {
    const state = setupExpired(makeState(), TWILIO_URI);

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });

    expect(result.deleted).toBe(1);
    expect(result.deletedTwilio).toBe(1);
    expect(result.deletedSupabase).toBe(0);
    expect(mockedTwilio.deleteComposition).toHaveBeenCalledTimes(1);
    expect(mockedTwilio.deleteComposition).toHaveBeenCalledWith(TWILIO_SID);
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    expect(state.calls.archivalHistoryInserts).toHaveLength(1);
    expect(state.calls.archivalHistoryInserts[0]!.deletion_reason).toBe(
      'retention_expired_country=IN_specialty=*_years=3_provider=twilio_composition_source_recordings=intact',
    );
    expect(state.artifacts[0]!.hard_deleted_at).not.toBeNull();
  });

  it('raw-track URI → recording delete, never the composition endpoint', async () => {
    const state = setupExpired(makeState(), RECORDING_URI);

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });

    expect(result.deleted).toBe(1);
    expect(result.deletedTwilio).toBe(1);
    expect(result.deletedSupabase).toBe(0);
    expect(mockedTwilioRecordings.deleteRecording).toHaveBeenCalledTimes(1);
    expect(mockedTwilioRecordings.deleteRecording).toHaveBeenCalledWith(RECORDING_SID);
    expect(mockedTwilio.deleteComposition).not.toHaveBeenCalled();
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    expect(state.calls.archivalHistoryInserts[0]!.deletion_reason).toBe(
      'retention_expired_country=IN_specialty=*_years=3_provider=twilio_recording_derived_compositions=intact',
    );
    expect(state.artifacts[0]!.hard_deleted_at).not.toBeNull();
  });

  it('raw-track delete 404 → already absent, still stamps', async () => {
    const state = setupExpired(makeState(), RECORDING_URI);
    mockedTwilioRecordings.deleteRecording.mockReturnValueOnce(
      Promise.reject(new NotFoundError(`Recording ${RECORDING_SID} not found`)),
    );

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });

    expect(result.deleted).toBe(1);
    expect(state.artifacts[0]!.hard_deleted_at).not.toBeNull();
  });

  it('raw-track URI with a malformed SID is unclassifiable', async () => {
    const state = setupExpired(makeState(), 'twilio-recording:not-a-sid');

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });

    expect(result.deleted).toBe(0);
    expect(result.failedUnclassifiable).toBe(1);
    expect(mockedTwilioRecordings.deleteRecording).not.toHaveBeenCalled();
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    expect(state.artifacts[0]!.hard_deleted_at).toBeNull();
  });

  it('unclassifiable storage_uri → loud failure, no stamp, no success history', async () => {
    const state = setupExpired(makeState(), 'not-a-storage-uri');

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });

    expect(result.deleted).toBe(0);
    expect(result.failedUnclassifiable).toBe(1);
    expect(mockedTwilio.deleteComposition).not.toHaveBeenCalled();
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    expect(state.calls.archivalHistoryInserts).toHaveLength(0);
    expect(state.artifacts[0]!.hard_deleted_at).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        artifactId: 'a-1',
        storageHost: 'unclassifiable',
      }),
      'archival_delete_phase_unclassifiable_uri',
    );
  });

  it('Twilio Media URL is unclassifiable (not a false-Supabase success)', async () => {
    const state = setupExpired(
      makeState(),
      `https://video.twilio.com/v1/Compositions/${TWILIO_SID}/Media`,
    );

    const result = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c',
    });

    expect(result.deleted).toBe(0);
    expect(result.failedUnclassifiable).toBe(1);
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    expect(mockedTwilio.deleteComposition).not.toHaveBeenCalled();
    expect(state.calls.archivalHistoryInserts).toHaveLength(0);
    expect(state.artifacts[0]!.hard_deleted_at).toBeNull();
  });

  it('forced provider failure → no stamp, no success history, retried next run', async () => {
    const state = setupExpired(makeState(), TWILIO_URI);
    mockedTwilio.deleteComposition.mockReturnValueOnce(
      Promise.reject(new InternalError('twilio down')),
    );

    const first = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c1',
    });
    expect(first.deleted).toBe(0);
    expect(state.artifacts[0]!.hard_deleted_at).toBeNull();
    expect(state.calls.archivalHistoryInserts).toHaveLength(0);

    mockedTwilio.deleteComposition.mockReturnValueOnce(Promise.resolve());
    const second = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c2',
    });
    expect(second.deleted).toBe(1);
    expect(state.artifacts[0]!.hard_deleted_at).not.toBeNull();
    expect(state.calls.archivalHistoryInserts).toHaveLength(1);
    expect(mockedTwilio.deleteComposition).toHaveBeenCalledTimes(2);
  });

  it('provider succeeded then stamp failed → retry treats Twilio 404 as success', async () => {
    const state = setupExpired(makeState(), TWILIO_URI);
    state.stampFailuresRemaining = 1;
    mockedTwilio.deleteComposition
      .mockReturnValueOnce(Promise.resolve())
      .mockReturnValueOnce(
        Promise.reject(new NotFoundError(`Composition ${TWILIO_SID} not found`)),
      );

    const first = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c1',
    });
    expect(first.deleted).toBe(0);
    expect(state.artifacts[0]!.hard_deleted_at).toBeNull();
    expect(state.calls.archivalHistoryInserts).toHaveLength(1);

    const second = await runHardDeletePhase({
      dryRun: false,
      correlationId: 'c2',
    });
    expect(second.deleted).toBe(1);
    expect(state.artifacts[0]!.hard_deleted_at).not.toBeNull();
    expect(state.calls.archivalHistoryInserts).toHaveLength(2);
    expect(mockedTwilio.deleteComposition).toHaveBeenCalledTimes(2);
  });

  it('dry-run issues zero provider calls and reports the provider split', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - 4 * 365 * MS_PER_DAY);
    state.artifacts.push(
      makeArtifact({
        id: 'a-twilio',
        sessionId: 's-1',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
        storageUri: TWILIO_URI,
      }),
      makeArtifact({
        id: 'a-supabase',
        sessionId: 's-2',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
        storageUri: 'recordings/patient_pat-1/sess_s-2/audio.mp4',
      }),
      makeArtifact({
        id: 'a-bad',
        sessionId: 's-3',
        doctorId: 'd-1',
        patientId: 'pat-1',
        endedAt,
        storageUri: 'garbage',
      }),
    );
    state.doctors['d-1'] = { country: 'IN', specialty: '*' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ retentionYears: 3 });

    const result = await runHardDeletePhase({
      dryRun: true,
      correlationId: 'c',
    });

    expect(result.candidates).toBe(3);
    expect(result.deleted).toBe(0);
    expect(mockedTwilio.deleteComposition).not.toHaveBeenCalled();
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    expect(state.calls.archivalHistoryInserts).toHaveLength(0);
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'archival_dry_run',
        phase: 'delete',
        providerSplit: {
          twilio_composition: 1,
          twilio_recording: 0,
          supabase_storage: 1,
          unclassifiable: 1,
        },
      }),
      'archival_delete_phase_dry_run',
    );
  });
});

// ---------------------------------------------------------------------------
// bvr-18: kept browser consult voice
// ---------------------------------------------------------------------------

describe('kept consult voice at the end of retention (bvr-18)', () => {
  const MS_PER_YEAR = 365.25 * MS_PER_DAY;

  function voiceArtifact(id: string, sessionId: string, endedAt: Date, patientId = 'pat-v'): Row {
    return makeArtifact({
      id,
      sessionId,
      doctorId: 'd-v',
      patientId,
      endedAt,
      kind: 'consult_voice',
      storageUri: `consult-voice/${sessionId}/voice.m4a`,
      visible: false,
      bytes: 2048,
    });
  }

  function gate(verdicts: Record<string, 'eligible' | 'not_kept' | 'held' | 'no_record'>) {
    mockedKeptVoice.voiceRetentionGate.mockImplementation(async (ids) => {
      return new Map(ids.map((id) => [id, verdicts[id] ?? 'no_record']));
    });
  }

  beforeEach(() => {
    mockedKeptVoice.deleteKeptVoice.mockReset();
    mockedKeptVoice.deleteKeptVoice.mockResolvedValue({ outcome: 'deleted', files: 1, pieces: 0 });
  });

  it('§1.1 adult: a kept recording gets the general cutoff, 3 years after the consult', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - (3 * MS_PER_YEAR + 2 * MS_PER_DAY));
    state.artifacts.push(voiceArtifact('v-1', 's-v1', endedAt));
    state.doctors['d-v'] = { country: 'IN', specialty: 'general' };
    state.patients['pat-v'] = { date_of_birth: '1980-01-01' };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ policyId: 'p-in-general', retentionYears: 3, retentionUntilAge: null });
    gate({ 's-v1': 'eligible' });

    const candidates = await scanDeleteCandidates();

    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      artifactKind: 'consult_voice',
      storageHost: 'supabase_storage',
      retentionCutoffAt: new Date(endedAt.getTime() + 3 * MS_PER_YEAR).toISOString(),
      policy: { policyId: 'p-in-general', retentionYears: 3, retentionUntilAge: null },
    });
  });

  it('§1.1 child: under the until-21 policy the cutoff is the 21st birthday, not 3 years', async () => {
    const state = makeState();
    const endedAt = new Date(Date.now() - (4 * MS_PER_YEAR));
    const dob = new Date(Date.now() - 10 * MS_PER_YEAR); // ten years old today
    state.artifacts.push(voiceArtifact('v-2', 's-v2', endedAt, 'pat-child'));
    state.doctors['d-v'] = { country: 'IN', specialty: 'pediatrics' };
    state.patients['pat-child'] = { date_of_birth: dob.toISOString() };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ policyId: 'p-in-peds', retentionYears: 3, retentionUntilAge: 21, matchedSpecialty: 'pediatrics' });
    gate({ 's-v2': 'eligible' });

    // Four years after the consult: past 3 years, but the child is 10.
    expect(await scanDeleteCandidates()).toHaveLength(0);

    // The day after the 21st birthday it is due.
    const after21 = new Date(dob.getTime() + 21 * MS_PER_YEAR + MS_PER_DAY);
    const due = await scanDeleteCandidates(after21);
    expect(due).toHaveLength(1);
    expect(due[0]!.retentionCutoffAt).toBe(new Date(dob.getTime() + 21 * MS_PER_YEAR).toISOString());
  });

  it('§1.6: only kept, unheld voice is a candidate; not-kept, held and unrecorded voice is left alone', async () => {
    const state = makeState();
    const old = new Date(Date.now() - 4 * MS_PER_YEAR);
    state.artifacts.push(voiceArtifact('v-k', 's-k', old));
    state.artifacts.push(voiceArtifact('v-n', 's-n', old));
    state.artifacts.push(voiceArtifact('v-h', 's-h', old));
    state.artifacts.push(voiceArtifact('v-x', 's-x', old));
    state.artifacts.push(makeArtifact({ id: 'a-twilio', sessionId: 's-t', doctorId: 'd-v', patientId: 'pat-v', endedAt: old }));
    state.doctors['d-v'] = { country: 'IN', specialty: null };
    state.patients['pat-v'] = { date_of_birth: null };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();
    gate({ 's-k': 'eligible', 's-n': 'not_kept', 's-h': 'held' });

    const ids = (await scanDeleteCandidates()).map((c) => c.artifactId).sort();

    expect(ids).toEqual(['a-twilio', 'v-k']);
    expect(mockedKeptVoice.voiceRetentionGate).toHaveBeenCalledWith(['s-k', 's-n', 's-h', 's-x']);
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ count: 1, sessionIds: ['s-x'] }),
      'archival_delete_phase_voice_no_record',
    );
  });

  it('no voice in the index: the gate is never asked', async () => {
    const state = makeState();
    state.artifacts.push(makeArtifact({ id: 'a-1', sessionId: 's-1', doctorId: 'd-1', endedAt: new Date(Date.now() - 4 * MS_PER_YEAR) }));
    state.doctors['d-1'] = { country: 'IN', specialty: null };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();
    await scanDeleteCandidates();
    expect(mockedKeptVoice.voiceRetentionGate).not.toHaveBeenCalled();
  });

  it('§1.3 dry run lists the recording past its cutoff and deletes nothing', async () => {
    const state = makeState();
    state.artifacts.push(voiceArtifact('v-1', 's-v1', new Date(Date.now() - 4 * MS_PER_YEAR)));
    state.doctors['d-v'] = { country: 'IN', specialty: null };
    state.patients['pat-v'] = { date_of_birth: null };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();
    gate({ 's-v1': 'eligible' });

    const result = await runHardDeletePhase({ dryRun: true, correlationId: 'dry' });

    expect(result).toMatchObject({ candidates: 1, deleted: 0 });
    expect(mockedKeptVoice.deleteKeptVoice).not.toHaveBeenCalled();
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    expect(state.calls.archivalHistoryInserts).toHaveLength(0);
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'archival_dry_run', phase: 'delete', count: 1, providerSplit: expect.objectContaining({ supabase_storage: 1 }) }),
      'archival_delete_phase_dry_run',
    );
  });

  it('a real run hands voice to deleteKeptVoice with the retention reason and policy, never to the generic storage delete', async () => {
    const state = makeState();
    state.artifacts.push(voiceArtifact('v-1', 's-v1', new Date(Date.now() - 4 * MS_PER_YEAR)));
    state.doctors['d-v'] = { country: 'IN', specialty: null };
    state.patients['pat-v'] = { date_of_birth: null };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy({ policyId: 'p-in-general' });
    gate({ 's-v1': 'eligible' });

    const result = await runHardDeletePhase({ dryRun: false, correlationId: 'real' });

    expect(mockedKeptVoice.deleteKeptVoice).toHaveBeenCalledWith({
      sessionId: 's-v1',
      reason: 'retention_expired',
      historyReason: 'retention_expired_country=IN_specialty=*_years=3_provider=supabase_storage',
      policyId: 'p-in-general',
      actor: { kind: 'system' },
      correlationId: 'real',
    });
    expect(mockedStorage.deleteObject).not.toHaveBeenCalled();
    // deleteKeptVoice writes history and the stamp itself.
    expect(state.calls.archivalHistoryInserts).toHaveLength(0);
    expect(result).toMatchObject({ candidates: 1, deleted: 1, deletedSupabase: 1, deletedTwilio: 0, bytesFreed: 2048 });
  });

  it('a record held or deleted since the scan is skipped, not failed', async () => {
    const state = makeState();
    state.artifacts.push(voiceArtifact('v-1', 's-v1', new Date(Date.now() - 4 * MS_PER_YEAR)));
    state.doctors['d-v'] = { country: 'IN', specialty: null };
    state.patients['pat-v'] = { date_of_birth: null };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();
    gate({ 's-v1': 'eligible' });
    mockedKeptVoice.deleteKeptVoice.mockRejectedValueOnce(new ConflictError('held', { code: 'VOICE_ERASURE_HELD' }));

    const result = await runHardDeletePhase({ dryRun: false, correlationId: 'real' });

    expect(result.deleted).toBe(0);
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 's-v1', refusal: 'VOICE_ERASURE_HELD' }),
      'archival_delete_phase_voice_skipped',
    );
    expect(logger.error).not.toHaveBeenCalledWith(expect.anything(), 'archival_delete_phase_row_failed');
  });

  it('a storage failure is a row failure; the next run retries', async () => {
    const state = makeState();
    state.artifacts.push(voiceArtifact('v-1', 's-v1', new Date(Date.now() - 4 * MS_PER_YEAR)));
    state.doctors['d-v'] = { country: 'IN', specialty: null };
    state.patients['pat-v'] = { date_of_birth: null };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();
    gate({ 's-v1': 'eligible' });
    mockedKeptVoice.deleteKeptVoice.mockRejectedValueOnce(new InternalError('storage down'));

    const result = await runHardDeletePhase({ dryRun: false, correlationId: 'real' });

    expect(result.deleted).toBe(0);
    expect(logger.error).toHaveBeenCalledWith(expect.objectContaining({ artifactId: 'v-1' }), 'archival_delete_phase_row_failed');
  });

  it('the hide phase never touches voice (it is never patient self-serve visible)', async () => {
    const state = makeState();
    state.artifacts.push(voiceArtifact('v-1', 's-v1', new Date(Date.now() - 200 * MS_PER_DAY)));
    state.doctors['d-v'] = { country: 'IN', specialty: null };
    mockedDb.getSupabaseAdminClient.mockReturnValue(buildAdminClient(state));
    mockPolicy();
    expect(await scanHideCandidates()).toHaveLength(0);
  });
});
