-- ============================================================================
-- 312_social_posting_plans.sql
-- Date: 2026-12-24
-- ============================================================================
-- Purpose:
--   The plan a doctor makes for their Instagram page: what to be known for,
--   who the posts speak to, the language, how many posts a week, and one
--   series that repeats. It is shown at the top of Social > Analytics.
--
--   pace_since is when this number of posts a week was first saved. The
--   check-up judges the pace only once it is four weeks old.
--
-- Hard rules:
--   RLS on, no policy. The service role reads and writes. A signed-in doctor
--   reaches the row only through the server, which uses their own id.
--   No patient data. Nothing read from Instagram is kept here.
--
-- Safety:
--   One new table. Nothing that exists is changed. Safe to run twice.
--
-- Rollback (document only; it deletes the plans):
--   DROP TABLE IF EXISTS social_posting_plans;
-- ============================================================================

CREATE TABLE IF NOT EXISTS social_posting_plans (
  doctor_id       UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  topics          TEXT[] NOT NULL CHECK (cardinality(topics) BETWEEN 1 AND 3),
  audience        TEXT NOT NULL DEFAULT '' CHECK (char_length(audience) <= 80),
  language        TEXT NOT NULL DEFAULT '' CHECK (char_length(language) <= 60),
  posts_per_week  SMALLINT NOT NULL CHECK (posts_per_week BETWEEN 1 AND 7),
  series          TEXT NOT NULL DEFAULT '' CHECK (char_length(series) <= 120),
  pace_since      TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE social_posting_plans IS
  'One posting plan per doctor, typed or accepted by the doctor. Service role only. No patient data.';

ALTER TABLE social_posting_plans ENABLE ROW LEVEL SECURITY;
