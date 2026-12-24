-- ============================================================================
-- 310_clinic_and_creator_plans.sql
-- billing · flat Clinic and Creator plans
-- Date: 2026-12-23
-- ============================================================================
-- Purpose:
--   The price sheet moved from one metered plan (999 a month, 20 teleconsults,
--   49 each after that, 12,499 at most) to two flat plans:
--
--     clinic    1,999 a month, 20 teleconsults in the plan
--     creator   3,499 a month, fair use about 150 teleconsults, and Social
--
--   Neither charges per consult, so per_consult_minor is 0 and cap_minor is
--   the price. Amounts are in paise and match
--   backend/src/config/billing-levels.ts.
--
--   1. plan_kind may be clinic or creator.
--   2. A plan can change from the first of a later month (next_plan_kind,
--      next_plan_from). Creator to Clinic works this way.
--   3. Everyone already in the app goes on Creator, so nobody loses Social:
--      a. Rows on the old plan, unless the doctor was invoiced or promised a
--         price. Those keep the old numbers, and Social stays open for them.
--      b. Doctors who finished signing up and have no row yet.
--   4. paying says if a doctor is past the free start. Everyone already in the
--      app counts as paying, so nothing changes for them. A new doctor starts
--      free, with a total on AxoAid questions, until the owner marks them.
--
-- Run this before deploying the backend. Until it has run, that backend cannot
-- save a plan, and a doctor with no row would find Social locked.
--
-- PHI: none.
--
-- Idempotency:
--   Safe to run twice. The update matches only rows still on the old plan.
--   paying is filled with TRUE only at the moment the column is added.
--   The insert skips doctors with a row, and doctors who picked a plan when
--   they signed up (plan_choice is in their sign-in details).
--
-- Rollback (documented only):
--   Move clinic and creator rows back to 'standard' with their old amounts,
--   restore CHECK (plan_kind IN ('standard', 'custom')), then drop the three
--   new columns.
-- ============================================================================

ALTER TABLE doctor_subscriptions
  DROP CONSTRAINT IF EXISTS doctor_subscriptions_plan_kind_check;

ALTER TABLE doctor_subscriptions
  ADD CONSTRAINT doctor_subscriptions_plan_kind_check
  CHECK (plan_kind IN ('standard', 'custom', 'clinic', 'creator'));

ALTER TABLE doctor_subscriptions
  ADD COLUMN IF NOT EXISTS next_plan_kind TEXT NULL
    CHECK (next_plan_kind IN ('clinic', 'creator')),
  ADD COLUMN IF NOT EXISTS next_plan_from DATE NULL,
  ADD COLUMN IF NOT EXISTS paying BOOLEAN NOT NULL DEFAULT TRUE;

-- The rows above are now TRUE. Every row made from here on starts free.
ALTER TABLE doctor_subscriptions ALTER COLUMN paying SET DEFAULT FALSE;

COMMENT ON COLUMN doctor_subscriptions.plan_kind IS
  'clinic and creator are the flat plans from Dec 2026. standard is the older metered plan. custom is a price agreed with one doctor.';
COMMENT ON COLUMN doctor_subscriptions.next_plan_kind IS
  'The plan from next_plan_from on. The server reads both. Nothing rewrites the row on the day.';
COMMENT ON COLUMN doctor_subscriptions.next_plan_from IS
  'First of the month the next plan starts. NULL = no change planned.';
COMMENT ON COLUMN doctor_subscriptions.paying IS
  'FALSE on the free start, where AxoAid has a total number of questions. The owner sets it on the Doctors page.';

UPDATE doctor_subscriptions s
   SET plan_kind = 'creator',
       base_minor = 349900,
       included_consults = 150,
       per_consult_minor = 0,
       cap_minor = 349900
 WHERE s.plan_kind = 'standard'
   AND s.levels_locked_until IS NULL
   AND s.base_waived_until IS NULL
   AND NOT EXISTS (
         SELECT 1
           FROM doctor_invoices i
          WHERE i.doctor_id = s.doctor_id
       );

INSERT INTO doctor_subscriptions
  (doctor_id, status, plan_kind, base_minor, included_consults, per_consult_minor, cap_minor, paying)
SELECT u.id, 'active', 'creator', 349900, 150, 0, 349900, TRUE
  FROM auth.users u
 WHERE COALESCE(u.raw_app_meta_data->>'role', '') NOT IN ('receptionist', 'editor')
   AND u.raw_user_meta_data->>'plan_choice' IS NULL
   AND (
         u.raw_user_meta_data->>'profile_completed' = 'true'
         OR EXISTS (SELECT 1 FROM doctor_settings d WHERE d.doctor_id = u.id)
       )
ON CONFLICT (doctor_id) DO NOTHING;

-- ============================================================================
-- Migration Complete
-- ============================================================================
