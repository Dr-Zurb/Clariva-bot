import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(__dirname, '../../../migrations/278_clinic_staff_editor.sql');

describe('278_clinic_staff_editor.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('allows an editor role and keeps receptionist and assistant', () => {
    expect(sql).toMatch(/role IN \('receptionist', 'assistant', 'editor'\)/);
  });

  it('lets an editor row have no desk capability', () => {
    expect(sql).toMatch(/role = 'editor'/);
    expect(sql).toMatch(/CARDINALITY\(capabilities\) = 0/);
  });

  it('does not add a policy or a patient-table change', () => {
    expect(sql).not.toMatch(/CREATE POLICY/i);
    expect(sql).not.toMatch(/patient_history_submissions/i);
    expect(sql).not.toMatch(/ENABLE ROW LEVEL SECURITY/i);
  });

  it('does not cap editors the way desk seats are capped', () => {
    expect(sql).not.toMatch(/CREATE UNIQUE INDEX/i);
  });
});
