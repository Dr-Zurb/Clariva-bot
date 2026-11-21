-- ============================================================================
-- 284_social_card_pings.sql
-- Date: 2026-11-13
-- ============================================================================
-- Purpose:
--   A small wake when a handed card’s file, words, handoff, or stage
--   changes. The row says which kind and when. It holds no words, no
--   path, and no title. The doctor who owns it can read it. The editor
--   login written on the row can read it too, including after the handoff
--   ends. The cut check from 282 would say no then, so this policy does
--   not call that function. Writes stay on the server.
--
-- Hard-rules:
--   SELECT policy only. No write policy. Do not publish social_cards.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS social_card_pings_select ON social_card_pings;
--   ALTER PUBLICATION supabase_realtime DROP TABLE social_card_pings;
--   DROP TABLE IF EXISTS social_card_pings;
-- ============================================================================

CREATE TABLE IF NOT EXISTS social_card_pings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id         UUID NOT NULL REFERENCES social_cards(id) ON DELETE CASCADE,
  doctor_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  editor_user_id  UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('file', 'words', 'handoff', 'stage')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE social_card_pings IS
  'A wake that a handed card changed. Kind and time only. No words, no path, and no title. Do not log the message.';

CREATE INDEX IF NOT EXISTS social_card_pings_created_at_idx
  ON social_card_pings (created_at);

ALTER TABLE social_card_pings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS social_card_pings_select ON social_card_pings;
CREATE POLICY social_card_pings_select
  ON social_card_pings FOR SELECT
  USING (
    doctor_id = auth.uid()
    OR editor_user_id = auth.uid()
  );

COMMENT ON POLICY social_card_pings_select ON social_card_pings IS
  'The doctor reads their signals. The editor login written on the row reads that signal, including after the handoff ends. Writes stay on the server.';

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE social_card_pings;
EXCEPTION
  WHEN duplicate_object THEN
    NULL;
  WHEN undefined_object THEN
    RAISE NOTICE 'supabase_realtime publication not found; skipping ADD TABLE social_card_pings';
END $$;

NOTIFY pgrst, 'reload schema';
