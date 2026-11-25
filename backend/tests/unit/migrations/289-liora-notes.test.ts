import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const sql = readFileSync(resolve(__dirname, '../../../migrations/289_liora_notes.sql'), 'utf8');

describe('289_liora_notes.sql', () => {
  it('stores one line per note and removes the rows with the account', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS liora_notes/);
    expect(sql).toMatch(/line\s+TEXT NOT NULL/);
    expect(sql).toMatch(/REFERENCES auth\.users\(id\) ON DELETE CASCADE/);
    expect(sql).toMatch(/char_length\(line\) <= 160/);
    expect(sql).toMatch(/existing >= 20/);
    const table = sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS liora_notes'), sql.indexOf('COMMENT ON TABLE'));
    expect(table).not.toMatch(/question/i);
    expect(table).not.toMatch(/patient/i);
  });

  it('lets a doctor read only their own rows and leaves writes to the server', () => {
    expect(sql).toMatch(/ALTER TABLE liora_notes ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/liora_notes_select_own[\s\S]*doctor_id = auth\.uid\(\)/);
    expect(sql).not.toMatch(/FOR INSERT/);
    expect(sql).not.toMatch(/FOR UPDATE/);
    expect(sql).not.toMatch(/FOR DELETE/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.liora_note_limit\(\) FROM PUBLIC/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.liora_note_limit\(\) TO service_role/);
  });
});
