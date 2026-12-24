import { describe, expect, it } from '@jest/globals';
import { buildPrescriptionEmail } from '../../../src/utils/prescription-email';

const base = { senderName: 'Dr Test', attachedFiles: 0, notAttached: 0 };

describe('the prescription email', () => {
  it('says the prescription is attached and has nothing to click', () => {
    const { html, text } = buildPrescriptionEmail(base);

    for (const body of [html, text]) {
      expect(body).toMatch(/attached as a PDF/i);
      expect(body).not.toMatch(/<a |https?:|from your doctor/);
    }
  });

  it('says how many files came with it', () => {
    const one = buildPrescriptionEmail({ ...base, attachedFiles: 1 });
    const two = buildPrescriptionEmail({ ...base, attachedFiles: 2 });

    for (const body of [one.html, one.text]) expect(body).toContain('1 file from your doctor');
    for (const body of [two.html, two.text]) expect(body).toContain('2 files from your doctor');
  });

  it('tells the patient when something could not be attached', () => {
    const { html, text } = buildPrescriptionEmail({ ...base, notAttached: 1 });

    for (const body of [html, text]) {
      expect(body).toContain('1 more item from your doctor, such as a video, could not be attached');
      expect(body).toContain('Please ask your clinic.');
    }
  });

  it('shows a clinic name as text, never as markup', () => {
    const { html } = buildPrescriptionEmail({ ...base, senderName: '<b>A & B</b>' });

    expect(html).toContain('&lt;b&gt;A &amp; B&lt;/b&gt;');
    expect(html).not.toContain('<b>A');
  });

  it('starts with a capital when the clinic has no name', () => {
    expect(buildPrescriptionEmail({ ...base, senderName: 'your doctor' }).text).toMatch(/^Your doctor has sent/);
  });
});
