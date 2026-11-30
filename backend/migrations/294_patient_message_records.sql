-- ============================================================================
-- 294_patient_message_records.sql
-- Date: 2026-11-29
-- ============================================================================
-- Purpose:
--   One row per patient message we start, per channel. Metadata only:
--   moment, channel, template name, status, provider id, times.
--   No message text, phone, link, or token.
--   whatsapp_reply_windows remembers that an automatic reply was sent,
--   keyed by a hash of the phone. The raw number is not stored.
--
-- Hard-rules:
--   SELECT for the owning doctor only. No write policy.
--   Provider message id is unique so a webhook update finds one row.
--   Owner reviews this file before it is applied. Agents do not apply it.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS patient_message_records_select_own ON patient_message_records;
--   DROP TABLE IF EXISTS whatsapp_reply_windows;
--   DROP TABLE IF EXISTS patient_message_records;
-- ============================================================================

CREATE TABLE IF NOT EXISTS patient_message_records (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id            UUID NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id        UUID NULL REFERENCES appointments(id) ON DELETE CASCADE,
  prescription_id       UUID NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  moment                TEXT NOT NULL,
  kind                  TEXT NOT NULL CHECK (kind IN ('visit', 'extra')),
  channel               TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email', 'sms')),
  template_name         TEXT NULL,
  template_language     TEXT NULL,
  status                TEXT NOT NULL CHECK (status IN ('accepted', 'delivered', 'read', 'failed', 'skipped')),
  skip_reason           TEXT NULL,
  provider_error_code   TEXT NULL,
  provider_message_id   TEXT NULL,
  accepted_at           TIMESTAMPTZ NULL,
  delivered_at          TIMESTAMPTZ NULL,
  read_at               TIMESTAMPTZ NULL,
  failed_at             TIMESTAMPTZ NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE patient_message_records IS
  'What happened to a patient message. Moment, channel, template name, status, and times. No text, phone, or link.';

CREATE UNIQUE INDEX IF NOT EXISTS patient_message_records_provider_message_id_uidx
  ON patient_message_records (provider_message_id)
  WHERE provider_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS patient_message_records_appointment_idx
  ON patient_message_records (appointment_id, created_at);

CREATE INDEX IF NOT EXISTS patient_message_records_doctor_month_idx
  ON patient_message_records (doctor_id, channel, created_at);

ALTER TABLE patient_message_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS patient_message_records_select_own ON patient_message_records;
CREATE POLICY patient_message_records_select_own
  ON patient_message_records FOR SELECT
  USING (doctor_id = auth.uid());

COMMENT ON POLICY patient_message_records_select_own ON patient_message_records IS
  'A doctor reads message rows for their own visits. Writes stay on the server.';

CREATE TABLE IF NOT EXISTS whatsapp_reply_windows (
  phone_hash     TEXT PRIMARY KEY,
  last_reply_at  TIMESTAMPTZ NOT NULL,
  expires_at     TIMESTAMPTZ NOT NULL
);

COMMENT ON TABLE whatsapp_reply_windows IS
  'Hash of a phone and when the automatic WhatsApp reply was last sent. No raw number and no message text.';

ALTER TABLE whatsapp_reply_windows ENABLE ROW LEVEL SECURITY;
