-- ============================================================================
-- 311_doctor_agreements.sql
-- Date: 2026-12-23
-- ============================================================================
-- Purpose:
--   A record of which version of the Terms of Service and the Privacy Policy
--   each doctor agreed to, and when. Until now no record existed.
--
--   doctor_agreements: one row per doctor, document and version. A row is
--   added and never changed, so an earlier agreement stays on record.
--   doctor_agreement_later: when a doctor first chose "Later" for one set of
--   versions. "Later" works for 14 days from that moment.
--
-- Hard rules:
--   RLS on, no policy. The service role reads and writes. A signed-in doctor
--   cannot reach these tables directly.
--   Dates and versions only. No device, no address, no free text.
--   No patient data.
--
-- Safety:
--   Two new tables. Nothing that exists is changed. Safe to run twice.
--
-- Rollback (document only; it destroys the record):
--   DROP TABLE IF EXISTS doctor_agreement_later;
--   DROP TABLE IF EXISTS doctor_agreements;
-- ============================================================================

CREATE TABLE IF NOT EXISTS doctor_agreements (
  doctor_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document   TEXT NOT NULL CHECK (document ~ '^[a-z_]{1,40}$'),
  version    TEXT NOT NULL CHECK (version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  agreed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (doctor_id, document, version)
);

COMMENT ON TABLE doctor_agreements IS
  'Which version of each legal document a doctor agreed to, and when. Added, never changed. Service role only.';

CREATE TABLE IF NOT EXISTS doctor_agreement_later (
  doctor_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_set  TEXT NOT NULL CHECK (char_length(document_set) <= 200),
  first_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (doctor_id, document_set)
);

COMMENT ON TABLE doctor_agreement_later IS
  'When a doctor first chose Later for one set of document versions. Service role only.';

ALTER TABLE doctor_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_agreement_later ENABLE ROW LEVEL SECURITY;
