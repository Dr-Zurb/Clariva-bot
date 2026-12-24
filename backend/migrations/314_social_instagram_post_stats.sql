-- ============================================================================
-- 314_social_instagram_post_stats.sql
-- Date: 2026-12-24
-- ============================================================================
-- Purpose:
--   Numbers of the posts a doctor put up straight from Instagram, so What
--   worked can compare them with the posts from the board.
--
--   Only numbers are kept, under Instagram's own id for the post. The privacy
--   page says captions, links and dates are not saved, so they are not here:
--   they are read again when the doctor opens the page.
--   A row with no numbers is a post Instagram would not measure. It is kept so
--   that the hourly job does not ask for it again and again.
--
-- Hard rules:
--   RLS on, no policy: only the server. No patient data. The rows go when the
--   doctor disconnects Instagram, and when the login is deleted.
--
-- Safety:
--   Adds only. Safe to run twice.
--
-- Rollback (document only):
--   DROP TABLE IF EXISTS social_instagram_post_stats;
-- ============================================================================

CREATE TABLE IF NOT EXISTS social_instagram_post_stats (
  doctor_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  media_id     TEXT NOT NULL CHECK (char_length(media_id) BETWEEN 1 AND 64),
  views        INTEGER NULL,
  saves        INTEGER NULL,
  shares       INTEGER NULL,
  watch_ms     INTEGER NULL,
  measured_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (doctor_id, media_id)
);

COMMENT ON TABLE social_instagram_post_stats IS
  'Numbers of Instagram posts that are not on the board. No caption, link or date. NULL is unmeasured, not zero. Service role only.';

ALTER TABLE social_instagram_post_stats ENABLE ROW LEVEL SECURITY;
