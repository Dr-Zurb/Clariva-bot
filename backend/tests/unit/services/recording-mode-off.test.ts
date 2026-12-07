/**
 * browser-recording Phase 1 (bvr-04, bvr-05) — recording and transcription
 * are off by default.
 *
 * The other suites run with RECORDING_MODE=twilio and
 * VOICE_TRANSCRIPTION_ENABLED=true (tests/setup.ts), because they describe
 * the old Twilio path. This suite switches both off and checks that:
 *   - with nothing set, the config says off for both;
 *   - every recording action is refused before any database read or
 *     Twilio call (the database and Twilio mocks throw if touched);
 *   - the attestation gate, the grant-expiry worker, the transcript queue,
 *     the transcript worker and the visit-note draft all stand down.
 */

import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: () => {
    throw new Error('database must not be touched when recording is off');
  },
  getSupabaseClient: () => {
    throw new Error('database must not be touched when recording is off');
  },
}));

// Some imports reach the PDF renderer, which Jest cannot parse. Not under test.
jest.mock('../../../src/services/prescription-pdf-service', () => ({}));

jest.mock('twilio', () => {
  const factory = () => {
    throw new Error('Twilio must not be called when recording is off');
  };
  return { __esModule: true, default: factory };
});

import { env } from '../../../src/config/env';
import { RecordingOffError, ConflictError } from '../../../src/utils/errors';
import {
  assertTwilioRecordingOn,
  getRecordingMode,
  isTwilioRecordingOn,
} from '../../../src/services/recording-mode';
import {
  extendRecordingPause,
  getCurrentRecordingState,
  pauseRecording,
  resumeRecording,
} from '../../../src/services/recording-pause-service';
import {
  extendVideoGrant,
  offerVideoRecording,
  patientResponseToEscalation,
  patientRevokeVideoMidCall,
  pauseVideoGrant,
  requestVideoEscalation,
  resumeVideoGrant,
} from '../../../src/services/recording-escalation-service';
import { assertDoctorRecordingAttestation } from '../../../src/services/doctor-recording-attestation-service';
import { runVideoGrantExpiryJob } from '../../../src/workers/video-grant-expiry-worker';
import { enqueueVoiceTranscription } from '../../../src/services/voice-transcription-service';
import {
  runVoiceTranscriptionJob,
  startVoiceTranscriptionWorker,
} from '../../../src/workers/voice-transcription-worker';
import { extractVisitNarrative } from '../../../src/services/visit-narrative-extraction-service';

const mutableEnv = env as unknown as {
  RECORDING_MODE: string;
  VOICE_TRANSCRIPTION_ENABLED: boolean;
};

beforeEach(() => {
  mutableEnv.RECORDING_MODE = 'off';
  mutableEnv.VOICE_TRANSCRIPTION_ENABLED = false;
});

afterEach(() => {
  mutableEnv.RECORDING_MODE = 'twilio';
  mutableEnv.VOICE_TRANSCRIPTION_ENABLED = true;
});

describe('config defaults (BO-1, BO-6)', () => {
  it('with nothing set, recording is off and transcription is off', () => {
    const saved = {
      RECORDING_MODE: process.env.RECORDING_MODE,
      VOICE_TRANSCRIPTION_ENABLED: process.env.VOICE_TRANSCRIPTION_ENABLED,
    };
    delete process.env.RECORDING_MODE;
    delete process.env.VOICE_TRANSCRIPTION_ENABLED;
    try {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const fresh = require('../../../src/config/env') as typeof import('../../../src/config/env');
        expect(fresh.env.RECORDING_MODE).toBe('off');
        expect(fresh.env.VOICE_TRANSCRIPTION_ENABLED).toBe(false);
      });
    } finally {
      process.env.RECORDING_MODE = saved.RECORDING_MODE;
      process.env.VOICE_TRANSCRIPTION_ENABLED = saved.VOICE_TRANSCRIPTION_ENABLED;
    }
  });

  it('only an explicit true or 1 turns transcription on', () => {
    for (const [value, expected] of [
      ['true', true],
      ['1', true],
      ['yes', false],
      ['false', false],
    ] as const) {
      const saved = process.env.VOICE_TRANSCRIPTION_ENABLED;
      process.env.VOICE_TRANSCRIPTION_ENABLED = value;
      try {
        jest.isolateModules(() => {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const fresh = require('../../../src/config/env') as typeof import('../../../src/config/env');
          expect(fresh.env.VOICE_TRANSCRIPTION_ENABLED).toBe(expected);
        });
      } finally {
        process.env.VOICE_TRANSCRIPTION_ENABLED = saved;
      }
    }
  });
});

describe('recording-mode helpers', () => {
  it('report off and refuse with RecordingOffError (409, RECORDING_OFF)', () => {
    expect(getRecordingMode()).toBe('off');
    expect(isTwilioRecordingOn()).toBe(false);
    try {
      assertTwilioRecordingOn();
      throw new Error('expected a refusal');
    } catch (err) {
      expect(err).toBeInstanceOf(RecordingOffError);
      expect((err as RecordingOffError).statusCode).toBe(409);
      expect((err as RecordingOffError).details).toEqual({ code: 'RECORDING_OFF' });
    }
  });

  it('report on for twilio', () => {
    mutableEnv.RECORDING_MODE = 'twilio';
    expect(isTwilioRecordingOn()).toBe(true);
    expect(() => assertTwilioRecordingOn()).not.toThrow();
  });
});

describe('pause, resume and extend (bvr-04 §3.1)', () => {
  it('pause is refused before any database read or Twilio call', async () => {
    await expect(
      pauseRecording({ sessionId: 'sess-1', correlationId: 'c' } as never),
    ).rejects.toBeInstanceOf(RecordingOffError);
  });

  it('resume is refused', async () => {
    await expect(
      resumeRecording({ sessionId: 'sess-1', correlationId: 'c' } as never),
    ).rejects.toBeInstanceOf(RecordingOffError);
  });

  it('extend is refused', async () => {
    await expect(
      extendRecordingPause({ sessionId: 'sess-1', doctorId: 'doc-1', correlationId: 'c' } as never),
    ).rejects.toBeInstanceOf(RecordingOffError);
  });

  it('the state endpoint says recording is off (bvr-04 §3.2)', async () => {
    await expect(getCurrentRecordingState('sess-1')).resolves.toEqual({
      sessionId: 'sess-1',
      paused: false,
      recordingMode: 'off',
    });
  });
});

describe('save video (bvr-04 §3.3)', () => {
  const input = {
    sessionId: 'sess-1',
    doctorId: 'doc-1',
    patientId: 'pat-1',
    requestId: 'req-1',
    correlationId: 'c',
  } as never;

  const actions: Array<[string, (i: never) => Promise<unknown>]> = [
    ['requestVideoEscalation', requestVideoEscalation as (i: never) => Promise<unknown>],
    ['offerVideoRecording', offerVideoRecording as (i: never) => Promise<unknown>],
    ['patientResponseToEscalation', patientResponseToEscalation as (i: never) => Promise<unknown>],
    ['extendVideoGrant', extendVideoGrant as (i: never) => Promise<unknown>],
    ['pauseVideoGrant', pauseVideoGrant as (i: never) => Promise<unknown>],
    ['resumeVideoGrant', resumeVideoGrant as (i: never) => Promise<unknown>],
    ['patientRevokeVideoMidCall', patientRevokeVideoMidCall as (i: never) => Promise<unknown>],
  ];

  it.each(actions)('%s is refused', async (_name, fn) => {
    await expect(fn(input)).rejects.toBeInstanceOf(RecordingOffError);
  });

  it('the grant-expiry worker does nothing', async () => {
    await expect(runVideoGrantExpiryJob('c')).resolves.toEqual({
      scanned: 0,
      expired: 0,
      raced: 0,
      errors: [],
    });
  });
});

describe('doctor attestation (bvr-04 §2.5)', () => {
  it('is not required to start a consult', async () => {
    await expect(assertDoctorRecordingAttestation('doc-1')).resolves.toBeUndefined();
  });
});

describe('transcription off (bvr-05)', () => {
  it('enqueue is a no-op (covers video end, voice end and room-ended)', async () => {
    await expect(
      enqueueVoiceTranscription({ providerSessionId: 'RM_1' }),
    ).resolves.toBeUndefined();
  });

  it('the worker tick does nothing', async () => {
    const result = await runVoiceTranscriptionJob('c');
    expect(result.polled).toBe(0);
    expect(result.processed).toBe(0);
  });

  it('the worker timer does not start', () => {
    const handle = startVoiceTranscriptionWorker();
    expect(typeof handle.stop).toBe('function');
    handle.stop();
  });

  it('drafting a visit note from a transcript is refused with no read and no AI call', async () => {
    const loadSession = jest.fn();
    const loadTranscripts = jest.fn();
    const runLlm = jest.fn();
    await expect(
      extractVisitNarrative(
        { consultationSessionId: 'sess-1', doctorId: 'doc-1', correlationId: 'c', actorRole: 'doctor' },
        { loadSession, loadTranscripts, runLlm } as never,
      ),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(loadSession).not.toHaveBeenCalled();
    expect(loadTranscripts).not.toHaveBeenCalled();
    expect(runLlm).not.toHaveBeenCalled();
  });
});
