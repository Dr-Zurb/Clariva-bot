-- ============================================================================
-- 293_patient_whatsapp_opt_in.sql
-- Date: 2026-11-29
-- ============================================================================
-- Purpose:
--   Whether a patient of a doctor agreed to WhatsApp visit messages.
--   never_asked is not a yes. STOP and START change the same columns.
--   The phone last-10 columns exist so STOP can find every doctor row
--   for that number without reading the full phone into logs.
--
-- Hard-rules:
--   No new write policy. The service role writes.
--   A doctor can read their own patient rows (doctor_id = auth.uid()),
--   in addition to the existing conversation-linked read.
--   Owner reviews this file before it is applied. Agents do not apply it.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS "Doctors can read own patients" ON patients;
--   DROP INDEX IF EXISTS idx_patients_phone_last10;
--   DROP INDEX IF EXISTS idx_patients_alt_phone_last10;
--   ALTER TABLE patients DROP CONSTRAINT IF EXISTS patients_whatsapp_opt_in_state_check;
--   ALTER TABLE patients DROP CONSTRAINT IF EXISTS patients_whatsapp_opt_in_method_check;
--   ALTER TABLE patients DROP COLUMN IF EXISTS alt_phone_last10;
--   ALTER TABLE patients DROP COLUMN IF EXISTS phone_last10;
--   ALTER TABLE patients DROP COLUMN IF EXISTS whatsapp_opt_in_actor;
--   ALTER TABLE patients DROP COLUMN IF EXISTS whatsapp_opt_in_method;
--   ALTER TABLE patients DROP COLUMN IF EXISTS whatsapp_opt_in_changed_at;
--   ALTER TABLE patients DROP COLUMN IF EXISTS whatsapp_opt_in_state;
-- ============================================================================

ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS whatsapp_opt_in_state TEXT NOT NULL DEFAULT 'never_asked';

ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS whatsapp_opt_in_changed_at TIMESTAMPTZ NULL;

ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS whatsapp_opt_in_method TEXT NULL;

ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS whatsapp_opt_in_actor TEXT NULL;

DO $$
BEGIN
  ALTER TABLE patients
    ADD CONSTRAINT patients_whatsapp_opt_in_state_check
    CHECK (whatsapp_opt_in_state IN ('never_asked', 'opted_in', 'opted_out'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE patients
    ADD CONSTRAINT patients_whatsapp_opt_in_method_check
    CHECK (
      whatsapp_opt_in_method IS NULL
      OR whatsapp_opt_in_method IN (
        'booking_page', 'desk', 'stop_reply', 'start_reply', 'visit_page'
      )
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

COMMENT ON COLUMN patients.whatsapp_opt_in_state IS
  'WhatsApp visit messages: never_asked, opted_in, or opted_out. never_asked is not consent.';

COMMENT ON COLUMN patients.whatsapp_opt_in_method IS
  'How the state last changed: booking_page, desk, stop_reply, start_reply, or visit_page.';

COMMENT ON COLUMN patients.whatsapp_opt_in_actor IS
  'Who recorded the change: the word patient, or a staff user id. Not a name.';

ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS phone_last10 TEXT
  GENERATED ALWAYS AS (
    right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10)
  ) STORED;

ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS alt_phone_last10 TEXT
  GENERATED ALWAYS AS (
    right(regexp_replace(coalesce(alt_phone, ''), '[^0-9]', '', 'g'), 10)
  ) STORED;

CREATE INDEX IF NOT EXISTS idx_patients_phone_last10
  ON patients (phone_last10);

CREATE INDEX IF NOT EXISTS idx_patients_alt_phone_last10
  ON patients (alt_phone_last10);

DROP POLICY IF EXISTS "Doctors can read own patients" ON patients;
CREATE POLICY "Doctors can read own patients"
  ON patients FOR SELECT
  USING (doctor_id = auth.uid());

COMMENT ON POLICY "Doctors can read own patients" ON patients IS
  'A doctor reads patients they own, including WhatsApp opt-in. Writes stay on the server.';
