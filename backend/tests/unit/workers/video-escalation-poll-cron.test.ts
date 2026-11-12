import { afterEach, describe, expect, it, jest } from '@jest/globals';

const mockEnv: {
  NODE_ENV: 'development' | 'production' | 'test';
  VIDEO_ESCALATION_WORKER_ENABLED?: boolean;
} = {
  NODE_ENV: 'test',
};

jest.mock('../../../src/config/env', () => ({
  env: mockEnv,
}));

jest.mock('../../../src/config/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

const mockTimeout = jest.fn<(correlationId: string) => Promise<{ scanned: number }>>();
const mockGrant = jest.fn<(correlationId: string) => Promise<{ scanned: number }>>();

jest.mock('../../../src/workers/video-escalation-timeout-worker', () => ({
  runVideoEscalationTimeoutJob: (id: string) => mockTimeout(id),
}));
jest.mock('../../../src/workers/video-grant-expiry-worker', () => ({
  runVideoGrantExpiryJob: (id: string) => mockGrant(id),
}));

import {
  startVideoEscalationPollWorker,
  __testInternals,
} from '../../../src/workers/video-escalation-poll-cron';

afterEach(() => {
  mockEnv.NODE_ENV = 'test';
  delete mockEnv.VIDEO_ESCALATION_WORKER_ENABLED;
  mockTimeout.mockReset();
  mockGrant.mockReset();
});

describe('video-escalation-poll-cron', () => {
  it('stays off in test so Jest does not open an interval', async () => {
    expect(__testInternals.isWorkerEnabled()).toBe(false);
    const handle = startVideoEscalationPollWorker();
    await handle.runOnce('test');
    expect(mockTimeout).not.toHaveBeenCalled();
    expect(mockGrant).not.toHaveBeenCalled();
    handle.stop();
  });

  it('stays off in development unless the flag is set', async () => {
    mockEnv.NODE_ENV = 'development';
    expect(__testInternals.isWorkerEnabled()).toBe(false);
    const handle = startVideoEscalationPollWorker();
    await handle.runOnce('local');
    expect(mockTimeout).not.toHaveBeenCalled();
    handle.stop();
  });

  it('ticks both jobs on runOnce in production', async () => {
    mockEnv.NODE_ENV = 'production';
    mockTimeout.mockResolvedValue({ scanned: 0 });
    mockGrant.mockResolvedValue({ scanned: 0 });
    const handle = startVideoEscalationPollWorker();
    await handle.runOnce('once');
    handle.stop();
    expect(mockTimeout).toHaveBeenCalledWith('once-timeout');
    expect(mockGrant).toHaveBeenCalledWith('once-grant');
  });

  it('sweeps every 5 minutes', () => {
    expect(__testInternals.INTERVAL_MS).toBe(5 * 60 * 1000);
  });
});
