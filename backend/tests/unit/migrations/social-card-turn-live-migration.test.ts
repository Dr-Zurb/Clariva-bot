import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(__dirname, '../../../migrations/282_social_card_turn_live.sql');

describe('282_social_card_turn_live.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('lets the handed editor who can cut read a line, and publishes the table', () => {
    expect(sql).toMatch(/SECURITY DEFINER/);
    expect(sql).toMatch(/SET search_path = public/);
    expect(sql).toMatch(/staff\.role = 'editor'/);
    expect(sql).toMatch(/staff\.status = 'active'/);
    expect(sql).toMatch(/CARDINALITY\(staff\.capabilities\) = 0/);
    expect(sql).toMatch(/'cut' = ANY \(staff\.capabilities\)/);
    expect(sql).toMatch(/card\.handoff = 'with_editor'/);
    expect(sql).toMatch(/card\.deleted_at IS NULL/);
    expect(sql).toMatch(
      /USING \(\s*doctor_id = auth\.uid\(\)\s*OR public\.editor_can_read_social_card_turn\(card_id\)\s*\)/
    );
    expect(sql).toMatch(/ALTER PUBLICATION supabase_realtime ADD TABLE social_card_turns/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.editor_can_read_social_card_turn\(UUID\) TO authenticated/);
  });

  it('does not widen writes or touch a patient table', () => {
    expect(sql).not.toMatch(/social_card_turns_owner_modify/);
    expect(sql).not.toMatch(/FOR ALL/i);
    expect(sql).not.toMatch(/FOR INSERT/i);
    expect(sql).not.toMatch(/patient_history_submissions/i);
    expect(sql).not.toMatch(/GRANT EXECUTE[\s\S]*TO anon/);
  });
});
