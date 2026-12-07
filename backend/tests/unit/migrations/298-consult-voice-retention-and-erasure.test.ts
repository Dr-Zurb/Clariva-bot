/**
 * Content test for migration 298 (browser-recording bvr-18): the two new
 * deletion reasons for kept voice, the erasure request, the complaint or
 * claim hold, and the new ledger actions.
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

import { CONSULT_VOICE_HOLD_REASONS } from '../../../src/types/consult-voice-capture';
import { CONSULT_VOICE_ERASURE_AUDIT_ACTIONS } from '../../../src/types/consultation-recording-audit';

const sql = readFileSync(
  resolve(__dirname, '../../../migrations/298_consult_voice_retention_and_erasure.sql'),
  'utf8',
);

const code = sql
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n');

function constraint(name: string): string {
  const start = code.indexOf(`ADD CONSTRAINT ${name} CHECK`);
  expect(start).toBeGreaterThan(-1);
  return code.slice(start, code.indexOf(');', start) + 2);
}

describe('298_consult_voice_retention_and_erasure.sql', () => {
  it('adds the four erasure columns, idempotently', () => {
    for (const col of ['erasure_requested_at', 'erasure_request_source', 'erasure_hold_at', 'erasure_hold_reason']) {
      expect(code).toMatch(new RegExp(`ADD COLUMN IF NOT EXISTS ${col}\\b`));
    }
    expect(code).toMatch(/erasure_request_source IN \('patient_request', 'account_deletion'\)/);
    const holdReasons = CONSULT_VOICE_HOLD_REASONS.map((r) => `'${r}'`).join(', ');
    expect(code).toContain(`erasure_hold_reason IN (${holdReasons})`);
  });

  it('a hold is only ever on a kept record, so a held record cannot become deleted', () => {
    const hold = constraint('consult_voice_captures_erasure_hold');
    expect(hold).toMatch(/\(erasure_hold_at IS NULL\) = \(erasure_hold_reason IS NULL\)/);
    expect(hold).toMatch(/erasure_hold_at IS NULL OR state = 'kept'/);
  });

  it('a request only on a record with a file; pending_deletion stays allowed so bvr-14 can still lock', () => {
    const req = constraint('consult_voice_captures_erasure_request');
    expect(req).toMatch(/\(erasure_requested_at IS NULL\) = \(erasure_request_source IS NULL\)/);
    expect(req).toMatch(/state IN \('awaiting_choice', 'kept', 'pending_deletion', 'deleted'\)/);
  });

  it('the new reasons apply to kept records only; the 296 reasons keep their rules', () => {
    expect(code).toMatch(/DROP CONSTRAINT IF EXISTS consult_voice_captures_deleted_reason_check/);
    expect(constraint('consult_voice_captures_deleted_reason_check')).toMatch(
      /deleted_reason IN \('not_kept', 'patient_withdrew', 'retention_expired', 'patient_erasure'\)/,
    );
    const deleted = constraint('consult_voice_captures_deleted');
    expect(deleted).toMatch(/deleted_reason = 'patient_withdrew' AND patient_answer = 'withdrawn'/);
    expect(deleted).toMatch(/deleted_reason = 'not_kept' AND patient_answer = 'yes' AND keep = false/);
    expect(deleted).toMatch(/deleted_reason = 'retention_expired' AND patient_answer = 'yes' AND keep = true/);
    expect(deleted).toMatch(/deleted_reason = 'patient_erasure' AND patient_answer = 'yes' AND keep = true\s+AND erasure_requested_at IS NOT NULL/);
  });

  it('does not touch the state rule: a kept record still cannot be pending_deletion', () => {
    expect(code).not.toMatch(/consult_voice_captures_answer_matches_state/);
    expect(code).not.toMatch(/consult_voice_captures_choice\b/);
  });

  it('adds exactly the five ledger actions the code writes, last in the file', () => {
    const added = [...code.matchAll(/ADD VALUE IF NOT EXISTS '([a-z_]+)'/g)].map((m) => m[1]);
    expect(added).toEqual([...CONSULT_VOICE_ERASURE_AUDIT_ACTIONS]);
    // Not used in the same transaction they are added in.
    const afterAdds = code.slice(code.lastIndexOf('ADD VALUE IF NOT EXISTS'));
    for (const action of CONSULT_VOICE_ERASURE_AUDIT_ACTIONS) {
      expect(afterAdds.replace(/COMMENT ON TYPE[\s\S]*$/, '')).not.toMatch(new RegExp(`'${action}'[^;]*;[\\s\\S]*'${action}'`));
    }
  });

  it('holds no free text, path or name column', () => {
    expect(code).not.toMatch(/ADD COLUMN IF NOT EXISTS \w*(note|path|name|text|comment)\w*/i);
  });
});
