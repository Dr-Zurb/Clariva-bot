/**
 * One sender for any approved WhatsApp template (wam-04, WA-2, WA-3).
 *
 * Direct Meta Graph. Never Twilio WhatsApp. Never logs a phone, a template
 * value, a link, a file name, or the access token.
 */

import { env } from '../config/env';
import { logger } from '../config/logger';
import { formatPatientPhone } from '../utils/patient-phone';

const GRAPH_HOST = 'https://graph.facebook.com';
const SEND_TIMEOUT_MS = 10_000;
const DEFAULT_GRAPH_VERSION = 'v21.0';

export interface WhatsappTemplateDocumentHeader {
  link: string;
  filename: string;
}

export interface SendWhatsappTemplateInput {
  to: string;
  templateName: string;
  language: string;
  bodyValues: readonly string[];
  /** Dynamic suffix for the template's first URL button. */
  buttonValue?: string;
  documentHeader?: WhatsappTemplateDocumentHeader;
  correlationId: string;
}

export type WhatsappTemplateSendResult =
  | { outcome: 'accepted'; messageId: string }
  | { outcome: 'rejected'; errorCode: string | null; reason: string };

interface GraphErrorBody {
  error?: {
    message?: string;
    type?: string;
    code?: number;
  };
}

interface GraphSendBody {
  messages?: Array<{ id?: string }>;
}

type TemplateComponent = Record<string, unknown>;

export function isWhatsappTemplateSendingConfigured(): boolean {
  return Boolean(
    env.WHATSAPP_SENDING_ENABLED &&
    env.WHATSAPP_CLOUD_PHONE_NUMBER_ID?.trim() &&
    env.WHATSAPP_CLOUD_ACCESS_TOKEN?.trim()
  );
}

function graphVersion(): string {
  const configured = env.WHATSAPP_GRAPH_API_VERSION?.trim();
  if (configured && /^v\d+\.\d+$/.test(configured)) return configured;
  return DEFAULT_GRAPH_VERSION;
}

function rejected(reason: string, errorCode: string | null = null): WhatsappTemplateSendResult {
  return { outcome: 'rejected', errorCode, reason };
}

function safeTemplateName(name: string): string | null {
  const trimmed = name.trim();
  if (!/^[a-z0-9_]{1,512}$/.test(trimmed)) return null;
  return trimmed;
}

function safeLanguage(language: string): string | null {
  const trimmed = language.trim();
  if (!/^[a-z]{2}(?:_[A-Z]{2})?$/.test(trimmed)) return null;
  return trimmed;
}

function safeParameterText(value: string): boolean {
  return value.length > 0 && !/[\r\n]/.test(value);
}

function buildComponents(input: SendWhatsappTemplateInput): TemplateComponent[] | 'invalid' {
  const components: TemplateComponent[] = [];

  if (input.documentHeader) {
    const link = input.documentHeader.link.trim();
    const filename = input.documentHeader.filename.trim();
    let parsed: URL;
    try {
      parsed = new URL(link);
    } catch {
      return 'invalid';
    }
    if (
      parsed.protocol !== 'https:' ||
      !filename ||
      filename.length > 240 ||
      /[\r\n]/.test(filename)
    ) {
      return 'invalid';
    }
    components.push({
      type: 'header',
      parameters: [
        {
          type: 'document',
          document: { link, filename },
        },
      ],
    });
  }

  if (input.bodyValues.length > 0) {
    if (input.bodyValues.some((value) => !safeParameterText(value))) return 'invalid';
    components.push({
      type: 'body',
      parameters: input.bodyValues.map((text) => ({ type: 'text', text })),
    });
  }

  if (input.buttonValue !== undefined) {
    if (!safeParameterText(input.buttonValue)) return 'invalid';
    components.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: input.buttonValue }],
    });
  }

  return components;
}

function failureReason(err: unknown): 'timeout' | 'network_error' {
  return err instanceof Error && err.name === 'AbortError' ? 'timeout' : 'network_error';
}

async function postTemplate(url: string, token: string, body: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function readGraphError(
  res: Response
): Promise<{ errorCode: string | null; reason: string }> {
  try {
    const errJson = (await res.json()) as GraphErrorBody;
    const code = errJson.error?.code;
    const type = errJson.error?.type;
    const reason = type && /^[A-Za-z0-9_]{1,40}$/.test(type) ? type : 'meta_rejected';
    return {
      errorCode: typeof code === 'number' ? String(code) : null,
      reason,
    };
  } catch {
    return { errorCode: null, reason: 'meta_rejected' };
  }
}

function logOutcome(
  correlationId: string,
  templateName: string | undefined,
  outcome: string,
  reason: string | null,
  errorCode: string | null
): void {
  logger.warn(
    {
      correlationId,
      templateName,
      outcome,
      reason,
      errorCode,
    },
    'WhatsApp template send failed'
  );
}

/**
 * Send one template. Never throws.
 * Accepted carries Meta's message id. Anything else is rejected with a short
 * reason and, when Meta sent one, Meta's error code.
 * One retry on a network error or timeout. A Meta rejection is never retried.
 */
export async function sendWhatsappTemplate(
  input: SendWhatsappTemplateInput
): Promise<WhatsappTemplateSendResult> {
  const templateName = safeTemplateName(input.templateName);
  const language = safeLanguage(input.language);

  if (!isWhatsappTemplateSendingConfigured()) {
    logger.info(
      {
        correlationId: input.correlationId,
        templateName: templateName ?? undefined,
        outcome: 'not_configured',
      },
      'WhatsApp template send skipped (not configured)'
    );
    return rejected('not_configured');
  }

  if (!templateName || !language) {
    logOutcome(input.correlationId, templateName ?? undefined, 'rejected', 'invalid_request', null);
    return rejected('invalid_request');
  }

  const formatted = formatPatientPhone(input.to);
  if (!formatted.ok) {
    logOutcome(input.correlationId, templateName, 'rejected', 'no_recipient', null);
    return rejected('no_recipient');
  }

  const components = buildComponents(input);
  if (components === 'invalid') {
    logOutcome(input.correlationId, templateName, 'rejected', 'invalid_request', null);
    return rejected('invalid_request');
  }

  const phoneNumberId = env.WHATSAPP_CLOUD_PHONE_NUMBER_ID?.trim() ?? '';
  const token = env.WHATSAPP_CLOUD_ACCESS_TOKEN?.trim() ?? '';
  const url = `${GRAPH_HOST}/${graphVersion()}/${encodeURIComponent(phoneNumberId)}/messages`;
  const payload = JSON.stringify({
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: formatted.e164.slice(1),
    type: 'template',
    template: {
      name: templateName,
      language: { code: language },
      ...(components.length > 0 ? { components } : {}),
    },
  });

  let response: Response;
  try {
    try {
      response = await postTemplate(url, token, payload);
    } catch (err: unknown) {
      logger.warn(
        {
          correlationId: input.correlationId,
          templateName,
          outcome: 'retry',
          reason: failureReason(err),
        },
        'WhatsApp template send retrying'
      );
      response = await postTemplate(url, token, payload);
    }
  } catch (err: unknown) {
    const reason = failureReason(err);
    logOutcome(input.correlationId, templateName, 'rejected', reason, null);
    return rejected(reason);
  }

  if (!response.ok) {
    const graph = await readGraphError(response);
    logOutcome(input.correlationId, templateName, 'rejected', graph.reason, graph.errorCode);
    return rejected(graph.reason, graph.errorCode);
  }

  let messageId: string | undefined;
  try {
    const json = (await response.json()) as GraphSendBody;
    messageId = json.messages?.[0]?.id;
  } catch {
    messageId = undefined;
  }

  if (!messageId) {
    logOutcome(input.correlationId, templateName, 'rejected', 'no_message_id', null);
    return rejected('no_message_id');
  }

  logger.info(
    { correlationId: input.correlationId, templateName, outcome: 'accepted' },
    'WhatsApp template sent'
  );
  return { outcome: 'accepted', messageId };
}

/**
 * A short reply inside the 24-hour window. Never logs the text or the number.
 */
export async function sendWhatsappSessionText(input: {
  to: string;
  body: string;
  correlationId: string;
}): Promise<WhatsappTemplateSendResult> {
  if (!isWhatsappTemplateSendingConfigured()) {
    return rejected('not_configured');
  }
  const formatted = formatPatientPhone(input.to);
  if (!formatted.ok) return rejected('no_recipient');
  const text = input.body.trim();
  if (!text || text.length > 1000) return rejected('invalid_request');

  const phoneNumberId = env.WHATSAPP_CLOUD_PHONE_NUMBER_ID?.trim() ?? '';
  const token = env.WHATSAPP_CLOUD_ACCESS_TOKEN?.trim() ?? '';
  const url = `${GRAPH_HOST}/${graphVersion()}/${encodeURIComponent(phoneNumberId)}/messages`;
  const payload = JSON.stringify({
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: formatted.e164.slice(1),
    type: 'text',
    text: { body: text },
  });

  try {
    const response = await postTemplate(url, token, payload);
    if (!response.ok) {
      const graph = await readGraphError(response);
      logOutcome(input.correlationId, 'session_text', 'rejected', graph.reason, graph.errorCode);
      return rejected(graph.reason, graph.errorCode);
    }
    const json = (await response.json()) as GraphSendBody;
    const messageId = json.messages?.[0]?.id;
    if (!messageId) return rejected('no_message_id');
    logger.info(
      { correlationId: input.correlationId, templateName: 'session_text', outcome: 'accepted' },
      'WhatsApp session text sent'
    );
    return { outcome: 'accepted', messageId };
  } catch (err: unknown) {
    const reason = failureReason(err);
    logOutcome(input.correlationId, 'session_text', 'rejected', reason, null);
    return rejected(reason);
  }
}
