/**
 * Content-sanity test for migration 303 (doctor_handout_folders).
 *
 * Pins the rules the service leans on. No live database.
 *
 * @see backend/migrations/303_doctor_handout_folders.sql
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { HANDOUT_NAME_MAX } from '../../../src/services/doctor-handout-folder-service';

const sql = readFileSync(
  resolve(__dirname, '../../../migrations/303_doctor_handout_folders.sql'),
  'utf8'
);
const code = sql.replace(/--[^\n]*/g, '');

describe('303_doctor_handout_folders.sql', () => {
  it('keeps a folder and a guide inside folders of the same doctor', () => {
    const links = code.match(
      /FOREIGN KEY \((parent_id|folder_id), doctor_id\)\s+REFERENCES doctor_handout_folders \(id, doctor_id\)/g
    );
    expect(links).toHaveLength(2);
    expect(code).toMatch(/UNIQUE \(id, doctor_id\)/);
  });

  it('allows a name once in a place, apart from the trash', () => {
    const index = code.match(/CREATE UNIQUE INDEX[\s\S]*?;/)![0];
    expect(index).toMatch(/COALESCE\(parent_id/);
    expect(index).toMatch(/lower\(name\)/);
    expect(index).toMatch(/WHERE removed_at IS NULL/);
    expect(code).toContain(`char_length(name) BETWEEN 1 AND ${HANDOUT_NAME_MAX}`);
  });

  it('gives signed-in users reading rights only', () => {
    expect(code).toMatch(/ALTER TABLE doctor_handout_folders ENABLE ROW LEVEL SECURITY/);
    const policies = code.match(/CREATE POLICY[\s\S]*?;/g) ?? [];
    expect(policies).toHaveLength(1);
    expect(policies[0]).toMatch(/FOR SELECT\s+USING \(auth\.uid\(\) = doctor_id\)/);
  });
});
