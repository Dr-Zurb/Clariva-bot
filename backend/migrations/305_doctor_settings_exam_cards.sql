-- ============================================================================
-- 305_doctor_settings_exam_cards.sql
-- Speciality pad, Step 2 (exam cards panel)
-- Date: 2026-12-14
-- ============================================================================
-- Purpose:
--   The Examination section shows the exam cards the doctor keeps. One column:
--
--     exam_cards   array of exam card ids, in the doctor's order, e.g.
--                  ["skin", "general"]. Empty = the starting cards for the
--                  doctor's speciality, which the app works out.
--
--   It decides only which empty cards are on the page. A card with something
--   written always shows, and the saved visit and the prescription are the
--   same whatever is in this list.
--
-- PHI:
--   Card ids only. No patient data, no free text. RLS on doctor_settings
--   already covers all columns (migration 009). No new policies.
--
-- Idempotency:
--   ADD COLUMN IF NOT EXISTS; constraint drop + add.
--
-- Rollback (documented only):
--   ALTER TABLE doctor_settings
--     DROP CONSTRAINT IF EXISTS doctor_settings_exam_cards_is_array,
--     DROP COLUMN IF EXISTS exam_cards;
-- ============================================================================

ALTER TABLE doctor_settings
  ADD COLUMN IF NOT EXISTS exam_cards JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE doctor_settings
  DROP CONSTRAINT IF EXISTS doctor_settings_exam_cards_is_array;
ALTER TABLE doctor_settings
  ADD CONSTRAINT doctor_settings_exam_cards_is_array
  CHECK (jsonb_typeof(exam_cards) = 'array');

COMMENT ON COLUMN doctor_settings.exam_cards IS
  'Exam cards the doctor keeps on the Examination section, in order (array of card ids, e.g. "skin"). Empty = the starting cards for the speciality. UI-only; does not affect the saved visit or the PDF.';
