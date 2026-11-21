-- ============================================================================
-- 269_social_card_turn_still.sql
-- social-assist · review still
-- Date: 2026-11-04
-- ============================================================================
-- Purpose:
--   A review message can keep one still from the file under review. The still
--   is a note for the editor. It is not a Resource and it does not post.
--
-- Reverse migration (document only):
--   ALTER TABLE social_card_turns DROP COLUMN IF EXISTS still_path;
-- ============================================================================

ALTER TABLE social_card_turns
  ADD COLUMN IF NOT EXISTS still_path TEXT NULL;

COMMENT ON COLUMN social_card_turns.still_path IS
  'Object key of one still from the file under review. Not a Resource. Do not log it.';
