-- ============================================================================
-- 277_social_card_turn_writer.sql
-- social-assist · a review line records that the doctor wrote it
-- Date: 2026-11-05
-- ============================================================================
-- Purpose:
--   Every saved line is the doctor's. Lines already on a card count as the
--   doctor's without rewriting each row by hand. This phase does not accept
--   a line from anyone else. No new policy. The existing owner policy covers
--   the row.
--
-- Reverse migration (document only):
--   ALTER TABLE social_card_turns DROP CONSTRAINT IF EXISTS social_card_turns_writer;
--   ALTER TABLE social_card_turns DROP COLUMN IF EXISTS writer;
-- ============================================================================

ALTER TABLE social_card_turns
  ADD COLUMN IF NOT EXISTS writer TEXT NOT NULL DEFAULT 'doctor';

ALTER TABLE social_card_turns
  DROP CONSTRAINT IF EXISTS social_card_turns_writer;

ALTER TABLE social_card_turns
  ADD CONSTRAINT social_card_turns_writer CHECK (writer = 'doctor');

COMMENT ON COLUMN social_card_turns.writer IS
  'Who wrote the review line. Only the doctor in this phase. Do not log the message.';
