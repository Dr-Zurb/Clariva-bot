/** Content-sanity test for migration 305: the exam cards a doctor keeps. */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const sql = readFileSync(
  resolve(__dirname, '../../../migrations/305_doctor_settings_exam_cards.sql'),
  'utf8',
);

describe('305_doctor_settings_exam_cards.sql', () => {
  it('adds exam_cards as a jsonb array with default []', () => {
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS exam_cards JSONB NOT NULL DEFAULT '\[\]'::jsonb/);
    expect(sql).toMatch(/jsonb_typeof\(exam_cards\) = 'array'/);
  });

  it('can run twice: the constraint is dropped before it is added', () => {
    const statements = sql.split(';').map((s) => s.trim());
    const dropAt = statements.findIndex(
      (s) =>
        s.includes('DROP CONSTRAINT IF EXISTS doctor_settings_exam_cards_is_array') &&
        !s.startsWith('--'),
    );
    const addAt = statements.findIndex((s) =>
      s.includes('ADD CONSTRAINT doctor_settings_exam_cards_is_array'),
    );
    expect(dropAt).toBeGreaterThanOrEqual(0);
    expect(addAt).toBeGreaterThan(dropAt);
  });

  it('does not rewrite data, widen RLS, or alter existing columns', () => {
    expect(sql).not.toMatch(/^\s*UPDATE\s+doctor_settings/im);
    expect(sql).not.toMatch(/ALTER COLUMN/i);
    expect(sql).not.toMatch(/CREATE POLICY|DROP POLICY|DISABLE ROW LEVEL SECURITY/i);
  });

  it('documents a rollback path and that no patient data is stored', () => {
    expect(sql).toMatch(/Rollback/i);
    expect(sql).toMatch(/No patient data/i);
  });
});
