-- ============================================================================
-- 296_consult_voice_capture.sql
-- browser-recording · bvr-08 (Phase 2)
-- Date: 2026-12-06
-- ============================================================================
-- Purpose:
--   Consult voice recorded in the doctor's browser (BR-1) needs a private
--   place to live and a record of what happened to it.
--
--   1. Bucket `consult-voice`. Private. Audio only. No doctor or patient
--      can read, list, write, or delete in it (BC-2). Only the server
--      touches it. Object keys hold ids and numbers only (BC-3): the first
--      folder is the consultation session id. bvr-09 fixes the rest of
--      the path.
--
--   2. Table `consult_voice_captures`. One row per consult session:
--        - the patient's answer for this consult (BR-3): yes, no, or a yes
--          changed to no; when; who answered (patient or guardian); the
--          notice version and language shown; and the doctor's
--          attestation version in force;
--        - the capture: started, ended, length, size, gaps;
--        - the doctor's keep choice (BR-4), who and when, and when the
--          choice locks: 24 hours after the consult ends (BR-5, BC-8);
--        - what happened to the file: kept, or deleted and why (BR-6).
--      No row means nothing was captured. Old sessions need no backfill.
--      The file itself is listed in `recording_artifact_index` (BC-7),
--      kind `consult_voice`. This table holds no path.
--
--   3. New ledger actions on `consultation_recording_audit` (BR-10).
--      Pause and resume keep using `recording_paused` / `recording_resumed`
--      (BR-12). `recording_started` / `recording_stopped` stay reserved
--      for the old Twilio path, so the browser path gets its own names.
--
-- Hard rules:
--   - A doctor reads the capture state of their own consults only.
--     No write policy. The service role writes.
--   - "capturing" is impossible unless the patient's answer is yes (BC-13).
--   - No name, phone, date of birth, file path, or free text in any row.
--   - The owner reviews and applies this file. Do not apply it from code.
--
-- Provisional until bvr-03 reports:
--   The MIME list and the size cap below cover every format the browsers
--   in scope may produce. At ~32 kbps two hours (BC-11) is ~29 MB; the
--   server-built file at 48 kbps is ~43 MB. 100 MB leaves room for a
--   browser that ignores the requested bitrate. Narrow both with a
--   forward migration once bvr-03 measures the real formats and sizes.
--   Uploads must send the bare MIME type (no `;codecs=` parameter).
--
-- ENUM note:
--   The new `recording_audit_action` values are added but not used in this
--   file, so `ALTER TYPE … ADD VALUE` is safe inside the migration's
--   transaction (same pattern as 071).
--
-- Rollback (document only; do not run once rows or objects exist):
--   DROP POLICY IF EXISTS consult_voice_captures_select_own_doctor
--     ON consult_voice_captures;
--   DROP TRIGGER IF EXISTS consult_voice_captures_updated_at
--     ON consult_voice_captures;
--   DROP TABLE IF EXISTS consult_voice_captures;
--   -- Bucket: delete only after confirming it holds zero objects:
--   --   DELETE FROM storage.buckets WHERE id = 'consult-voice';
--   -- ENUM values cannot be dropped; leave them (see 071).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Bucket
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('consult-voice', 'consult-voice', false)
ON CONFLICT (id) DO NOTHING;

-- Set in SQL (as 256 does), so no dashboard step is needed.
UPDATE storage.buckets
   SET file_size_limit = 104857600, -- 100 MB, provisional (see header)
       allowed_mime_types = ARRAY[
         'audio/webm',
         'audio/mp4',
         'audio/ogg'
       ]
 WHERE id = 'consult-voice';

-- No storage.objects policy for this bucket. RLS on storage.objects then
-- denies every non-service caller: no SELECT, no list, no INSERT, no
-- UPDATE, no DELETE (BC-2). Uploads go through server-minted signed
-- upload URLs for one fixed path each (BC-1, bvr-09).

-- ----------------------------------------------------------------------------
-- 2. Capture record
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consult_voice_captures (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- One record per consult session. CASCADE is safe: the file is guarded
  -- by recording_artifact_index (ON DELETE RESTRICT), so a session that
  -- still has a file cannot be removed out from under it.
  session_id           UUID NOT NULL UNIQUE
                         REFERENCES consultation_sessions(id) ON DELETE CASCADE,

  -- State of the voice for this consult.
  --   declined          patient said no; nothing captured
  --   not_captured      patient said yes (or withdrew before any capture);
  --                     nothing captured yet, or at all
  --   capturing         the doctor's browser is capturing now
  --   awaiting_choice   consult ended; file held until choice_locks_at;
  --                     the doctor may change the tick until then
  --   kept              choice locked with keep = true; part of the record
  --   pending_deletion  choice locked with keep = false, or the patient
  --                     withdrew; the clean-up job deletes the file
  --   deleted           the file is gone from storage
  state                TEXT NOT NULL CHECK (state IN (
                         'declined',
                         'not_captured',
                         'capturing',
                         'awaiting_choice',
                         'kept',
                         'pending_deletion',
                         'deleted'
                       )),

  -- The patient's answer for this consult (BR-3). The doctor's tick is
  -- not the patient's consent.
  patient_answer       TEXT NOT NULL CHECK (patient_answer IN ('yes', 'no', 'withdrawn')),
  answered_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  answered_by          TEXT NOT NULL CHECK (answered_by IN ('patient', 'guardian')),
  notice_version       TEXT NOT NULL CHECK (notice_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  notice_language      TEXT NOT NULL CHECK (notice_language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$'),
  -- Doctor attestation version in force when the patient answered.
  -- Same free-form owner version string as doctor_recording_attestation
  -- (210). NULL when no attestation applied.
  attestation_version  TEXT NULL CHECK (
                         attestation_version IS NULL
                         OR char_length(attestation_version) BETWEEN 1 AND 40
                       ),
  -- Set when a yes became a no (BC-14).
  withdrawn_at         TIMESTAMPTZ NULL,

  -- The capture.
  capture_started_at   TIMESTAMPTZ NULL,
  capture_ended_at     TIMESTAMPTZ NULL,
  duration_seconds     INTEGER NULL CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 0 AND 86400),
  bytes                BIGINT  NULL CHECK (bytes IS NULL OR bytes >= 0),
  has_gaps             BOOLEAN NOT NULL DEFAULT false,
  gap_seconds          INTEGER NULL CHECK (gap_seconds IS NULL OR gap_seconds >= 0),

  -- The doctor's choice (BR-4: unticked by default; BR-5: locks 24 hours
  -- after the consult ends, BC-8). choice_by NULL means nobody ticked or
  -- unticked; the default (not kept) stands. choice_by is the doctor's
  -- auth.users id with no foreign key, like consultation_recording_audit
  -- .action_by (064), so the record outlives an account deletion.
  keep                 BOOLEAN NOT NULL DEFAULT false,
  choice_by            UUID NULL,
  choice_at            TIMESTAMPTZ NULL,
  choice_locks_at      TIMESTAMPTZ NULL,

  -- Deletion (BR-6: not kept means deleted for real).
  deleted_at           TIMESTAMPTZ NULL,
  deleted_reason       TEXT NULL CHECK (deleted_reason IS NULL OR deleted_reason IN ('not_kept', 'patient_withdrew')),

  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- No yes, no capture (BC-13). A no means declined; declined means no.
  CONSTRAINT consult_voice_captures_answer_matches_state CHECK (
    (state = 'declined'        AND patient_answer = 'no')
    OR (state = 'not_captured'     AND patient_answer IN ('yes', 'withdrawn'))
    OR (state IN ('capturing', 'awaiting_choice', 'kept') AND patient_answer = 'yes')
    OR (state = 'pending_deletion' AND (
          (patient_answer = 'yes' AND keep = false)
          OR patient_answer = 'withdrawn'))
    OR (state = 'deleted'          AND patient_answer IN ('yes', 'withdrawn'))
  ),

  -- A withdrawal has a time, and only a withdrawal has one.
  CONSTRAINT consult_voice_captures_withdrawn_at CHECK (
    (patient_answer = 'withdrawn') = (withdrawn_at IS NOT NULL)
  ),

  -- Declined never captured. Capturing has a start. Every later state
  -- with a file has an end.
  CONSTRAINT consult_voice_captures_capture_times CHECK (
    (state <> 'declined' OR capture_started_at IS NULL)
    AND (state <> 'capturing' OR (capture_started_at IS NOT NULL AND capture_ended_at IS NULL))
    AND (state NOT IN ('awaiting_choice', 'kept')
         OR (capture_started_at IS NOT NULL AND capture_ended_at IS NOT NULL))
    AND (capture_ended_at IS NULL OR capture_started_at IS NOT NULL)
    AND (capture_ended_at IS NULL OR capture_ended_at >= capture_started_at)
  ),

  -- Waiting for the choice needs the lock time. Kept needs keep = true.
  CONSTRAINT consult_voice_captures_choice CHECK (
    (state NOT IN ('awaiting_choice', 'kept', 'pending_deletion', 'deleted')
       OR patient_answer = 'withdrawn'
       OR choice_locks_at IS NOT NULL)
    AND (state <> 'kept' OR keep = true)
    AND ((choice_by IS NULL) = (choice_at IS NULL))
  ),

  -- Deleted has a time and a reason, and nothing else does. The reason
  -- matches the facts: a withdrawal is always patient_withdrew; not_kept
  -- only when the tick was off.
  CONSTRAINT consult_voice_captures_deleted CHECK (
    ((state = 'deleted') = (deleted_at IS NOT NULL))
    AND ((state = 'deleted') = (deleted_reason IS NOT NULL))
    AND (deleted_reason IS NULL
         OR (deleted_reason = 'patient_withdrew' AND patient_answer = 'withdrawn')
         OR (deleted_reason = 'not_kept' AND patient_answer = 'yes' AND keep = false))
  )
);

COMMENT ON TABLE consult_voice_captures IS
  'browser-recording bvr-08. One row per consult session: the patient''s answer, the capture, the doctor''s keep choice and its lock time, and whether the file was kept or deleted. No row means nothing was captured. No path, no name, no free text. The file is listed in recording_artifact_index (kind consult_voice). Service role writes; a doctor reads their own consults.';
COMMENT ON COLUMN consult_voice_captures.state IS
  'declined | not_captured | capturing | awaiting_choice | kept | pending_deletion | deleted. capturing requires patient_answer = yes (BC-13).';
COMMENT ON COLUMN consult_voice_captures.patient_answer IS
  'The patient''s answer for this consult: yes, no, or withdrawn (a yes changed to no during the call, BC-14). Not the doctor''s tick.';
COMMENT ON COLUMN consult_voice_captures.answered_by IS
  'patient, or guardian when a parent or guardian answered for a child (BR-3).';
COMMENT ON COLUMN consult_voice_captures.notice_version IS
  'Version of the notice shown with the question. A date stamp the server chooses.';
COMMENT ON COLUMN consult_voice_captures.notice_language IS
  'Language code the question was shown in, for example en or hi.';
COMMENT ON COLUMN consult_voice_captures.attestation_version IS
  'Doctor attestation version in force when the patient answered. NULL when none applied.';
COMMENT ON COLUMN consult_voice_captures.keep IS
  'The doctor''s tick. false by default (BR-4). Read with choice_locks_at: before the lock the doctor may change it.';
COMMENT ON COLUMN consult_voice_captures.choice_locks_at IS
  'When the keep choice locks: 24 hours after the consult ends (BC-8), not after the doctor looks at it. The service sets it from consultation_sessions.actual_ended_at.';
COMMENT ON COLUMN consult_voice_captures.deleted_reason IS
  'not_kept or patient_withdrew. Set together with deleted_at when the clean-up job removes the file (bvr-14).';

-- Clean-up job scan (bvr-14): files waiting for the lock, or past it.
CREATE INDEX IF NOT EXISTS idx_consult_voice_captures_due
  ON consult_voice_captures(choice_locks_at)
  WHERE state IN ('awaiting_choice', 'pending_deletion');

-- Fail-safe sweep (BC-10): a capture left in "capturing" by a closed tab.
CREATE INDEX IF NOT EXISTS idx_consult_voice_captures_capturing
  ON consult_voice_captures(capture_started_at)
  WHERE state = 'capturing';

DROP TRIGGER IF EXISTS consult_voice_captures_updated_at
  ON consult_voice_captures;
CREATE TRIGGER consult_voice_captures_updated_at
  BEFORE UPDATE ON consult_voice_captures
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ----------------------------------------------------------------------------
-- 3. Access: a doctor reads the capture state of their own consults.
--    No write policy; the service role writes.
-- ----------------------------------------------------------------------------
ALTER TABLE consult_voice_captures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS consult_voice_captures_select_own_doctor
  ON consult_voice_captures;
CREATE POLICY consult_voice_captures_select_own_doctor
  ON consult_voice_captures FOR SELECT
  USING (
    session_id IN (
      SELECT id FROM consultation_sessions
      WHERE doctor_id = auth.uid()
    )
  );

COMMENT ON POLICY consult_voice_captures_select_own_doctor ON consult_voice_captures IS
  'A doctor reads the capture state of their own consults. Another doctor reads nothing. A patient reads through the server. Writes stay on the server.';

-- ----------------------------------------------------------------------------
-- 4. Ledger actions (BR-10). Status stays in metadata.status (064).
--    Rows carry ids only.
-- ----------------------------------------------------------------------------
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_patient_answered';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_patient_answer_changed';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_capture_started';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_capture_stopped';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_keep_choice_made';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_keep_choice_changed';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_deleted_not_kept';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_deleted_patient_withdrew';

COMMENT ON TYPE recording_audit_action IS
    'Migrations 064, 071, 296. Lifecycle actions on the recording-audit ledger. '
    'Twilio session-level (old path): recording_started, recording_stopped. '
    'Rule-flips: recording_paused, recording_resumed, video_recording_started, video_recording_reverted. '
    'Patient events: patient_declined_pre_session, patient_revoked_video_mid_session. '
    'Browser voice (296): voice_patient_answered, voice_patient_answer_changed, voice_capture_started, '
    'voice_capture_stopped, voice_keep_choice_made, voice_keep_choice_changed, voice_deleted_not_kept, '
    'voice_deleted_patient_withdrew. '
    'Status (attempted | completed | failed) lives in metadata.status JSONB, not in the action name.';

-- ----------------------------------------------------------------------------
-- 5. Artifact index: document the new kind (free text, no schema change).
-- ----------------------------------------------------------------------------
COMMENT ON COLUMN recording_artifact_index.artifact_kind IS
    'Free-text kind: audio_composition | video_composition | transcript | chat_export | consult_voice. consult_voice is the browser-recorded voice file in bucket consult-voice (296), indexed the moment it exists (BC-7). New kinds do not require a schema bump.';

-- ============================================================================
-- Migration Complete
-- ============================================================================
