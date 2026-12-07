/**
 * browser-recording bvr-16 §3.4 — the replay gaps of a browser voice file
 * come from bvr-12's list, positioned against the capture record, whatever
 * the recording mode is now. Dummy ids only.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../src/config/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
}));
jest.mock('../../../src/services/recording-track-service', () => ({
  getRecordingArtifactsForSession: jest.fn(),
}));
jest.mock('../../../src/services/recording-mode', () => ({
  getRecordingMode: jest.fn(),
}));

import * as database from '../../../src/config/database';
import * as trackSvc from '../../../src/services/recording-track-service';
import * as modeSvc from '../../../src/services/recording-mode';
import { listRecordingGaps } from '../../../src/services/recording-gap-service';

const mockedDb = database as jest.Mocked<typeof database>;
const mockedTrack = trackSvc as jest.Mocked<typeof trackSvc>;
const mockedMode = modeSvc as jest.Mocked<typeof modeSvc>;

const SESSION_ID = '11111111-1111-4111-8111-111111111111';

let captureRow: { capture_started_at: string | null; capture_ended_at: string | null } | null;

function admin(): { from: (table: string) => unknown } {
  return {
    from: (table: string): unknown => {
      if (table === 'consultation_recording_audit') {
        const rows = [
          { action: 'recording_paused', reason: 'administrative', pause_reason_code: 'administrative', action_by_role: 'doctor', pause_closed_as: null, metadata: { status: 'completed' }, created_at: '2026-12-01T10:05:00.000Z' },
          { action: 'recording_resumed', reason: null, pause_reason_code: null, action_by_role: 'doctor', pause_closed_as: null, metadata: { status: 'completed' }, created_at: '2026-12-01T10:07:00.000Z' },
        ];
        return { select: () => ({ eq: () => ({ in: () => ({ order: async () => ({ data: rows, error: null }) }) }) }) };
      }
      if (table === 'consult_voice_captures') {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: captureRow, error: null }) }) }) };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedDb.getSupabaseAdminClient.mockReturnValue(admin() as never);
  captureRow = { capture_started_at: '2026-12-01T10:00:00.000Z', capture_ended_at: '2026-12-01T10:20:00.000Z' };
});

describe('bvr-16 · gaps for browser voice', () => {
  it.each(['browser', 'off', 'twilio'] as const)(
    'mode %s: a consult with a capture record is positioned on the capture, with no Twilio call',
    async (mode) => {
      mockedMode.getRecordingMode.mockReturnValue(mode);
      const result = await listRecordingGaps(SESSION_ID);
      expect(result.gaps).toHaveLength(1);
      expect(result.gaps[0]?.mediaOffsetMs.audio).toBe(5 * 60_000);
      expect(result.gaps[0]?.durationMs).toBe(2 * 60_000);
      expect(mockedTrack.getRecordingArtifactsForSession).not.toHaveBeenCalled();
    },
  );

  it('mode twilio, no capture record: the Twilio list is used as before', async () => {
    mockedMode.getRecordingMode.mockReturnValue('twilio');
    captureRow = null;
    mockedTrack.getRecordingArtifactsForSession.mockResolvedValue({
      audioCompositions: [],
      videoCompositions: [],
    } as never);
    await listRecordingGaps(SESSION_ID);
    expect(mockedTrack.getRecordingArtifactsForSession).toHaveBeenCalledTimes(1);
  });
});
