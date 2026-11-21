-- ============================================================================
-- 276_social_card_turn_still_frames_comment.sql
-- social-assist · one review message can keep several frames
-- Date: 2026-11-04
-- ============================================================================
-- Purpose:
--   still_marks stays a JSON object. Several frames on one message live in
--   that object as frames. The first path stays in still_path. No new column.
--   This only updates the column comment. The check from 272 already allows
--   any object.
--
-- Reverse migration (document only):
--   COMMENT ON COLUMN social_card_turns.still_marks IS
--     'Marks on the review still: arrows, lines, circles, boxes, rounded boxes, triangles, highlights, pen strokes, and short labels. A stroke can be thin, medium, or thick. A label can be bold and turned. Fractions of the frame. The JPEG stays clean. Do not log it.';
-- ============================================================================

COMMENT ON COLUMN social_card_turns.still_marks IS
  'Marks on the review still. One frame is a list of arrows, lines, circles, boxes, rounded boxes, triangles, highlights, pen strokes, and short labels. Several frames live in the same object. The first path stays in still_path. Fractions of the frame. The JPEG stays clean. Do not log it.';
