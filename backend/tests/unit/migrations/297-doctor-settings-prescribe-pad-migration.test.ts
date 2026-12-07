/**
 * Content-sanity test for migration 297 (prescribe-pad · pad-01):
 * visit_writing_mode + Prescribe page order and hidden list.
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(
  __dirname,
  '../../../migrations/297_doctor_settings_prescribe_pad.sql',
);

describe('297_doctor_settings_prescribe_pad.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it("adds visit_writing_mode, NOT NULL, default 'soap', limited to soap | prescribe", () => {
    expect(sql).toMatch(
      /ADD COLUMN IF NOT EXISTS visit_writing_mode TEXT NOT NULL DEFAULT 'soap'/,
    );
    expect(sql).toMatch(/CHECK \(visit_writing_mode IN \('soap', 'prescribe'\)\)/);
  });

  it('adds prescribe_section_order as a jsonb array with default []', () => {
    expect(sql).toMatch(
      /ADD COLUMN IF NOT EXISTS prescribe_section_order JSONB NOT NULL DEFAULT '\[\]'::jsonb/,
    );
    expect(sql).toMatch(/jsonb_typeof\(prescribe_section_order\) = 'array'/);
  });

  it('adds prescribe_section_hidden as a jsonb array with default []', () => {
    expect(sql).toMatch(
      /ADD COLUMN IF NOT EXISTS prescribe_section_hidden JSONB NOT NULL DEFAULT '\[\]'::jsonb/,
    );
    expect(sql).toMatch(/jsonb_typeof\(prescribe_section_hidden\) = 'array'/);
  });

  it('can run twice: every constraint is dropped before it is added', () => {
    for (const name of [
      'doctor_settings_visit_writing_mode_check',
      'doctor_settings_prescribe_section_order_is_array',
      'doctor_settings_prescribe_section_hidden_is_array',
    ]) {
      const statements = sql.split(';').map((s) => s.trim());
      const dropAt = statements.findIndex((s) =>
        s.includes(`DROP CONSTRAINT IF EXISTS ${name}`) && !s.startsWith('--'),
      );
      const addAt = statements.findIndex((s) => s.includes(`ADD CONSTRAINT ${name}`));
      expect(dropAt).toBeGreaterThanOrEqual(0);
      expect(addAt).toBeGreaterThan(dropAt);
    }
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
