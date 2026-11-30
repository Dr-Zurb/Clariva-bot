/**
 * Send-time phone format for patient WhatsApp and SMS (wam-04, WS-2).
 * Stored numbers are not rewritten. A failed format means "no recipient".
 */

export type FormattedPatientPhone = { ok: true; e164: string } | { ok: false };

const SEPARATORS = /[\s().-]/g;

/**
 * A 10-digit Indian mobile (first digit 6–9) becomes `+91` plus those digits.
 * A leading 0 on that mobile is dropped. Twelve digits starting with 91 get a
 * `+`. A number that already has `+` and a valid country code is kept.
 * Anything else is not a recipient.
 */
export function formatPatientPhone(raw: string | null | undefined): FormattedPatientPhone {
  if (typeof raw !== 'string') return { ok: false };
  const compact = raw.trim().replace(SEPARATORS, '');
  if (!compact) return { ok: false };

  if (compact.startsWith('+')) {
    const digits = compact.slice(1);
    if (!/^[1-9]\d{7,14}$/.test(digits)) return { ok: false };
    return { ok: true, e164: `+${digits}` };
  }

  if (/^0[6-9]\d{9}$/.test(compact)) {
    return { ok: true, e164: `+91${compact.slice(1)}` };
  }

  if (/^91[6-9]\d{9}$/.test(compact)) {
    return { ok: true, e164: `+${compact}` };
  }

  if (/^[6-9]\d{9}$/.test(compact)) {
    return { ok: true, e164: `+91${compact}` };
  }

  return { ok: false };
}

/** Meta `to` is digits and a country code, with no leading +. Empty when not sendable. */
export function toWhatsappRecipient(raw: string): string {
  const formatted = formatPatientPhone(raw);
  if (!formatted.ok) return '';
  return formatted.e164.slice(1);
}
