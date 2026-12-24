/**
 * Content-sanity test for migration 309 (help requests). No live database.
 *
 * @see backend/migrations/309_support_desk.sql
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { SUPPORT_KINDS, SUPPORT_URGENCIES } from '../../../src/types/support';

const code = readFileSync(
  resolve(__dirname, '../../../migrations/309_support_desk.sql'),
  'utf8'
).replace(/--[^\n]*/g, '');

/** The words a column's CHECK allows. */
const allowed = (column: string): string[] =>
  (code.match(new RegExp(`CHECK \\(${column} IN\\s*\\(([^)]*)\\)`))?.[1]?.match(/'(\w+)'/g) ?? []).map(
    (word) => word.slice(1, -1)
  );

describe('309_support_desk.sql', () => {
  it.each(['support_bugs', 'support_requests', 'support_messages'])(
    'creates %s for the server only',
    (table) => {
      expect(code).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${table} `));
      expect(code).toMatch(new RegExp(`ALTER TABLE ${table}\\s+ENABLE ROW LEVEL SECURITY`));
      expect(code).not.toMatch(/CREATE POLICY/);
    }
  );

  it('takes the same kinds and urgencies as the app', () => {
    expect(allowed('kind')).toEqual([...SUPPORT_KINDS]);
    expect(allowed('urgency')).toEqual([...SUPPORT_URGENCIES]);
  });

  it('keeps the photos private', () => {
    expect(code).toMatch(/'support-photos',\s*'support-photos',\s*false/);
  });

  it('lets only the server file a crash', () => {
    expect(code).toMatch(/REVOKE [\s\S]*record_app_crash[\s\S]*FROM PUBLIC/);
    expect(code).toMatch(/GRANT EXECUTE ON FUNCTION public.record_app_crash[\s\S]*TO service_role/);
  });
});
