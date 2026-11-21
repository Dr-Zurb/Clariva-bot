-- ============================================================================
-- 270_social_card_turn_at_index.sql
-- social-assist · where a review time sits in the message
-- Date: 2026-11-04
-- ============================================================================
-- Purpose:
--   A review message can keep the character offset of its one time, so the
--   time stays where the doctor placed it among the words.
--
-- Reverse migration (document only):
--   ALTER TABLE social_card_turns DROP COLUMN IF EXISTS at_index;
-- ============================================================================

ALTER TABLE social_card_turns
  ADD COLUMN IF NOT EXISTS at_index INTEGER NULL;

ALTER TABLE social_card_turns
  DROP CONSTRAINT IF EXISTS social_card_turns_at_index;

ALTER TABLE social_card_turns
  ADD CONSTRAINT social_card_turns_at_index CHECK (
    at_index IS NULL OR (at_ms IS NOT NULL AND at_index >= 0 AND at_index <= char_length(body))
  );

COMMENT ON COLUMN social_card_turns.at_index IS
  'Character offset of the one time in body. Null when the message has no time. Do not log body.';
