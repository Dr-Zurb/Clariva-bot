import { afterEach, describe, expect, it, jest } from '@jest/globals';

const mockEnv: {
  NODE_ENV: 'development' | 'production' | 'test';
  SOCIAL_CARD_NUDGE_WORKER_ENABLED?: boolean;
} = {
  NODE_ENV: 'test',
};

jest.mock('../../../src/config/env', () => ({
  env: mockEnv,
}));

jest.mock('../../../src/config/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

jest.mock('../../../src/services/social-card-nudge-service', () => ({
  runSocialCardNudgeJob: jest.fn(),
}));

import { __testInternals } from '../../../src/workers/social-card-nudge-cron';

afterEach(() => {
  mockEnv.NODE_ENV = 'test';
  delete mockEnv.SOCIAL_CARD_NUDGE_WORKER_ENABLED;
});

describe('social card nudge worker', () => {
  it('stays off in development when unset and on in production', () => {
    mockEnv.NODE_ENV = 'development';
    expect(__testInternals.isWorkerEnabled()).toBe(false);
    mockEnv.NODE_ENV = 'production';
    expect(__testInternals.isWorkerEnabled()).toBe(true);
  });

  it('honours an explicit override and waits 5 minutes', () => {
    mockEnv.NODE_ENV = 'development';
    mockEnv.SOCIAL_CARD_NUDGE_WORKER_ENABLED = true;
    expect(__testInternals.isWorkerEnabled()).toBe(true);
    mockEnv.NODE_ENV = 'production';
    mockEnv.SOCIAL_CARD_NUDGE_WORKER_ENABLED = false;
    expect(__testInternals.isWorkerEnabled()).toBe(false);
    expect(__testInternals.INTERVAL_MS).toBe(5 * 60 * 1000);
  });
});
