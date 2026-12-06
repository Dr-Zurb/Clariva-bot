-- ============================================================================
-- Prescriptions Objective custom sections (structured JSONB source)
-- ============================================================================
-- Migration: 299_prescriptions_objective_custom_sections.sql
-- Date:      2026-12-06
-- Batch:     prescribe-pad · pad-10 (owner decision 8 in
--            docs/Work/Product plans/prescribe-pad/v1.md).
-- Description:
--   Adds `objective_custom_sections` JSONB array to `prescriptions`, the same
--   shape as `custom_subsections` (144), `assessment_custom_sections` and
--   `plan_custom_sections` (177): `{ id, title, body, children: [{ id, title,
--   body }] }`.
--
--   Until now Objective custom sections had no column: their text was added
--   to the end of `examination_findings` on save (obj-13 / OBJ-D2), so they
--   could not be restored when a saved draft was reopened. From this migration
--   on they are stored here and printed as their own titled blocks after
--   Examination. Rows saved before keep their text inside
--   `examination_findings`; nothing is backfilled or rewritten.
--
-- PHI:
--   The column carries PHI (doctor-authored per-visit clinical content). RLS
--   on `prescriptions` already covers all columns (doctor-only access via
--   `auth.uid() = doctor_id`, migration 026). This migration does NOT modify RLS
--   policies. 7-year retention applies per COMPLIANCE; account-deletion cascade
--   already covers `prescriptions`.
--
-- Idempotency:
--   `ADD COLUMN IF NOT EXISTS`; constraint drop+add.
--
-- Rollback (NOT shipped as a separate migration — documented only):
--   ALTER TABLE prescriptions
--     DROP CONSTRAINT IF EXISTS prescriptions_objective_custom_sections_is_array,
--     DROP COLUMN IF EXISTS objective_custom_sections;
-- ============================================================================

ALTER TABLE prescriptions
  ADD COLUMN IF NOT EXISTS objective_custom_sections JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE prescriptions
  DROP CONSTRAINT IF EXISTS prescriptions_objective_custom_sections_is_array;
ALTER TABLE prescriptions
  ADD CONSTRAINT prescriptions_objective_custom_sections_is_array
  CHECK (jsonb_typeof(objective_custom_sections) = 'array');

COMMENT ON COLUMN prescriptions.objective_custom_sections IS
  'PHI: doctor-defined custom Objective sections (depth-2 tree). Printed as their own blocks after Examination. prescribe-pad pad-10.';

-- ============================================================================
-- Migration Complete
-- ============================================================================
-- RLS unchanged: doctor-only access via `auth.uid() = doctor_id` (migration 026)
--                covers the new column.
-- PHI: column carries PHI; 7-year retention applies per COMPLIANCE.
-- ============================================================================
