-- ============================================================================
-- 286_social_card_rounds.sql
-- Date: 2026-11-18
-- ============================================================================
-- Purpose:
--   One step per turn of a handed card: handed, a cut, a sent round, the
--   doctor's own file, ready, or taken back. The step stores numbers and
--   roles, never words, names, or file paths. It survives Mark ready and
--   the end of a handoff, and it goes when the card is deleted.
--   An editor may set how many rounds they include. A change row remembers
--   its round. A line remembers the cut that was on the card.
--   Cards already handed get a handed step, and a Cut 1 step when they
--   already have a file. Those are the cards in use. Their original times
--   are not known, so the steps use the migration time.
--
-- Hard-rules:
--   SELECT policy only. No write policy. Do not rewrite the cut check
--   from 282. Do not rewrite 281, 284, or 285. Do not log a line.
--
-- Rollback (document only):
--   ALTER PUBLICATION supabase_realtime DROP TABLE social_card_timeline;
--   DROP POLICY IF EXISTS social_card_timeline_select ON social_card_timeline;
--   DROP TABLE IF EXISTS social_card_timeline;
--   ALTER TABLE social_card_turns DROP COLUMN IF EXISTS cut;
--   ALTER TABLE social_card_changes DROP COLUMN IF EXISTS round;
--   ALTER TABLE clinic_staff DROP CONSTRAINT IF EXISTS clinic_staff_rounds_included_check;
--   ALTER TABLE clinic_staff DROP COLUMN IF EXISTS rounds_included;
--   Restore the 285 cap function that refuses a 31st row on a card.
-- ============================================================================

CREATE TABLE IF NOT EXISTS social_card_timeline (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id          UUID NOT NULL REFERENCES social_cards(id) ON DELETE CASCADE,
  doctor_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  editor_staff_id  UUID NULL REFERENCES clinic_staff(id) ON DELETE SET NULL,
  handoff_no       INTEGER NOT NULL CHECK (handoff_no >= 1),
  step             TEXT NOT NULL CHECK (
    step IN ('handed', 'cut', 'sent', 'doctor_file', 'ready', 'taken_back')
  ),
  step_no          INTEGER NULL,
  rounds_included  INTEGER NULL,
  requested        BOOLEAN NULL,
  extra            BOOLEAN NULL,
  actor            TEXT NOT NULL CHECK (actor IN ('doctor', 'editor')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT social_card_timeline_shape CHECK (
    (
      step = 'handed'
      AND step_no IS NULL
      AND requested IS NULL
      AND extra IS NULL
      AND (rounds_included IS NULL OR rounds_included BETWEEN 1 AND 10)
    )
    OR (
      step = 'cut'
      AND step_no >= 1
      AND requested IS NOT NULL
      AND extra IS NULL
      AND rounds_included IS NULL
    )
    OR (
      step = 'sent'
      AND step_no >= 1
      AND extra IS NOT NULL
      AND requested IS NULL
      AND rounds_included IS NULL
    )
    OR (
      step IN ('doctor_file', 'ready', 'taken_back')
      AND step_no IS NULL
      AND requested IS NULL
      AND extra IS NULL
      AND rounds_included IS NULL
    )
  )
);

COMMENT ON TABLE social_card_timeline IS
  'One step of a handed card. Numbers and roles only. No words. Survives Mark ready. Goes with the card.';

CREATE INDEX IF NOT EXISTS social_card_timeline_card_idx
  ON social_card_timeline (card_id, created_at);

CREATE UNIQUE INDEX IF NOT EXISTS social_card_timeline_sent_round
  ON social_card_timeline (card_id, handoff_no, step_no)
  WHERE step = 'sent';

CREATE UNIQUE INDEX IF NOT EXISTS social_card_timeline_cut_no
  ON social_card_timeline (card_id, step_no)
  WHERE step = 'cut';

ALTER TABLE clinic_staff
  ADD COLUMN IF NOT EXISTS rounds_included INTEGER NULL;

ALTER TABLE clinic_staff
  DROP CONSTRAINT IF EXISTS clinic_staff_rounds_included_check;

ALTER TABLE clinic_staff
  ADD CONSTRAINT clinic_staff_rounds_included_check
  CHECK (
    rounds_included IS NULL
    OR (role = 'editor' AND rounds_included BETWEEN 1 AND 10)
  );

COMMENT ON COLUMN clinic_staff.rounds_included IS
  'How many rounds this editor includes. Empty, or 1–10, and only on an editor. Copied onto a card at handoff.';

ALTER TABLE social_card_changes
  ADD COLUMN IF NOT EXISTS round INTEGER NULL;

ALTER TABLE social_card_changes
  DROP CONSTRAINT IF EXISTS social_card_changes_round;

ALTER TABLE social_card_changes
  ADD CONSTRAINT social_card_changes_round
  CHECK (round IS NULL OR round >= 0);

COMMENT ON COLUMN social_card_changes.round IS
  'Empty while the row is a draft. 0 is the brief. 1 and up is a sent round.';

ALTER TABLE social_card_turns
  ADD COLUMN IF NOT EXISTS cut INTEGER NULL;

ALTER TABLE social_card_turns
  DROP CONSTRAINT IF EXISTS social_card_turns_cut;

ALTER TABLE social_card_turns
  ADD CONSTRAINT social_card_turns_cut
  CHECK (cut IS NULL OR cut >= 1);

COMMENT ON COLUMN social_card_turns.cut IS
  'The cut on the card when the line was saved. Empty when that cut is unknown.';

CREATE OR REPLACE FUNCTION public.social_card_changes_cap()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (
    SELECT COUNT(*)
    FROM social_card_changes
    WHERE card_id = NEW.card_id
      AND id IS DISTINCT FROM NEW.id
  ) >= 150 THEN
    RAISE EXCEPTION 'A card can hold 150 changes' USING ERRCODE = '23514';
  END IF;
  IF (
    SELECT COUNT(*)
    FROM social_card_changes
    WHERE card_id = NEW.card_id
      AND id IS DISTINCT FROM NEW.id
      AND round IS NOT DISTINCT FROM NEW.round
  ) >= 30 THEN
    RAISE EXCEPTION 'A round can hold 30 changes' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS social_card_changes_cap ON social_card_changes;
CREATE TRIGGER social_card_changes_cap
  BEFORE INSERT OR UPDATE OF round ON social_card_changes
  FOR EACH ROW
  EXECUTE FUNCTION public.social_card_changes_cap();

REVOKE ALL ON FUNCTION public.social_card_changes_cap() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.social_card_changes_cap() TO service_role;

UPDATE social_card_changes
SET round = cut
WHERE cut IS NOT NULL
  AND round IS NULL;

INSERT INTO social_card_timeline (
  card_id, doctor_id, editor_staff_id, handoff_no, step, actor
)
SELECT id, doctor_id, editor_staff_id, 1, 'handed', 'doctor'
FROM social_cards
WHERE stage = 'making'
  AND handoff = 'with_editor'
  AND deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM social_card_timeline AS existing
    WHERE existing.card_id = social_cards.id
      AND existing.step = 'handed'
      AND existing.handoff_no = 1
  );

INSERT INTO social_card_timeline (
  card_id, doctor_id, editor_staff_id, handoff_no, step, step_no, requested, actor
)
SELECT id, doctor_id, editor_staff_id, 1, 'cut', 1, true, 'editor'
FROM social_cards
WHERE stage = 'making'
  AND handoff = 'with_editor'
  AND deleted_at IS NULL
  AND file_path IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM social_card_timeline AS existing
    WHERE existing.card_id = social_cards.id
      AND existing.step = 'cut'
      AND existing.step_no = 1
  );

ALTER TABLE social_card_timeline ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS social_card_timeline_select ON social_card_timeline;
CREATE POLICY social_card_timeline_select
  ON social_card_timeline FOR SELECT
  USING (
    doctor_id = auth.uid()
    OR public.editor_can_read_social_card_turn(card_id)
  );

COMMENT ON POLICY social_card_timeline_select ON social_card_timeline IS
  'The doctor reads their steps. The handed editor who can cut reads that card. Writes stay on the server.';

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE social_card_timeline;
EXCEPTION
  WHEN duplicate_object THEN
    NULL;
  WHEN undefined_object THEN
    RAISE NOTICE 'supabase_realtime publication not found; skipping ADD TABLE social_card_timeline';
END $$;

NOTIFY pgrst, 'reload schema';
