-- ============================================================================
-- 303_doctor_handout_folders.sql
-- Handout library as a file system: folders inside folders
-- Date: 2026-12-13
-- ============================================================================
-- Purpose:
--   A doctor keeps guides in folders, to any depth, as on a computer.
--
-- Changes:
--   doctor_handout_folders     one folder; parent_id NULL is the top level
--   doctor_handouts.folder_id  where a guide is kept; NULL is the top level
--   doctor_handouts.tags and .language are dropped. Folders and file names do
--   their job. Both were empty on every row on 13 Dec 2026.
--
-- Rules the service keeps:
--   - Trash: removed_at on folders works as it does on guides. A folder and
--     everything in it get the same removed_at, so they come back together.
--   - A folder is never moved into itself or into a folder inside it.
--   - Where a guide is kept never changes what a patient's QR code opens.
--
-- Safety:
--   Existing guides move to the top level. A SELECT-own policy only. The
--   service role writes.
--
-- Reverse migration (document only):
--   ALTER TABLE doctor_handouts DROP CONSTRAINT IF EXISTS doctor_handouts_folder;
--   ALTER TABLE doctor_handouts DROP COLUMN IF EXISTS folder_id;
--   ALTER TABLE doctor_handouts ADD COLUMN language TEXT NULL;
--   ALTER TABLE doctor_handouts ADD COLUMN tags TEXT[] NOT NULL DEFAULT '{}';
--   DROP TABLE IF EXISTS doctor_handout_folders;
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Folders. The owner is part of both links, so a folder or a guide can only
--    sit in a folder of the same doctor.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctor_handout_folders (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    parent_id     UUID NULL,
    name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
    removed_at    TIMESTAMPTZ NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT doctor_handout_folders_owner UNIQUE (id, doctor_id),
    CONSTRAINT doctor_handout_folders_not_itself CHECK (parent_id IS NULL OR parent_id <> id),
    CONSTRAINT doctor_handout_folders_parent FOREIGN KEY (parent_id, doctor_id)
      REFERENCES doctor_handout_folders (id, doctor_id) ON DELETE CASCADE
);

COMMENT ON TABLE doctor_handout_folders IS
  '303: folders of a doctor''s handout library, to any depth.';
COMMENT ON COLUMN doctor_handout_folders.parent_id IS
  '303: the folder this one is in. NULL is the top level.';
COMMENT ON COLUMN doctor_handout_folders.removed_at IS
  '303: in the trash. The folders and guides inside it carry the same time.';

-- No two folders with one name in the same place. The trash may hold repeats.
CREATE UNIQUE INDEX IF NOT EXISTS doctor_handout_folders_name
  ON doctor_handout_folders (
    doctor_id,
    COALESCE(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name)
  )
  WHERE removed_at IS NULL;

DROP TRIGGER IF EXISTS doctor_handout_folders_updated_at ON doctor_handout_folders;
CREATE TRIGGER doctor_handout_folders_updated_at
  BEFORE UPDATE ON doctor_handout_folders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE doctor_handout_folders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS doctor_handout_folders_select_own ON doctor_handout_folders;
CREATE POLICY doctor_handout_folders_select_own
  ON doctor_handout_folders FOR SELECT
  USING (auth.uid() = doctor_id);

-- ----------------------------------------------------------------------------
-- 2. Guides
-- ----------------------------------------------------------------------------
ALTER TABLE doctor_handouts ADD COLUMN IF NOT EXISTS folder_id UUID NULL;

ALTER TABLE doctor_handouts DROP CONSTRAINT IF EXISTS doctor_handouts_folder;
ALTER TABLE doctor_handouts
  ADD CONSTRAINT doctor_handouts_folder FOREIGN KEY (folder_id, doctor_id)
  REFERENCES doctor_handout_folders (id, doctor_id);

COMMENT ON COLUMN doctor_handouts.folder_id IS
  '303: the folder this guide is kept in. NULL is the top level.';

CREATE INDEX IF NOT EXISTS idx_doctor_handouts_folder
  ON doctor_handouts (folder_id) WHERE folder_id IS NOT NULL;

ALTER TABLE doctor_handouts DROP COLUMN IF EXISTS tags;
ALTER TABLE doctor_handouts DROP COLUMN IF EXISTS language;

-- ============================================================================
-- Migration Complete
-- ============================================================================
