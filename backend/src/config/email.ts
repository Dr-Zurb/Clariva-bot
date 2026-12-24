/**
 * Email Configuration (e-task-5)
 *
 * Sends transactional email via Resend. TLS 1.2+ by default (HTTPS).
 * When RESEND_API_KEY is not set, sendEmail no-ops and logs (don't block flows).
 *
 * @see EXTERNAL_SERVICES.md - Email provider patterns
 */

import { Resend } from 'resend';
import { env } from './env';
import { logger } from './logger';

const RESEND_API_KEY = env.RESEND_API_KEY?.trim();
/** Resend delivers from this address only to the owner of the Resend account. */
const TEST_ADDRESS = 'onboarding@resend.dev';
const FROM = `Axolem <${env.EMAIL_FROM_ADDRESS ?? TEST_ADDRESS}>`;

let resendClient: Resend | null = null;
if (RESEND_API_KEY) {
  resendClient = new Resend(RESEND_API_KEY);
  if (env.NODE_ENV === 'production' && !env.EMAIL_FROM_ADDRESS) {
    logger.warn('EMAIL_FROM_ADDRESS is not set: emails reach only the owner of the Resend account');
  }
}

/**
 * Optional file attachment shape for `sendEmail`. Mirrors Resend's
 * `Attachment` API (filename + Buffer content). EHR Sub-batch B2 /
 * T3.17 added this surface to ship the prescription PDF inline with
 * the existing structured email body.
 */
export interface EmailAttachment {
  filename: string;
  content: Buffer;
  /** Optional MIME hint; Resend infers from filename when omitted. */
  contentType?: string;
}

/**
 * Send a single transactional email.
 * No-op if RESEND_API_KEY is not set (logs at info, does not throw).
 *
 * @param to - Recipient email address
 * @param subject - Email subject
 * @param text - Plain text body
 * @param correlationId - For logging (metadata only, no PII)
 * @param attachments - Optional file attachments (T3.17 — PDF Rx)
 * @param html - Optional designed body; `text` stays the fallback for plain readers
 * @returns true if sent, false if skipped or failed (log only; caller should not block)
 */
export async function sendEmail(
  to: string,
  subject: string,
  text: string,
  correlationId: string,
  attachments?: EmailAttachment[],
  html?: string
): Promise<boolean> {
  if (!resendClient) {
    logger.info(
      { correlationId, toLength: to.length },
      'Email skipped (RESEND_API_KEY not set)'
    );
    return false;
  }

  try {
    const { data, error } = await resendClient.emails.send({
      from: FROM,
      to: [to],
      subject,
      text,
      ...(html ? { html } : {}),
      // Resend's `attachments` field accepts `{ filename, content }`
      // where `content` may be a Buffer or base64 string. We pass
      // the Buffer directly — Resend's SDK serialises to base64 on
      // the wire. We intentionally don't surface a stream variant
      // here; the PDF service hands us a Buffer already.
      ...(attachments && attachments.length > 0
        ? { attachments: attachments.map((a) => ({
            filename: a.filename,
            content: a.content,
            ...(a.contentType ? { contentType: a.contentType } : {}),
          })) }
        : {}),
    });

    if (error) {
      logger.warn(
        { correlationId, errorMessage: error.message },
        'Email send failed'
      );
      return false;
    }

    logger.info(
      {
        correlationId,
        emailId: data?.id,
        attachmentCount: attachments?.length ?? 0,
      },
      'Email sent'
    );
    return true;
  } catch (err) {
    logger.warn(
      { correlationId, error: err instanceof Error ? err.message : String(err) },
      'Email send error'
    );
    return false;
  }
}

export function isEmailConfigured(): boolean {
  return Boolean(resendClient);
}
