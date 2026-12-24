/**
 * Content-sanity test for migration 312 (posting plans). No live database.
 *
 * @see backend/migrations/312_social_posting_plans.sql
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  PLAN_AUDIENCE_MAX,
  PLAN_LANGUAGE_MAX,
  PLAN_POSTS_MAX,
  PLAN_SERIES_MAX,
  PLAN_TOPICS_MAX,
} from '../../../src/types/social-check-up';

const code = readFileSync(
  resolve(__dirname, '../../../migrations/312_social_posting_plans.sql'),
  'utf8'
).replace(/--[^\n]*/g, '');

describe('312_social_posting_plans.sql', () => {
  it('is for the server only, one row a doctor, gone with the account', () => {
    expect(code).toMatch(/ALTER TABLE social_posting_plans ENABLE ROW LEVEL SECURITY/);
    expect(code).not.toMatch(/CREATE POLICY/);
    expect(code).toMatch(/doctor_id\s+UUID PRIMARY KEY REFERENCES auth\.users\(id\) ON DELETE CASCADE/);
  });

  it('has the same limits as the app', () => {
    expect(code).toContain(`cardinality(topics) BETWEEN 1 AND ${PLAN_TOPICS_MAX}`);
    expect(code).toContain(`posts_per_week BETWEEN 1 AND ${PLAN_POSTS_MAX}`);
    expect(code).toContain(`char_length(audience) <= ${PLAN_AUDIENCE_MAX}`);
    expect(code).toContain(`char_length(language) <= ${PLAN_LANGUAGE_MAX}`);
    expect(code).toContain(`char_length(series) <= ${PLAN_SERIES_MAX}`);
  });
});
