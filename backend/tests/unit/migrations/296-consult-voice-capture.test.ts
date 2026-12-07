/**
 * Content test for migration 296 (browser-recording bvr-08): the consult-voice
 * bucket, the capture record, and the new ledger actions.
 */

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  CONSULT_VOICE_BUCKET,
  CONSULT_VOICE_CAPTURE_STATES,
  isConsultVoiceStateAllowed,
} from '../../../src/types/consult-voice-capture';
import { CONSULT_VOICE_AUDIT_ACTIONS } from '../../../src/types/consultation-recording-audit';

const sql = readFileSync(
  resolve(__dirname, '../../../migrations/296_consult_voice_capture.sql'),
  'utf8',
);

// The SQL without comment lines, so a rule mentioned in prose does not count.
const code = sql
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n');

const table = code.slice(
  code.indexOf('CREATE TABLE IF NOT EXISTS consult_voice_captures'),
  code.indexOf('COMMENT ON TABLE consult_voice_captures'),
);

describe('296_consult_voice_capture.sql', () => {
  describe('bucket (BC-2)', () => {
    it('provisions a private bucket idempotently', () => {
      expect(code).toMatch(/INSERT INTO storage\.buckets \(id, name, public\)/);
      expect(code).toMatch(/'consult-voice',\s*'consult-voice',\s*false/);
      expect(code).toMatch(/ON CONFLICT \(id\) DO NOTHING/);
      expect(code).not.toMatch(/'consult-voice',\s*'consult-voice',\s*true/);
    });

    it('allows audio types only, with a size cap', () => {
      const update = code.slice(code.indexOf('UPDATE storage.buckets'));
      expect(update).toMatch(/file_size_limit = \d+/);
      const types = update.slice(update.indexOf('ARRAY['), update.indexOf(']'));
      const listed = types.match(/'[^']+'/g) ?? [];
      expect(listed.length).toBeGreaterThan(0);
      for (const t of listed) expect(t).toMatch(/^'audio\//);
    });

    it('gives no doctor or patient any storage policy on it', () => {
      expect(code).not.toMatch(/ON storage\.objects/);
      expect(code).not.toMatch(/CREATE POLICY[^;]*consult-voice/);
    });
  });

  describe('capture record', () => {
    it('is one row per consult session', () => {
      expect(table).toMatch(/session_id\s+UUID NOT NULL UNIQUE/);
      expect(table).toMatch(/REFERENCES consultation_sessions\(id\)/);
    });

    it('can store every state the product plan names', () => {
      for (const state of [
        'declined',
        'not_captured',
        'capturing',
        'awaiting_choice',
        'kept',
        'pending_deletion',
        'deleted',
      ]) {
        expect(table).toContain(`'${state}'`);
      }
    });

    it("stores the patient's answer with who, when, notice version and language (BR-3)", () => {
      expect(table).toMatch(/patient_answer\s+TEXT NOT NULL CHECK \(patient_answer IN \('yes', 'no', 'withdrawn'\)\)/);
      expect(table).toMatch(/answered_by\s+TEXT NOT NULL CHECK \(answered_by IN \('patient', 'guardian'\)\)/);
      expect(table).toMatch(/answered_at\s+TIMESTAMPTZ NOT NULL/);
      expect(table).toMatch(/notice_version\s+TEXT NOT NULL/);
      expect(table).toMatch(/notice_language\s+TEXT NOT NULL/);
      expect(table).toMatch(/attestation_version\s+TEXT NULL/);
      expect(table).toMatch(/withdrawn_at\s+TIMESTAMPTZ NULL/);
    });

    it('stores the capture length, size and gaps', () => {
      expect(table).toMatch(/capture_started_at\s+TIMESTAMPTZ/);
      expect(table).toMatch(/capture_ended_at\s+TIMESTAMPTZ/);
      expect(table).toMatch(/duration_seconds\s+INTEGER/);
      expect(table).toMatch(/bytes\s+BIGINT/);
      expect(table).toMatch(/has_gaps\s+BOOLEAN NOT NULL DEFAULT false/);
    });

    it('stores the keep choice, unticked by default, with who, when and the lock (BR-4, BR-5)', () => {
      expect(table).toMatch(/keep\s+BOOLEAN NOT NULL DEFAULT false/);
      expect(table).toMatch(/choice_by\s+UUID NULL/);
      expect(table).toMatch(/choice_at\s+TIMESTAMPTZ NULL/);
      expect(table).toMatch(/choice_locks_at\s+TIMESTAMPTZ NULL/);
    });

    it('cannot say capturing unless the patient said yes (BC-13)', () => {
      const check = table.slice(table.indexOf('consult_voice_captures_answer_matches_state'));
      expect(check).toMatch(/state IN \('capturing', 'awaiting_choice', 'kept'\) AND patient_answer = 'yes'/);
      // capturing appears in no other branch of the check
      const branches = check.slice(0, check.indexOf('),\n')).split(/\bOR\b/);
      const withCapturing = branches.filter((b) => b.includes("'capturing'"));
      expect(withCapturing).toHaveLength(1);
    });

    it('ties declined to a no, and a deletion reason to the facts', () => {
      expect(table).toMatch(/state = 'declined'\s+AND patient_answer = 'no'/);
      expect(table).toMatch(/deleted_reason = 'patient_withdrew' AND patient_answer = 'withdrawn'/);
      expect(table).toMatch(/deleted_reason = 'not_kept' AND patient_answer = 'yes' AND keep = false/);
      expect(table).toMatch(/state <> 'kept' OR keep = true/);
    });

    it('holds no path, name, phone, or free text (BC-3)', () => {
      expect(table).not.toMatch(/\b(storage_uri|path|file_name|name|phone|dob|date_of_birth|note|reason_text)\s+TEXT/i);
    });
  });

  describe('backend types match the SQL', () => {
    it('same bucket and same states', () => {
      expect(code).toContain(`'${CONSULT_VOICE_BUCKET}'`);
      const stateCheck = table.slice(table.indexOf('state                TEXT NOT NULL CHECK'));
      const listed = [...stateCheck.slice(0, stateCheck.indexOf('))')).matchAll(/'([a-z_]+)'/g)].map(
        (m) => m[1],
      );
      expect(listed).toEqual([...CONSULT_VOICE_CAPTURE_STATES]);
    });

    it('the state helper never allows capturing without a yes (BC-13)', () => {
      expect(isConsultVoiceStateAllowed('capturing', 'yes', false)).toBe(true);
      expect(isConsultVoiceStateAllowed('capturing', 'no', false)).toBe(false);
      expect(isConsultVoiceStateAllowed('capturing', 'withdrawn', false)).toBe(false);
      expect(isConsultVoiceStateAllowed('declined', 'yes', false)).toBe(false);
      expect(isConsultVoiceStateAllowed('kept', 'yes', false)).toBe(false);
      expect(isConsultVoiceStateAllowed('kept', 'yes', true)).toBe(true);
      expect(isConsultVoiceStateAllowed('pending_deletion', 'yes', true)).toBe(false);
      expect(isConsultVoiceStateAllowed('pending_deletion', 'withdrawn', true)).toBe(true);
    });
  });

  describe('access', () => {
    it('lets a doctor read only their own consults and leaves writes to the server', () => {
      expect(code).toMatch(/ALTER TABLE consult_voice_captures ENABLE ROW LEVEL SECURITY/);
      expect(code).toMatch(
        /consult_voice_captures_select_own_doctor\s+ON consult_voice_captures FOR SELECT[\s\S]*doctor_id = auth\.uid\(\)/,
      );
      expect(code).not.toMatch(/FOR INSERT/);
      expect(code).not.toMatch(/FOR UPDATE/);
      expect(code).not.toMatch(/FOR DELETE/);
      expect(code).not.toMatch(/FOR ALL/);
      expect(code).not.toMatch(/patient_id = auth\.uid\(\)/);
    });

    it('documents a rollback', () => {
      expect(sql).toMatch(/Rollback/);
      expect(sql).toMatch(/DROP TABLE IF EXISTS consult_voice_captures/);
    });
  });

  describe('ledger actions (BR-10)', () => {
    it('adds every new action idempotently', () => {
      for (const action of [
        'voice_patient_answered',
        'voice_patient_answer_changed',
        'voice_capture_started',
        'voice_capture_stopped',
        'voice_keep_choice_made',
        'voice_keep_choice_changed',
        'voice_deleted_not_kept',
        'voice_deleted_patient_withdrew',
      ]) {
        expect(code).toContain(
          `ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS '${action}';`,
        );
      }
    });

    it('matches the backend type list', () => {
      const added = [...code.matchAll(/ADD VALUE IF NOT EXISTS '([a-z_]+)'/g)].map((m) => m[1]);
      expect(added).toEqual([...CONSULT_VOICE_AUDIT_ACTIONS]);
    });

    it('does not use a new value in the same file', () => {
      const afterAdds = code.slice(code.lastIndexOf('ADD VALUE IF NOT EXISTS'));
      expect(afterAdds).not.toMatch(/INSERT INTO consultation_recording_audit/);
      expect(code).not.toMatch(/INSERT INTO consultation_recording_audit/);
    });
  });
});
