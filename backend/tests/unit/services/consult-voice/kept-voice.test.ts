/**
 * bvr-18 — kept consult voice: deletion at the end of retention, erasure on
 * the patient's request, the complaint or claim hold, erasure requests,
 * and the line between this and the 24-hour clean-up job (§1.6).
 *
 * Records are driven through the real capture flow (answer, start, pieces,
 * finish) and the real clean-up job's lock, with the in-memory store and
 * storage, which enforce the 296 + 298 CHECKs. All ids are dummy.
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

import { env } from '../../../../src/config/env';
import {
  confirmPiece,
  finishCapture,
  mintPieceUpload,
  setPatientAnswer,
  startCapture,
  type ConsultVoiceDeps,
} from '../../../../src/services/consult-voice/service';
import { CONSULT_VOICE_NOTICE_VERSION, SYSTEM_ACTOR } from '../../../../src/services/consult-voice/constants';
import { piecePath, type VoiceSession } from '../../../../src/services/consult-voice/store';
import type { VoiceAssembler } from '../../../../src/services/consult-voice/assemble';
import {
  CONSULT_VOICE_ERASURE_HISTORY_REASON,
  clearErasureHold,
  deleteKeptVoice,
  eraseKeptVoiceOnRequest,
  keptVoiceDeletionRefusal,
  listOpenErasureRequests,
  raiseErasureRequest,
  setErasureHold,
  voiceRetentionGate,
} from '../../../../src/services/consult-voice/kept-voice';
import { voiceKeepStatus } from '../../../../src/services/consult-voice/keep-status';
import { runVoiceCleanupJob } from '../../../../src/workers/consult-voice-cleanup-worker';
import { ConflictError, NotFoundError } from '../../../../src/utils/errors';
import { memoryStorage, memoryStore } from './fakes';

const mutableEnv = env as unknown as { RECORDING_MODE: string; ARCHIVAL_HARD_DELETE_ENABLED: boolean };

const HOUR = 3600_000;
const START = new Date('2026-12-06T10:00:00Z');
const ENDED = new Date(START.getTime() + 20 * 60_000);
const STRETCH = START.getTime() + 60_000;
const ADMIN = '99999999-9999-4999-8999-999999999999';
const RETENTION_REASON = 'retention_expired_country=IN_specialty=*_years=3_provider=supabase_storage';
const POLICY = 'policy-in-general';

const fakeAssemble: VoiceAssembler = async (pieces) => ({
  data: Buffer.from('joined'),
  durationMs: pieces.length * 5000,
  stretches: [{ stretch: STRETCH, maxSeq: pieces.length - 1, missing: 0, durationMs: pieces.length * 5000 }],
});

const file = (id: string) => `${id}/voice.m4a`;

function setup(ids: string[] = ['sess-1']) {
  let now = START;
  const sessions: VoiceSession[] = ids.map((id) => ({
    id,
    appointmentId: `appt-${id}`,
    doctorId: 'doc-1',
    status: 'scheduled',
    actualEndedAt: null,
  }));
  const store = memoryStore(sessions, () => now);
  const storage = memoryStorage();
  const deps: ConsultVoiceDeps = {
    store,
    storage,
    assemble: fakeAssemble,
    now: () => now,
    verifyToken: () => ({ appointmentId: 'appt-x' }),
    maxSeconds: 7200,
  };
  return {
    store,
    storage,
    deps,
    setNow: (d: Date) => {
      now = d;
    },
    setStatus: (id: string, status: VoiceSession['status'], actualEndedAt: string | null = null) => {
      store.sessions.set(id, { ...store.sessions.get(id)!, status, actualEndedAt });
    },
    tick: (id: string, keep: boolean) => {
      const row = store.captures.get(id)!;
      store.captures.set(id, { ...row, keep, choice_by: 'doc-1', choice_at: now.toISOString() });
    },
    row: (id = 'sess-1') => store.captures.get(id)!,
    ledger: (id = 'sess-1') => store.ledger.filter((e) => e.sessionId === id),
  };
}

type T = ReturnType<typeof setup>;

async function captureAndFinish(t: T, id: string): Promise<void> {
  const doc = { sessionId: id, doctorId: 'doc-1', correlationId: 'c' };
  t.setNow(START);
  await setPatientAnswer(
    {
      sessionId: id,
      token: 'patient',
      answer: 'yes',
      answeredBy: 'patient',
      noticeVersion: CONSULT_VOICE_NOTICE_VERSION,
      noticeLanguage: 'en',
      correlationId: 'c',
    },
    { ...t.deps, verifyToken: () => ({ appointmentId: `appt-${id}` }) },
  );
  t.setStatus(id, 'live');
  t.setNow(new Date(START.getTime() + 60_000));
  await startCapture({ ...doc, stretch: STRETCH }, t.deps);
  for (const seq of [0, 1]) {
    const p = { ...doc, stretch: STRETCH, seq, mimeType: 'audio/webm' };
    await mintPieceUpload(p, t.deps);
    t.storage.put(piecePath(id, STRETCH, seq, 'webm'), Buffer.alloc(100, seq));
    await confirmPiece(p, t.deps);
  }
  t.setNow(ENDED);
  t.setStatus(id, 'ended', ENDED.toISOString());
  await finishCapture(doc, t.deps);
  expect(t.row(id).state).toBe('awaiting_choice');
}

/** Consults captured, ticked (or not) and locked by the real clean-up job. */
async function locked(choices: Record<string, boolean>): Promise<T> {
  const ids = Object.keys(choices);
  const t = setup(ids);
  for (const id of ids) {
    await captureAndFinish(t, id);
    t.tick(id, choices[id]!);
  }
  t.setNow(new Date(ENDED.getTime() + 25 * HOUR));
  await runVoiceCleanupJob('cron-lock', t.deps);
  return t;
}

async function kept(): Promise<T> {
  const t = await locked({ 'sess-1': true });
  expect(t.row().state).toBe('kept');
  expect(t.storage.objects.has(file('sess-1'))).toBe(true);
  return t;
}

const opsActor = { kind: 'operator' as const, userId: null };
const adminActor = { kind: 'operator' as const, userId: ADMIN };

function retention(t: T, sessionId = 'sess-1') {
  return deleteKeptVoice(
    {
      sessionId,
      reason: 'retention_expired',
      historyReason: RETENTION_REASON,
      policyId: POLICY,
      actor: { kind: 'system' },
      correlationId: 'cron-archival',
    },
    t.deps,
  );
}

function erase(t: T, sessionId = 'sess-1', actor: typeof opsActor | typeof adminActor = adminActor) {
  return eraseKeptVoiceOnRequest({ sessionId, actor, requestRef: 'GRV-2026-0001', correlationId: 'op-1' }, t.deps);
}

/** Source without comments, so a rule named in prose does not count. */
function codeOf(rel: string): string {
  return readFileSync(resolve(__dirname, '../../../../', rel), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
}

async function refusalOf(p: Promise<unknown>): Promise<unknown> {
  try {
    await p;
  } catch (err) {
    if (err instanceof ConflictError) return err.details?.code;
    return err instanceof Error ? err.constructor.name : 'unknown';
  }
  return 'resolved';
}

beforeEach(() => {
  mutableEnv.RECORDING_MODE = 'browser';
});
afterEach(() => {
  mutableEnv.RECORDING_MODE = 'twilio';
  jest.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// §1 Retention
// ---------------------------------------------------------------------------

describe('deletion at the end of retention (§1.4, §1.5)', () => {
  it('removes the file from the bucket, writes archival_history with the policy, stamps the index entry, marks the record and the ledger', async () => {
    const t = await kept();
    t.storage.put(piecePath('sess-1', STRETCH, 7, 'webm'), Buffer.alloc(5)); // a leftover piece

    const result = await retention(t);

    expect(result).toEqual({ outcome: 'deleted', files: 1, pieces: 1 });
    expect(Array.from(t.storage.objects.keys()).filter((k) => k.startsWith('sess-1/'))).toEqual([]);
    expect(t.store.history).toEqual([
      expect.objectContaining({ sessionId: 'sess-1', artifactKind: 'consult_voice', reason: RETENTION_REASON, policyId: POLICY }),
    ]);
    expect(t.store.hardDeleted.size).toBe(1);
    expect(t.row()).toMatchObject({ state: 'deleted', deleted_reason: 'retention_expired', keep: true });
    expect(t.row().deleted_at).not.toBeNull();

    const rows = t.ledger().filter((e) => e.action === 'voice_deleted_retention');
    expect(rows.map((e) => e.status)).toEqual(['attempted', 'completed']);
    expect(rows[1]).toMatchObject({ actionBy: SYSTEM_ACTOR, actionByRole: 'system', metadata: { reason: 'retention_expired', by: 'system', policy_id: POLICY } });
  });

  it('the capture view and the timeline then say "deleted at the end of retention"', async () => {
    const t = await kept();
    await retention(t);
    expect(voiceKeepStatus(t.row(), ENDED.toISOString(), new Date())).toBe('deleted_retention');
  });

  it('a held record is not deleted at the end of retention either', async () => {
    const t = await kept();
    await setErasureHold({ sessionId: 'sess-1', reason: 'claim', actor: adminActor, requestRef: 'CLM-1', correlationId: 'h' }, t.deps);
    expect(await refusalOf(retention(t))).toBe('VOICE_ERASURE_HELD');
    expect(t.storage.objects.has(file('sess-1'))).toBe(true);
    expect(t.row().state).toBe('kept');
    expect(t.ledger().some((e) => e.action === 'voice_deleted_retention')).toBe(false);
  });

  it('a storage failure leaves the record kept, writes a failed ledger row, and the next run finishes', async () => {
    const t = await kept();
    const remove = jest.spyOn(t.storage, 'remove').mockRejectedValueOnce(new Error('storage down'));

    await expect(retention(t)).rejects.toThrow('storage down');
    expect(t.row().state).toBe('kept');
    expect(t.storage.objects.has(file('sess-1'))).toBe(true);
    expect(t.store.history).toHaveLength(0);
    expect(t.ledger().filter((e) => e.action === 'voice_deleted_retention').map((e) => e.status)).toEqual(['attempted', 'failed']);

    remove.mockRestore();
    expect((await retention(t)).outcome).toBe('deleted');
    expect(t.row().state).toBe('deleted');
  });

  it('a file that survives the remove call is not reported deleted', async () => {
    const t = await kept();
    jest.spyOn(t.storage, 'remove').mockResolvedValueOnce(undefined); // claims success, removes nothing
    await expect(retention(t)).rejects.toThrow('still present');
    expect(t.row().state).toBe('kept');
    expect(t.store.hardDeleted.size).toBe(0);
  });

  it('a second run after a deletion is refused as already deleted and writes nothing to storage', async () => {
    const t = await kept();
    await retention(t);
    const remove = jest.spyOn(t.storage, 'remove');
    expect(await refusalOf(retention(t))).toBe('VOICE_ERASURE_ALREADY_DELETED');
    expect(remove).not.toHaveBeenCalled();
    expect(t.store.history).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// §1.6 The two jobs never act on the same file
// ---------------------------------------------------------------------------

describe('the 24-hour job and the retention job never act on the same file (§1.6)', () => {
  it('the gate offers only kept, unheld records to retention', async () => {
    const t = await locked({ kept1: true, kept2: true, gone: false });
    await setErasureHold({ sessionId: 'kept2', reason: 'complaint', actor: opsActor, requestRef: 'CMP-1', correlationId: 'h' }, t.deps);
    // `gone` was not kept: the clean-up job deleted it on the run that locked it.
    expect(t.row('gone')).toMatchObject({ state: 'deleted', deleted_reason: 'not_kept' });

    const gate = await voiceRetentionGate(['kept1', 'kept2', 'gone', 'no-such'], t.deps);
    expect(Object.fromEntries(gate)).toEqual({ kept1: 'eligible', kept2: 'held', gone: 'not_kept', 'no-such': 'no_record' });
  });

  it('retention refuses every record the 24-hour job owns: open choice, pending deletion, withdrawn, deleted', async () => {
    const t = setup(['open', 'pending', 'withdrew']);
    for (const id of ['open', 'pending', 'withdrew']) await captureAndFinish(t, id);
    // pending: locked not kept, before the job's delete step runs.
    t.store.captures.set('pending', { ...t.row('pending'), state: 'pending_deletion' });
    // withdrew: the patient changed yes to no.
    t.store.captures.set('withdrew', {
      ...t.row('withdrew'),
      state: 'pending_deletion',
      patient_answer: 'withdrawn',
      withdrawn_at: ENDED.toISOString(),
    });

    expect(await refusalOf(retention(t, 'open'))).toBe('VOICE_ERASURE_CHOICE_OPEN');
    expect(await refusalOf(retention(t, 'pending'))).toBe('VOICE_ERASURE_NOT_KEPT');
    expect(await refusalOf(retention(t, 'withdrew'))).toBe('VOICE_ERASURE_NOT_KEPT');
    for (const id of ['open', 'pending', 'withdrew']) expect(t.storage.objects.has(file(id))).toBe(true);
    expect(t.store.ledger.some((e) => e.action === 'voice_deleted_retention')).toBe(false);
  });

  it('the 24-hour job never touches a kept file, even one with an erasure request or a hold, over many runs', async () => {
    const t = await locked({ 'sess-1': true });
    await raiseErasureRequest({ sessionId: 'sess-1', source: 'account_deletion', actor: { kind: 'system' }, correlationId: 'ad' }, t.deps);
    await setErasureHold({ sessionId: 'sess-1', reason: 'complaint', actor: opsActor, requestRef: 'CMP-2', correlationId: 'h' }, t.deps);
    for (const hours of [26, 48, 24 * 30, 24 * 365]) {
      t.setNow(new Date(ENDED.getTime() + hours * HOUR));
      await runVoiceCleanupJob('cron', t.deps);
    }
    expect(t.row()).toMatchObject({ state: 'kept', deleted_at: null });
    expect(t.storage.objects.has(file('sess-1'))).toBe(true);
    expect(t.store.ledger.some((e) => e.action === 'voice_deleted_not_kept' || e.action === 'voice_deleted_patient_withdrew')).toBe(false);
  });

  it('side by side: each job deletes only its own file, exactly once', async () => {
    const t = setup(['mine', 'theirs']);
    for (const id of ['mine', 'theirs']) await captureAndFinish(t, id);
    t.tick('mine', true);
    t.tick('theirs', false);
    t.setNow(new Date(ENDED.getTime() + 25 * HOUR));

    // The job locks both, then deletes only the not-kept one.
    await runVoiceCleanupJob('cron-1', t.deps);
    expect(t.row('mine').state).toBe('kept');
    expect(t.row('theirs')).toMatchObject({ state: 'deleted', deleted_reason: 'not_kept' });

    // Retention then takes only the kept one; the not-kept one is refused.
    expect(await refusalOf(retention(t, 'theirs'))).toBe('VOICE_ERASURE_ALREADY_DELETED');
    expect((await retention(t, 'mine')).outcome).toBe('deleted');
    await runVoiceCleanupJob('cron-2', t.deps);

    const deletions = t.store.ledger.filter((e) => e.action.startsWith('voice_deleted_') && e.status === 'completed');
    expect(deletions.map((e) => [e.sessionId, e.action]).sort()).toEqual([
      ['mine', 'voice_deleted_retention'],
      ['theirs', 'voice_deleted_not_kept'],
    ]);
    expect(t.store.history.map((h) => h.sessionId).sort()).toEqual(['mine', 'theirs']);
  });

  it('a request raised while the choice is open does not stop the 24-hour job deleting a not-kept file', async () => {
    const t = setup(['sess-1']);
    await captureAndFinish(t, 'sess-1');
    expect(
      await raiseErasureRequest({ sessionId: 'sess-1', source: 'account_deletion', actor: { kind: 'system' }, correlationId: 'ad' }, t.deps),
    ).toBe('raised');
    t.setNow(new Date(ENDED.getTime() + 25 * HOUR));
    await runVoiceCleanupJob('cron', t.deps);
    expect(t.row()).toMatchObject({ state: 'deleted', deleted_reason: 'not_kept' });
    expect(t.storage.objects.has(file('sess-1'))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// §2 Erasure at the patient's request
// ---------------------------------------------------------------------------

describe("the operator's erasure (§2.1, §2.3, §2.4)", () => {
  it('records the request, removes the voice, and says "deleted at the patient\'s request" with who and the ticket', async () => {
    const t = await kept();
    mutableEnv.ARCHIVAL_HARD_DELETE_ENABLED = false; // §2.4: does not depend on the flag

    const result = await erase(t);

    expect(result.outcome).toBe('deleted');
    expect(t.storage.objects.has(file('sess-1'))).toBe(false);
    expect(t.row()).toMatchObject({ state: 'deleted', deleted_reason: 'patient_erasure' });
    expect(t.store.erasure.get('sess-1')).toMatchObject({ erasure_request_source: 'patient_request' });
    expect(t.store.history).toEqual([
      expect.objectContaining({ reason: CONSULT_VOICE_ERASURE_HISTORY_REASON, policyId: null }),
    ]);
    expect(t.store.hardDeleted.size).toBe(1);
    expect(voiceKeepStatus(t.row(), ENDED.toISOString(), new Date())).toBe('deleted_on_request');

    const requested = t.ledger().filter((e) => e.action === 'voice_erasure_requested');
    expect(requested).toEqual([
      expect.objectContaining({ actionBy: ADMIN, actionByRole: 'support_staff', status: 'completed', metadata: { source: 'patient_request', by: 'admin', request_ref: 'GRV-2026-0001' } }),
    ]);
    const deleted = t.ledger().filter((e) => e.action === 'voice_deleted_patient_erasure');
    expect(deleted.map((e) => e.status)).toEqual(['attempted', 'completed']);
    expect(deleted[1]).toMatchObject({
      actionBy: ADMIN,
      actionByRole: 'support_staff',
      metadata: expect.objectContaining({ reason: 'patient_erasure', by: 'admin', request_ref: 'GRV-2026-0001' }),
    });
  });

  it('on the shared-secret path the ledger says ops, with the system id', async () => {
    const t = await kept();
    await erase(t, 'sess-1', opsActor);
    const done = t.ledger().find((e) => e.action === 'voice_deleted_patient_erasure' && e.status === 'completed');
    expect(done).toMatchObject({ actionBy: SYSTEM_ACTOR, actionByRole: 'support_staff', metadata: expect.objectContaining({ by: 'ops' }) });
  });

  it('touches only this consult: another consult\'s voice, and nothing outside the bucket folder', async () => {
    const t = await locked({ 'sess-1': true, 'sess-2': true });
    const before = new Map(t.storage.objects);
    await erase(t, 'sess-1');
    expect(t.storage.objects.has(file('sess-2'))).toBe(true);
    expect(t.row('sess-2').state).toBe('kept');
    for (const key of before.keys()) {
      if (!key.startsWith('sess-1/')) expect(t.storage.objects.has(key)).toBe(true);
    }
  });

  it('keeps the rest of the consult: the module reaches only the voice store and storage (§2.3)', () => {
    const src = codeOf('src/services/consult-voice/kept-voice.ts');
    const imports = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    expect(imports.sort()).toEqual(
      ['../../config/logger', '../../types/consult-voice-capture', '../../utils/errors', './constants', './store'].sort(),
    );
    expect(src).not.toMatch(/prescription|clinical_note|visit_note|consultation_messages|\.from\(/);
  });

  it('never reads the archival flag (§2.4)', () => {
    for (const rel of ['src/services/consult-voice/kept-voice.ts', 'src/controllers/admin-consult-voice-controller.ts']) {
      expect(codeOf(rel)).not.toMatch(/ARCHIVAL_HARD_DELETE_ENABLED|config\/env/);
    }
  });

  it.each([
    ['the choice is still open', 'VOICE_ERASURE_CHOICE_OPEN'],
    ['the file was not kept', 'VOICE_ERASURE_ALREADY_DELETED'],
  ])('refuses when %s', async (_label, code) => {
    const t = code === 'VOICE_ERASURE_CHOICE_OPEN' ? setup(['sess-1']) : await locked({ 'sess-1': false });
    if (code === 'VOICE_ERASURE_CHOICE_OPEN') await captureAndFinish(t, 'sess-1');
    expect(await refusalOf(erase(t))).toBe(code);
    expect(t.store.erasure.get('sess-1')?.erasure_requested_at ?? null).toBeNull();
  });

  it('refuses a consult with no capture record', async () => {
    const t = setup(['sess-1']);
    expect(await refusalOf(erase(t))).toBe('NotFoundError');
    await expect(erase(t)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('the complaint or claim hold (§2.2)', () => {
  it('refuses erasure while held, and logs the refused attempt', async () => {
    const t = await kept();
    const view = await setErasureHold(
      { sessionId: 'sess-1', reason: 'complaint', actor: adminActor, requestRef: 'CMP-9', correlationId: 'h' },
      t.deps,
    );
    expect(view).toEqual({ sessionId: 'sess-1', held: true, holdReason: 'complaint' });

    expect(await refusalOf(erase(t))).toBe('VOICE_ERASURE_HELD');
    expect(t.storage.objects.has(file('sess-1'))).toBe(true);
    expect(t.row().state).toBe('kept');
    const refused = t.ledger().filter((e) => e.action === 'voice_deleted_patient_erasure');
    expect(refused).toEqual([expect.objectContaining({ status: 'failed', metadata: expect.objectContaining({ error: 'VOICE_ERASURE_HELD' }) })]);
  });

  it('set and clear are both on the ledger, with who, the reason code and the ticket; erasure works after the clear', async () => {
    const t = await kept();
    await setErasureHold({ sessionId: 'sess-1', reason: 'claim', actor: adminActor, requestRef: 'CLM-7', correlationId: 'h1' }, t.deps);
    const cleared = await clearErasureHold({ sessionId: 'sess-1', actor: opsActor, requestRef: 'CLM-7', correlationId: 'h2' }, t.deps);
    expect(cleared).toEqual({ sessionId: 'sess-1', held: false, holdReason: null });

    const holdRows = t.ledger().filter((e) => e.action.startsWith('voice_erasure_hold_'));
    expect(holdRows.map((e) => [e.action, e.status])).toEqual([
      ['voice_erasure_hold_set', 'attempted'],
      ['voice_erasure_hold_set', 'completed'],
      ['voice_erasure_hold_cleared', 'attempted'],
      ['voice_erasure_hold_cleared', 'completed'],
    ]);
    expect(holdRows[1]).toMatchObject({ actionBy: ADMIN, actionByRole: 'support_staff', metadata: { by: 'admin', request_ref: 'CLM-7', hold_reason: 'claim' } });
    expect(holdRows[3]).toMatchObject({ actionBy: SYSTEM_ACTOR, metadata: { by: 'ops', request_ref: 'CLM-7', cleared_reason: 'claim' } });

    expect((await erase(t)).outcome).toBe('deleted');
  });

  it('refuses a hold on a record that is not kept, a second hold, and a clear with no hold', async () => {
    const t = await locked({ k: true, n: false });
    const hold = (sessionId: string) =>
      setErasureHold({ sessionId, reason: 'complaint', actor: opsActor, requestRef: 'CMP-3', correlationId: 'h' }, t.deps);
    expect(await refusalOf(hold('n'))).toBe('VOICE_HOLD_NOT_KEPT');
    expect(await refusalOf(clearErasureHold({ sessionId: 'k', actor: opsActor, requestRef: 'CMP-3', correlationId: 'h' }, t.deps))).toBe(
      'VOICE_HOLD_NOT_SET',
    );
    await hold('k');
    expect(await refusalOf(hold('k'))).toBe('VOICE_HOLD_ALREADY_SET');
  });

  it('a hold set after the first check stops the deletion before anything is removed', async () => {
    const t = await kept();
    const real = t.store.getErasureState.bind(t.store);
    let reads = 0;
    jest.spyOn(t.store, 'getErasureState').mockImplementation(async (id) => {
      reads += 1;
      // The second read is the re-check right before the removal.
      if (reads === 2) {
        await setErasureHold({ sessionId: id, reason: 'claim', actor: opsActor, requestRef: 'CLM-R', correlationId: 'race' }, { ...t.deps, store: { ...t.store, getErasureState: real } });
      }
      return real(id);
    });
    expect(await refusalOf(retention(t))).toBe('VOICE_ERASURE_HELD');
    expect(t.storage.objects.has(file('sess-1'))).toBe(true);
    expect(t.row().state).toBe('kept');
    expect(t.ledger().filter((e) => e.action === 'voice_deleted_retention').map((e) => e.status)).toEqual(['attempted', 'failed']);
  });

  it('the store refuses to mark a held record deleted', async () => {
    const t = await kept();
    await setErasureHold({ sessionId: 'sess-1', reason: 'claim', actor: opsActor, requestRef: 'CLM-4', correlationId: 'h' }, t.deps);
    expect(await t.store.updateKept('sess-1', false, { state: 'deleted', deleted_at: new Date().toISOString(), deleted_reason: 'retention_expired' })).toBe(false);
    await expect(
      t.store.updateKept('sess-1', true, { state: 'deleted', deleted_at: new Date().toISOString(), deleted_reason: 'retention_expired' }),
    ).rejects.toThrow('hold only while kept');
  });
});

// ---------------------------------------------------------------------------
// §3.2 Requests
// ---------------------------------------------------------------------------

describe('erasure requests (§3.2)', () => {
  it('raises once on a kept record, deletes nothing, and the operator sees it', async () => {
    const t = await kept();
    const raise = () =>
      raiseErasureRequest({ sessionId: 'sess-1', source: 'account_deletion', actor: { kind: 'system' }, correlationId: 'ad' }, t.deps);
    expect(await raise()).toBe('raised');
    expect(await raise()).toBe('already_requested');
    expect(t.storage.objects.has(file('sess-1'))).toBe(true);
    expect(t.row().state).toBe('kept');
    expect(t.ledger().filter((e) => e.action === 'voice_erasure_requested')).toEqual([
      expect.objectContaining({ actionBy: SYSTEM_ACTOR, actionByRole: 'system', metadata: { source: 'account_deletion', by: 'system' } }),
    ]);

    const open = await listOpenErasureRequests(50, t.deps);
    expect(open).toEqual([
      { sessionId: 'sess-1', state: 'kept', source: 'account_deletion', requestedAt: expect.any(String), held: false, holdReason: null },
    ]);

    // The operator's erasure keeps the original source.
    await erase(t);
    expect(t.store.erasure.get('sess-1')).toMatchObject({ erasure_request_source: 'account_deletion' });
    expect(await listOpenErasureRequests(50, t.deps)).toEqual([]);
  });

  it('a record with no kept file takes no request', async () => {
    const t = await locked({ 'sess-1': false });
    expect(
      await raiseErasureRequest({ sessionId: 'sess-1', source: 'account_deletion', actor: { kind: 'system' }, correlationId: 'ad' }, t.deps),
    ).toBe('no_kept_file');
    expect(t.ledger().some((e) => e.action === 'voice_erasure_requested')).toBe(false);
  });
});

describe('small rules', () => {
  it('the gate refuses anything that is not a kept yes', () => {
    const base = {
      session_id: 's',
      state: 'kept' as const,
      patient_answer: 'yes' as const,
      keep: true,
      erasure_requested_at: null,
      erasure_request_source: null,
      erasure_hold_at: null,
      erasure_hold_reason: null,
    };
    expect(keptVoiceDeletionRefusal(base)).toBeNull();
    expect(keptVoiceDeletionRefusal({ ...base, keep: false })).toBe('VOICE_ERASURE_NOT_KEPT');
    expect(keptVoiceDeletionRefusal({ ...base, state: 'pending_deletion' })).toBe('VOICE_ERASURE_NOT_KEPT');
    expect(keptVoiceDeletionRefusal({ ...base, erasure_hold_at: 'x', erasure_hold_reason: 'claim' })).toBe('VOICE_ERASURE_HELD');
    expect(keptVoiceDeletionRefusal(null)).toBe('VOICE_ERASURE_NOT_KEPT');
  });
});
