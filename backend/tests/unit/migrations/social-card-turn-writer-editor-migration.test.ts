import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(
  __dirname,
  '../../../migrations/280_social_card_turn_writer_editor.sql'
);

describe('280_social_card_turn_writer_editor.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('lets a line be the doctor or the editor', () => {
    expect(sql).toMatch(/DROP CONSTRAINT IF EXISTS social_card_turns_writer/);
    expect(sql).toMatch(/CHECK \(writer IN \('doctor', 'editor'\)\)/);
  });

  it('does not recreate the column, add a policy, or touch a patient table', () => {
    expect(sql).not.toMatch(/ADD COLUMN/i);
    expect(sql).not.toMatch(/CREATE POLICY/i);
    expect(sql).not.toMatch(/patient_history_submissions/i);
    expect(sql).not.toMatch(/ENABLE ROW LEVEL SECURITY/i);
  });
});
