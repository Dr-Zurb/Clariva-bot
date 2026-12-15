/**
 * What the approved patient WhatsApp templates take (wam-03, WA-3, WA-14).
 *
 * This must match WhatsApp Manager. Meta rejects a send when the name, the
 * language, or the number of body values differs, so every visit message is
 * built here. Read against the live Axolem account on 14 Dec 2026.
 */

import type { StaticMessageLocale } from './conversation-language';

export type VisitTemplateName =
  | 'visit_booked'
  | 'visit_reminder'
  | 'visit_checkin'
  | 'visit_starting';

/** Languages with templates on the account. Punjabi has none yet, so it reads English. */
export type WhatsappTemplateLanguage = 'en' | 'hi';

export function whatsappTemplateLanguage(locale: StaticMessageLocale): WhatsappTemplateLanguage {
  return locale === 'hi' ? 'hi' : 'en';
}

/**
 * The prescription with the PDF attached. It names only the clinic.
 * Hindi was approved under its own name, unlike the visit templates.
 */
export function rxPdfTemplate(
  locale: StaticMessageLocale,
  clinicName: string
): { templateName: string; language: WhatsappTemplateLanguage; bodyValues: string[] } {
  const language = whatsappTemplateLanguage(locale);
  return {
    templateName: language === 'hi' ? 'rx_ready_pdf_hindi' : 'rx_ready_pdf',
    language,
    bodyValues: [clinicName],
  };
}

/** `visit_starting` names only the clinic. The others name the clinic and the time. */
export function visitTemplate(
  templateName: VisitTemplateName,
  locale: StaticMessageLocale,
  clinicName: string,
  whenLabel: string
): { templateName: VisitTemplateName; language: WhatsappTemplateLanguage; bodyValues: string[] } {
  return {
    templateName,
    language: whatsappTemplateLanguage(locale),
    bodyValues: templateName === 'visit_starting' ? [clinicName] : [clinicName, whenLabel],
  };
}
