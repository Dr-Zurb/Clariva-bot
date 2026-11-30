import { describe, expect, it } from '@jest/globals';
import { formatPatientPhone, toWhatsappRecipient } from '../../../src/utils/patient-phone';

describe('formatPatientPhone', () => {
  it('adds +91 to a 10-digit Indian mobile', () => {
    expect(formatPatientPhone('9876543210')).toEqual({ ok: true, e164: '+919876543210' });
  });

  it('strips spaces, dashes, parentheses, and a leading 0', () => {
    expect(formatPatientPhone('98765 43210')).toEqual({ ok: true, e164: '+919876543210' });
    expect(formatPatientPhone('98765-43210')).toEqual({ ok: true, e164: '+919876543210' });
    expect(formatPatientPhone('(98765) 43210')).toEqual({ ok: true, e164: '+919876543210' });
    expect(formatPatientPhone('09876543210')).toEqual({ ok: true, e164: '+919876543210' });
    expect(formatPatientPhone('0-98765-43210')).toEqual({ ok: true, e164: '+919876543210' });
  });

  it('keeps a number that already has a country code', () => {
    expect(formatPatientPhone('+919876543210')).toEqual({ ok: true, e164: '+919876543210' });
    expect(formatPatientPhone('+91 98765 43210')).toEqual({ ok: true, e164: '+919876543210' });
    expect(formatPatientPhone('+1 415 555 2671')).toEqual({ ok: true, e164: '+14155552671' });
    expect(formatPatientPhone('+44 7911 123456')).toEqual({ ok: true, e164: '+447911123456' });
  });

  it('adds + to 12 digits that already start with 91', () => {
    expect(formatPatientPhone('919876543210')).toEqual({ ok: true, e164: '+919876543210' });
    expect(toWhatsappRecipient('919876543210')).toBe('919876543210');
  });

  it('rejects anything else', () => {
    expect(formatPatientPhone('')).toEqual({ ok: false });
    expect(formatPatientPhone('   ')).toEqual({ ok: false });
    expect(formatPatientPhone(null)).toEqual({ ok: false });
    expect(formatPatientPhone('5876543210')).toEqual({ ok: false });
    expect(formatPatientPhone('12345')).toEqual({ ok: false });
    expect(formatPatientPhone('+0123456789')).toEqual({ ok: false });
    expect(formatPatientPhone('00919876543210')).toEqual({ ok: false });
    expect(formatPatientPhone('911234567890')).toEqual({ ok: false });
    expect(toWhatsappRecipient('not-a-phone')).toBe('');
  });
});
