import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const sql = readFileSync(resolve(__dirname, '../../../migrations/288_liora_profile.sql'), 'utf8');

describe('288_liora_profile.sql', () => {
  it('stores city, languages, and claims, and removes them with the account', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS liora_profiles/);
    expect(sql).toMatch(/city\s+TEXT NULL/);
    expect(sql).toMatch(/languages\s+TEXT\[\] NOT NULL DEFAULT '\{\}'/);
    expect(sql).toMatch(/claims\s+TEXT\[\] NOT NULL DEFAULT '\{\}'/);
    expect(sql).toMatch(/REFERENCES auth\.users\(id\) ON DELETE CASCADE/);
    expect(sql).toMatch(/char_length\(city\) <= 80/);
    expect(sql).toMatch(/char_length\(line\) > 40/);
    expect(sql).toMatch(/char_length\(line\) > 160/);
    expect(sql).toMatch(/language_count > 8/);
    expect(sql).toMatch(/claim_count > 12/);
    const table = sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS liora_profiles'), sql.indexOf('COMMENT ON TABLE'));
    expect(table).not.toMatch(/specialty/i);
    expect(table).not.toMatch(/question/i);
  });

  it('lets a doctor read only their own row and leaves writes to the server', () => {
    expect(sql).toMatch(/ALTER TABLE liora_profiles ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/liora_profiles_select_own[\s\S]*doctor_id = auth\.uid\(\)/);
    expect(sql).not.toMatch(/FOR INSERT/);
    expect(sql).not.toMatch(/FOR UPDATE/);
    expect(sql).not.toMatch(/FOR DELETE/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.liora_profile_limits\(\) FROM PUBLIC/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.liora_profile_limits\(\) TO service_role/);
  });
});
