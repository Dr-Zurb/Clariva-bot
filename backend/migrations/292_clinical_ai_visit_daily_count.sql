-- ============================================================================
-- 292_clinical_ai_visit_daily_count.sql
-- Date: 2026-11-28
-- ============================================================================
-- Purpose:
--   A separate daily count for the visit agent. Today's Halo Sense keeps
--   its own table and its limit of 50. Visit asks use this table and
--   their own allowance (default 400, provisional, in config).
--   One row per doctor per practice day. Numbers only. The day is chosen
--   by the server from the practice timezone. No question, answer, page
--   name, or patient id.
--
-- Hard-rules:
--   SELECT policy only. No write policy. The service role writes.
--   A doctor reads only their own rows. A desk login is not the doctor,
--   so it reads nothing here.
--   Owner reviews this file before it is applied. Do not apply it from
--   the agent.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS clinical_ai_daily_usage_select_own ON clinical_ai_daily_usage;
--   DROP FUNCTION IF EXISTS public.clinical_ai_count_ask(uuid, date, integer, integer);
--   DROP TABLE IF EXISTS clinical_ai_daily_usage;
-- ============================================================================

CREATE TABLE IF NOT EXISTS clinical_ai_daily_usage (
  doctor_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day               DATE NOT NULL,
  asks              INTEGER NOT NULL DEFAULT 0 CHECK (asks >= 0),
  tokens_sent       INTEGER NOT NULL DEFAULT 0 CHECK (tokens_sent >= 0),
  tokens_received   INTEGER NOT NULL DEFAULT 0 CHECK (tokens_received >= 0),
  PRIMARY KEY (doctor_id, day)
);

COMMENT ON TABLE clinical_ai_daily_usage IS
  'One row per doctor per practice day for visit asks. Counts and token totals only. No questions, answers, page names, or patient ids.';

COMMENT ON COLUMN clinical_ai_daily_usage.day IS
  'The practice day, taken from doctor_settings.timezone. Not a scan of audit_logs.';

CREATE OR REPLACE FUNCTION public.clinical_ai_count_ask(
  p_doctor_id uuid,
  p_day date,
  p_tokens_sent integer,
  p_tokens_received integer
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.clinical_ai_daily_usage (doctor_id, day, asks, tokens_sent, tokens_received)
  VALUES (
    p_doctor_id,
    p_day,
    1,
    GREATEST(p_tokens_sent, 0),
    GREATEST(p_tokens_received, 0)
  )
  ON CONFLICT (doctor_id, day) DO UPDATE
  SET asks = clinical_ai_daily_usage.asks + 1,
      tokens_sent = clinical_ai_daily_usage.tokens_sent + GREATEST(p_tokens_sent, 0),
      tokens_received = clinical_ai_daily_usage.tokens_received + GREATEST(p_tokens_received, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.clinical_ai_count_ask(uuid, date, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.clinical_ai_count_ask(uuid, date, integer, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.clinical_ai_count_ask(uuid, date, integer, integer) TO service_role;

ALTER TABLE clinical_ai_daily_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinical_ai_daily_usage_select_own ON clinical_ai_daily_usage;
CREATE POLICY clinical_ai_daily_usage_select_own
  ON clinical_ai_daily_usage FOR SELECT
  USING (doctor_id = auth.uid());

COMMENT ON POLICY clinical_ai_daily_usage_select_own ON clinical_ai_daily_usage IS
  'A doctor reads their own visit counts. Writes stay on the server. A desk login has no row.';
