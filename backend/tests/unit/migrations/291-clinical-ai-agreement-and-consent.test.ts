import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const sql = readFileSync(
  resolve(__dirname, '../../../migrations/291_clinical_ai_agreement_and_consent.sql'),
  'utf8',
);

describe('291_clinical_ai_agreement_and_consent.sql', () => {
  it('keeps the agreement to a version stamp and a withdrawal time', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS clinical_ai_agreements/);
    expect(sql).toMatch(/agreed_version\s+TEXT NOT NULL CHECK \(agreed_version ~ '\^\[0-9\]\{4\}/);
    expect(sql).toMatch(/withdrawn_at\s+TIMESTAMPTZ NULL/);
    const table = sql.slice(
      sql.indexOf('CREATE TABLE IF NOT EXISTS clinical_ai_agreements'),
      sql.indexOf('COMMENT ON TABLE clinical_ai_agreements'),
    );
    expect(table).not.toMatch(/question/i);
    expect(table).not.toMatch(/\bname\b/i);
  });

  it('stores consent as a version, a purpose, and a capture, with no free text', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS clinical_ai_consents/);
    expect(sql).toMatch(/UNIQUE \(doctor_id, patient_id, purpose\)/);
    expect(sql).toMatch(/purpose IN \('chart', 'teleconsult'\)/);
    expect(sql).toMatch(/capture IN \('join', 'link', 'qr', 'verbal'\)/);
    const table = sql.slice(
      sql.indexOf('CREATE TABLE IF NOT EXISTS clinical_ai_consents'),
      sql.indexOf('COMMENT ON TABLE clinical_ai_consents'),
    );
    expect(table).not.toMatch(/\bname\b/i);
    expect(table).not.toMatch(/note/i);
  });

  it('lets a doctor read only their own rows and leaves writes to the server', () => {
    expect(sql).toMatch(/ALTER TABLE clinical_ai_agreements ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/ALTER TABLE clinical_ai_consents ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/clinical_ai_agreements_select_own[\s\S]*doctor_id = auth\.uid\(\)/);
    expect(sql).toMatch(/clinical_ai_consents_select_own[\s\S]*doctor_id = auth\.uid\(\)/);
    expect(sql).not.toMatch(/FOR INSERT/);
    expect(sql).not.toMatch(/FOR UPDATE/);
    expect(sql).not.toMatch(/FOR DELETE/);
    expect(sql).not.toMatch(/staff/);
  });
});
