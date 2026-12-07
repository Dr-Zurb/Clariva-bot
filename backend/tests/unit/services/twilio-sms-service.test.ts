import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const messagesCreate = jest.fn<(payload: { to: string; from: string; body: string }) => Promise<{ sid: string }>>();

jest.mock('../../../src/config/env', () => ({
  env: {
    TWILIO_ACCOUNT_SID: undefined as string | undefined,
    TWILIO_AUTH_TOKEN: undefined as string | undefined,
    TWILIO_PHONE_NUMBER: undefined as string | undefined,
  },
}));

jest.mock('../../../src/config/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock('twilio', () => {
  const factory = jest.fn(() => ({
    messages: {
      create: (payload: { to: string; from: string; body: string }) => messagesCreate(payload),
    },
  }));
  return { __esModule: true, default: factory };
});

import { env } from '../../../src/config/env';
import { logger } from '../../../src/config/logger';
import { sendSms } from '../../../src/services/twilio-sms-service';

const mockedEnv = env as {
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_PHONE_NUMBER?: string;
};

describe('sendSms', () => {
  beforeEach(() => {
    mockedEnv.TWILIO_ACCOUNT_SID = 'AC_test';
    mockedEnv.TWILIO_AUTH_TOKEN = 'tok_test';
    mockedEnv.TWILIO_PHONE_NUMBER = '+15005550006';
    messagesCreate.mockReset();
    messagesCreate.mockResolvedValue({ sid: 'SM_test' });
    (logger.info as jest.Mock).mockClear();
    (logger.warn as jest.Mock).mockClear();
    (logger.error as jest.Mock).mockClear();
  });

  afterEach(() => {
    mockedEnv.TWILIO_ACCOUNT_SID = undefined;
    mockedEnv.TWILIO_AUTH_TOKEN = undefined;
    mockedEnv.TWILIO_PHONE_NUMBER = undefined;
  });

  it('sends a bare Indian mobile as +91', async () => {
    const sent = await sendSms('98765-43210', 'hello', 'corr-1');
    expect(sent).toBe(true);
    expect(messagesCreate).toHaveBeenCalledWith({
      to: '+919876543210',
      from: '+15005550006',
      body: 'hello',
    });
  });

  it('keeps a number that already has a country code', async () => {
    const sent = await sendSms('+1 415 555 2671', 'hello', 'corr-1');
    expect(sent).toBe(true);
    expect(messagesCreate).toHaveBeenCalledWith(
      expect.objectContaining({ to: '+14155552671' }),
    );
  });

  it('skips a number that cannot be formatted and does not log it', async () => {
    const sent = await sendSms('12345', 'hello', 'corr-1');
    expect(sent).toBe(false);
    expect(messagesCreate).not.toHaveBeenCalled();
    const blob = JSON.stringify([
      ...(logger.info as jest.Mock).mock.calls,
      ...(logger.warn as jest.Mock).mock.calls,
    ]);
    expect(blob).not.toContain('12345');
  });

  it('does not log a Twilio error that echoes the number', async () => {
    messagesCreate.mockRejectedValue({
      message: 'The number +919876543210 is not valid',
      code: 21211,
      status: 400,
    });
    const sent = await sendSms('9876543210', 'hello', 'corr-1');
    expect(sent).toBe(false);
    const blob = JSON.stringify((logger.warn as jest.Mock).mock.calls);
    expect(blob).not.toContain('9876543210');
    expect(blob).not.toContain('+919876543210');
    expect(blob).toContain('21211');
  });

  it('returns false without calling Twilio when SMS is not configured', async () => {
    mockedEnv.TWILIO_PHONE_NUMBER = undefined;
    const sent = await sendSms('9876543210', 'hello', 'corr-1');
    expect(sent).toBe(false);
    expect(messagesCreate).not.toHaveBeenCalled();
  });
});
