/**
 * bvr-09 §5.2 — fake audio pieces through the service, joined by real ffmpeg.
 *
 * Two recorder runs (a reload in between) are made from generated tones,
 * encoded as WebM/Opus like Chrome's recorder, and cut into byte pieces the
 * way MediaRecorder hands them over (header in the first piece only). They
 * go through answer → start → permission → upload → confirm → finish, and
 * the stored file must be one AAC file that plays from start to end.
 */

import { describe, it, expect, beforeAll, afterEach, beforeEach } from '@jest/globals';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import ffmpegPath from 'ffmpeg-static';

import { env } from '../../../../src/config/env';
import { assembleVoice } from '../../../../src/services/consult-voice/assemble';
import { CONSULT_VOICE_NOTICE_VERSION } from '../../../../src/services/consult-voice/constants';
import {
  confirmPiece,
  finishCapture,
  mintPieceUpload,
  setPatientAnswer,
  startCapture,
} from '../../../../src/services/consult-voice/service';
import { memoryStorage, memoryStore } from './fakes';

const mutableEnv = env as unknown as { RECORDING_MODE: string };

function tone(seconds: number, freq: number, dir: string): Buffer {
  const out = join(dir, `t${freq}.webm`);
  execFileSync(ffmpegPath as string, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', `sine=frequency=${freq}:duration=${seconds}`,
    '-c:a', 'libopus', '-b:a', '32k', out,
  ]);
  return readFileSync(out);
}

function cut(data: Buffer, parts: number): Buffer[] {
  const size = Math.ceil(data.length / parts);
  return Array.from({ length: parts }, (_, i) => data.subarray(i * size, (i + 1) * size));
}

function probeSeconds(file: Buffer, dir: string): { seconds: number; codec: string } {
  const f = join(dir, 'probe.m4a');
  writeFileSync(f, file);
  // `-f null -` decodes the whole file; the last time= is its true length.
  const r = spawnSync(ffmpegPath as string, ['-hide_banner', '-i', f, '-f', 'null', '-'], { encoding: 'utf8' });
  const stderr = r.stderr;
  const times = [...stderr.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  const [, h, m, s] = times[times.length - 1];
  const codec = /Audio: (\w+)/.exec(stderr)?.[1] ?? '';
  return { seconds: Number(h) * 3600 + Number(m) * 60 + Number(s), codec };
}

describe('consult voice end to end (real ffmpeg)', () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'voice-e2e-'));
  });
  beforeEach(() => {
    mutableEnv.RECORDING_MODE = 'browser';
  });
  afterEach(() => {
    mutableEnv.RECORDING_MODE = 'twilio';
    rmSync(dir, { recursive: true, force: true });
    dir = mkdtempSync(join(tmpdir(), 'voice-e2e-'));
  });

  it('pieces from two recorder runs become one playable, seekable file', async () => {
    const now = new Date('2026-12-06T10:00:00Z');
    const store = memoryStore([
      { id: 'sess-1', appointmentId: 'appt-1', doctorId: 'doc-1', status: 'scheduled', actualEndedAt: null },
    ]);
    const storage = memoryStorage();
    const deps = {
      store,
      storage,
      assemble: assembleVoice,
      now: () => now,
      verifyToken: () => ({ appointmentId: 'appt-1' }),
      maxSeconds: 7200,
    };
    const doc = { sessionId: 'sess-1', doctorId: 'doc-1', correlationId: 'c' };

    await setPatientAnswer(
      { sessionId: 'sess-1', token: 'patient', answer: 'yes', answeredBy: 'patient', noticeVersion: CONSULT_VOICE_NOTICE_VERSION, noticeLanguage: 'en', correlationId: 'c' },
      deps,
    );
    store.sessions.set('sess-1', { ...store.sessions.get('sess-1')!, status: 'live' });

    const runs = [
      { stretch: now.getTime() - 60_000, audio: tone(12, 440, dir), pieces: 3 },
      { stretch: now.getTime() - 30_000, audio: tone(6, 660, dir), pieces: 2 },
    ];
    for (const run of runs) {
      await startCapture({ ...doc, stretch: run.stretch }, deps);
      const parts = cut(run.audio, run.pieces);
      // Send out of order to prove the join orders them.
      for (const seq of [...parts.keys()].reverse()) {
        const perm = await mintPieceUpload({ ...doc, stretch: run.stretch, seq, mimeType: 'audio/webm' }, deps);
        storage.put(perm.path, parts[seq]);
        await confirmPiece({ ...doc, stretch: run.stretch, seq, mimeType: 'audio/webm' }, deps);
      }
    }

    const result = await finishCapture(doc, deps);
    expect(result.state).toBe('awaiting_choice');

    const file = storage.objects.get('sess-1/voice.m4a');
    expect(file?.contentType).toBe('audio/mp4');
    const probe = probeSeconds(file!.data, dir);
    expect(probe.codec).toBe('aac');
    expect(probe.seconds).toBeGreaterThan(17);
    expect(probe.seconds).toBeLessThan(19);
    expect(result.durationSeconds).toBe(18);

    // Index first (BC-7), pieces gone (§4.6), gap recorded between runs.
    expect(store.artifacts).toHaveLength(1);
    expect(Array.from(storage.objects.keys())).toEqual(['sess-1/voice.m4a']);
    const row = store.captures.get('sess-1')!;
    expect(row.has_gaps).toBe(true); // run 1 ended at +12 s, run 2 began at +30 s
    expect(row.gap_seconds).toBe(18);

    // The faststart flag puts the index ahead of the audio so it can be scrubbed.
    const head = file!.data.subarray(0, 4096).toString('latin1');
    expect(head.indexOf('moov')).toBeGreaterThan(-1);
    expect(head.indexOf('moov')).toBeLessThan(head.indexOf('mdat') === -1 ? Infinity : head.indexOf('mdat'));
  }, 120_000);
});
