import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(__dirname, '../../../migrations/284_social_card_pings.sql');

describe('284_social_card_pings.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('stores a kind and a time, and publishes the table', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS social_card_pings/);
    expect(sql).toMatch(/REFERENCES social_cards\(id\) ON DELETE CASCADE/);
    expect(sql).toMatch(/editor_user_id\s+UUID NULL/);
    expect(sql).toMatch(/kind\s+TEXT NOT NULL CHECK \(kind IN \('file', 'words', 'handoff', 'stage'\)\)/);
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/CREATE POLICY social_card_pings_select/);
    expect(sql).toMatch(
      /USING \(\s*doctor_id = auth\.uid\(\)\s*OR editor_user_id = auth\.uid\(\)\s*\)/
    );
    expect(sql).toMatch(/ALTER PUBLICATION supabase_realtime ADD TABLE social_card_pings/);
    expect(sql).toMatch(/DROP TABLE IF EXISTS social_card_pings/);
  });

  it('does not add a write policy or publish the card', () => {
    expect(sql).not.toMatch(/FOR INSERT/i);
    expect(sql).not.toMatch(/FOR UPDATE/i);
    expect(sql).not.toMatch(/FOR DELETE/i);
    expect(sql).not.toMatch(/FOR ALL/i);
    expect(sql).not.toMatch(/ADD TABLE social_cards/);
    expect(sql).not.toMatch(/editor_can_read_social_card_turn/);
    expect(sql).not.toMatch(/GRANT EXECUTE[\s\S]*TO anon/);
  });
});
