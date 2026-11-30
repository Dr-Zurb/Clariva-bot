import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../src/config/env', () => ({
  env: {
    WHATSAPP_SENDING_ENABLED: false,
    WHATSAPP_GRAPH_API_VERSION: 'v21.0',
    WHATSAPP_CLOUD_PHONE_NUMBER_ID: undefined as string | undefined,
    WHATSAPP_CLOUD_ACCESS_TOKEN: undefined as string | undefined,
  },
}));

jest.mock('../../../src/config/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

import { env } from '../../../src/config/env';
import { logger } from '../../../src/config/logger';
import { sendWhatsappTemplate } from '../../../src/services/meta-whatsapp-template-service';

const mockedEnv = env as {
  WHATSAPP_SENDING_ENABLED: boolean;
  WHATSAPP_GRAPH_API_VERSION: string;
  WHATSAPP_CLOUD_PHONE_NUMBER_ID?: string;
  WHATSAPP_CLOUD_ACCESS_TOKEN?: string;
};

const PHONE = '9876543210';
const BODY = 'CLINIC-SECRET-VALUE';
const LINK = 'https://files.example/secret-prescription.pdf';
const TOKEN = 'super-secret-token';

function configure(): void {
  mockedEnv.WHATSAPP_SENDING_ENABLED = true;
  mockedEnv.WHATSAPP_GRAPH_API_VERSION = 'v21.0';
  mockedEnv.WHATSAPP_CLOUD_PHONE_NUMBER_ID = '1234567890';
  mockedEnv.WHATSAPP_CLOUD_ACCESS_TOKEN = TOKEN;
}

function loggedBlob(): string {
  const calls = [
    ...(logger.info as jest.Mock).mock.calls,
    ...(logger.warn as jest.Mock).mock.calls,
    ...(logger.error as jest.Mock).mock.calls,
  ];
  return JSON.stringify(calls);
}

function okResponse(id: string): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({ messages: [{ id }] }),
  } as Response;
}

describe('sendWhatsappTemplate', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    configure();
    global.fetch = jest.fn() as unknown as typeof fetch;
    (logger.info as jest.Mock).mockClear();
    (logger.warn as jest.Mock).mockClear();
    (logger.error as jest.Mock).mockClear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.useRealTimers();
    mockedEnv.WHATSAPP_SENDING_ENABLED = false;
    mockedEnv.WHATSAPP_CLOUD_PHONE_NUMBER_ID = undefined;
    mockedEnv.WHATSAPP_CLOUD_ACCESS_TOKEN = undefined;
  });

  it('shapes body, URL button, and document header, and returns the message id', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue(okResponse('wamid.1'));

    const result = await sendWhatsappTemplate({
      to: '98765 43210',
      templateName: 'visit_reminder',
      language: 'en',
      bodyValues: ['City Clinic', 'Tue 10:00'],
      buttonValue: 'appt_token',
      documentHeader: { link: LINK, filename: 'prescription.pdf' },
      correlationId: 'corr-1',
    });

    expect(result).toEqual({ outcome: 'accepted', messageId: 'wamid.1' });
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v21.0/1234567890/messages');
    const body = JSON.parse(String(init.body)) as {
      to: string;
      template: { name: string; language: { code: string }; components: Array<Record<string, unknown>> };
    };
    expect(body.to).toBe('919876543210');
    expect(body.template.name).toBe('visit_reminder');
    expect(body.template.language.code).toBe('en');
    expect(body.template.components).toEqual([
      {
        type: 'header',
        parameters: [
          {
            type: 'document',
            document: { link: LINK, filename: 'prescription.pdf' },
          },
        ],
      },
      {
        type: 'body',
        parameters: [
          { type: 'text', text: 'City Clinic' },
          { type: 'text', text: 'Tue 10:00' },
        ],
      },
      {
        type: 'button',
        sub_type: 'url',
        index: '0',
        parameters: [{ type: 'text', text: 'appt_token' }],
      },
    ]);
  });

  it('maps a Meta error and does not retry it', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { code: 132001, type: 'OAuthException', message: `bad ${PHONE}` } }),
    } as Response);

    const result = await sendWhatsappTemplate({
      to: PHONE,
      templateName: 'visit_reminder',
      language: 'hi',
      bodyValues: [BODY],
      correlationId: 'corr-1',
    });

    expect(result).toEqual({ outcome: 'rejected', errorCode: '132001', reason: 'OAuthException' });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('retries once on a network error, then accepts', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>)
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(okResponse('wamid.retry'));

    const result = await sendWhatsappTemplate({
      to: PHONE,
      templateName: 'visit_reminder',
      language: 'en',
      bodyValues: [BODY],
      correlationId: 'corr-1',
    });

    expect(result).toEqual({ outcome: 'accepted', messageId: 'wamid.retry' });
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('retries a timeout once, then rejects', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockImplementation((_url, init) => {
      return new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error('missing signal'));
          return;
        }
        signal.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });

    jest.useFakeTimers();
    const pending = sendWhatsappTemplate({
      to: PHONE,
      templateName: 'visit_reminder',
      language: 'en',
      bodyValues: [BODY],
      correlationId: 'corr-1',
    });
    await jest.advanceTimersByTimeAsync(10_000);
    await jest.advanceTimersByTimeAsync(10_000);
    const result = await pending;

    expect(result).toEqual({ outcome: 'rejected', errorCode: null, reason: 'timeout' });
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('returns not configured when the kill switch is off and does not call Meta', async () => {
    mockedEnv.WHATSAPP_SENDING_ENABLED = false;
    const result = await sendWhatsappTemplate({
      to: PHONE,
      templateName: 'visit_reminder',
      language: 'en',
      bodyValues: [BODY],
      documentHeader: { link: LINK, filename: 'prescription.pdf' },
      correlationId: 'corr-1',
    });

    expect(result).toEqual({ outcome: 'rejected', errorCode: null, reason: 'not_configured' });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('returns no recipient for a number that cannot be formatted', async () => {
    const result = await sendWhatsappTemplate({
      to: '12345',
      templateName: 'visit_reminder',
      language: 'en',
      bodyValues: [BODY],
      correlationId: 'corr-1',
    });

    expect(result).toEqual({ outcome: 'rejected', errorCode: null, reason: 'no_recipient' });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('does not log the number, a template value, a link, or the token', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { code: 131026, type: 'OAuthException', message: PHONE } }),
    } as Response);

    await sendWhatsappTemplate({
      to: PHONE,
      templateName: 'visit_reminder',
      language: 'en',
      bodyValues: [BODY],
      buttonValue: 'secret-button',
      documentHeader: { link: LINK, filename: 'prescription.pdf' },
      correlationId: 'corr-1',
    });

    const blob = loggedBlob();
    expect(blob).not.toContain(PHONE);
    expect(blob).not.toContain('919876543210');
    expect(blob).not.toContain(BODY);
    expect(blob).not.toContain('secret-button');
    expect(blob).not.toContain(LINK);
    expect(blob).not.toContain('prescription.pdf');
    expect(blob).not.toContain(TOKEN);
    expect(blob).toContain('visit_reminder');
    expect(blob).toContain('131026');
  });
});
