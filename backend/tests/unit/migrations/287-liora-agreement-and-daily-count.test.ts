import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const sql = readFileSync(
  resolve(__dirname, '../../../migrations/287_liora_agreement_and_daily_count.sql'),
  'utf8'
);

describe('287_liora_agreement_and_daily_count.sql', () => {
  it('keeps the agreement to a version stamp and a withdrawal time', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS liora_agreements/);
    expect(sql).toMatch(/agreed_version\s+TEXT NOT NULL CHECK \(agreed_version ~ '\^\[0-9\]\{4\}/);
    expect(sql).toMatch(/withdrawn_at\s+TIMESTAMPTZ NULL/);
    expect(sql).toMatch(/REFERENCES auth\.users\(id\) ON DELETE CASCADE/);
    const agreementTable = sql.slice(
      sql.indexOf('CREATE TABLE IF NOT EXISTS liora_agreements'),
      sql.indexOf('COMMENT ON TABLE liora_agreements')
    );
    expect(agreementTable).not.toMatch(/question/i);
    expect(agreementTable).not.toMatch(/\bmessage\b/i);
  });

  it('counts asks with an atomic increment and stores no words', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS liora_daily_usage/);
    expect(sql).toMatch(/PRIMARY KEY \(doctor_id, day\)/);
    expect(sql).toMatch(/ON CONFLICT \(doctor_id, day\) DO UPDATE/);
    expect(sql).toMatch(/asks = liora_daily_usage\.asks \+ 1/);
    const usageTable = sql.slice(
      sql.indexOf('CREATE TABLE IF NOT EXISTS liora_daily_usage'),
      sql.indexOf('COMMENT ON TABLE liora_daily_usage')
    );
    expect(usageTable).not.toMatch(/\bTEXT\b/);
  });

  it('lets a doctor read only their own rows and leaves writes to the server', () => {
    expect(sql).toMatch(/ALTER TABLE liora_agreements ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/ALTER TABLE liora_daily_usage ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/liora_agreements_select_own[\s\S]*doctor_id = auth\.uid\(\)/);
    expect(sql).toMatch(/liora_daily_usage_select_own[\s\S]*doctor_id = auth\.uid\(\)/);
    expect(sql).not.toMatch(/FOR INSERT/);
    expect(sql).not.toMatch(/FOR UPDATE/);
    expect(sql).not.toMatch(/FOR DELETE/);
    expect(sql).not.toMatch(/staff/);
  });

  it('keeps the count function on the service role', () => {
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.liora_count_ask\(uuid, date, integer, integer\) FROM PUBLIC/);
    expect(sql).toMatch(/FROM anon, authenticated/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.liora_count_ask\(uuid, date, integer, integer\) TO service_role/);
  });
});
