import { afterEach, describe, expect, it, jest } from '@jest/globals';

const send = jest.fn<(mail: { from: string }) => Promise<unknown>>();
const warn = jest.fn();

jest.mock('resend', () => ({
  Resend: jest.fn(() => ({ emails: { send } })),
}));

jest.mock('../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn, error: jest.fn() },
}));

const REAL_ENV = process.env;

/** Loads the settings and the email module the way the server does at start. */
async function senderWith(settings: Record<string, string>): Promise<string> {
  process.env = { ...REAL_ENV, RESEND_API_KEY: 'test-key', EMAIL_FROM_ADDRESS: '', ...settings };
  jest.resetModules();
  send.mockResolvedValue({ data: { id: 'mail_1' }, error: null });
  const { sendEmail } = await import('../../../src/config/email');
  expect(await sendEmail('patient@example.com', 'Subject', 'Text', 'corr-1')).toBe(true);
  return send.mock.calls[0]![0].from;
}

describe('the sender of an email', () => {
  afterEach(() => {
    process.env = REAL_ENV;
    jest.clearAllMocks();
  });

  it('is the address from the settings', async () => {
    const from = await senderWith({
      NODE_ENV:           'production',
      EMAIL_FROM_ADDRESS: ' no-reply@axolem.com ',
    });

    expect(from).toBe('Axolem <no-reply@axolem.com>');
    expect(warn).not.toHaveBeenCalled();
  });

  it('is the test address without one, and the live server says so', async () => {
    expect(await senderWith({ NODE_ENV: 'production' })).toBe('Axolem <onboarding@resend.dev>');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('EMAIL_FROM_ADDRESS is not set'));
  });

  it('is the test address on a developer computer, without a warning', async () => {
    expect(await senderWith({ NODE_ENV: 'development' })).toBe('Axolem <onboarding@resend.dev>');
    expect(warn).not.toHaveBeenCalled();
  });

  it('cannot be something that is not an address', async () => {
    await expect(senderWith({ EMAIL_FROM_ADDRESS: 'axolem.com' })).rejects.toThrow(
      'EMAIL_FROM_ADDRESS'
    );
  });

  it('sends a designed body next to the plain one, only when there is one', async () => {
    process.env = { ...REAL_ENV, RESEND_API_KEY: 'test-key' };
    jest.resetModules();
    send.mockResolvedValue({ data: { id: 'mail_1' }, error: null });
    const { sendEmail } = await import('../../../src/config/email');

    await sendEmail('patient@example.com', 'Subject', 'Text', 'corr-1');
    await sendEmail('patient@example.com', 'Subject', 'Text', 'corr-1', undefined, '<p>Text</p>');

    expect(send.mock.calls[0]![0]).not.toHaveProperty('html');
    expect(send.mock.calls[1]![0]).toMatchObject({ text: 'Text', html: '<p>Text</p>' });
  });
});
