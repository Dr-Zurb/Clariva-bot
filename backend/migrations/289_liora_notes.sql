-- ============================================================================
-- 289_liora_notes.sql
-- Date: 2026-11-25
-- ============================================================================
-- Purpose:
--   Short notes the doctor approved about themselves or their social work.
--   One line each. Not a chat, not a patient, not anyone's health.
--   Its own table so turning Halo Sense off can clear notes and keep the profile.
--
-- Hard-rules:
--   SELECT policy only. No write policy. The service role writes.
--   A doctor reads only their own rows. A desk login is not the doctor.
--   The owner applied this file on 25 Nov 2026.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS liora_notes_select_own ON liora_notes;
--   DROP TRIGGER IF EXISTS liora_notes_limit ON liora_notes;
--   DROP FUNCTION IF EXISTS public.liora_note_limit();
--   DROP TABLE IF EXISTS liora_notes;
-- ============================================================================

CREATE TABLE IF NOT EXISTS liora_notes (
  id          UUID PRIMARY KEY,
  doctor_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  line        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT liora_notes_line_len CHECK (
    char_length(btrim(line)) >= 1 AND char_length(line) <= 160
  )
);

COMMENT ON TABLE liora_notes IS
  'Notes this doctor approved. One short line about the doctor or their social work. No chat text.';

COMMENT ON COLUMN liora_notes.line IS
  'At most 160 characters. The service refuses a line the mask would change.';

CREATE INDEX IF NOT EXISTS liora_notes_doctor_idx
  ON liora_notes (doctor_id, updated_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS liora_notes_doctor_line
  ON liora_notes (doctor_id, lower(line));

CREATE OR REPLACE FUNCTION public.liora_note_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  existing integer;
BEGIN
  IF NEW.line IS NULL OR char_length(btrim(NEW.line)) = 0 OR char_length(NEW.line) > 160 THEN
    RAISE EXCEPTION 'note limit';
  END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT count(*) INTO existing FROM liora_notes WHERE doctor_id = NEW.doctor_id;
    IF existing >= 20 THEN
      RAISE EXCEPTION 'note limit';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS liora_notes_limit ON liora_notes;
CREATE TRIGGER liora_notes_limit
  BEFORE INSERT OR UPDATE ON liora_notes
  FOR EACH ROW
  EXECUTE FUNCTION public.liora_note_limit();

REVOKE ALL ON FUNCTION public.liora_note_limit() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.liora_note_limit() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.liora_note_limit() TO service_role;

ALTER TABLE liora_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS liora_notes_select_own ON liora_notes;
CREATE POLICY liora_notes_select_own
  ON liora_notes FOR SELECT
  USING (doctor_id = auth.uid());

COMMENT ON POLICY liora_notes_select_own ON liora_notes IS
  'A doctor reads their own notes. Writes stay on the server. A desk login has no row.';
