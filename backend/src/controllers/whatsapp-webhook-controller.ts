/**
 * GET/POST /webhooks/whatsapp
 * Signature is checked before the rate limiter. The body is never logged.
 */

import { NextFunction, Request, Response } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { env } from '../config/env';
import { UnauthorizedError } from '../utils/errors';
import { verifyWhatsAppSignature } from '../utils/webhook-verification';
import {
  isWebhookProcessed,
  markWebhookProcessed,
  markWebhookProcessing,
} from '../services/webhook-idempotency-service';
import { processWhatsappChange } from '../services/whatsapp-inbound-service';
import { logger } from '../config/logger';

export const verifyWhatsappWebhook = asyncHandler(async (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expected = env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (
    mode === 'subscribe' &&
    expected &&
    token === expected &&
    typeof challenge === 'string'
  ) {
    res.status(200).type('text/plain').send(challenge);
    return;
  }
  throw new UnauthorizedError('Webhook verification failed');
});

export function requireWhatsappSignature(req: Request, res: Response, next: NextFunction): void {
  const correlationId = req.correlationId || 'unknown';
  const rawBody = req.rawBody;
  const signature = req.header('x-hub-signature-256') ?? undefined;
  if (!rawBody || !verifyWhatsAppSignature(signature, rawBody, correlationId)) {
    res.status(401).json({ error: 'invalid_signature' });
    return;
  }
  next();
}

export const handleWhatsappWebhook = asyncHandler(async (req: Request, res: Response) => {
  const correlationId = req.correlationId || 'unknown';
  res.status(200).json({ received: true });

  const body = req.body as {
    entry?: Array<{ changes?: Array<Record<string, unknown>> }>;
  };
  const changes = (body.entry ?? []).flatMap((entry) => entry.changes ?? []);
  for (const change of changes) {
    const value = (change.value ?? {}) as Record<string, unknown>;
    const statuses = Array.isArray(value.statuses) ? value.statuses : [];
    const messages = Array.isArray(value.messages) ? value.messages : [];
    const firstStatus = statuses[0] as { id?: string; status?: string } | undefined;
    const firstMessage = messages[0] as { id?: string } | undefined;
    const eventId = firstStatus?.id
      ? `whatsapp:${firstStatus.id}:${firstStatus.status ?? 'status'}`
      : firstMessage?.id
        ? `whatsapp:${firstMessage.id}`
        : `whatsapp:${correlationId}`;
    const seen = await isWebhookProcessed(eventId, 'whatsapp').catch(() => null);
    if (seen) continue;
    await markWebhookProcessing(eventId, 'whatsapp', correlationId).catch(() => undefined);
    try {
      await processWhatsappChange(change, correlationId);
      await markWebhookProcessed(eventId, 'whatsapp');
    } catch (err) {
      logger.warn(
        { correlationId, error: err instanceof Error ? err.name : 'error' },
        'WhatsApp webhook work failed'
      );
    }
  }
});
