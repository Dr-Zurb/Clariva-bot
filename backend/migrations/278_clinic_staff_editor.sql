-- ============================================================================
-- 278_clinic_staff_editor.sql
-- Date: 2026-11-06
-- ============================================================================
-- Purpose:
--   An editor is a clinic_staff row for one doctor. The role is editor.
--   Capabilities stay empty, so the row does not take a front_desk, vitals,
--   history, internal_labs, or papers seat. A doctor may have more than one
--   editor. UNIQUE(staff_user_id) from migration 200 still means one login
--   belongs to one doctor. Deleting that auth user still removes the link
--   (ON DELETE CASCADE on staff_user_id). No new RLS policy.
--
-- Hard-rules:
--   - CHECK widen only. No RLS rewrite. No patient-table change.
--   - clinic_staff is not PHI. Do not log display_name.
--
-- Rollback (document only):
--   Refuse while any role = 'editor' row exists, then restore the 237
--   capabilities check and the receptionist/assistant role check.
-- ============================================================================

ALTER TABLE clinic_staff
  DROP CONSTRAINT IF EXISTS clinic_staff_role_check;

ALTER TABLE clinic_staff
  ADD CONSTRAINT clinic_staff_role_check
  CHECK (role IN ('receptionist', 'assistant', 'editor'));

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
      AND CARDINALITY(capabilities) = 0
    )
  );

COMMENT ON COLUMN clinic_staff.role IS
  'receptionist | assistant | editor. Editor is not a desk seat. The JWT role is a routing hint. Deleting the auth user removes this link.';

COMMENT ON COLUMN clinic_staff.capabilities IS
  'Desk seats for receptionist and assistant. An editor row is empty and does not take those seats.';
