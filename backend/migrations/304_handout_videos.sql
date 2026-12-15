-- ============================================================================
-- 304_handout_videos.sql
-- Handout library: short videos
-- Date: 2026-12-13
-- ============================================================================
-- Purpose:
--   A guide can also be a short video from the doctor's phone or computer. The
--   bucket takes MP4 and MOV, up to 100 MB. A PDF or a photo is still capped at
--   10 MB, in the service.
--
-- Safety:
--   Changes the settings of one private bucket. No table and no file changes.
--   Safe to run twice.
--
-- Reverse migration (document only):
--   UPDATE storage.buckets
--      SET file_size_limit = 10485760,
--          allowed_mime_types = ARRAY[
--            'image/jpeg', 'image/png', 'image/webp', 'application/pdf'
--          ]
--    WHERE id = 'doctor-handouts';
-- ============================================================================

UPDATE storage.buckets
   SET file_size_limit = 104857600,
       allowed_mime_types = ARRAY[
         'image/jpeg',
         'image/png',
         'image/webp',
         'application/pdf',
         'video/mp4',
         'video/quicktime'
       ]
 WHERE id = 'doctor-handouts';

-- ============================================================================
-- Migration Complete
-- ============================================================================
