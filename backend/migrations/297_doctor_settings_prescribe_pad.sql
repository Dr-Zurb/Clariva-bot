-- ============================================================================
-- 297_doctor_settings_prescribe_pad.sql
-- prescribe-pad · pad-01 (Phase 1)
-- Date: 2026-12-06
-- ============================================================================
-- Purpose:
--   A doctor writes visits in one of two modes (PP-1, PP-7): the Prescribe
--   page (one scroll) or the SOAP tabs. The Prescribe page has its own
--   section order and hidden list (PP-10), separate from each SOAP tab's.
--   One migration for all three settings (PT-3):
--
--     visit_writing_mode        'soap' | 'prescribe'. Default 'soap'.
--     prescribe_section_order   array of tab-qualified section names, e.g.
--                               "objective:vitals", "plan:medications",
--                               "subjective:custom_block:<uuid>".
--                               Empty = the page's canonical default.
--     prescribe_section_hidden  delta array of tab-qualified section names.
--                               Empty = nothing hidden beyond the default.
--
--   The tab prefix makes each name point at one section: custom sections
--   share the `custom_block:<uuid>` form in all four tabs.
--
--   Every account is in SOAP after this runs, existing and new (PT-3).
--   The default for new doctors changes only at the close gate (pad-14 /
--   pad-15), in a later migration, with the owner's yes.
--
-- PHI:
--   A mode token and section names only (PP-16). No patient data, no free
--   text. RLS on doctor_settings already covers all columns (migration 009).
--   No new policies.
--
-- Idempotency:
--   ADD COLUMN IF NOT EXISTS; constraint drop + add per column.
--
-- Rollback (documented only):
--   ALTER TABLE doctor_settings
--     DROP CONSTRAINT IF EXISTS doctor_settings_visit_writing_mode_check,
--     DROP CONSTRAINT IF EXISTS doctor_settings_prescribe_section_order_is_array,
--     DROP CONSTRAINT IF EXISTS doctor_settings_prescribe_section_hidden_is_array,
--     DROP COLUMN IF EXISTS visit_writing_mode,
--     DROP COLUMN IF EXISTS prescribe_section_order,
--     DROP COLUMN IF EXISTS prescribe_section_hidden;
-- ============================================================================

ALTER TABLE doctor_settings
  ADD COLUMN IF NOT EXISTS visit_writing_mode TEXT NOT NULL DEFAULT 'soap';

ALTER TABLE doctor_settings
  DROP CONSTRAINT IF EXISTS doctor_settings_visit_writing_mode_check;
ALTER TABLE doctor_settings
  ADD CONSTRAINT doctor_settings_visit_writing_mode_check
  CHECK (visit_writing_mode IN ('soap', 'prescribe'));

COMMENT ON COLUMN doctor_settings.visit_writing_mode IS
  'prescribe-pad: how the doctor writes visits. soap = the four SOAP tabs; prescribe = the single Prescribe page. Default soap. UI-only; the saved visit and the prescription are the same in both.';

ALTER TABLE doctor_settings
  ADD COLUMN IF NOT EXISTS prescribe_section_order JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE doctor_settings
  DROP CONSTRAINT IF EXISTS doctor_settings_prescribe_section_order_is_array;
ALTER TABLE doctor_settings
  ADD CONSTRAINT doctor_settings_prescribe_section_order_is_array
  CHECK (jsonb_typeof(prescribe_section_order) = 'array');

COMMENT ON COLUMN doctor_settings.prescribe_section_order IS
  'prescribe-pad: Prescribe page section order (array of tab-qualified section names, e.g. "plan:medications"). Empty = canonical default. Independent of the SOAP tab orders. UI-only.';

ALTER TABLE doctor_settings
  ADD COLUMN IF NOT EXISTS prescribe_section_hidden JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE doctor_settings
  DROP CONSTRAINT IF EXISTS doctor_settings_prescribe_section_hidden_is_array;
ALTER TABLE doctor_settings
  ADD CONSTRAINT doctor_settings_prescribe_section_hidden_is_array
  CHECK (jsonb_typeof(prescribe_section_hidden) = 'array');

COMMENT ON COLUMN doctor_settings.prescribe_section_hidden IS
  'prescribe-pad: Prescribe page hidden sections (delta array of tab-qualified section names). Independent of the SOAP tab hidden lists. View-only; does not affect the PDF.';

-- ============================================================================
-- Migration Complete
-- ============================================================================
-- RLS unchanged: doctor-only access via doctor_settings ownership (migration 009).
-- ============================================================================
