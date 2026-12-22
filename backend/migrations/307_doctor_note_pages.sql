-- ============================================================================
-- 307_doctor_note_pages.sql
-- My notes: pages of lines, in place of the single list in 306
-- Date: 2026-12-21
-- ============================================================================
-- Purpose:
--   A page a day, made by itself, and pages the doctor names, such as Topics
--   to study. A page is a list of lines: heading, tick, list or plain.
--
-- Columns:
--   day       the date of a daily page. NULL on a page the doctor named
--   title     the name of a named page. NULL on a daily page
--   lines     [{ id, kind, text, done }], in order
--   version   goes up by one on every save, so two screens cannot overwrite
--             each other
--   is_empty  nothing written yet
--
-- PHI:
--   Free text, so it is handled as PHI. Never log title or lines. They are
--   never printed, never shown to a patient or clinic staff, and never sent to
--   an AI service.
--
-- Safety:
--   Drops doctor_own_notes (306) and what is in it. That table was used only
--   for trying out the first version, on 21 Dec 2026.
--   One new table. A SELECT-own policy only. The service role writes.
--
-- Rollback (documented only):
--   DROP TABLE IF EXISTS doctor_note_pages;
-- ============================================================================

DROP TABLE IF EXISTS doctor_own_notes;

CREATE TABLE IF NOT EXISTS doctor_note_pages (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    day         DATE NULL,
    title       TEXT NULL CHECK (char_length(title) <= 80),
    lines       JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(lines) = 'array'),
    version     INTEGER NOT NULL DEFAULT 1,
    is_empty    BOOLEAN GENERATED ALWAYS AS (lines = '[]'::jsonb) STORED,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT doctor_note_pages_day_or_title CHECK ((day IS NULL) <> (title IS NULL)),
    -- One page a day. Named pages have no day, so this does not limit them.
    CONSTRAINT doctor_note_pages_one_a_day UNIQUE (doctor_id, day)
);

COMMENT ON TABLE doctor_note_pages IS
  '307: a doctor''s private notes to themselves. Not part of a patient''s record. Do not log title or lines.';

DROP TRIGGER IF EXISTS doctor_note_pages_updated_at ON doctor_note_pages;
CREATE TRIGGER doctor_note_pages_updated_at
  BEFORE UPDATE ON doctor_note_pages
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- A doctor reads their own rows. No write policies.
ALTER TABLE doctor_note_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS doctor_note_pages_select_own ON doctor_note_pages;
CREATE POLICY doctor_note_pages_select_own
  ON doctor_note_pages FOR SELECT
  USING (auth.uid() = doctor_id);

-- ============================================================================
-- Migration Complete
-- ============================================================================
