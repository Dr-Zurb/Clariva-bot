import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Request, Response } from 'express';

jest.mock('../../../src/services/webhook-idempotency-service');
jest.mock('../../../src/services/whatsapp-inbound-service');

import { handleWhatsappWebhook } from '../../../src/controllers/whatsapp-webhook-controller';
import * as idempotency from '../../../src/services/webhook-idempotency-service';
import * as inbound from '../../../src/services/whatsapp-inbound-service';
import { whatsappChangeEventId } from '../../../src/utils/webhook-event-id';

// Made-up number, encoded the way Meta builds its message ids.
const PHONE = '919800000000';
const WAMID = `wamid.${Buffer.from(`\x1d\x0c${PHONE}\x15\x02TESTID01`).toString('base64')}`;

const seen = jest.mocked(idempotency.isWebhookProcessed);
const processing = jest.mocked(idempotency.markWebhookProcessing);
const processed = jest.mocked(idempotency.markWebhookProcessed);
const work = jest.mocked(inbound.processWhatsappChange);

async function post(value: Record<string, unknown>): Promise<void> {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  const req = { correlationId: 'corr-1', body: { entry: [{ changes: [{ field: 'messages', value }] }] } };
  handleWhatsappWebhook(req as unknown as Request, res as unknown as Response, jest.fn());
  await new Promise((resolve) => setImmediate(resolve));
}

describe('WhatsApp webhook event keys', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    seen.mockResolvedValue(null);
    processing.mockResolvedValue({} as never);
    processed.mockResolvedValue({} as never);
    work.mockResolvedValue(undefined);
  });

  it('never passes the raw message id, which contains the phone number', async () => {
    await post({ messages: [{ id: WAMID, from: PHONE, type: 'text' }] });
    await post({ statuses: [{ id: WAMID, status: 'delivered' }] });

    expect(work).toHaveBeenCalledTimes(2);
    for (const call of [...seen.mock.calls, ...processing.mock.calls, ...processed.mock.calls]) {
      const key = String(call[0]);
      expect(key).toMatch(/^whatsapp:[0-9a-f]{64}(:delivered)?$/);
      expect(key).not.toContain(WAMID);
      expect(key).not.toContain(PHONE);
    }
  });

  it('skips an event it has already finished', async () => {
    seen.mockResolvedValue({ status: 'processed' } as never);
    await post({ messages: [{ id: WAMID, from: PHONE, type: 'text' }] });
    expect(work).not.toHaveBeenCalled();
  });

  it('gives the same event the same key, and each status its own', () => {
    const key = (status: string): string =>
      whatsappChangeEventId({ statuses: [{ id: WAMID, status }] }, 'c');
    expect(key('read')).toBe(key('read'));
    expect(key('read')).not.toBe(key('delivered'));
    expect(whatsappChangeEventId({}, 'c')).toBe('whatsapp:c');
  });
});
