/**
 * Content-sanity test for migration 299 (prescriptions.objective_custom_sections).
 *
 * prescribe-pad · pad-10
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const MIGRATION_PATH = resolve(
  __dirname,
  '../../../migrations/299_prescriptions_objective_custom_sections.sql',
);

describe('299_prescriptions_objective_custom_sections.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('adds a JSONB NOT NULL column with an empty-array default (idempotent)', () => {
    expect(sql).toMatch(
      /ADD COLUMN IF NOT EXISTS objective_custom_sections JSONB NOT NULL DEFAULT '\[\]'::jsonb/,
    );
  });

  it('drops then adds the array-type constraint (idempotent re-run)', () => {
    expect(sql).toMatch(/DROP CONSTRAINT IF EXISTS prescriptions_objective_custom_sections_is_array/);
    expect(sql).toMatch(/ADD CONSTRAINT prescriptions_objective_custom_sections_is_array/);
    expect(sql).toMatch(/jsonb_typeof\(objective_custom_sections\) = 'array'/);
  });

  it('documents PHI in the column comment', () => {
    expect(sql).toMatch(/COMMENT ON COLUMN prescriptions\.objective_custom_sections IS\s+'PHI/);
  });

  it('does not enable RLS or add policies (inherits migration 026)', () => {
    expect(sql).not.toMatch(/ENABLE ROW LEVEL SECURITY/i);
    expect(sql).not.toMatch(/CREATE POLICY/i);
    expect(sql).toMatch(/RLS unchanged/i);
  });

  it('does not rewrite existing rows', () => {
    expect(sql).not.toMatch(/^\s*UPDATE\s/im);
  });

  it('documents the rollback', () => {
    expect(sql).toMatch(/DROP COLUMN IF EXISTS objective_custom_sections/);
  });
});
