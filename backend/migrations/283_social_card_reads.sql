-- ============================================================================
-- 283_social_card_reads.sql
-- Date: 2026-11-12
-- ============================================================================
-- Purpose:
--   One read time per side of a handed card. The row holds a time, not
--   words and not a name. The doctor and the editor this Making card was
--   handed to can read both rows, using the check from 282. Writes stay
--   on the server. notified_at stays empty until an email is sent.
--
-- Hard-rules:
--   SELECT policy only. No write policy. Do not change the line table.
--   Do not rewrite the cut check from 282.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS social_card_reads_select ON social_card_reads;
--   ALTER PUBLICATION supabase_realtime DROP TABLE social_card_reads;
--   DROP TABLE IF EXISTS social_card_reads;
-- ============================================================================

CREATE TABLE IF NOT EXISTS social_card_reads (
  card_id     UUID NOT NULL REFERENCES social_cards(id) ON DELETE CASCADE,
  doctor_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reader      TEXT NOT NULL CHECK (reader IN ('doctor', 'editor')),
  read_at     TIMESTAMPTZ NOT NULL,
  notified_at TIMESTAMPTZ NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, reader)
);

COMMENT ON TABLE social_card_reads IS
  'One read time per side per card. No message text and no name. Do not log the message.';

ALTER TABLE social_card_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS social_card_reads_select ON social_card_reads;
CREATE POLICY social_card_reads_select
  ON social_card_reads FOR SELECT
  USING (
    doctor_id = auth.uid()
    OR public.editor_can_read_social_card_turn(card_id)
  );

COMMENT ON POLICY social_card_reads_select ON social_card_reads IS
  'The doctor reads their rows. The handed editor who can cut reads that card. Writes stay on the server.';

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE social_card_reads;
EXCEPTION
  WHEN duplicate_object THEN
    NULL;
  WHEN undefined_object THEN
    RAISE NOTICE 'supabase_realtime publication not found; skipping ADD TABLE social_card_reads';
END $$;

NOTIFY pgrst, 'reload schema';
