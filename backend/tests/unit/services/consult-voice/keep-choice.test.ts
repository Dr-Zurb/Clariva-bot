/**
 * bvr-13 — the doctor's "keep the voice recording" tick and its 24-hour
 * window, with the in-memory store and storage.
 *
 * Records are driven through the real flow (answer, start, pieces, finish,
 * clean-up job). All ids are dummy.
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';

import { env } from '../../../../src/config/env';
import {
  confirmPiece,
  finishCapture,
  getDoctorCaptureView,
  mintPieceUpload,
  setKeepChoice,
  setPatientAnswer,
  startCapture,
  type ConsultVoiceDeps,
} from '../../../../src/services/consult-voice/service';
import { voiceKeepStatus } from '../../../../src/services/consult-voice/keep-status';
import { CONSULT_VOICE_NOTICE_VERSION } from '../../../../src/services/consult-voice/constants';
import { piecePath, type VoiceCaptureStore, type VoiceSession } from '../../../../src/services/consult-voice/store';
import type { VoiceAssembler } from '../../../../src/services/consult-voice/assemble';
import { runVoiceCleanupJob } from '../../../../src/workers/consult-voice-cleanup-worker';
import { ConflictError, NotFoundError } from '../../../../src/utils/errors';
import { memoryStorage, memoryStore } from './fakes';

const mutableEnv = env as unknown as { RECORDING_MODE: string };

const HOUR = 3600_000;
const START = new Date('2026-12-06T10:00:00Z');
const ENDED = new Date(START.getTime() + 20 * 60_000);
const LOCK = new Date(ENDED.getTime() + 24 * HOUR);
const STRETCH = START.getTime() + 60_000;

const fakeAssemble: VoiceAssembler = async (pieces) => ({
  data: Buffer.from('joined'),
  durationMs: pieces.length * 5000,
  stretches: [{ stretch: STRETCH, maxSeq: pieces.length - 1, missing: 0, durationMs: pieces.length * 5000 }],
});

function setup() {
  let now = START;
  const s: VoiceSession = { id: 'sess-1', appointmentId: 'appt-1', doctorId: 'doc-1', status: 'scheduled', actualEndedAt: null };
  const store = memoryStore([s], () => now);
  const storage = memoryStorage();
  const deps: ConsultVoiceDeps = {
    store,
    storage,
    assemble: fakeAssemble,
    now: () => now,
    verifyToken: () => ({ appointmentId: 'appt-1' }),
    maxSeconds: 7200,
  };
  return {
    store,
    storage,
    deps,
    setNow: (d: Date) => {
      now = d;
    },
    setStatus: (status: VoiceSession['status'], actualEndedAt: string | null = null) => {
      store.sessions.set('sess-1', { ...store.sessions.get('sess-1')!, status, actualEndedAt });
    },
    row: () => store.captures.get('sess-1')!,
    choiceLedger: () => store.ledger.filter((e) => e.action.startsWith('voice_keep_choice_')),
    keep: (keep: boolean, doctorId = 'doc-1') =>
      setKeepChoice({ sessionId: 'sess-1', doctorId, keep, correlationId: 'c' }, deps),
    view: (doctorId = 'doc-1') => getDoctorCaptureView({ sessionId: 'sess-1', doctorId }, deps),
    run: () => runVoiceCleanupJob('cron-test', deps),
  };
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

/** The consult ended; the file waits for the doctor's choice. Lock at ENDED + 24 h. */
async function awaitingChoice(): Promise<T> {
  const t = await capturing();
  t.setNow(ENDED);
  t.setStatus('ended', ENDED.toISOString());
  await finishCapture(doc, t.deps);
  expect(t.row().state).toBe('awaiting_choice');
  return t;
}

async function codeOf(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
    return undefined;
  } catch (err) {
    return ((err as ConflictError).details as { code?: string } | undefined)?.code ?? (err as Error).constructor.name;
  }
}

beforeEach(() => {
  mutableEnv.RECORDING_MODE = 'browser';
});
afterEach(() => {
  mutableEnv.RECORDING_MODE = 'twilio';
});

describe('the default (BR-4, §1.3)', () => {
  it('is not kept, with no choice made, and the screens are told the lock time', async () => {
    const t = await awaitingChoice();
    const view = await t.view();
    expect(view.keepChoice).toEqual({
      status: 'open',
      keep: false,
      chosen: false,
      locksAt: LOCK.toISOString(),
      hasGaps: false,
      gapSeconds: 0,
    });
    expect(t.choiceLedger()).toEqual([]);
  });

  it('with no choice, the clean-up job deletes the file once the 24 hours pass', async () => {
    const t = await awaitingChoice();
    t.setNow(LOCK);
    await t.run();
    expect(t.row().state).toBe('deleted');
    expect((await t.view()).keepChoice?.status).toBe('not_kept');
  });
});

describe('who and when (§1.1, §1.2)', () => {
  it('another doctor is refused as not found, and nothing changes', async () => {
    const t = await awaitingChoice();
    await expect(t.keep(true, 'doc-2')).rejects.toBeInstanceOf(NotFoundError);
    await expect(t.view('doc-2')).rejects.toBeInstanceOf(NotFoundError);
    expect(t.row().keep).toBe(false);
    expect(t.choiceLedger()).toEqual([]);
  });

  it('works in every recording mode for an existing capture, so a rollback never deletes what the doctor keeps', async () => {
    for (const mode of ['off', 'twilio']) {
      const t = await awaitingChoice();
      mutableEnv.RECORDING_MODE = mode;
      // The view still offers the choice; the in-call fields stay browser-only.
      const before = await t.view();
      expect(before).toMatchObject({ recordingMode: mode, answer: null, state: null });
      expect(before.keepChoice).toMatchObject({ status: 'open', keep: false, locksAt: LOCK.toISOString() });
      await expect(t.keep(true)).resolves.toMatchObject({ status: 'open', keep: true, chosen: true });
      expect(t.row()).toMatchObject({ keep: true, choice_by: 'doc-1' });
      expect(t.choiceLedger().filter((e) => e.status === 'completed').map((e) => e.action)).toEqual(['voice_keep_choice_made']);
      // The clean-up job runs in every mode too, and keeps it.
      t.setNow(LOCK);
      await t.run();
      expect(t.row().state).toBe('kept');
      expect(t.storage.objects.has('sess-1/voice.m4a')).toBe(true);
      mutableEnv.RECORDING_MODE = 'browser';
    }
  });

  it('every other rule still holds with the mode off: wrong doctor, no yes, the lock', async () => {
    const t = await awaitingChoice();
    mutableEnv.RECORDING_MODE = 'off';
    await expect(t.keep(true, 'doc-2')).rejects.toBeInstanceOf(NotFoundError);
    t.setNow(LOCK);
    expect(await codeOf(t.keep(true))).toBe('VOICE_KEEP_LOCKED');
    expect((await t.view()).keepChoice?.status).toBe('not_kept');

    const said = setup();
    mutableEnv.RECORDING_MODE = 'browser';
    await answer(said, 'no');
    said.setStatus('live');
    mutableEnv.RECORDING_MODE = 'off';
    expect(await codeOf(said.keep(true))).toBe('VOICE_KEEP_NO_CONSENT');

    const none = setup();
    none.setStatus('ended', ENDED.toISOString());
    expect(await codeOf(none.keep(true))).toBe('VOICE_KEEP_NOTHING_SAVED');
    expect((await none.view()).keepChoice).toBeNull();
  });

  it('inside the window a tick is kept, with who and when, and audited with from and to', async () => {
    const t = await awaitingChoice();
    const at = new Date(ENDED.getTime() + 2 * HOUR);
    t.setNow(at);
    await expect(t.keep(true)).resolves.toMatchObject({ status: 'open', keep: true, chosen: true, locksAt: LOCK.toISOString() });
    expect(t.row()).toMatchObject({ keep: true, choice_by: 'doc-1', choice_at: at.toISOString(), state: 'awaiting_choice' });
    expect(t.choiceLedger().map((e) => [e.action, e.status, e.actionBy, e.actionByRole])).toEqual([
      ['voice_keep_choice_made', 'attempted', 'doc-1', 'doctor'],
      ['voice_keep_choice_made', 'completed', 'doc-1', 'doctor'],
    ]);
    expect(t.choiceLedger()[1].metadata).toEqual({ from: false, to: true, capture_state: 'awaiting_choice' });
  });

  it('one second before the lock is allowed; at the lock it is refused', async () => {
    const t = await awaitingChoice();
    t.setNow(new Date(LOCK.getTime() - 1000));
    await expect(t.keep(true)).resolves.toMatchObject({ keep: true });
    t.setNow(LOCK);
    expect(await codeOf(t.keep(false))).toBe('VOICE_KEEP_LOCKED');
    expect(t.row().keep).toBe(true);
    // The screens read it as kept even before the job runs.
    expect((await t.view()).keepChoice?.status).toBe('kept');
  });

  it('after the job locks it, neither a tick nor an untick is accepted', async () => {
    for (const keep of [true, false]) {
      const t = await awaitingChoice();
      if (keep) await t.keep(true);
      t.setNow(LOCK);
      await t.run();
      t.setNow(new Date(LOCK.getTime() + HOUR));
      expect(await codeOf(t.keep(!keep))).toBe('VOICE_KEEP_LOCKED');
      expect(await codeOf(t.keep(keep))).toBe('VOICE_KEEP_LOCKED');
      expect(t.row().state).toBe(keep ? 'kept' : 'deleted');
    }
  });
});

describe('only when there is a file and the yes stands (§1.1, §2.3)', () => {
  it('no answer, nothing saved, or a capture that got no pieces: refused as nothing saved', async () => {
    const none = setup();
    none.setStatus('live');
    expect(await codeOf(none.keep(true))).toBe('VOICE_KEEP_NOTHING_SAVED');
    // No capture record: the view has no keep part at all.
    expect((await none.view()).keepChoice).toBeNull();

    const yesOnly = setup();
    await answer(yesOnly, 'yes');
    yesOnly.setStatus('live');
    expect(await codeOf(yesOnly.keep(true))).toBe('VOICE_KEEP_NOTHING_SAVED');

    const empty = setup();
    await answer(empty, 'yes');
    empty.setStatus('live');
    await startCapture({ ...doc, stretch: STRETCH }, empty.deps);
    empty.setStatus('ended', ENDED.toISOString());
    await finishCapture(doc, empty.deps);
    expect(empty.row().state).toBe('not_captured');
    expect(await codeOf(empty.keep(true))).toBe('VOICE_KEEP_NOTHING_SAVED');
    expect(empty.choiceLedger()).toEqual([]);
  });

  it('the patient said no: refused, and the view says so', async () => {
    const t = setup();
    await answer(t, 'no');
    t.setStatus('live');
    expect(await codeOf(t.keep(true))).toBe('VOICE_KEEP_NO_CONSENT');
    expect((await t.view()).keepChoice?.status).toBe('patient_said_no');
  });

  it('the patient withdrew: refused, and a tick made earlier does not keep anything', async () => {
    const t = await capturing();
    await t.keep(true);
    await answer(t, 'no'); // a yes changed to no during the consult (BC-14)
    expect(t.row()).toMatchObject({ patient_answer: 'withdrawn', state: 'pending_deletion' });
    expect(await codeOf(t.keep(true))).toBe('VOICE_KEEP_NO_CONSENT');
    expect((await t.view()).keepChoice?.status).toBe('patient_withdrew');
    await t.run();
    expect(t.row().state).toBe('deleted');
  });
});

describe('changing it (§1.4)', () => {
  it('tick then untick: one "made" and one "changed", each with from and to; a repeat writes nothing', async () => {
    const t = await awaitingChoice();
    await t.keep(true);
    t.setNow(new Date(ENDED.getTime() + HOUR));
    await expect(t.keep(false)).resolves.toMatchObject({ keep: false, chosen: true });
    await t.keep(false);
    const done = t.choiceLedger().filter((e) => e.status === 'completed');
    expect(done.map((e) => [e.action, e.metadata?.from, e.metadata?.to])).toEqual([
      ['voice_keep_choice_made', false, true],
      ['voice_keep_choice_changed', true, false],
    ]);
    expect(t.choiceLedger()).toHaveLength(4);
    expect(t.row()).toMatchObject({ keep: false, choice_at: new Date(ENDED.getTime() + HOUR).toISOString() });
  });

  it('an explicit "not kept" as the first choice is recorded too', async () => {
    const t = await awaitingChoice();
    await t.keep(false);
    expect(t.row()).toMatchObject({ keep: false, choice_by: 'doc-1' });
    expect(t.choiceLedger().filter((e) => e.status === 'completed').map((e) => e.action)).toEqual(['voice_keep_choice_made']);
  });

  it('ledger rows hold ids, choices and states only', async () => {
    const t = await awaitingChoice();
    await t.keep(true);
    await t.keep(false);
    for (const e of t.choiceLedger()) {
      expect(Object.keys(e.metadata ?? {}).sort()).toEqual(
        e.status === 'failed' ? ['capture_state', 'error', 'from', 'to'] : ['capture_state', 'from', 'to'],
      );
    }
  });
});

describe('a tick from the end box, before the file is joined (§2.6)', () => {
  it('a tick while the consult is live counts once the file is joined, and the job keeps it', async () => {
    const t = await capturing();
    await expect(t.keep(true)).resolves.toMatchObject({ status: 'open', keep: true, locksAt: null });
    expect(t.choiceLedger()[0].metadata?.capture_state).toBe('capturing');
    t.setNow(ENDED);
    t.setStatus('ended', ENDED.toISOString());
    await finishCapture(doc, t.deps);
    expect(t.row()).toMatchObject({ state: 'awaiting_choice', keep: true });
    t.setNow(LOCK);
    await t.run();
    expect(t.row().state).toBe('kept');
    expect(t.storage.objects.has('sess-1/voice.m4a')).toBe(true);
  });

  it('after the end and before the join, the window runs from the end, not from the join', async () => {
    const t = await capturing();
    t.setStatus('ended', ENDED.toISOString());
    t.setNow(new Date(ENDED.getTime() + 23 * HOUR));
    await expect(t.keep(true)).resolves.toMatchObject({ locksAt: LOCK.toISOString() });
    t.setNow(LOCK);
    expect(await codeOf(t.keep(false))).toBe('VOICE_KEEP_LOCKED');
    expect(t.row()).toMatchObject({ state: 'capturing', keep: true });
  });
});

describe('races with the clean-up job and another window', () => {
  /** Runs `before` inside the store's conditional update, as if it landed between read and write. */
  function interleave(t: T, before: () => Promise<void> | void): void {
    const store = t.deps.store as VoiceCaptureStore;
    const real = store.updateChoice.bind(store);
    let fired = false;
    store.updateChoice = async (...args) => {
      if (!fired) {
        fired = true;
        await before();
      }
      return real(...args);
    };
  }

  it('the job locks between the read and the write: refused as locked, and the ledger says it failed', async () => {
    const t = await awaitingChoice();
    t.setNow(new Date(LOCK.getTime() - 1000));
    interleave(t, async () => {
      // The job's own conditional lock, as it runs at the lock time.
      await t.store.updateDueChoice('sess-1', false, LOCK.toISOString(), { state: 'pending_deletion' });
    });
    expect(await codeOf(t.keep(true))).toBe('VOICE_KEEP_LOCKED');
    expect(t.row()).toMatchObject({ state: 'pending_deletion', keep: false });
    expect(t.choiceLedger().map((e) => e.status)).toEqual(['attempted', 'failed']);
  });

  it('a tick that lands before the job locks wins: the job keeps the new value', async () => {
    const t = await awaitingChoice();
    // The job listed the record as due, still unticked; the tick lands first.
    const due = await t.store.listLockDue(LOCK.toISOString(), 10);
    expect(due).toEqual(['sess-1']);
    t.setNow(new Date(LOCK.getTime() - 1000));
    await t.keep(true);
    expect(await t.store.updateDueChoice('sess-1', false, LOCK.toISOString(), { state: 'pending_deletion' })).toBeNull();
    t.setNow(LOCK);
    await t.run();
    expect(t.row().state).toBe('kept');
  });

  it('another window set the same value first: accepted, nothing more written', async () => {
    const t = await awaitingChoice();
    await t.keep(true);
    interleave(t, () => {
      t.store.captures.set('sess-1', { ...t.row(), keep: false });
    });
    await expect(t.keep(false)).resolves.toMatchObject({ keep: false, chosen: true });
    expect(t.choiceLedger().map((e) => e.status)).toEqual(['attempted', 'completed', 'attempted', 'failed']);
  });

  it('another window set the other value first: refused as changed, and that value stands', async () => {
    const t = await awaitingChoice();
    interleave(t, () => {
      t.store.captures.set('sess-1', { ...t.row(), keep: true, choice_by: 'doc-1', choice_at: ENDED.toISOString() });
    });
    expect(await codeOf(t.keep(false))).toBe('VOICE_KEEP_CHANGED');
    expect(t.row().keep).toBe(true);
  });
});

describe('voiceKeepStatus', () => {
  const row = (patch: Partial<Parameters<typeof voiceKeepStatus>[0] & object>) => ({
    state: 'awaiting_choice' as const,
    patient_answer: 'yes' as const,
    keep: false,
    choice_locks_at: LOCK.toISOString(),
    ...patch,
  });
  it('maps every state', () => {
    const before = new Date(LOCK.getTime() - 1);
    expect(voiceKeepStatus(null, null, before)).toBe('nothing_captured');
    expect(voiceKeepStatus(row({ state: 'declined', patient_answer: 'no' }), null, before)).toBe('patient_said_no');
    expect(voiceKeepStatus(row({ state: 'deleted', patient_answer: 'withdrawn' }), null, before)).toBe('patient_withdrew');
    expect(voiceKeepStatus(row({ state: 'not_captured' }), null, before)).toBe('nothing_captured');
    expect(voiceKeepStatus(row({ state: 'capturing', choice_locks_at: null }), null, before)).toBe('open');
    expect(voiceKeepStatus(row({}), null, before)).toBe('open');
    expect(voiceKeepStatus(row({}), null, LOCK)).toBe('not_kept');
    expect(voiceKeepStatus(row({ keep: true }), null, LOCK)).toBe('kept');
    expect(voiceKeepStatus(row({ state: 'kept', keep: true }), null, before)).toBe('kept');
    expect(voiceKeepStatus(row({ state: 'pending_deletion' }), null, before)).toBe('not_kept');
    expect(voiceKeepStatus(row({ state: 'deleted' }), null, before)).toBe('not_kept');
  });
});
