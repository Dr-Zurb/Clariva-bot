import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(__dirname, '../../../migrations/286_social_card_rounds.sql');

describe('286_social_card_rounds.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('stores one step per row and publishes the timeline', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS social_card_timeline/);
    expect(sql).toMatch(/REFERENCES social_cards\(id\) ON DELETE CASCADE/);
    expect(sql).toMatch(
      /step IN \('handed', 'cut', 'sent', 'doctor_file', 'ready', 'taken_back'\)/
    );
    expect(sql).toMatch(/actor IN \('doctor', 'editor'\)/);
    expect(sql).toMatch(/WHERE step = 'sent'/);
    expect(sql).toMatch(/WHERE step = 'cut'/);
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/CREATE POLICY social_card_timeline_select/);
    expect(sql).toMatch(
      /USING \(\s*doctor_id = auth\.uid\(\)\s*OR public\.editor_can_read_social_card_turn\(card_id\)\s*\)/
    );
    expect(sql).toMatch(/ALTER PUBLICATION supabase_realtime ADD TABLE social_card_timeline/);
    expect(sql).toMatch(/DROP TABLE IF EXISTS social_card_timeline/);
  });

  it('adds the rounds number, the row round, the line cut, and both caps', () => {
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS rounds_included INTEGER NULL/);
    expect(sql).toMatch(/role = 'editor' AND rounds_included BETWEEN 1 AND 10/);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS round INTEGER NULL/);
    expect(sql).toMatch(/round IS NULL OR round >= 0/);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS cut INTEGER NULL/);
    expect(sql).toMatch(/cut IS NULL OR cut >= 1/);
    expect(sql).toMatch(/>= 30/);
    expect(sql).toMatch(/>= 150/);
    expect(sql).toMatch(/round IS NOT DISTINCT FROM NEW\.round/);
  });

  it('seeds cards already handed and folded rows', () => {
    expect(sql).toMatch(/handoff = 'with_editor'/);
    expect(sql).toMatch(/'handed', 'doctor'/);
    expect(sql).toMatch(/'cut', 1, true, 'editor'/);
    expect(sql).toMatch(/SET round = cut/);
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
