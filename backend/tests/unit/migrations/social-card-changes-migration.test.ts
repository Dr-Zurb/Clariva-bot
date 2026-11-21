import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(__dirname, '../../../migrations/285_social_card_changes.sql');

describe('285_social_card_changes.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('stores one change per row, caps the card, and publishes the table', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS social_card_changes/);
    expect(sql).toMatch(/REFERENCES social_cards\(id\) ON DELETE CASCADE/);
    expect(sql).toMatch(/turn_id\s+UUID NULL REFERENCES social_card_turns\(id\) ON DELETE SET NULL/);
    expect(sql).toMatch(/added_by\s+TEXT NOT NULL CHECK \(added_by IN \('doctor', 'editor'\)\)/);
    expect(sql).toMatch(/char_length\(body\) BETWEEN 1 AND 200/);
    expect(sql).toMatch(/still_index >= 0 AND still_index <= 5/);
    expect(sql).toMatch(/done_by IS NULL AND done_at IS NULL/);
    expect(sql).toMatch(/cut IS NULL OR cut >= 1/);
    expect(sql).toMatch(/COUNT\(\*\)/);
    expect(sql).toMatch(/>= 30/);
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/CREATE POLICY social_card_changes_select/);
    expect(sql).toMatch(
      /USING \(\s*doctor_id = auth\.uid\(\)\s*OR public\.editor_can_read_social_card_turn\(card_id\)\s*\)/
    );
    expect(sql).toMatch(/ALTER PUBLICATION supabase_realtime ADD TABLE social_card_changes/);
    expect(sql).toMatch(/DROP TABLE IF EXISTS social_card_changes/);
  });

  it('does not add a write policy or rewrite the line check', () => {
    expect(sql).not.toMatch(/FOR INSERT/i);
    expect(sql).not.toMatch(/FOR UPDATE/i);
    expect(sql).not.toMatch(/FOR DELETE/i);
    expect(sql).not.toMatch(/FOR ALL/i);
    expect(sql).not.toMatch(/CREATE OR REPLACE FUNCTION public\.editor_can_read_social_card_turn/);
    expect(sql).not.toMatch(/GRANT EXECUTE[\s\S]*TO anon/);
    expect(sql).not.toMatch(/GRANT EXECUTE[\s\S]*TO authenticated/);
  });
});
