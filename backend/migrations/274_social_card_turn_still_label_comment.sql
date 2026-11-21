-- ============================================================================
-- 274_social_card_turn_still_label_comment.sql
-- social-assist · review marks can be a label, in any color
-- Date: 2026-11-04
-- ============================================================================
-- Purpose:
--   still_marks stays a JSON object. A mark may now be a short label,
--   and color is #rrggbb. Older notes used red, yellow, white, and black.
--   This only updates the column comment. The check from 272 already
--   allows any object.
--
-- Reverse migration (document only):
--   COMMENT ON COLUMN social_card_turns.still_marks IS
--     'Marks on the review still: arrows, circles, boxes, and pen strokes, each with a color, as fractions of the frame. The JPEG stays clean. Do not log it.';
-- ============================================================================

COMMENT ON COLUMN social_card_turns.still_marks IS
  'Marks on the review still: arrows, lines, circles, boxes, pen strokes, and short labels, each with a hex color, as fractions of the frame. The JPEG stays clean. Do not log it.';
