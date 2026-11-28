-- ============================================================================
-- 291_clinical_ai_agreement_and_consent.sql
-- Date: 2026-11-26
-- ============================================================================
-- Purpose:
--   clinical_ai_agreements: whether this doctor agreed to the clinical AI
--   wording, when, and which version. Turning it off sets withdrawn_at.
--   A new wording version is a different agreed_version.
--   clinical_ai_consents: one row per doctor, patient, and purpose.
--   The notice version, how it was captured, when it was granted, and when
--   it was withdrawn. No name, no note, no model text.
--   Withdrawal stops future clinical AI. It does not delete the visit note.
--
-- Hard-rules:
--   SELECT policy only. No write policy. The service role writes.
--   A doctor reads only their own rows.
--   Owner reviews this file before it is applied.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS clinical_ai_agreements_select_own ON clinical_ai_agreements;
--   DROP POLICY IF EXISTS clinical_ai_consents_select_own ON clinical_ai_consents;
--   DROP TABLE IF EXISTS clinical_ai_consents;
--   DROP TABLE IF EXISTS clinical_ai_agreements;
-- ============================================================================

CREATE TABLE IF NOT EXISTS clinical_ai_agreements (
  doctor_id       UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  agreed_version  TEXT NOT NULL CHECK (agreed_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  agreed_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  withdrawn_at    TIMESTAMPTZ NULL
);

COMMENT ON TABLE clinical_ai_agreements IS
  'Whether this doctor agreed to clinical AI, which wording version, and when they turned it off. No message text.';

COMMENT ON COLUMN clinical_ai_agreements.agreed_version IS
  'Wording version the server chose. A date stamp, not text from the doctor or the model.';

CREATE TABLE IF NOT EXISTS clinical_ai_consents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id      UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  purpose         TEXT NOT NULL CHECK (purpose IN ('chart', 'teleconsult')),
  notice_version  TEXT NOT NULL CHECK (notice_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  capture         TEXT NOT NULL CHECK (capture IN ('join', 'link', 'qr', 'verbal')),
  granted_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  withdrawn_at    TIMESTAMPTZ NULL,
  UNIQUE (doctor_id, patient_id, purpose)
);

COMMENT ON TABLE clinical_ai_consents IS
  'Patient consent for clinical AI, per doctor, patient, and purpose. Version, capture, and times only. No names and no note text.';

COMMENT ON COLUMN clinical_ai_consents.notice_version IS
  'Notice version the server chose. A date stamp.';

COMMENT ON COLUMN clinical_ai_consents.capture IS
  'How consent was captured: join, link, qr, or verbal. Not a free-text note.';

ALTER TABLE clinical_ai_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_ai_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinical_ai_agreements_select_own ON clinical_ai_agreements;
CREATE POLICY clinical_ai_agreements_select_own
  ON clinical_ai_agreements FOR SELECT
  USING (doctor_id = auth.uid());

DROP POLICY IF EXISTS clinical_ai_consents_select_own ON clinical_ai_consents;
CREATE POLICY clinical_ai_consents_select_own
  ON clinical_ai_consents FOR SELECT
  USING (doctor_id = auth.uid());

COMMENT ON POLICY clinical_ai_agreements_select_own ON clinical_ai_agreements IS
  'A doctor reads their own clinical agreement. Writes stay on the server.';

COMMENT ON POLICY clinical_ai_consents_select_own ON clinical_ai_consents IS
  'A doctor reads consent rows for their own patients. Another doctor reads nothing. Writes stay on the server.';
