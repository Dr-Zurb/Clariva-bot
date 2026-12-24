-- ============================================================================
-- 313_social_weekly_ideas.sql
-- Date: 2026-12-24
-- ============================================================================
-- Purpose:
--   Once a week AxoAid adds a few ideas to a doctor's Thoughts and ideas.
--
--   social_cards.axoaid_reason
--     Why AxoAid added this card, one line written by our own rules. Empty on
--     every card a person made. An idea nobody touches for two weeks goes to
--     the bin. Touched means updated_at has moved past created_at.
--   social_posting_plans.weekly_ideas
--     The doctor's switch for the weekly ideas.
--   social_idea_weeks
--     One row per doctor per week. The row is taken before the ideas are
--     written, so a restart, or a second server, cannot add them twice.
--
-- Hard rules:
--   RLS on for the new table, no policy: only the server. The two new columns
--   follow the rules their tables already have. No patient data. No number
--   from Instagram is kept here.
--
-- Safety:
--   Adds only. Nothing that exists is changed. Safe to run twice.
--
-- Rollback (document only):
--   DROP TABLE IF EXISTS social_idea_weeks;
--   ALTER TABLE social_posting_plans DROP COLUMN IF EXISTS weekly_ideas;
--   ALTER TABLE social_cards DROP COLUMN IF EXISTS axoaid_reason;
-- ============================================================================

ALTER TABLE social_cards
  ADD COLUMN IF NOT EXISTS axoaid_reason TEXT NULL
  CHECK (axoaid_reason IS NULL OR char_length(axoaid_reason) BETWEEN 1 AND 200);

COMMENT ON COLUMN social_cards.axoaid_reason IS
  'Why AxoAid added this idea. NULL on a card a person made. Written by rules, not by the AI. Do not log.';

ALTER TABLE social_posting_plans
  ADD COLUMN IF NOT EXISTS weekly_ideas BOOLEAN NOT NULL DEFAULT TRUE;

COMMENT ON COLUMN social_posting_plans.weekly_ideas IS
  'Whether AxoAid adds ideas to the board each week.';

CREATE TABLE IF NOT EXISTS social_idea_weeks (
  doctor_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start  DATE NOT NULL,
  added       SMALLINT NOT NULL DEFAULT 0 CHECK (added BETWEEN 0 AND 20),
  claimed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (doctor_id, week_start)
);

COMMENT ON TABLE social_idea_weeks IS
  'One row per doctor per week of AxoAid ideas. Taken before the ideas are written. Service role only.';

ALTER TABLE social_idea_weeks ENABLE ROW LEVEL SECURITY;
