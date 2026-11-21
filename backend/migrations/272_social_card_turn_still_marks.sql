-- ============================================================================
-- 272_social_card_turn_still_marks.sql
-- social-assist · review frame time, circle, and arrow
-- Date: 2026-11-04
-- ============================================================================
-- Purpose:
--   A review message can keep one still. still_ms is that frame's time.
--   still_marks is one circle and one arrow as fractions of the frame.
--   The JPEG stays clean. It is not a Resource and it does not post.
--
-- Reverse migration (document only):
--   ALTER TABLE social_card_turns DROP CONSTRAINT IF EXISTS social_card_turns_still_marks;
--   ALTER TABLE social_card_turns DROP CONSTRAINT IF EXISTS social_card_turns_still_ms;
--   ALTER TABLE social_card_turns DROP COLUMN IF EXISTS still_marks;
--   ALTER TABLE social_card_turns DROP COLUMN IF EXISTS still_ms;
-- ============================================================================

ALTER TABLE social_card_turns
  ADD COLUMN IF NOT EXISTS still_ms INTEGER NULL;

ALTER TABLE social_card_turns
  ADD COLUMN IF NOT EXISTS still_marks JSONB NULL;

ALTER TABLE social_card_turns
  DROP CONSTRAINT IF EXISTS social_card_turns_still_ms;

ALTER TABLE social_card_turns
  ADD CONSTRAINT social_card_turns_still_ms CHECK (
    still_ms IS NULL
    OR (still_path IS NOT NULL AND still_ms >= 0)
  );

ALTER TABLE social_card_turns
  DROP CONSTRAINT IF EXISTS social_card_turns_still_marks;

ALTER TABLE social_card_turns
  ADD CONSTRAINT social_card_turns_still_marks CHECK (
    still_marks IS NULL
    OR (
      still_path IS NOT NULL
      AND jsonb_typeof(still_marks) = 'object'
    )
  );

COMMENT ON COLUMN social_card_turns.still_ms IS
  'Time of the review still, in milliseconds. Null when the message has no still. Do not log it.';

COMMENT ON COLUMN social_card_turns.still_marks IS
  'One circle and one arrow as fractions of the still. The JPEG stays clean. Do not log it.';
