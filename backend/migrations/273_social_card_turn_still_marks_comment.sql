-- ============================================================================
-- 273_social_card_turn_still_marks_comment.sql
-- social-assist · review marks are a list
-- Date: 2026-11-04
-- ============================================================================
-- Purpose:
--   still_marks stays a JSON object. The object is now { "marks": [...] }:
--   arrows, circles, boxes, and pen strokes, each with a color.
--   Numbers are fractions of the frame. The JPEG stays clean.
--   This only updates the column comment. The check from 272 already
--   allows any object.
--
-- Reverse migration (document only):
--   COMMENT ON COLUMN social_card_turns.still_marks IS
--     'One circle and one arrow as fractions of the still. The JPEG stays clean. Do not log it.';
-- ============================================================================

COMMENT ON COLUMN social_card_turns.still_marks IS
  'Marks on the review still: arrows, circles, boxes, and pen strokes, each with a color, as fractions of the frame. The JPEG stays clean. Do not log it.';
