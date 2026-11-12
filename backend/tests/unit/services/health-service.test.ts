import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const testConnection = jest.fn<() => Promise<boolean>>();

jest.mock('../../../src/config/database', () => ({
  testConnection: () => testConnection(),
}));

import {
  checkDatabaseConnection,
  resetDatabaseHealthCache,
} from '../../../src/services/health-service';

describe('checkDatabaseConnection', () => {
  let now = 1_000_000;

  beforeEach(() => {
    now = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    testConnection.mockReset();
    testConnection.mockResolvedValue(true);
    resetDatabaseHealthCache();
  });

  it('reuses a live probe for five minutes', async () => {
    await checkDatabaseConnection();
    now += 4 * 60 * 1000;
    await checkDatabaseConnection();

    expect(testConnection).toHaveBeenCalledTimes(1);

    now += 2 * 60 * 1000;
    await checkDatabaseConnection();

    expect(testConnection).toHaveBeenCalledTimes(2);
  });

  it('retries a failed probe after thirty seconds', async () => {
    testConnection.mockResolvedValue(false);

    const first = await checkDatabaseConnection();
    now += 20_000;
    await checkDatabaseConnection();

    expect(first.connected).toBe(false);
    expect(testConnection).toHaveBeenCalledTimes(1);

    now += 20_000;
    await checkDatabaseConnection();

    expect(testConnection).toHaveBeenCalledTimes(2);
  });

  it('shares one probe when checks overlap', async () => {
    let release: (connected: boolean) => void = () => undefined;
    testConnection.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          release = resolve;
        }),
    );

    const pending = Promise.all([checkDatabaseConnection(), checkDatabaseConnection()]);
    release(true);
    const [a, b] = await pending;

    expect(testConnection).toHaveBeenCalledTimes(1);
    expect(a.connected).toBe(true);
    expect(b.connected).toBe(true);
  });
});
