-- ============================================================================
-- 285_social_card_changes.sql
-- Date: 2026-11-17
-- ============================================================================
-- Purpose:
--   One agreed change on a handed Making card. The row is one line, who
--   added it, an optional pointer to a message, and an optional tick.
--   A folded row remembers which cut it belonged to. The doctor and the
--   editor this Making card was handed to can read the rows, using the
--   check from 282. Writes stay on the server.
--
-- Hard-rules:
--   SELECT policy only. No write policy. Do not rewrite the cut check
--   from 282. Do not log the line.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS social_card_changes_select ON social_card_changes;
--   ALTER PUBLICATION supabase_realtime DROP TABLE social_card_changes;
--   DROP TRIGGER IF EXISTS social_card_changes_cap ON social_card_changes;
--   DROP TRIGGER IF EXISTS social_card_changes_same_card ON social_card_changes;
--   DROP FUNCTION IF EXISTS public.social_card_changes_cap();
--   DROP FUNCTION IF EXISTS public.social_card_changes_same_card();
--   DROP TABLE IF EXISTS social_card_changes;
-- ============================================================================

CREATE TABLE IF NOT EXISTS social_card_changes (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id      UUID NOT NULL REFERENCES social_cards(id) ON DELETE CASCADE,
  doctor_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body         TEXT NOT NULL,
  added_by     TEXT NOT NULL CHECK (added_by IN ('doctor', 'editor')),
  turn_id      UUID NULL REFERENCES social_card_turns(id) ON DELETE SET NULL,
  at_ms        INTEGER NULL CHECK (at_ms IS NULL OR at_ms >= 0),
  end_ms       INTEGER NULL CHECK (end_ms IS NULL OR end_ms >= 0),
  still_index  INTEGER NULL CHECK (still_index IS NULL OR (still_index >= 0 AND still_index <= 5)),
  done_by      TEXT NULL CHECK (done_by IS NULL OR done_by IN ('doctor', 'editor')),
  done_at      TIMESTAMPTZ NULL,
  cut          INTEGER NULL CHECK (cut IS NULL OR cut >= 1),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT social_card_changes_body CHECK (
    char_length(body) BETWEEN 1 AND 200
    AND body = btrim(body)
    AND strpos(body, chr(10)) = 0
    AND strpos(body, chr(13)) = 0
  ),
  CONSTRAINT social_card_changes_range CHECK (
    end_ms IS NULL OR (at_ms IS NOT NULL AND end_ms > at_ms)
  ),
  CONSTRAINT social_card_changes_tick CHECK (
    (done_by IS NULL AND done_at IS NULL)
    OR (done_by IS NOT NULL AND done_at IS NOT NULL)
  )
);

COMMENT ON TABLE social_card_changes IS
  'One agreed change on a handed card. At most 30 rows. Do not log body.';

CREATE INDEX IF NOT EXISTS social_card_changes_card_idx
  ON social_card_changes (card_id, created_at);

CREATE OR REPLACE FUNCTION public.social_card_changes_cap()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (
    SELECT COUNT(*)
    FROM social_card_changes
    WHERE card_id = NEW.card_id
  ) >= 30 THEN
    RAISE EXCEPTION 'A card can hold 30 changes' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS social_card_changes_cap ON social_card_changes;
CREATE TRIGGER social_card_changes_cap
  BEFORE INSERT ON social_card_changes
  FOR EACH ROW
  EXECUTE FUNCTION public.social_card_changes_cap();

CREATE OR REPLACE FUNCTION public.social_card_changes_same_card()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.turn_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM social_card_turns
    WHERE id = NEW.turn_id
      AND card_id = NEW.card_id
  ) THEN
    RAISE EXCEPTION 'That line is not on this card' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS social_card_changes_same_card ON social_card_changes;
CREATE TRIGGER social_card_changes_same_card
  BEFORE INSERT OR UPDATE OF turn_id, card_id ON social_card_changes
  FOR EACH ROW
  EXECUTE FUNCTION public.social_card_changes_same_card();

REVOKE ALL ON FUNCTION public.social_card_changes_cap() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.social_card_changes_same_card() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.social_card_changes_cap() TO service_role;
GRANT EXECUTE ON FUNCTION public.social_card_changes_same_card() TO service_role;

ALTER TABLE social_card_changes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS social_card_changes_select ON social_card_changes;
CREATE POLICY social_card_changes_select
  ON social_card_changes FOR SELECT
  USING (
    doctor_id = auth.uid()
    OR public.editor_can_read_social_card_turn(card_id)
  );

COMMENT ON POLICY social_card_changes_select ON social_card_changes IS
  'The doctor reads their rows. The handed editor who can cut reads that card. Writes stay on the server.';

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE social_card_changes;
EXCEPTION
  WHEN duplicate_object THEN
    NULL;
  WHEN undefined_object THEN
    RAISE NOTICE 'supabase_realtime publication not found; skipping ADD TABLE social_card_changes';
END $$;

NOTIFY pgrst, 'reload schema';
