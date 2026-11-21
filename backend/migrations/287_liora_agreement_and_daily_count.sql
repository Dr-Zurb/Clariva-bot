-- ============================================================================
-- 287_liora_agreement_and_daily_count.sql
-- Date: 2026-11-18
-- ============================================================================
-- Purpose:
--   Two records for Halo Sense, the doctor's in-app assistant.
--   liora_agreements: whether this doctor agreed to the current wording,
--   when, and which version. Turning her off sets withdrawn_at. The earlier
--   agreement is kept. A new wording version is a different agreed_version,
--   so the old agreement does not cover it.
--   liora_daily_usage: how many asks, and how many tokens, on one practice
--   day. Numbers only. The day is chosen by the server from the practice
--   timezone. This table is the count. Do not scan audit_logs for it.
--   Neither table has a column for what the doctor typed or what the model
--   wrote.
--
-- Hard-rules:
--   SELECT policy only. No write policy. The service role writes.
--   A doctor reads only their own rows. A desk login is not the doctor,
--   so it reads nothing here.
--   Owner reviews this file before it is applied.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS liora_agreements_select_own ON liora_agreements;
--   DROP POLICY IF EXISTS liora_daily_usage_select_own ON liora_daily_usage;
--   DROP FUNCTION IF EXISTS public.liora_count_ask(uuid, date, integer, integer);
--   DROP TABLE IF EXISTS liora_daily_usage;
--   DROP TABLE IF EXISTS liora_agreements;
-- ============================================================================

CREATE TABLE IF NOT EXISTS liora_agreements (
  doctor_id       UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  agreed_version  TEXT NOT NULL CHECK (agreed_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  agreed_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  withdrawn_at    TIMESTAMPTZ NULL
);

COMMENT ON TABLE liora_agreements IS
  'Whether this doctor agreed to Halo Sense, which wording version, and when they turned her off. No message text.';

COMMENT ON COLUMN liora_agreements.agreed_version IS
  'Wording version the server chose. A date stamp, not text from the doctor or the model.';

CREATE TABLE IF NOT EXISTS liora_daily_usage (
  doctor_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day               DATE NOT NULL,
  asks              INTEGER NOT NULL DEFAULT 0 CHECK (asks >= 0),
  tokens_sent       INTEGER NOT NULL DEFAULT 0 CHECK (tokens_sent >= 0),
  tokens_received   INTEGER NOT NULL DEFAULT 0 CHECK (tokens_received >= 0),
  PRIMARY KEY (doctor_id, day)
);

COMMENT ON TABLE liora_daily_usage IS
  'One row per doctor per practice day. Counts and token totals only. No questions, answers, page names, or summaries.';

COMMENT ON COLUMN liora_daily_usage.day IS
  'The practice day, taken from doctor_settings.timezone. Not a scan of audit_logs.';

CREATE OR REPLACE FUNCTION public.liora_count_ask(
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
  INSERT INTO public.liora_daily_usage (doctor_id, day, asks, tokens_sent, tokens_received)
  VALUES (
    p_doctor_id,
    p_day,
    1,
    GREATEST(p_tokens_sent, 0),
    GREATEST(p_tokens_received, 0)
  )
  ON CONFLICT (doctor_id, day) DO UPDATE
  SET asks = liora_daily_usage.asks + 1,
      tokens_sent = liora_daily_usage.tokens_sent + GREATEST(p_tokens_sent, 0),
      tokens_received = liora_daily_usage.tokens_received + GREATEST(p_tokens_received, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.liora_count_ask(uuid, date, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.liora_count_ask(uuid, date, integer, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.liora_count_ask(uuid, date, integer, integer) TO service_role;

ALTER TABLE liora_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE liora_daily_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS liora_agreements_select_own ON liora_agreements;
CREATE POLICY liora_agreements_select_own
  ON liora_agreements FOR SELECT
  USING (doctor_id = auth.uid());

DROP POLICY IF EXISTS liora_daily_usage_select_own ON liora_daily_usage;
CREATE POLICY liora_daily_usage_select_own
  ON liora_daily_usage FOR SELECT
  USING (doctor_id = auth.uid());

COMMENT ON POLICY liora_agreements_select_own ON liora_agreements IS
  'A doctor reads their own agreement. Writes stay on the server. A desk login has no row.';

COMMENT ON POLICY liora_daily_usage_select_own ON liora_daily_usage IS
  'A doctor reads their own daily counts. Writes stay on the server. A desk login has no row.';
