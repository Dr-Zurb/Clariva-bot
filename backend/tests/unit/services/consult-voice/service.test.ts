/**
 * bvr-09 — consult voice capture rules, with an in-memory store and storage.
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';

import { env } from '../../../../src/config/env';
import {
  confirmPiece,
  finishCapture,
  getDoctorCaptureView,
  getPatientAnswer,
  mintPieceUpload,
  onConsultEndedForVoice,
  pauseWindowsFrom,
  runVoiceCaptureFinishJob,
  setPatientAnswer,
  startCapture,
  type ConsultVoiceDeps,
} from '../../../../src/services/consult-voice/service';
import { CONSULT_VOICE_NOTICE_VERSION } from '../../../../src/services/consult-voice/constants';
import { piecePath, type VoiceSession } from '../../../../src/services/consult-voice/store';
import type { VoiceAssembler } from '../../../../src/services/consult-voice/assemble';
import { ConflictError, NotFoundError, RecordingOffError, UnauthorizedError, ValidationError } from '../../../../src/utils/errors';
import { memoryStorage, memoryStore } from './fakes';

const mutableEnv = env as unknown as { RECORDING_MODE: string };

const NOW = new Date('2026-12-06T10:00:00Z');
const STRETCH = NOW.getTime() - 60_000;

function session(patch: Partial<VoiceSession> = {}): VoiceSession {
  return {
    id: 'sess-1',
    appointmentId: 'appt-1',
    doctorId: 'doc-1',
    status: 'scheduled',
    actualEndedAt: null,
    ...patch,
  };
}

const fakeAssemble: VoiceAssembler = async (pieces) => {
  const stretches = Array.from(new Set(pieces.map((p) => p.stretch))).sort((a, b) => a - b);
  return {
    data: Buffer.from('joined'),
    durationMs: pieces.length * 5000,
    stretches: stretches.map((s) => {
      const list = pieces.filter((p) => p.stretch === s);
      const maxSeq = Math.max(...list.map((p) => p.seq));
      return { stretch: s, maxSeq, missing: maxSeq + 1 - list.length, durationMs: list.length * 5000 };
    }),
  };
};

function setup(s: VoiceSession = session()) {
  let now = NOW;
  const store = memoryStore([s], () => now);
  const storage = memoryStorage();
  const deps: ConsultVoiceDeps = {
    store,
    storage,
    assemble: fakeAssemble,
    now: () => now,
    verifyToken: (t) => {
      if (t === 'bad') throw new UnauthorizedError('bad token');
      return { appointmentId: t === 'other-patient' ? 'appt-2' : 'appt-1' };
    },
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
      const cur = store.sessions.get('sess-1')!;
      store.sessions.set('sess-1', { ...cur, status, actualEndedAt });
    },
  };
}

const answer = (deps: ConsultVoiceDeps, a: 'yes' | 'no', token = 'patient') =>
  setPatientAnswer(
    {
      sessionId: 'sess-1',
      token,
      answer: a,
      answeredBy: 'patient',
      noticeVersion: CONSULT_VOICE_NOTICE_VERSION,
      noticeLanguage: 'en',
      correlationId: 'c',
    },
    deps,
  );

const doc = { sessionId: 'sess-1', doctorId: 'doc-1', correlationId: 'c' };
const piece = (seq: number, stretch = STRETCH) => ({ ...doc, stretch, seq, mimeType: 'audio/webm' });

async function upload(t: ReturnType<typeof setup>, seq: number, stretch = STRETCH, bytes = 100) {
  await mintPieceUpload(piece(seq, stretch), t.deps);
  t.storage.put(piecePath('sess-1', stretch, seq, 'webm'), Buffer.alloc(bytes, seq));
  return confirmPiece(piece(seq, stretch), t.deps);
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

describe('the switch (§1.1)', () => {
  it('refuses every capture action unless the mode is browser', async () => {
    for (const mode of ['off', 'twilio']) {
      mutableEnv.RECORDING_MODE = mode;
      const t = setup(session({ status: 'live' }));
      await expect(answer(t.deps, 'yes')).rejects.toBeInstanceOf(RecordingOffError);
      await expect(startCapture({ ...doc, stretch: STRETCH }, t.deps)).rejects.toBeInstanceOf(RecordingOffError);
      await expect(mintPieceUpload(piece(0), t.deps)).rejects.toBeInstanceOf(RecordingOffError);
      await expect(finishCapture(doc, t.deps)).rejects.toBeInstanceOf(RecordingOffError);
      await expect(getPatientAnswer({ sessionId: 'sess-1', token: 'patient' }, t.deps)).resolves.toMatchObject({
        recordingMode: mode,
        answer: null,
        canAnswer: false,
      });
    }
  });
});

describe("the patient's answer (§2)", () => {
  it('stores a yes with time, language, notice version and attestation, and audits it', async () => {
    const t = setup();
    await expect(answer(t.deps, 'yes')).resolves.toEqual({ answer: 'yes' });
    const row = t.store.captures.get('sess-1')!;
    expect(row).toMatchObject({
      state: 'not_captured',
      patient_answer: 'yes',
      answered_by: 'patient',
      notice_language: 'en',
      notice_version: CONSULT_VOICE_NOTICE_VERSION,
      attestation_version: 'att-v1',
      answered_at: NOW.toISOString(),
    });
    expect(t.store.ledger.map((e) => [e.action, e.actionByRole])).toEqual([['voice_patient_answered', 'patient']]);
  });

  it('a no is stored as declined', async () => {
    const t = setup();
    await answer(t.deps, 'no');
    expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'declined', patient_answer: 'no' });
  });

  it("another patient's token is refused, and a bad token too", async () => {
    const t = setup();
    expect(await codeOf(answer(t.deps, 'yes', 'other-patient'))).toBe('UnauthorizedError');
    expect(await codeOf(answer(t.deps, 'yes', 'bad'))).toBe('UnauthorizedError');
    expect(t.store.captures.size).toBe(0);
  });

  it('an outdated notice version is refused', async () => {
    const t = setup();
    await expect(
      setPatientAnswer(
        { sessionId: 'sess-1', token: 'patient', answer: 'yes', answeredBy: 'patient', noticeVersion: '2020-01-01', noticeLanguage: 'en', correlationId: 'c' },
        t.deps,
      ),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('can change either way before the consult starts (§2.3); repeats change nothing', async () => {
    const t = setup();
    await answer(t.deps, 'yes');
    await answer(t.deps, 'yes');
    await answer(t.deps, 'no');
    expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'declined', patient_answer: 'no' });
    await answer(t.deps, 'yes');
    expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'not_captured', patient_answer: 'yes' });
    expect(t.store.ledger.map((e) => e.action)).toEqual([
      'voice_patient_answered',
      'voice_patient_answer_changed',
      'voice_patient_answer_changed',
    ]);
  });

  it('during the consult a no cannot become a yes', async () => {
    const t = setup();
    await answer(t.deps, 'no');
    t.setStatus('live');
    expect(await codeOf(answer(t.deps, 'yes'))).toBe('VOICE_ANSWER_LOCKED');
    await expect(getPatientAnswer({ sessionId: 'sess-1', token: 'patient' }, t.deps)).resolves.toMatchObject({
      answer: 'no',
      canAnswer: false,
    });
  });

  it('after the consult, the answer cannot change', async () => {
    const t = setup();
    await answer(t.deps, 'yes');
    t.setStatus('ended', NOW.toISOString());
    expect(await codeOf(answer(t.deps, 'no'))).toBe('VOICE_CAPTURE_CONSULT_OVER');
  });

  it('the doctor sees the answer (§2.5); another doctor sees nothing', async () => {
    const t = setup();
    await answer(t.deps, 'yes');
    await expect(getDoctorCaptureView({ sessionId: 'sess-1', doctorId: 'doc-1' }, t.deps)).resolves.toMatchObject({
      recordingMode: 'browser',
      answer: 'yes',
      state: 'not_captured',
      maxSeconds: 7200,
    });
    await expect(getDoctorCaptureView({ sessionId: 'sess-1', doctorId: 'doc-2' }, t.deps)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('the "being saved" mark (bvr-11 §2.2, BR-13)', () => {
  const patientView = (t: ReturnType<typeof setup>) => getPatientAnswer({ sessionId: 'sess-1', token: 'patient' }, t.deps);
  const doctorView = (t: ReturnType<typeof setup>) => getDoctorCaptureView({ sessionId: 'sess-1', doctorId: 'doc-1' }, t.deps);

  it('is off before capture, on while pieces arrive, and off when they stop', async () => {
    const t = setup();
    await answer(t.deps, 'yes');
    t.setStatus('live');
    expect((await patientView(t)).saving).toBe(false);

    await startCapture({ ...doc, stretch: STRETCH }, t.deps);
    expect((await patientView(t)).saving).toBe(true);

    t.setNow(new Date(NOW.getTime() + 15_000));
    await upload(t, 0);
    t.setNow(new Date(NOW.getTime() + 34_000));
    expect((await patientView(t)).saving).toBe(true);
    expect((await doctorView(t)).saving).toBe(true);

    // No piece for more than 20 s: the doctor's browser stopped or lost the network.
    t.setNow(new Date(NOW.getTime() + 36_000));
    expect((await patientView(t)).saving).toBe(false);
    expect((await doctorView(t)).saving).toBe(false);
  });

  it('is off after a withdrawal and after the capture closes', async () => {
    const t = setup();
    await answer(t.deps, 'yes');
    t.setStatus('live');
    await startCapture({ ...doc, stretch: STRETCH }, t.deps);
    await answer(t.deps, 'no');
    expect(await patientView(t)).toMatchObject({ answer: 'withdrawn', saving: false });
  });

  it('is off whenever the mode is not browser', async () => {
    mutableEnv.RECORDING_MODE = 'off';
    const t = setup(session({ status: 'live' }));
    expect((await patientView(t)).saving).toBe(false);
    expect((await doctorView(t)).saving).toBe(false);
  });
});

describe('starting a capture (§3.1, BC-13)', () => {
  it('no answer means no capture', async () => {
    const t = setup(session({ status: 'live' }));
    expect(await codeOf(startCapture({ ...doc, stretch: STRETCH }, t.deps))).toBe('VOICE_CAPTURE_NO_CONSENT');
  });

  it('a no means no capture', async () => {
    const t = setup();
    await answer(t.deps, 'no');
    t.setStatus('live');
    expect(await codeOf(startCapture({ ...doc, stretch: STRETCH }, t.deps))).toBe('VOICE_CAPTURE_NO_CONSENT');
  });

  it('the wrong doctor is refused as not found', async () => {
    const t = setup();
    await answer(t.deps, 'yes');
    t.setStatus('live');
    await expect(startCapture({ ...doc, doctorId: 'doc-2', stretch: STRETCH }, t.deps)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('a consult that is not live is refused', async () => {
    const t = setup();
    await answer(t.deps, 'yes');
    expect(await codeOf(startCapture({ ...doc, stretch: STRETCH }, t.deps))).toBe('VOICE_CAPTURE_SESSION_NOT_LIVE');
  });

  it('starts after a yes, with attempted then completed ledger rows; a repeat is safe', async () => {
    const t = setup();
    await answer(t.deps, 'yes');
    t.setStatus('live');
    await expect(startCapture({ ...doc, stretch: STRETCH }, t.deps)).resolves.toMatchObject({
      state: 'capturing',
      pieceSeconds: 5,
      maxSeconds: 7200,
    });
    await startCapture({ ...doc, stretch: STRETCH }, t.deps);
    expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'capturing', capture_started_at: NOW.toISOString() });
    const started = t.store.ledger.filter((e) => e.action === 'voice_capture_started');
    expect(started.map((e) => e.status)).toEqual(['attempted', 'completed']);
  });
});

describe('pieces during the consult (§3.2–3.6)', () => {
  async function capturing() {
    const t = setup();
    await answer(t.deps, 'yes');
    t.setStatus('live');
    await startCapture({ ...doc, stretch: STRETCH }, t.deps);
    return t;
  }

  it('mints an upload for a path the server fixes, ids and numbers only', async () => {
    const t = await capturing();
    const perm = await mintPieceUpload(piece(3), t.deps);
    expect(perm).toEqual({ bucket: 'consult-voice', path: `sess-1/pieces/${STRETCH}/000003.webm`, token: 'tok-1' });
  });

  it('refuses a piece for a stretch that was never started', async () => {
    const t = await capturing();
    expect(await codeOf(mintPieceUpload(piece(0, STRETCH + 1), t.deps))).toBe('VOICE_CAPTURE_UNKNOWN_STRETCH');
  });

  it('refuses a non-audio type', async () => {
    const t = await capturing();
    await expect(mintPieceUpload({ ...piece(0), mimeType: 'video/mp4' }, t.deps)).rejects.toBeInstanceOf(ValidationError);
  });

  it('confirms a piece that was uploaded and keeps running totals', async () => {
    const t = await capturing();
    await expect(upload(t, 0)).resolves.toEqual({ recordedSeconds: 5 });
    await expect(upload(t, 1)).resolves.toEqual({ recordedSeconds: 10 });
    expect(t.store.captures.get('sess-1')).toMatchObject({ duration_seconds: 10, bytes: 200 });
  });

  it('a piece that was not uploaded is not confirmed', async () => {
    const t = await capturing();
    await expect(confirmPiece(piece(0), t.deps)).rejects.toBeInstanceOf(ValidationError);
  });

  it('an oversized piece is deleted and refused', async () => {
    const t = await capturing();
    await mintPieceUpload(piece(0), t.deps);
    t.storage.put(piecePath('sess-1', STRETCH, 0, 'webm'), Buffer.alloc(2 * 1024 * 1024));
    await expect(confirmPiece(piece(0), t.deps)).rejects.toBeInstanceOf(ValidationError);
    expect(t.storage.objects.size).toBe(0);
  });

  it('pieces past the maximum length are refused (BC-11)', async () => {
    const t = await capturing();
    const deps = { ...t.deps, maxSeconds: 10 };
    await upload({ ...t, deps }, 0);
    await upload({ ...t, deps }, 1);
    expect(await codeOf(mintPieceUpload(piece(2), deps))).toBe('VOICE_CAPTURE_MAX_LENGTH');
  });

  it('a reload starts a new stretch; leftovers from the old one still go through (BC-5)', async () => {
    const t = await capturing();
    await upload(t, 0);
    const reload = STRETCH + 20_000; // reload 20 s in; old pieces 0..3 were cut before it
    await startCapture({ ...doc, stretch: reload }, t.deps);
    await expect(upload(t, 3)).resolves.toBeDefined(); // leftover, cut at +15 s
    await expect(upload(t, 0, reload)).resolves.toBeDefined();
    expect(t.store.ledger.filter((e) => e.action === 'voice_capture_started' && e.status === 'completed')).toHaveLength(2);
  });

  it('a second recorder for the same consult is refused (BC-6)', async () => {
    const t = await capturing();
    const other = STRETCH + 20_000;
    await startCapture({ ...doc, stretch: other }, t.deps);
    // The first recorder keeps cutting after the second one started.
    expect(await codeOf(mintPieceUpload(piece(10), t.deps))).toBe('VOICE_CAPTURE_ANOTHER_RECORDER');
  });

  it('a yes changed to no mid-consult closes the capture; further pieces are refused and deleted (BC-14)', async () => {
    const t = await capturing();
    await upload(t, 0);
    await answer(t.deps, 'no');
    expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'pending_deletion', patient_answer: 'withdrawn' });
    expect(await codeOf(mintPieceUpload(piece(1), t.deps))).toBe('VOICE_CAPTURE_CLOSED');
    t.storage.put(piecePath('sess-1', STRETCH, 1, 'webm'), Buffer.alloc(10));
    expect(await codeOf(confirmPiece(piece(1), t.deps))).toBe('VOICE_CAPTURE_CLOSED');
    expect(t.storage.objects.has(piecePath('sess-1', STRETCH, 1, 'webm'))).toBe(false);
    // Withdrawn cannot become yes again.
    expect(await codeOf(answer(t.deps, 'yes'))).toBe('VOICE_CAPTURE_WITHDRAWN');
    // Nothing can be kept: finishing leaves it pending deletion.
    await expect(finishCapture(doc, t.deps)).resolves.toMatchObject({ state: 'pending_deletion' });
    expect(t.store.artifacts).toHaveLength(0);
  });
});

describe('finishing (§4)', () => {
  async function capturing() {
    const t = setup();
    await answer(t.deps, 'yes');
    t.setStatus('live');
    await startCapture({ ...doc, stretch: STRETCH }, t.deps);
    return t;
  }

  it('joins the pieces, indexes the file first, removes pieces, and waits for the choice', async () => {
    const t = await capturing();
    for (const seq of [0, 1, 2]) await upload(t, seq);
    t.setStatus('ended', NOW.toISOString());
    const result = await finishCapture(doc, t.deps);
    expect(result).toEqual({ state: 'awaiting_choice', durationSeconds: 15 });
    expect(t.storage.objects.get('sess-1/voice.m4a')?.contentType).toBe('audio/mp4');
    expect(t.store.artifacts).toEqual([{ sessionId: 'sess-1', uri: 'consult-voice/sess-1/voice.m4a', bytes: 6 }]);
    expect(Array.from(t.storage.objects.keys())).toEqual(['sess-1/voice.m4a']);
    expect(t.store.captures.get('sess-1')).toMatchObject({
      state: 'awaiting_choice',
      has_gaps: false,
      gap_seconds: 0,
      keep: false,
      choice_locks_at: new Date(NOW.getTime() + 24 * 3600_000).toISOString(),
    });
    const stopped = t.store.ledger.filter((e) => e.action === 'voice_capture_stopped');
    expect(stopped.map((e) => e.status)).toEqual(['attempted', 'completed']);
    // Repeat is safe.
    await expect(finishCapture(doc, t.deps)).resolves.toEqual({ state: 'awaiting_choice', durationSeconds: 15 });
  });

  it('a missing piece is a gap, not a failure (§4.4); pieces out of order are joined in order', async () => {
    const t = await capturing();
    await upload(t, 2);
    await upload(t, 0);
    await finishCapture(doc, t.deps);
    expect(t.store.captures.get('sess-1')).toMatchObject({ state: 'awaiting_choice', has_gaps: true, gap_seconds: 5 });
  });

  it('records the gap between stretches after a reload', async () => {
    const t = await capturing();
    await upload(t, 0); // stretch 1: 5 s
    const reload = STRETCH + 30_000; // 25 s lost
    await startCapture({ ...doc, stretch: reload }, t.deps);
    await upload(t, 0, reload);
    await finishCapture(doc, t.deps);
    expect(t.store.captures.get('sess-1')).toMatchObject({ has_gaps: true, gap_seconds: 25 });
  });

  it('no pieces at all means nothing captured (§4.8)', async () => {
    const t = await capturing();
    await expect(finishCapture(doc, t.deps)).resolves.toEqual({ state: 'not_captured', durationSeconds: 0 });
    expect(t.store.artifacts).toHaveLength(0);
  });

  it('finished while live: the lock moves to 24 h after the real end (BC-8)', async () => {
    const t = await capturing();
    await upload(t, 0);
    await finishCapture(doc, t.deps);
    const ended = new Date(NOW.getTime() + 30 * 60_000);
    await onConsultEndedForVoice('sess-1', ended, t.deps);
    expect(t.store.captures.get('sess-1')?.choice_locks_at).toBe(new Date(ended.getTime() + 24 * 3600_000).toISOString());
  });

  it('a consult that ended with no finish call still gets its file (§4.2)', async () => {
    const t = await capturing();
    await upload(t, 0);
    t.setStatus('ended', NOW.toISOString());
    // Within the grace for late pieces: not yet.
    t.setNow(new Date(NOW.getTime() + 60_000));
    await expect(runVoiceCaptureFinishJob('c', t.deps)).resolves.toEqual({ scanned: 0, finished: 0, failed: 0 });
    // After it: finished by the system.
    t.setNow(new Date(NOW.getTime() + 3 * 60_000));
    await expect(runVoiceCaptureFinishJob('c', t.deps)).resolves.toEqual({ scanned: 1, finished: 1, failed: 0 });
    expect(t.store.captures.get('sess-1')?.state).toBe('awaiting_choice');
    expect(t.store.ledger.filter((e) => e.action === 'voice_capture_stopped').every((e) => e.actionByRole === 'system')).toBe(true);
  });

  it('a late piece within two minutes of the end is accepted; after that it is refused', async () => {
    const t = await capturing();
    t.setStatus('ended', NOW.toISOString());
    t.setNow(new Date(NOW.getTime() + 90_000));
    await expect(upload(t, 0)).resolves.toBeDefined();
    t.setNow(new Date(NOW.getTime() + 150_000));
    expect(await codeOf(mintPieceUpload(piece(1), t.deps))).toBe('VOICE_CAPTURE_CLOSED');
  });

  it('a join failure leaves the capture for the job to retry, and says so in the ledger', async () => {
    const t = await capturing();
    await upload(t, 0);
    const failing = { ...t.deps, assemble: (async () => { throw new Error('ffmpeg'); }) as VoiceAssembler };
    await expect(finishCapture(doc, failing)).rejects.toThrow('Could not finish');
    expect(t.store.captures.get('sess-1')?.state).toBe('capturing');
    expect(t.store.ledger.filter((e) => e.action === 'voice_capture_stopped').map((e) => e.status)).toEqual(['attempted', 'failed']);
    expect(t.storage.objects.size).toBe(1); // the piece is kept
  });
});

describe('logs and ledger hold no patient details', () => {
  it('ledger metadata is ids, numbers and short codes only', async () => {
    const t = setup();
    await answer(t.deps, 'yes');
    t.setStatus('live');
    await startCapture({ ...doc, stretch: STRETCH }, t.deps);
    await upload(t, 0);
    await finishCapture(doc, t.deps);
    for (const e of t.store.ledger) {
      for (const v of Object.values(e.metadata ?? {})) {
        expect(['string', 'number', 'boolean'].includes(typeof v) || v === null).toBe(true);
        if (typeof v === 'string') {
          expect(v.length).toBeLessThan(40);
          expect(v).not.toMatch(/\/|token|http/i);
        }
      }
    }
  });
});

describe('pause: nothing said during a pause is kept (bvr-12 §2.4)', () => {
  const at = (ms: number) => new Date(NOW.getTime() + ms);
  async function live(t: ReturnType<typeof setup>) {
    await answer(t.deps, 'yes');
    t.setStatus('live');
    await startCapture({ ...doc, stretch: STRETCH }, t.deps);
  }
  const pauseEvent = (t: ReturnType<typeof setup>, action: 'recording_paused' | 'recording_resumed', ms: number, status = 'completed') =>
    t.store.pauseEvents.push({ sessionId: 'sess-1', action, status, at: at(ms).toISOString() });

  it('reads pause windows from the ledger rows', () => {
    const iso = (ms: number) => at(ms).toISOString();
    expect(
      pauseWindowsFrom([
        { action: 'recording_paused', status: 'attempted', at: iso(10_000) },
        { action: 'recording_paused', status: 'completed', at: iso(10_050) },
        { action: 'recording_resumed', status: 'attempted', at: iso(40_000) },
        { action: 'recording_resumed', status: 'completed', at: iso(40_050) },
        { action: 'recording_paused', status: 'attempted', at: iso(60_000) },
        { action: 'recording_paused', status: 'failed', at: iso(60_100) },
        { action: 'recording_paused', status: 'completed', at: iso(90_000) },
      ]),
    ).toEqual([
      { start: at(10_000).getTime(), end: at(40_050).getTime() },
      // The failed pause at +60 s never took effect, so it is not a window.
      { start: at(90_000).getTime(), end: null },
    ]);
  });

  it('keeps pieces that arrive before the pause', async () => {
    const t = setup();
    await live(t);
    pauseEvent(t, 'recording_paused', 20_000);
    t.setNow(at(15_000));
    await expect(upload(t, 0)).resolves.toMatchObject({ recordedSeconds: 5 });
  });

  it('refuses pieces of the running run once the pause began, even after the resume', async () => {
    const t = setup();
    await live(t);
    pauseEvent(t, 'recording_paused', 20_000);
    t.setNow(at(22_000));
    expect(await codeOf(mintPieceUpload(piece(1), t.deps))).toBe('VOICE_CAPTURE_PAUSED');
    pauseEvent(t, 'recording_resumed', 40_000);
    t.setNow(at(45_000)); // a slow piece of the old run, or a recorder that never learned
    expect(await codeOf(mintPieceUpload(piece(2), t.deps))).toBe('VOICE_CAPTURE_PAUSED');
  });

  it('a piece uploaded before the pause but confirmed during it is removed', async () => {
    const t = setup();
    await live(t);
    t.setNow(at(18_000));
    await mintPieceUpload(piece(0), t.deps);
    t.storage.put(piecePath('sess-1', STRETCH, 0, 'webm'), Buffer.alloc(100));
    pauseEvent(t, 'recording_paused', 20_000);
    t.setNow(at(21_000));
    expect(await codeOf(confirmPiece(piece(0), t.deps))).toBe('VOICE_CAPTURE_PAUSED');
    expect(t.storage.objects.size).toBe(0);
  });

  it('keeps the new run that starts after the resume', async () => {
    const t = setup();
    await live(t);
    pauseEvent(t, 'recording_paused', 20_000);
    pauseEvent(t, 'recording_resumed', 40_000);
    const next = at(41_000).getTime();
    t.setNow(at(46_000));
    await startCapture({ ...doc, stretch: next }, t.deps);
    await expect(upload(t, 0, next)).resolves.toMatchObject({ recordedSeconds: 5 });
  });

  it('a pause that failed does not drop anything after it', async () => {
    const t = setup();
    await live(t);
    pauseEvent(t, 'recording_paused', 20_000, 'attempted');
    pauseEvent(t, 'recording_paused', 20_100, 'failed');
    t.setNow(at(25_000));
    await expect(upload(t, 0)).resolves.toMatchObject({ recordedSeconds: 5 });
  });
});
