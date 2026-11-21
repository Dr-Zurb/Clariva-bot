-- ============================================================================
-- 279_social_card_editor_staff.sql
-- social-assist · soc-44
-- Date: 2026-11-06
-- ============================================================================
-- Purpose:
--   A Making card handed to an editor remembers that clinic_staff row.
--   editor_name stays the display label. A card that only has a typed name
--   keeps that label and has no staff link, so it is on nobody's editor list.
--   Deleting the staff row clears the link and leaves the card and the name.
--
-- Hard-rules:
--   No RLS rewrite. No patient-table change. Do not log the name.
--
-- Rollback (document only):
--   ALTER TABLE social_cards DROP CONSTRAINT IF EXISTS social_cards_editor_staff_stage;
--   DROP INDEX IF EXISTS social_cards_editor_staff_idx;
--   ALTER TABLE social_cards DROP COLUMN IF EXISTS editor_staff_id;
-- ============================================================================

ALTER TABLE social_cards
  ADD COLUMN IF NOT EXISTS editor_staff_id UUID NULL REFERENCES clinic_staff(id) ON DELETE SET NULL;

ALTER TABLE social_cards
  DROP CONSTRAINT IF EXISTS social_cards_editor_staff_stage;

ALTER TABLE social_cards
  ADD CONSTRAINT social_cards_editor_staff_stage
  CHECK (
    editor_staff_id IS NULL
    OR (handoff = 'with_editor' AND stage = 'making')
  );

CREATE INDEX IF NOT EXISTS social_cards_editor_staff_idx
  ON social_cards (editor_staff_id)
  WHERE editor_staff_id IS NOT NULL;

COMMENT ON COLUMN social_cards.editor_staff_id IS
  'clinic_staff id of the editor this Making card was handed to. Null for a typed name, or after that login is deleted. Do not log the name.';
