/**
 * Content-sanity test for migration 301 (visit_full template scope, prescribe-pad).
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { RX_TEMPLATE_SCOPE_VALUES } from '../../../src/types/rx-template';

const MIGRATION_PATH = resolve(
  __dirname,
  '../../../migrations/301_doctor_rx_templates_visit_full_scope.sql',
);

describe('301_doctor_rx_templates_visit_full_scope.sql', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');

  it('drops then re-adds the scope CHECK (idempotent)', () => {
    expect(sql).toMatch(/DROP CONSTRAINT IF EXISTS doctor_rx_templates_scope_valid/);
    expect(sql).toMatch(/ADD CONSTRAINT\s+doctor_rx_templates_scope_valid/);
  });

  it('keeps every scope the app knows, and adds visit_full', () => {
    for (const scope of RX_TEMPLATE_SCOPE_VALUES) {
      expect(sql).toContain(`'${scope}'`);
    }
    expect(sql).toContain("'visit_full'");
  });

  it('does not add a new column (the parts ride the existing json columns)', () => {
    expect(sql).not.toMatch(/ADD COLUMN/i);
  });

  it('documents RLS unchanged', () => {
    expect(sql).toMatch(/RLS unchanged/i);
  });
});
