-- ============================================================================
-- 281_editor_powers.sql
-- Date: 2026-11-11
-- ============================================================================
-- Purpose:
--   An editor login may hold write, cut, and schedule. An empty list stays
--   valid and is read as cut, so a login created before this still cuts.
--   Desk rows still cannot hold these checks, and an editor still cannot
--   hold a desk seat.
--   A Making card may keep a proposed post time. The publish job still
--   selects Ready cards only, so the time does not send.
--
-- Hard-rules:
--   - CHECK widen only. No RLS rewrite. No patient-table change.
--   - clinic_staff is not PHI. Do not log display_name.
--
-- Rollback (document only):
--   Refuse while any editor row has a non-empty capabilities list, and
--   while any Making card has scheduled_at set. Then restore the 278
--   capabilities check and the 262 time check.
-- ============================================================================

ALTER TABLE clinic_staff
  DROP CONSTRAINT IF EXISTS clinic_staff_capabilities_check;

ALTER TABLE clinic_staff
  ADD CONSTRAINT clinic_staff_capabilities_check
  CHECK (
    (
      role IN ('receptionist', 'assistant')
      AND capabilities <@ ARRAY[
        'front_desk',
        'vitals',
        'history',
        'internal_labs',
        'papers'
      ]::TEXT[]
      AND CARDINALITY(capabilities) >= 1
    )
    OR (
      role = 'editor'
      AND (
        CARDINALITY(capabilities) = 0
        OR (
          capabilities <@ ARRAY['write', 'cut', 'schedule']::TEXT[]
          AND CARDINALITY(capabilities) >= 1
        )
      )
    )
  );

COMMENT ON COLUMN clinic_staff.capabilities IS
  'Desk seats for receptionist and assistant. An editor holds write, cut, schedule, or an empty list that is read as cut. An editor does not take a desk seat.';

ALTER TABLE social_cards
  DROP CONSTRAINT IF EXISTS social_cards_time_needs_file;

ALTER TABLE social_cards
  ADD CONSTRAINT social_cards_time_needs_file
  CHECK (
    scheduled_at IS NULL
    OR stage = 'making'
    OR (stage = 'ready' AND file_path IS NOT NULL)
    OR stage = 'posted'
  );
