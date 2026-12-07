/**
 * bvr-14 — the 24-hour clean-up job, with the in-memory store and storage.
 *
 * Every record here is driven through the real capture flow (answer, start,
 * pieces, finish). The doctor's tick (bvr-13) is set on the record directly,
 * as bvr-13 will. All ids are dummy.
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

import { env } from '../../../../src/config/env';
import { logger } from '../../../../src/config/logger';
import {
  confirmPiece,
  finishCapture,
  mintPieceUpload,
  setPatientAnswer,
  startCapture,
  type ConsultVoiceDeps,
} from '../../../../src/services/consult-voice/service';
import { CONSULT_VOICE_NOTICE_VERSION } from '../../../../src/services/consult-voice/constants';
import { piecePath, type VoiceSession } from '../../../../src/services/consult-voice/store';
import type { VoiceAssembler } from '../../../../src/services/consult-voice/assemble';
import { runVoiceCleanupJob } from '../../../../src/workers/consult-voice-cleanup-worker';
import { memoryStorage, memoryStore } from './fakes';

const mutableEnv = env as unknown as { RECORDING_MODE: string };

const HOUR = 3600_000;
const START = new Date('2026-12-06T10:00:00Z');
const ENDED = new Date(START.getTime() + 20 * 60_000);
const STRETCH = START.getTime() + 60_000;
const FILE = 'sess-1/voice.m4a';

const fakeAssemble: VoiceAssembler = async (pieces) => ({
  data: Buffer.from('joined'),
  durationMs: pieces.length * 5000,
  stretches: [{ stretch: STRETCH, maxSeq: pieces.length - 1, missing: 0, durationMs: pieces.length * 5000 }],
});

function setup(extraSessions: VoiceSession[] = []) {
  let now = START;
  const s: VoiceSession = { id: 'sess-1', appointmentId: 'appt-1', doctorId: 'doc-1', status: 'scheduled', actualEndedAt: null };
  const store = memoryStore([s, ...extraSessions], () => now);
  const storage = memoryStorage();
  const deps: ConsultVoiceDeps = {
    store,
    storage,
    assemble: fakeAssemble,
    now: () => now,
    verifyToken: () => ({ appointmentId: 'appt-1' }),
    maxSeconds: 7200,
  };
  const t = {
    store,
    storage,
    deps,
    setNow: (d: Date) => {
      now = d;
    },
    setStatus: (status: VoiceSession['status'], actualEndedAt: string | null = null) => {
      store.sessions.set('sess-1', { ...store.sessions.get('sess-1')!, status, actualEndedAt });
    },
    /** What bvr-13 will write: the doctor's tick. */
    tick: (keep: boolean) => {
      const row = store.captures.get('sess-1')!;
      store.captures.set('sess-1', { ...row, keep, choice_by: 'doc-1', choice_at: now.toISOString() });
    },
    run: () => runVoiceCleanupJob('cron-test', deps),
    deletionLedger: () => store.ledger.filter((e) => e.action.startsWith('voice_deleted_')),
    state: () => store.captures.get('sess-1')!.state,
  };
  return t;
}

type T = ReturnType<typeof setup>;

const doc = { sessionId: 'sess-1', doctorId: 'doc-1', correlationId: 'c' };

async function answer(t: T, a: 'yes' | 'no') {
  await setPatientAnswer(
    {
      sessionId: 'sess-1',
      token: 'patient',
      answer: a,
      answeredBy: 'patient',
      noticeVersion: CONSULT_VOICE_NOTICE_VERSION,
      noticeLanguage: 'en',
      correlationId: 'c',
    },
    t.deps,
  );
}

async function upload(t: T, seq: number) {
  const p = { ...doc, stretch: STRETCH, seq, mimeType: 'audio/webm' };
  await mintPieceUpload(p, t.deps);
  t.storage.put(piecePath('sess-1', STRETCH, seq, 'webm'), Buffer.alloc(100, seq));
  await confirmPiece(p, t.deps);
}

/** A live consult with a yes and two pieces captured. */
async function capturing(): Promise<T> {
  const t = setup();
  await answer(t, 'yes');
  t.setStatus('live');
  t.setNow(new Date(START.getTime() + 60_000));
  await startCapture({ ...doc, stretch: STRETCH }, t.deps);
  await upload(t, 0);
  await upload(t, 1);
  return t;
}

/** A finished consult whose file waits for the doctor's choice. Lock at ENDED + 24 h. */
async function awaitingChoice(): Promise<T> {
  const t = await capturing();
  t.setNow(ENDED);
  t.setStatus('ended', ENDED.toISOString());
  await finishCapture(doc, t.deps);
  expect(t.state()).toBe('awaiting_choice');
  expect(t.storage.objects.has(FILE)).toBe(true);
  return t;
}

const pastLock = () => new Date(ENDED.getTime() + 24 * HOUR + 60_000);

beforeEach(() => {
  mutableEnv.RECORDING_MODE = 'browser';
});
afterEach(() => {
  mutableEnv.RECORDING_MODE = 'twilio';
  jest.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// 2.1 first: a kept file is never touched.
// ---------------------------------------------------------------------------

describe('a kept file is never deleted (§2.1)', () => {
  it('kept and past the lock: locked as kept; the file, its index entry and its record are untouched', async () => {
    const t = await awaitingChoice();
    t.tick(true);
    t.setNow(pastLock());

    const result = await t.run();

    expect(result.locked).toEqual({ kept: 1, notKept: 0 });
    expect(t.state()).toBe('kept');
    expect(t.store.captures.get('sess-1')).toMatchObject({ keep: true, deleted_at: null, deleted_reason: null });
    expect(t.storage.objects.has(FILE)).toBe(true);
    expect(t.store.hardDeleted.size).toBe(0);
    expect(t.store.history).toHaveLength(0);
    expect(t.deletionLedger()).toHaveLength(0);
  });

  it('a kept file survives many later runs, days apart, even with leftover pieces beside it', async () => {
    const t = await awaitingChoice();
    t.tick(true);
    // Pieces the join failed to remove.
    t.storage.put(piecePath('sess-1', STRETCH, 0, 'webm'), Buffer.alloc(10));
    for (const hours of [25, 26, 30, 48, 24 * 7, 24 * 30]) {
      t.setNow(new Date(ENDED.getTime() + hours * HOUR));
      await t.run();
      expect(t.state()).toBe('kept');
      expect(t.storage.objects.has(FILE)).toBe(true);
    }
    // Only the leftover piece went; the file stayed.
    expect(Array.from(t.storage.objects.keys())).toEqual([FILE]);
    expect(t.store.hardDeleted.size).toBe(0);
    expect(t.store.history).toHaveLength(0);
    expect(t.deletionLedger()).toHaveLength(0);
  });

  it('a tick that lands between the scan and the lock is honoured: the file is not deleted', async () => {
    const t = await awaitingChoice();
    t.setNow(pastLock());
    // The doctor's tick reaches the record after the job listed it as due.
    const original = t.store.updateDueChoice.bind(t.store);
    t.store.updateDueChoice = async (...args) => {
      t.tick(true);
      return original(...args);
    };

    await t.run();

    expect(t.storage.objects.has(FILE)).toBe(true);
    expect(t.state()).not.toBe('deleted');
    expect(t.deletionLedger()).toHaveLength(0);
    expect(t.store.history).toHaveLength(0);
  });

  it('before the lock, neither a kept nor a not-kept file is touched', async () => {
    const t = await awaitingChoice();
    t.setNow(new Date(ENDED.getTime() + 23 * HOUR));
    await t.run();
    expect(t.state()).toBe('awaiting_choice');
    expect(t.storage.objects.has(FILE)).toBe(true);
    expect(t.deletionLedger()).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// 1.2 Not kept: deleted for real.
// ---------------------------------------------------------------------------

describe('not kept (§1.2)', () => {
  async function expectDeletedNotKept(t: T) {
    expect(t.storage.objects.size).toBe(0);
    expect(t.store.captures.get('sess-1')).toMatchObject({
      state: 'deleted',
      deleted_reason: 'not_kept',
      deleted_at: pastLock().toISOString(),
    });
    expect(t.store.hardDeleted.size).toBe(1);
    expect(t.store.history).toEqual([
      expect.objectContaining({
        sessionId: 'sess-1',
        artifactKind: 'consult_voice',
        storageUri: 'consult-voice/sess-1/voice.m4a',
        reason: 'consult_voice_not_kept',
      }),
    ]);
    expect(t.deletionLedger().map((e) => [e.action, e.status, e.actionByRole])).toEqual([
      ['voice_deleted_not_kept', 'attempted', 'system'],
      ['voice_deleted_not_kept', 'completed', 'system'],
    ]);
  }

  it('unticked by the doctor: file deleted from storage, index stamped, archival_history and ledger written', async () => {
    const t = await awaitingChoice();
    t.tick(false);
    t.setNow(pastLock());
    const result = await t.run();
    expect(result.locked).toEqual({ kept: 0, notKept: 1 });
    expect(result.deleted).toEqual({ notKept: 1, patientWithdrew: 0, failed: 0 });
    await expectDeletedNotKept(t);
  });

  it('never chosen: the default is not kept, and it is deleted the same way', async () => {
    const t = await awaitingChoice();
    expect(t.store.captures.get('sess-1')).toMatchObject({ keep: false, choice_by: null });
    t.setNow(pastLock());
    await t.run();
    await expectDeletedNotKept(t);
  });

  it('the doctor ticked, then unticked before the lock: deleted', async () => {
    const t = await awaitingChoice();
    t.tick(true);
    t.tick(false);
    t.setNow(pastLock());
    await t.run();
    await expectDeletedNotKept(t);
  });

  it('is safe to run again: nothing more is written', async () => {
    const t = await awaitingChoice();
    t.setNow(pastLock());
    await t.run();
    const ledger = t.store.ledger.length;
    await t.run();
    await t.run();
    expect(t.store.ledger.length).toBe(ledger);
    expect(t.store.history).toHaveLength(1);
  });

  it('ledger metadata and logs hold codes and numbers only, never a path', async () => {
    const info = jest.spyOn(logger, 'info');
    const t = await awaitingChoice();
    t.setNow(pastLock());
    await t.run();
    for (const e of t.deletionLedger()) {
      for (const v of Object.values(e.metadata ?? {})) {
        expect(typeof v === 'number' || typeof v === 'boolean' || /^[a-z_]+$/.test(String(v))).toBe(true);
      }
    }
    for (const call of info.mock.calls) expect(JSON.stringify(call)).not.toContain('voice.m4a');
  });
});

// ---------------------------------------------------------------------------
// 1.6 The patient withdrew (BC-14): deleted on the next run.
// ---------------------------------------------------------------------------

describe('the patient withdrew (§1.6)', () => {
  it('a joined file waiting for the choice is deleted on the next run, without waiting 24 hours', async () => {
    const t = await capturing();
    await finishCapture(doc, t.deps); // the doctor finished while the consult is live
    t.tick(true); // even a tick does not keep a withdrawn recording
    await answer(t, 'no');
    expect(t.state()).toBe('pending_deletion');

    t.setNow(new Date(t.deps.now!().getTime() + 5 * 60_000));
    const result = await t.run();

    expect(result.deleted).toEqual({ notKept: 0, patientWithdrew: 1, failed: 0 });
    expect(t.storage.objects.size).toBe(0);
    expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'deleted', deleted_reason: 'patient_withdrew' });
    expect(t.store.history).toEqual([expect.objectContaining({ reason: 'consult_voice_patient_withdrew' })]);
    expect(t.deletionLedger().map((e) => [e.action, e.status])).toEqual([
      ['voice_deleted_patient_withdrew', 'attempted'],
      ['voice_deleted_patient_withdrew', 'completed'],
    ]);
  });

  it('withdrawn while capturing: the pieces are deleted (no file was joined)', async () => {
    const t = await capturing();
    await answer(t, 'no');
    expect(t.storage.objects.size).toBe(2);
    await t.run();
    expect(t.storage.objects.size).toBe(0);
    expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'deleted', deleted_reason: 'patient_withdrew' });
    expect(t.store.history).toHaveLength(0); // nothing was indexed
    expect(t.deletionLedger().map((e) => e.status)).toEqual(['attempted', 'completed']);
  });

  it('a file joined and indexed while the patient withdrew is found through the index and deleted', async () => {
    const t = await capturing();
    t.setStatus('ended', ENDED.toISOString());
    // The patient withdraws while the join runs (bvr-09: the state change fails, the file is indexed).
    const original = t.store.indexArtifact.bind(t.store);
    t.store.indexArtifact = async (...args) => {
      await original(...args);
      const row = t.store.captures.get('sess-1')!;
      t.store.captures.set('sess-1', {
        ...row,
        state: 'pending_deletion',
        patient_answer: 'withdrawn',
        withdrawn_at: ENDED.toISOString(),
      });
    };
    await finishCapture(doc, t.deps);
    expect(t.storage.objects.has(FILE)).toBe(true);

    await t.run();
    expect(t.storage.objects.size).toBe(0);
    expect(t.state()).toBe('deleted');
    expect(t.store.hardDeleted.size).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// 1.3 An unfinished capture still reaches the doctor's 24-hour choice.
// ---------------------------------------------------------------------------

describe('unfinished capture (§1.3)', () => {
  it('a capture nobody finished is joined, and the doctor still gets 24 hours from the end', async () => {
    const t = await capturing();
    t.setStatus('ended', ENDED.toISOString());
    t.setNow(new Date(ENDED.getTime() + 10 * 60_000));

    const result = await t.run();

    expect(result.finished).toMatchObject({ finished: 1, failed: 0 });
    expect(t.store.captures.get('sess-1')).toMatchObject({
      state: 'awaiting_choice',
      choice_locks_at: new Date(ENDED.getTime() + 24 * HOUR).toISOString(),
    });
    expect(t.storage.objects.has(FILE)).toBe(true);
    expect(t.deletionLedger()).toHaveLength(0);

    // The doctor keeps it within the window.
    t.setNow(new Date(ENDED.getTime() + 23 * HOUR));
    t.tick(true);
    t.setNow(pastLock());
    await t.run();
    expect(t.state()).toBe('kept');
    expect(t.storage.objects.has(FILE)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 1.4 Orphan pieces.
// ---------------------------------------------------------------------------

describe('orphan pieces (§1.4)', () => {
  it('pieces left over after a join are deleted; the joined file stays', async () => {
    const t = await awaitingChoice();
    t.storage.put(piecePath('sess-1', STRETCH, 0, 'webm'), Buffer.alloc(10));
    t.storage.put(piecePath('sess-1', STRETCH, 7, 'webm'), Buffer.alloc(10));
    t.setNow(new Date(ENDED.getTime() + HOUR));
    const result = await t.run();
    expect(result.orphanPieces).toMatchObject({ removed: 2, failed: 0 });
    expect(Array.from(t.storage.objects.keys())).toEqual([FILE]);
    expect(t.state()).toBe('awaiting_choice');
  });

  it('pieces with no capture record are deleted once their consult is over, or when no consult exists', async () => {
    const gone = 'sess-gone';
    const ended: VoiceSession = { id: 'sess-2', appointmentId: 'a2', doctorId: 'doc-1', status: 'ended', actualEndedAt: START.toISOString() };
    const t = setup([ended]);
    t.storage.put(piecePath(gone, STRETCH, 0, 'webm'), Buffer.alloc(10));
    t.storage.put(piecePath('sess-2', STRETCH, 0, 'webm'), Buffer.alloc(10));
    t.setNow(new Date(START.getTime() + HOUR));
    const result = await t.run();
    expect(result.orphanPieces).toMatchObject({ removed: 2 });
    expect(t.storage.objects.size).toBe(0);
  });

  it('never touches pieces of a capture in progress, or of a consult still live', async () => {
    const t = await capturing();
    const live: VoiceSession = { id: 'sess-3', appointmentId: 'a3', doctorId: 'doc-1', status: 'live', actualEndedAt: null };
    t.store.sessions.set(live.id, live);
    t.storage.put(piecePath('sess-3', STRETCH, 0, 'webm'), Buffer.alloc(10));
    await t.run();
    expect(t.storage.objects.size).toBe(3);
    expect(t.state()).toBe('capturing');
  });

  it('never deletes a file that is not a piece, even with no capture record', async () => {
    const t = setup();
    t.storage.put('sess-x/voice.m4a', Buffer.alloc(10));
    await t.run();
    expect(t.storage.objects.has('sess-x/voice.m4a')).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 2.2 A failed deletion is retried and never marked deleted.
// ---------------------------------------------------------------------------

describe('failed deletion (§2.2)', () => {
  it('storage refuses: the record stays pending, the index is not stamped, and the next run deletes it', async () => {
    const t = await awaitingChoice();
    t.setNow(pastLock());
    const original = t.storage.remove.bind(t.storage);
    t.storage.remove = async () => {
      throw new Error('storage down');
    };

    const first = await t.run();
    expect(first.deleted).toEqual({ notKept: 0, patientWithdrew: 0, failed: 1 });
    expect(t.state()).toBe('pending_deletion');
    expect(t.storage.objects.has(FILE)).toBe(true);
    expect(t.store.hardDeleted.size).toBe(0);
    expect(t.store.history).toHaveLength(0);
    expect(t.deletionLedger().map((e) => e.status)).toEqual(['attempted', 'failed']);

    t.storage.remove = original;
    await t.run();
    expect(t.state()).toBe('deleted');
    expect(t.storage.objects.size).toBe(0);
    expect(t.deletionLedger().map((e) => e.status)).toEqual(['attempted', 'failed', 'attempted', 'completed']);
  });

  it('storage says yes but the object is still there: not marked deleted', async () => {
    const t = await awaitingChoice();
    t.setNow(pastLock());
    t.storage.remove = async () => undefined; // silently does nothing
    const result = await t.run();
    expect(result.deleted.failed).toBe(1);
    expect(t.state()).toBe('pending_deletion');
    expect(t.store.hardDeleted.size).toBe(0);
  });

  it('the record cannot be marked deleted: the run fails and the next run finishes it without a second history row', async () => {
    const t = await awaitingChoice();
    t.setNow(pastLock());
    const original = t.store.updateCapture.bind(t.store);
    let refuse = true;
    t.store.updateCapture = async (id, from, patch) => {
      if (refuse && patch.state === 'deleted') throw new Error('db down');
      return original(id, from, patch);
    };
    expect((await t.run()).deleted.failed).toBe(1);
    expect(t.state()).toBe('pending_deletion');
    refuse = false;
    await t.run();
    expect(t.state()).toBe('deleted');
    expect(t.store.history).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// 1.5 Two runs at once.
// ---------------------------------------------------------------------------

describe('two runs at once (§1.5)', () => {
  it('overlapping runs delete once, write one history row and one completed ledger row', async () => {
    const t = await awaitingChoice();
    t.setNow(pastLock());
    await Promise.all([t.run(), t.run(), t.run()]);
    expect(t.state()).toBe('deleted');
    expect(t.storage.objects.size).toBe(0);
    expect(t.store.history).toHaveLength(1);
    expect(t.deletionLedger().filter((e) => e.status === 'completed')).toHaveLength(1);
    expect(t.deletionLedger().filter((e) => e.status === 'failed')).toHaveLength(0);
  });

  it('overlapping runs on a kept file still leave it alone', async () => {
    const t = await awaitingChoice();
    t.tick(true);
    t.setNow(pastLock());
    await Promise.all([t.run(), t.run()]);
    expect(t.state()).toBe('kept');
    expect(t.storage.objects.has(FILE)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 2.3 Overdue (BC-10).
// ---------------------------------------------------------------------------

describe('overdue not-kept file (§2.3)', () => {
  it('logs an error, ids and counts only, for a not-kept file older than 26 hours', async () => {
    const error = jest.spyOn(logger, 'error');
    const t = await awaitingChoice();
    t.storage.remove = async () => {
      throw new Error('storage down');
    };
    t.setNow(new Date(ENDED.getTime() + 25 * HOUR));
    await t.run();
    expect(error.mock.calls.some((c) => c[1] === 'consult_voice_deletion_overdue')).toBe(false);

    t.setNow(new Date(ENDED.getTime() + 26 * HOUR + 60_000));
    const result = await t.run();
    expect(result.overdue).toBe(1);
    const call = error.mock.calls.find((c) => c[1] === 'consult_voice_deletion_overdue');
    expect(call?.[0]).toMatchObject({ count: 1, sessionIds: ['sess-1'] });
    expect(JSON.stringify(call)).not.toContain('voice.m4a');
  });

  it('a kept file is never reported as overdue', async () => {
    const error = jest.spyOn(logger, 'error');
    const t = await awaitingChoice();
    t.tick(true);
    t.setNow(new Date(ENDED.getTime() + 48 * HOUR));
    const result = await t.run();
    expect(result.overdue).toBe(0);
    expect(error.mock.calls.some((c) => c[1] === 'consult_voice_deletion_overdue')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 2.4 The recording mode. Owner, 6 Dec 2026: locking and deleting run in
// every mode, so a rollback never freezes a deletion. Only finishing needs
// browser mode.
// ---------------------------------------------------------------------------

describe('the recording mode (§2.4)', () => {
  /** Makes the retention flag throw if anything reads it (BC-9). */
  function forbidRetentionFlag(): () => void {
    const target = env as unknown as Record<string, unknown>;
    const before = Object.getOwnPropertyDescriptor(target, 'ARCHIVAL_HARD_DELETE_ENABLED');
    Object.defineProperty(target, 'ARCHIVAL_HARD_DELETE_ENABLED', {
      configurable: true,
      get() {
        throw new Error('the clean-up job read ARCHIVAL_HARD_DELETE_ENABLED');
      },
    });
    return () => {
      if (before) Object.defineProperty(target, 'ARCHIVAL_HARD_DELETE_ENABLED', before);
      else delete target.ARCHIVAL_HARD_DELETE_ENABLED;
    };
  }

  for (const mode of ['off', 'twilio']) {
    it(`mode ${mode}: still locks and deletes a not-kept file, without reading the retention flag`, async () => {
      const t = await awaitingChoice();
      t.setNow(pastLock());
      mutableEnv.RECORDING_MODE = mode;
      const restore = forbidRetentionFlag();
      try {
        const result = await t.run();
        expect(result.finishSkipped).toBe(true);
        expect(result.phaseErrors).toEqual([]);
        expect(result.locked).toEqual({ kept: 0, notKept: 1 });
        expect(result.deleted).toEqual({ notKept: 1, patientWithdrew: 0, failed: 0 });
      } finally {
        restore();
      }
      expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'deleted', deleted_reason: 'not_kept' });
      expect(t.storage.objects.size).toBe(0);
      expect(t.store.history).toHaveLength(1);
    });

    it(`mode ${mode}: still deletes a withdrawn recording on the next run`, async () => {
      const t = await capturing();
      await answer(t, 'no');
      mutableEnv.RECORDING_MODE = mode;
      const result = await t.run();
      expect(result.deleted.patientWithdrew).toBe(1);
      expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'deleted', deleted_reason: 'patient_withdrew' });
      expect(t.storage.objects.size).toBe(0);
    });

    it(`mode ${mode}: locks a kept file as kept and leaves it alone`, async () => {
      const t = await awaitingChoice();
      t.tick(true);
      t.setNow(pastLock());
      mutableEnv.RECORDING_MODE = mode;
      await t.run();
      expect(t.state()).toBe('kept');
      expect(t.storage.objects.has(FILE)).toBe(true);
      expect(t.deletionLedger()).toHaveLength(0);
    });

    it(`mode ${mode}: does not finish an unfinished capture, and does not touch its pieces`, async () => {
      const t = await capturing();
      t.setStatus('ended', ENDED.toISOString());
      t.setNow(new Date(ENDED.getTime() + 10 * 60_000));
      mutableEnv.RECORDING_MODE = mode;
      const result = await t.run();
      expect(result.finishSkipped).toBe(true);
      expect(result.finished).toEqual({ scanned: 0, finished: 0, failed: 0 });
      expect(t.state()).toBe('capturing');
      expect(t.storage.objects.has(FILE)).toBe(false);
      expect(t.storage.objects.size).toBe(2);
    });
  }

  it('browser mode finishes captures too, and never reads the retention flag', async () => {
    const t = await capturing();
    t.setStatus('ended', ENDED.toISOString());
    t.setNow(new Date(ENDED.getTime() + 10 * 60_000));
    const restore = forbidRetentionFlag();
    try {
      const result = await t.run();
      expect(result.finishSkipped).toBe(false);
      expect(result.phaseErrors).toEqual([]);
      expect(result.finished.finished).toBe(1);
    } finally {
      restore();
    }
    expect(t.state()).toBe('awaiting_choice');
  });
});
