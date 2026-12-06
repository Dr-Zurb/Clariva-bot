-- ============================================================================
-- 301_doctor_rx_templates_visit_full_scope.sql
-- visit_full template scope: the whole visit as one template (prescribe-pad)
-- Date: 2026-12-06
-- ============================================================================
-- Widens the `doctor_rx_templates.scope` CHECK enum (last set by migration 181)
-- with:
--   - `visit_full` — saved from the Rx pad (the one-page way of writing a
--     visit). One row carries every part it already has columns for:
--     `subjective_json`, `objective_json`, `assessment_json`, `plan_json`,
--     `medicines_json`, `pmh_json`. Applied in one go on the Rx pad.
--
-- NO new columns. Prior scopes byte-unchanged. RLS unchanged.
-- Same content as the existing per-part templates: doctor-authored config.
--
-- Idempotency: constraint drop+add (re-runnable).
-- ============================================================================

ALTER TABLE doctor_rx_templates
  DROP CONSTRAINT IF EXISTS doctor_rx_templates_scope_valid;
ALTER TABLE doctor_rx_templates
  ADD CONSTRAINT doctor_rx_templates_scope_valid
  CHECK (scope IN (
    'subjective_full',
    'chief_complaints',
    'past_medical',
    'past_surgical',
    'patient_background',
    'family_history',
    'social_history',
    'allergies',
    'custom_block',
    'free_text_notes',
    'objective_full',
    'vitals',
    'exam_systemic',
    'exam_general',
    'exam_cvs',
    'exam_resp',
    'exam_abd',
    'exam_cns',
    'exam_additional_notes',
    'objective_notes',
    'objective_custom_block',
    'test_results',
    'point_of_care',
    'investigations_orders',
    'medicines',
    'advice',
    'follow_up',
    'referral',
    'clinical_notes',
    'plan_full',
    'diagnoses',
    'assessment_notes',
    'assessment_full',
    'known_conditions',
    'visit_full'
  ));

COMMENT ON COLUMN doctor_rx_templates.scope IS
  'subj/obj/plan/asmt template subsection scope — includes patient_background (PMH + past surgical collective) and visit_full (whole visit, Rx pad).';

-- ============================================================================
-- Migration Complete
-- ============================================================================
-- RLS unchanged. No new columns.
-- ============================================================================
