-- ============================================================================
-- 290_liora_ratings.sql
-- Date: 2026-11-25
-- ============================================================================
-- Purpose:
--   A doctor's thumb on one Halo Sense reply.
--   The row holds the skill, the rating, the model, the page kind, and the time.
--   It does not hold the question, the answer, a title, or a note.
--
-- Hard-rules:
--   SELECT policy only. No write policy. The service role writes.
--   A doctor reads only their own rows. A desk login is not the doctor.
--   The owner reviews this file before it is applied.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS liora_ratings_select_own ON liora_ratings;
--   DROP TRIGGER IF EXISTS liora_ratings_touch ON liora_ratings;
--   DROP FUNCTION IF EXISTS public.liora_rating_touch();
--   DROP TABLE IF EXISTS liora_ratings;
-- ============================================================================

CREATE TABLE IF NOT EXISTS liora_ratings (
  id          UUID PRIMARY KEY,
  doctor_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  skill       TEXT NOT NULL,
  rating      TEXT NOT NULL,
  model       TEXT NOT NULL,
  page_kind   TEXT NOT NULL,
  rated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT liora_ratings_skill CHECK (
    skill IN ('app-help', 'coach', 'idea-note', 'idea-titles', 'writing')
  ),
  CONSTRAINT liora_ratings_value CHECK (rating IN ('up', 'down')),
  CONSTRAINT liora_ratings_model CHECK (model ~ '^[A-Za-z0-9._:-]{1,64}$'),
  CONSTRAINT liora_ratings_page_kind CHECK (
    page_kind IN ('app', 'content', 'counts', 'patient-list')
  )
);

COMMENT ON TABLE liora_ratings IS
  'One thumb on one reply. Skill, rating, model, page kind, and time. No question and no answer.';

COMMENT ON COLUMN liora_ratings.skill IS
  'The skill key that answered. Not a sentence.';

COMMENT ON COLUMN liora_ratings.rating IS
  'up or down.';

COMMENT ON COLUMN liora_ratings.model IS
  'The model name. At most 64 characters, no spaces.';

COMMENT ON COLUMN liora_ratings.page_kind IS
  'The page kind. Not the page name.';

CREATE INDEX IF NOT EXISTS liora_ratings_doctor_idx
  ON liora_ratings (doctor_id, rated_at DESC);

CREATE INDEX IF NOT EXISTS liora_ratings_skill_idx
  ON liora_ratings (skill, rated_at DESC);

CREATE OR REPLACE FUNCTION public.liora_rating_touch()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.rated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS liora_ratings_touch ON liora_ratings;
CREATE TRIGGER liora_ratings_touch
  BEFORE INSERT OR UPDATE ON liora_ratings
  FOR EACH ROW
  EXECUTE FUNCTION public.liora_rating_touch();

REVOKE ALL ON FUNCTION public.liora_rating_touch() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.liora_rating_touch() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.liora_rating_touch() TO service_role;

ALTER TABLE liora_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS liora_ratings_select_own ON liora_ratings;
CREATE POLICY liora_ratings_select_own
  ON liora_ratings FOR SELECT
  USING (doctor_id = auth.uid());

COMMENT ON POLICY liora_ratings_select_own ON liora_ratings IS
  'A doctor reads their own ratings. Writes stay on the server. A desk login has no row.';
