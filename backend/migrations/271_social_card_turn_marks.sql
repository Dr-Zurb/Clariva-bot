-- ============================================================================
-- 271_social_card_turn_marks.sql
-- social-assist · several review times in one message
-- Date: 2026-11-04
-- ============================================================================
-- Purpose:
--   A review message can hold more than one time. Each time keeps the
--   character offset where the doctor placed it among the words.
--   at_ms, end_ms, and at_index stay the first time, for a message that has one.
--
-- Reverse migration (document only):
--   ALTER TABLE social_card_turns DROP CONSTRAINT IF EXISTS social_card_turns_marks;
--   ALTER TABLE social_card_turns DROP COLUMN IF EXISTS marks;
-- ============================================================================

ALTER TABLE social_card_turns
  ADD COLUMN IF NOT EXISTS marks JSONB NULL;

ALTER TABLE social_card_turns
  DROP CONSTRAINT IF EXISTS social_card_turns_marks;

ALTER TABLE social_card_turns
  ADD CONSTRAINT social_card_turns_marks CHECK (
    marks IS NULL
    OR (
      jsonb_typeof(marks) = 'array'
      AND jsonb_array_length(marks) BETWEEN 1 AND 20
    )
  );

COMMENT ON COLUMN social_card_turns.marks IS
  'Times in one review message, in order. Each item is atMs, endMs, and atIndex. Null when the message has no time. Do not log body.';
