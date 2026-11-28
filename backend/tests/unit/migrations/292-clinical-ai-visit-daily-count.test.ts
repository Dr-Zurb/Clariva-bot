import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const sql = readFileSync(
  resolve(__dirname, '../../../migrations/292_clinical_ai_visit_daily_count.sql'),
  'utf8',
);

describe('292_clinical_ai_visit_daily_count.sql', () => {
  it('counts visit asks as numbers only, apart from Today', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS clinical_ai_daily_usage/);
    expect(sql).not.toMatch(/liora_daily_usage/);
    const table = sql.slice(
      sql.indexOf('CREATE TABLE IF NOT EXISTS clinical_ai_daily_usage'),
      sql.indexOf('COMMENT ON TABLE clinical_ai_daily_usage'),
    );
    expect(table).toMatch(/asks\s+INTEGER NOT NULL DEFAULT 0/);
    expect(table).toMatch(/tokens_sent/);
    expect(table).toMatch(/tokens_received/);
    expect(table).toMatch(/REFERENCES auth\.users\(id\) ON DELETE CASCADE/);
    expect(table).not.toMatch(/question/i);
    expect(table).not.toMatch(/\bname\b/i);
    expect(table).not.toMatch(/patient/i);
  });

  it('adds one ask in one statement and leaves writes to the service role', () => {
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.clinical_ai_count_ask/);
    expect(sql).toMatch(/ON CONFLICT \(doctor_id, day\) DO UPDATE/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.clinical_ai_count_ask\(uuid, date, integer, integer\) TO service_role/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.clinical_ai_count_ask\(uuid, date, integer, integer\) FROM anon, authenticated/);
  });

  it('lets a doctor read only their own rows', () => {
    expect(sql).toMatch(/ALTER TABLE clinical_ai_daily_usage ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/clinical_ai_daily_usage_select_own[\s\S]*doctor_id = auth\.uid\(\)/);
    expect(sql).not.toMatch(/FOR INSERT/);
    expect(sql).not.toMatch(/FOR UPDATE/);
    expect(sql).not.toMatch(/FOR DELETE/);
    expect(sql).not.toMatch(/staff/);
  });
});
