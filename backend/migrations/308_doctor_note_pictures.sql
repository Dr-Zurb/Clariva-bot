-- ============================================================================
-- 308_doctor_note_pictures.sql
-- My notes: pictures on a page
-- Date: 2026-12-21
-- ============================================================================
-- Purpose:
--   A doctor can paste, drop or pick a picture into My notes, such as a photo
--   of a textbook page. A line of doctor_note_pages (307) holds the picture's
--   id and size. The file is in a private bucket, named by that id.
--
-- Columns:
--   id            made by the screen, so sending a picture twice keeps it once
--   doctor_id     NULL once the account is deleted, so the file is cleaned up
--   unused_since  when the clean-up first found it on no page. NULL while used
--
-- PHI:
--   A picture can show a patient, so it is handled as PHI, as the writing is.
--   No storage policy: only the server can read, list, add or delete a file.
--   Never sent to an AI service.
--
-- Deleting:
--   note_pictures_to_delete() gives the pictures that have been on no page for
--   a day. The wait is there so Undo can bring a picture back.
--
-- Safety:
--   Additive. One new table, one new private bucket, one function. Safe to run
--   twice. The lines column in 307 does not change.
--
-- Rollback (documented only):
--   DROP FUNCTION IF EXISTS public.note_pictures_to_delete(integer);
--   DROP TABLE IF EXISTS doctor_note_pictures;
--   -- Once the bucket is empty:
--   -- DELETE FROM storage.buckets WHERE id = 'doctor-note-pictures';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Bucket. No storage.objects policy, so only the service role gets in.
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('doctor-note-pictures', 'doctor-note-pictures', false)
ON CONFLICT (id) DO NOTHING;

UPDATE storage.buckets
   SET public = false,
       file_size_limit = 4194304, -- 4 MB. The screen shrinks a photo first.
       allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
 WHERE id = 'doctor-note-pictures';

-- ----------------------------------------------------------------------------
-- 2. Whose picture it is
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctor_note_pictures (
    id            UUID PRIMARY KEY,
    doctor_id     UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    unused_since  TIMESTAMPTZ NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_doctor_note_pictures_doctor
  ON doctor_note_pictures (doctor_id);

COMMENT ON TABLE doctor_note_pictures IS
  '308: whose picture a file in the doctor-note-pictures bucket is. The file name is the id.';

-- A doctor reads their own rows. No write policies.
ALTER TABLE doctor_note_pictures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS doctor_note_pictures_select_own ON doctor_note_pictures;
CREATE POLICY doctor_note_pictures_select_own
  ON doctor_note_pictures FOR SELECT
  USING (auth.uid() = doctor_id);

-- ----------------------------------------------------------------------------
-- 3. Pictures that are on no page any more
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.note_pictures_to_delete(p_limit integer)
RETURNS SETOF uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- A picture can be on two pages, or come back by Undo, so every page is asked.
  WITH looked AS (
    SELECT p.id,
           EXISTS (
             SELECT 1
               FROM doctor_note_pages g
              WHERE g.doctor_id = p.doctor_id
                AND g.lines @> jsonb_build_array(
                      jsonb_build_object('picture', jsonb_build_object('id', p.id)))
           ) AS used
      FROM doctor_note_pictures p
  )
  UPDATE doctor_note_pictures p
     SET unused_since = CASE WHEN looked.used THEN NULL ELSE now() END
    FROM looked
   WHERE p.id = looked.id
     AND looked.used = (p.unused_since IS NOT NULL);

  RETURN QUERY
    SELECT p.id
      FROM doctor_note_pictures p
     WHERE p.unused_since < now() - INTERVAL '1 day'
     ORDER BY p.unused_since
     LIMIT p_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.note_pictures_to_delete(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.note_pictures_to_delete(integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.note_pictures_to_delete(integer) TO service_role;

-- ============================================================================
-- Migration Complete
-- ============================================================================
