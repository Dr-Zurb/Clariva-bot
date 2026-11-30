/**
 * Video-replay OTP over WhatsApp Cloud API authentication templates.
 *
 * Direct Meta Graph send — not Twilio WhatsApp (their per-message fee
 * erases the save). Inbound receptionist WhatsApp (`WHATSAPP_ENABLED`)
 * is a different product and is not required here.
 *
 * The HTTP send goes through the shared template sender. This file keeps
 * the login-code checks and the boolean result the replay flow already uses.
 *
 * @see https://developers.facebook.com/docs/whatsapp/business-management-api/authentication-templates/copy-code-button-authentication-templates/
 */

import { env } from '../config/env';
import { logger } from '../config/logger';
import {
  isWhatsappTemplateSendingConfigured,
  sendWhatsappTemplate,
} from './meta-whatsapp-template-service';

export { toWhatsappRecipient } from '../utils/patient-phone';

export function isWhatsappAuthOtpConfigured(): boolean {
  return Boolean(isWhatsappTemplateSendingConfigured() && env.WHATSAPP_OTP_TEMPLATE_NAME?.trim());
}

/**
 * Send a 6-digit code via the configured authentication template.
 * Returns false when unconfigured, rejected, or the network fails.
 * Never logs the recipient or the code.
 */
export async function sendWhatsappAuthOtp(
  to: string,
  code: string,
  correlationId: string
): Promise<boolean> {
  if (!isWhatsappAuthOtpConfigured()) {
    logger.info({ correlationId }, 'WhatsApp auth OTP skipped (Cloud API not configured)');
    return false;
  }

  const trimmedCode = code.trim();
  if (!/^\d{4,15}$/.test(trimmedCode)) {
    logger.warn({ correlationId }, 'WhatsApp auth OTP skipped (code shape invalid)');
    return false;
  }

  const templateName = env.WHATSAPP_OTP_TEMPLATE_NAME?.trim() ?? '';
  const language = env.WHATSAPP_OTP_TEMPLATE_LANGUAGE?.trim() || 'en';
  const result = await sendWhatsappTemplate({
    to,
    templateName,
    language,
    bodyValues: [trimmedCode],
    buttonValue: trimmedCode,
    correlationId,
  });
  return result.outcome === 'accepted';
}
