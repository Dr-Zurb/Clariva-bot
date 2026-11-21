import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(__dirname, '../../../migrations/279_social_card_editor_staff.sql');

describe('279_social_card_editor_staff.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('remembers the staff link and drops it when that login is deleted', () => {
    expect(sql).toMatch(/editor_staff_id UUID NULL REFERENCES clinic_staff\(id\) ON DELETE SET NULL/);
  });

  it('allows the link only on a handed Making card', () => {
    expect(sql).toMatch(/handoff = 'with_editor' AND stage = 'making'/);
  });

  it('does not add a policy or a patient-table change', () => {
    expect(sql).not.toMatch(/CREATE POLICY/i);
    expect(sql).not.toMatch(/patient_history_submissions/i);
    expect(sql).not.toMatch(/ENABLE ROW LEVEL SECURITY/i);
  });
});