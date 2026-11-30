-- ============================================================================
-- 295_appointment_patient_confirmed.sql
-- Date: 2026-11-29
-- ============================================================================
-- Purpose:
--   When the patient tapped Confirm on a WhatsApp reminder.
--   Cleared when the visit is cancelled or moved. Not the booking status.
--
-- Hard-rules:
--   Existing appointment policies cover the row. The service role writes.
--   Owner reviews this file before it is applied. Agents do not apply it.
--
-- Rollback (document only):
--   ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_patient_confirmed_channel_check;
--   ALTER TABLE appointments DROP COLUMN IF EXISTS patient_confirmed_channel;
--   ALTER TABLE appointments DROP COLUMN IF EXISTS patient_confirmed_at;
-- ============================================================================

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS patient_confirmed_at TIMESTAMPTZ NULL;

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS patient_confirmed_channel TEXT NULL;

DO $$
BEGIN
  ALTER TABLE appointments
    ADD CONSTRAINT appointments_patient_confirmed_channel_check
    CHECK (
      patient_confirmed_channel IS NULL
      OR patient_confirmed_channel IN ('whatsapp')
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

COMMENT ON COLUMN appointments.patient_confirmed_at IS
  'When the patient confirmed they are coming. Cleared if the visit is cancelled or moved.';

COMMENT ON COLUMN appointments.patient_confirmed_channel IS
  'Channel of that confirmation. whatsapp today.';
