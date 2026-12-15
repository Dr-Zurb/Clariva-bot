-- ============================================================================
-- 302_doctor_handouts.sql
-- Handout library: a doctor's own patient guides, and the QR page that shows them
-- Date: 2026-12-13
-- ============================================================================
-- Purpose:
--   A doctor uploads a guide once (PDF, photo, or video link) and gives it at
--   many visits. The prescription prints a QR code. It opens a page with the
--   library guides given at that visit and nothing about the patient.
--
-- Tables:
--   doctor_handouts          one guide in the library
--   doctor_handout_versions  every file or link that guide has ever had; the
--                            highest version is what patients see now
--   prescription_handouts    a guide given at a visit, with the version the
--                            doctor gave that day (the record of the visit)
--   handout_share_links      the code in the QR; one per prescription
--
-- Rules the service keeps:
--   - Replacing a file adds a version. Old versions are never overwritten.
--   - removed_at hides a guide from new visits. Patients who have it keep it.
--   - withdrawn_at also hides it from patients. It is set only on a removed guide.
--   - A file added for one patient stays in prescription_attachments. It is
--     never on the QR page.
--
-- Safety:
--   Additive. New tables and one new private bucket. No existing table changes.
--   SELECT-own policies only. The service role writes.
--
-- Reverse migration (document only):
--   DROP TABLE IF EXISTS handout_share_links;
--   DROP TABLE IF EXISTS prescription_handouts;
--   DROP TABLE IF EXISTS doctor_handout_versions;
--   DROP TABLE IF EXISTS doctor_handouts;
--   -- DELETE FROM storage.buckets WHERE id = 'doctor-handouts';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Library
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctor_handouts (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title         TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    language      TEXT NULL CHECK (language IS NULL OR char_length(language) BETWEEN 2 AND 40),
    tags          TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 10),
    use_count     INTEGER NOT NULL DEFAULT 0 CHECK (use_count >= 0),
    last_used_at  TIMESTAMPTZ NULL,
    removed_at    TIMESTAMPTZ NULL,
    withdrawn_at  TIMESTAMPTZ NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT doctor_handouts_withdrawn_is_removed
      CHECK (withdrawn_at IS NULL OR removed_at IS NOT NULL)
);

COMMENT ON TABLE doctor_handouts IS
  '302: a doctor''s own patient guides. Many patients see each one, so never a patient''s own file.';
COMMENT ON COLUMN doctor_handouts.removed_at IS
  '302: hidden from new visits. Patients who already have the guide can still open it.';
COMMENT ON COLUMN doctor_handouts.withdrawn_at IS
  '302: also hidden from patients who already have the guide.';

CREATE INDEX IF NOT EXISTS idx_doctor_handouts_doctor
  ON doctor_handouts (doctor_id, use_count DESC);

DROP TRIGGER IF EXISTS doctor_handouts_updated_at ON doctor_handouts;
CREATE TRIGGER doctor_handouts_updated_at
  BEFORE UPDATE ON doctor_handouts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ----------------------------------------------------------------------------
-- 2. Versions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctor_handout_versions (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    handout_id       UUID NOT NULL REFERENCES doctor_handouts(id) ON DELETE CASCADE,
    doctor_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    version          INTEGER NOT NULL CHECK (version >= 1),
    source           TEXT NOT NULL CHECK (source IN ('file', 'link')),
    file_path        TEXT NULL,
    file_type        TEXT NULL,
    link_url         TEXT NULL CHECK (link_url IS NULL OR char_length(link_url) <= 2000),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT doctor_handout_versions_unique UNIQUE (handout_id, version),
    CONSTRAINT doctor_handout_versions_one_source CHECK (
      (source = 'file' AND file_path IS NOT NULL AND file_type IS NOT NULL AND link_url IS NULL)
      OR (source = 'link' AND link_url IS NOT NULL AND file_path IS NULL AND file_type IS NULL)
    )
);

COMMENT ON TABLE doctor_handout_versions IS
  '302: every file or link a guide has had. The highest version is the current one. Rows are never changed.';
COMMENT ON COLUMN doctor_handout_versions.file_path IS
  '302: object key in doctor-handouts. Ids only. Do not log this value.';

CREATE INDEX IF NOT EXISTS idx_doctor_handout_versions_doctor
  ON doctor_handout_versions (doctor_id);

-- ----------------------------------------------------------------------------
-- 3. Given at a visit
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prescription_handouts (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prescription_id  UUID NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    handout_id       UUID NOT NULL REFERENCES doctor_handouts(id) ON DELETE CASCADE,
    version_id       UUID NOT NULL REFERENCES doctor_handout_versions(id) ON DELETE CASCADE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT prescription_handouts_unique UNIQUE (prescription_id, handout_id)
);

COMMENT ON TABLE prescription_handouts IS
  '302: a library guide given at a visit. version_id is what the doctor gave that day. Patients see the newest version.';

CREATE INDEX IF NOT EXISTS idx_prescription_handouts_handout
  ON prescription_handouts (handout_id);

-- ----------------------------------------------------------------------------
-- 4. QR link
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS handout_share_links (
    code             TEXT PRIMARY KEY CHECK (code ~ '^[A-Za-z0-9]{16}$'),
    prescription_id  UUID NOT NULL UNIQUE REFERENCES prescriptions(id) ON DELETE CASCADE,
    expires_at       TIMESTAMPTZ NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE handout_share_links IS
  '302: the random code in the prescription QR. It opens the guides given at that visit, with no patient details. Do not log the code.';

-- ----------------------------------------------------------------------------
-- 5. Access: a doctor reads their own rows. No write policies.
-- ----------------------------------------------------------------------------
ALTER TABLE doctor_handouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctor_handout_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescription_handouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE handout_share_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS doctor_handouts_select_own ON doctor_handouts;
CREATE POLICY doctor_handouts_select_own
  ON doctor_handouts FOR SELECT
  USING (auth.uid() = doctor_id);

DROP POLICY IF EXISTS doctor_handout_versions_select_own ON doctor_handout_versions;
CREATE POLICY doctor_handout_versions_select_own
  ON doctor_handout_versions FOR SELECT
  USING (auth.uid() = doctor_id);

DROP POLICY IF EXISTS prescription_handouts_select_own ON prescription_handouts;
CREATE POLICY prescription_handouts_select_own
  ON prescription_handouts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM prescriptions p
      WHERE p.id = prescription_handouts.prescription_id
        AND p.doctor_id = auth.uid()
    )
  );

-- handout_share_links has no policy on purpose. Only the server reads a code.

-- ----------------------------------------------------------------------------
-- 6. Files. Private. The service role mints every upload and download link.
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('doctor-handouts', 'doctor-handouts', false)
ON CONFLICT (id) DO NOTHING;

UPDATE storage.buckets
   SET public = false,
       file_size_limit = 10485760,
       allowed_mime_types = ARRAY[
         'image/jpeg', 'image/png', 'image/webp', 'application/pdf'
       ]
 WHERE id = 'doctor-handouts';

-- ============================================================================
-- Migration Complete
-- ============================================================================
