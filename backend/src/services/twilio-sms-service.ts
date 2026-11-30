/**
 * Twilio SMS Service (e-task-8)
 *
 * Sends SMS via Twilio REST API. Used for consultation link and other patient notifications.
 * No-op when TWILIO_PHONE_NUMBER or credentials not configured.
 *
 * @see COMPLIANCE.md - No PHI in logs
 */

import Twilio from 'twilio';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { formatPatientPhone } from '../utils/patient-phone';

function getTwilioClient(): Twilio.Twilio | null {
  const sid = env.TWILIO_ACCOUNT_SID?.trim();
  const token = env.TWILIO_AUTH_TOKEN?.trim();
  if (!sid || !token) return null;
  return Twilio(sid, token);
}

function twilioFailureFields(err: unknown): { status?: number; twilioCode?: number | string } {
  if (!err || typeof err !== 'object') return {};
  const record = err as { status?: unknown; code?: unknown };
  const status = typeof record.status === 'number' ? record.status : undefined;
  const twilioCode =
    typeof record.code === 'number' || typeof record.code === 'string' ? record.code : undefined;
  return { status, twilioCode };
}

/**
 * Send SMS via Twilio.
 * No-op if Twilio SMS not configured (TWILIO_PHONE_NUMBER, ACCOUNT_SID, AUTH_TOKEN).
 * The recipient is formatted to E.164 first. A number that cannot be formatted
 * is skipped. Never logs the number or the message text.
 *
 * @param to - Patient phone, bare or already with a country code
 * @param body - Message text
 * @param correlationId - For logging (metadata only, no PHI)
 * @returns true if sent, false if skipped or failed (log only)
 */
export async function sendSms(to: string, body: string, correlationId: string): Promise<boolean> {
  const client = getTwilioClient();
  const from = env.TWILIO_PHONE_NUMBER?.trim();

  if (!client || !from) {
    logger.info({ correlationId }, 'SMS skipped (Twilio SMS not configured)');
    return false;
  }

  const formatted = formatPatientPhone(to);
  if (!formatted.ok) {
    logger.warn({ correlationId }, 'SMS skipped (recipient not sendable)');
    return false;
  }

  const smsBody = body.replace(/\*\*(.+?)\*\*/g, '$1');

  try {
    const message = await client.messages.create({
      to: formatted.e164,
      from,
      body: smsBody,
    });

    logger.info({ correlationId, messageSid: message.sid }, 'SMS sent');
    return true;
  } catch (err: unknown) {
    logger.warn({ correlationId, ...twilioFailureFields(err) }, 'SMS send failed');
    return false;
  }
}
