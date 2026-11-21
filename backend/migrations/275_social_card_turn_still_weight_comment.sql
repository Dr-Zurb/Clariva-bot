-- ============================================================================
-- 275_social_card_turn_still_weight_comment.sql
-- social-assist · review marks gain thickness, more shapes, and label turn
-- Date: 2026-11-04
-- ============================================================================
-- Purpose:
--   still_marks stays a JSON object. A stroke may be thin, medium, or thick.
--   A mark may be a rounded box, a triangle, or a highlight.
--   A label may be bold and turned. This only updates the column comment.
--   The check from 272 already allows any object.
--
-- Reverse migration (document only):
--   COMMENT ON COLUMN social_card_turns.still_marks IS
--     'Marks on the review still: arrows, lines, circles, boxes, pen strokes, and short labels, each with a hex color, as fractions of the frame. The JPEG stays clean. Do not log it.';
-- ============================================================================

COMMENT ON COLUMN social_card_turns.still_marks IS
  'Marks on the review still: arrows, lines, circles, boxes, rounded boxes, triangles, highlights, pen strokes, and short labels. A stroke can be thin, medium, or thick. A label can be bold and turned. Fractions of the frame. The JPEG stays clean. Do not log it.';
