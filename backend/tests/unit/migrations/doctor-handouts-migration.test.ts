/**
 * Content-sanity test for migration 302 (doctor_handouts).
 *
 * Pins the rules the service leans on. No live database.
 *
 * @see backend/migrations/302_doctor_handouts.sql
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  HANDOUT_FILE_TYPES,
  HANDOUT_VIDEO_MAX_BYTES,
} from '../../../src/services/doctor-handout-service';

const read = (file: string): string =>
  readFileSync(resolve(__dirname, '../../../migrations', file), 'utf8').replace(/--[^\n]*/g, '');
const code = read('302_doctor_handouts.sql');

describe('302_doctor_handouts.sql', () => {
  it.each([
    'doctor_handouts',
    'doctor_handout_versions',
    'prescription_handouts',
    'handout_share_links',
  ])('creates %s with row security on', (table) => {
    expect(code).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${table} `));
    expect(code).toMatch(new RegExp(`ALTER TABLE ${table}\\s+ENABLE ROW LEVEL SECURITY`));
  });

  it('keeps one row per version, per guide at a visit, and per prescription link', () => {
    expect(code).toMatch(/UNIQUE \(handout_id, version\)/);
    expect(code).toMatch(/UNIQUE \(prescription_id, handout_id\)/);
    expect(code).toMatch(/prescription_id\s+UUID NOT NULL UNIQUE/);
  });

  it('gives signed-in users reading rights only, and none on the link codes', () => {
    const policies = code.match(/CREATE POLICY[\s\S]*?;/g) ?? [];
    expect(policies).toHaveLength(3);
    for (const policy of policies) {
      expect(policy).toMatch(/FOR SELECT/);
      expect(policy).not.toMatch(/handout_share_links/);
    }
  });

  it('keeps the files private', () => {
    expect(code).toMatch(/'doctor-handouts',\s*'doctor-handouts',\s*false/);
  });
});

describe('304_handout_videos.sql', () => {
  const videos = read('304_handout_videos.sql');

  it('lets in what the service lets in, in this bucket only', () => {
    const limit = Number(videos.match(/file_size_limit = (\d+)/)?.[1]);
    expect(limit).toBeGreaterThanOrEqual(HANDOUT_VIDEO_MAX_BYTES);
    const types = [...videos.matchAll(/'([a-z]+\/[a-z0-9]+)'/g)].map((match) => match[1]);
    expect(types.sort()).toEqual([...HANDOUT_FILE_TYPES].sort());
    expect(videos.match(/UPDATE/g)).toHaveLength(1);
    expect(videos).toMatch(/WHERE id = 'doctor-handouts';/);
    expect(videos).not.toMatch(/public/);
  });
});
