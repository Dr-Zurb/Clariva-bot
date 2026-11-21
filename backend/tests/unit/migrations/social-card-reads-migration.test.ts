import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(__dirname, '../../../migrations/283_social_card_reads.sql');

describe('283_social_card_reads.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('stores one read time per side and publishes the table', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS social_card_reads/);
    expect(sql).toMatch(/REFERENCES social_cards\(id\) ON DELETE CASCADE/);
    expect(sql).toMatch(/reader\s+TEXT NOT NULL CHECK \(reader IN \('doctor', 'editor'\)\)/);
    expect(sql).toMatch(/notified_at\s+TIMESTAMPTZ NULL/);
    expect(sql).toMatch(/PRIMARY KEY \(card_id, reader\)/);
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/CREATE POLICY social_card_reads_select/);
    expect(sql).toMatch(
      /USING \(\s*doctor_id = auth\.uid\(\)\s*OR public\.editor_can_read_social_card_turn\(card_id\)\s*\)/
    );
    expect(sql).toMatch(/ALTER PUBLICATION supabase_realtime ADD TABLE social_card_reads/);
  });

  it('does not add a write policy or rewrite the line check', () => {
    expect(sql).not.toMatch(/FOR INSERT/i);
    expect(sql).not.toMatch(/FOR UPDATE/i);
    expect(sql).not.toMatch(/FOR DELETE/i);
    expect(sql).not.toMatch(/FOR ALL/i);
    expect(sql).not.toMatch(/CREATE OR REPLACE FUNCTION/i);
    expect(sql).not.toMatch(/social_card_turns/);
    expect(sql).not.toMatch(/GRANT EXECUTE[\s\S]*TO anon/);
  });
});
