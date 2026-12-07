-- ============================================================================
-- 298_consult_voice_retention_and_erasure.sql
-- browser-recording · bvr-18 (Phase 3)
-- Date: 2026-12-06
-- ============================================================================
-- Purpose:
--   A kept consult voice recording (296) is part of the medical record.
--   It leaves storage in only two ways:
--
--   1. At the end of retention (BR-7). The archival job deletes it, still
--      behind ARCHIVAL_HARD_DELETE_ENABLED (BP-6). New deleted_reason
--      `retention_expired`.
--   2. On the patient's erasure request, by hand, after the doctor is
--      asked about any complaint or claim (BR-18, BP-8). An operator
--      deletes one recording. New deleted_reason `patient_erasure`.
--
--   This file adds:
--     - the two deletion reasons, and the facts they must fit;
--     - the erasure request on the capture record: when it was raised and
--       where from (`patient_request` by hand, `account_deletion` from the
--       account-deletion job). It is a flag for the operator, not a delete;
--     - the complaint or claim hold: while set, neither the operator nor
--       the retention job may delete the recording. Only a kept record can
--       be held, so the database refuses "deleted" for a held one;
--     - five ledger actions for these events (BR-10).
--
-- Hard rules:
--   - The 24-hour clean-up job (bvr-14) never acts on a kept record, and
--     these deletions only ever act on a kept one. Nothing here lets a
--     kept record become `pending_deletion` (296 CHECK unchanged).
--   - No name, path, or free text in any new column. Who acted and the
--     ticket reference go to the ledger, as ids and short codes.
--   - Depends on 296. The owner reviews and applies this file after 296.
--     Do not apply it from code.
--
-- ENUM note:
--   The new `recording_audit_action` values are added but not used in this
--   file, so `ALTER TYPE … ADD VALUE` is safe inside the migration's
--   transaction (same pattern as 071 and 296).
--
-- Rollback (document only; do not run once any row uses the new values):
--   DROP INDEX IF EXISTS idx_consult_voice_captures_erasure_requested;
--   ALTER TABLE consult_voice_captures
--     DROP CONSTRAINT IF EXISTS consult_voice_captures_erasure_request,
--     DROP CONSTRAINT IF EXISTS consult_voice_captures_erasure_hold,
--     DROP COLUMN IF EXISTS erasure_requested_at,
--     DROP COLUMN IF EXISTS erasure_request_source,
--     DROP COLUMN IF EXISTS erasure_hold_at,
--     DROP COLUMN IF EXISTS erasure_hold_reason;
--   -- then restore the two 296 deletion constraints from 296.
--   -- ENUM values cannot be dropped; leave them (see 071).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Erasure request and complaint or claim hold
-- ----------------------------------------------------------------------------
ALTER TABLE consult_voice_captures
  ADD COLUMN IF NOT EXISTS erasure_requested_at   TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS erasure_request_source TEXT NULL
    CHECK (erasure_request_source IS NULL
           OR erasure_request_source IN ('patient_request', 'account_deletion')),
  ADD COLUMN IF NOT EXISTS erasure_hold_at        TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS erasure_hold_reason    TEXT NULL
    CHECK (erasure_hold_reason IS NULL
           OR erasure_hold_reason IN ('complaint', 'claim'));

-- A request has a time and a source, and only on a record that has or had
-- a file. pending_deletion is allowed so the 24-hour job can still lock a
-- not-kept record that carries a request (bvr-14 is not changed).
ALTER TABLE consult_voice_captures
  DROP CONSTRAINT IF EXISTS consult_voice_captures_erasure_request;
ALTER TABLE consult_voice_captures
  ADD CONSTRAINT consult_voice_captures_erasure_request CHECK (
    ((erasure_requested_at IS NULL) = (erasure_request_source IS NULL))
    AND (erasure_requested_at IS NULL
         OR state IN ('awaiting_choice', 'kept', 'pending_deletion', 'deleted'))
  );

-- A hold has a time and a reason, and only a kept record is held. So a
-- held record can never be marked deleted: the hold must be cleared first.
ALTER TABLE consult_voice_captures
  DROP CONSTRAINT IF EXISTS consult_voice_captures_erasure_hold;
ALTER TABLE consult_voice_captures
  ADD CONSTRAINT consult_voice_captures_erasure_hold CHECK (
    ((erasure_hold_at IS NULL) = (erasure_hold_reason IS NULL))
    AND (erasure_hold_at IS NULL OR state = 'kept')
  );

-- ----------------------------------------------------------------------------
-- 2. Two more deletion reasons
-- ----------------------------------------------------------------------------
-- 296 declared the reason list inline, so Postgres named that CHECK
-- consult_voice_captures_deleted_reason_check.
ALTER TABLE consult_voice_captures
  DROP CONSTRAINT IF EXISTS consult_voice_captures_deleted_reason_check;
ALTER TABLE consult_voice_captures
  ADD CONSTRAINT consult_voice_captures_deleted_reason_check CHECK (
    deleted_reason IS NULL
    OR deleted_reason IN ('not_kept', 'patient_withdrew', 'retention_expired', 'patient_erasure')
  );

-- Deleted has a time and a reason, and nothing else does. The reason fits
-- the facts:
--   not_kept           the tick was off
--   patient_withdrew   the patient withdrew
--   retention_expired  a kept record (yes, tick on)
--   patient_erasure    a kept record (yes, tick on) with a request on file
ALTER TABLE consult_voice_captures
  DROP CONSTRAINT IF EXISTS consult_voice_captures_deleted;
ALTER TABLE consult_voice_captures
  ADD CONSTRAINT consult_voice_captures_deleted CHECK (
    ((state = 'deleted') = (deleted_at IS NOT NULL))
    AND ((state = 'deleted') = (deleted_reason IS NOT NULL))
    AND (deleted_reason IS NULL
         OR (deleted_reason = 'patient_withdrew' AND patient_answer = 'withdrawn')
         OR (deleted_reason = 'not_kept' AND patient_answer = 'yes' AND keep = false)
         OR (deleted_reason = 'retention_expired' AND patient_answer = 'yes' AND keep = true)
         OR (deleted_reason = 'patient_erasure' AND patient_answer = 'yes' AND keep = true
             AND erasure_requested_at IS NOT NULL))
  );

COMMENT ON COLUMN consult_voice_captures.deleted_reason IS
  'not_kept or patient_withdrew (the 24-hour clean-up job, bvr-14); retention_expired (the archival job at the end of retention) or patient_erasure (an operator, on the patient''s request), both for kept records only (bvr-18, 298).';
COMMENT ON COLUMN consult_voice_captures.erasure_requested_at IS
  'bvr-18: when a request to erase this recording was raised. A flag for the operator; it deletes nothing by itself. The doctor is asked about any complaint or claim first (BR-18).';
COMMENT ON COLUMN consult_voice_captures.erasure_request_source IS
  'patient_request (raised by an operator from a grievance) or account_deletion (raised by the account-deletion job).';
COMMENT ON COLUMN consult_voice_captures.erasure_hold_at IS
  'bvr-18: set while the doctor reports a complaint or a legal claim. While set, neither the operator nor the retention job deletes the recording. Only a kept record can be held.';
COMMENT ON COLUMN consult_voice_captures.erasure_hold_reason IS
  'complaint or claim. No free text; the ticket reference is on the ledger row.';

-- The operator's list of open requests.
CREATE INDEX IF NOT EXISTS idx_consult_voice_captures_erasure_requested
  ON consult_voice_captures(erasure_requested_at)
  WHERE erasure_requested_at IS NOT NULL AND state IN ('awaiting_choice', 'kept');

-- ----------------------------------------------------------------------------
-- 3. Ledger actions (BR-10). Status stays in metadata.status (064).
--    Rows carry ids and short codes only.
-- ----------------------------------------------------------------------------
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_deleted_retention';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_deleted_patient_erasure';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_erasure_requested';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_erasure_hold_set';
ALTER TYPE recording_audit_action ADD VALUE IF NOT EXISTS 'voice_erasure_hold_cleared';

COMMENT ON TYPE recording_audit_action IS
    'Migrations 064, 071, 296, 298. Lifecycle actions on the recording-audit ledger. '
    'Twilio session-level (old path): recording_started, recording_stopped. '
    'Rule-flips: recording_paused, recording_resumed, video_recording_started, video_recording_reverted. '
    'Patient events: patient_declined_pre_session, patient_revoked_video_mid_session. '
    'Browser voice (296): voice_patient_answered, voice_patient_answer_changed, voice_capture_started, '
    'voice_capture_stopped, voice_keep_choice_made, voice_keep_choice_changed, voice_deleted_not_kept, '
    'voice_deleted_patient_withdrew. '
    'Kept browser voice (298): voice_deleted_retention, voice_deleted_patient_erasure, voice_erasure_requested, '
    'voice_erasure_hold_set, voice_erasure_hold_cleared. '
    'Status (attempted | completed | failed) lives in metadata.status JSONB, not in the action name.';

-- ============================================================================
-- Migration Complete
-- ============================================================================
