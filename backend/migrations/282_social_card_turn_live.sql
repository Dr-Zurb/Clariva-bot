-- ============================================================================
-- 282_social_card_turn_live.sql
-- Date: 2026-11-12
-- ============================================================================
-- Purpose:
--   The open review sheet hears a new line. The doctor already may read
--   their own rows. The editor this Making card was handed to may read
--   them when that login can cut. An empty capability list counts as cut.
--   clinic_staff and social_cards stay closed to that login, so the check
--   is a security-definer function that returns only true or false.
--   Writes stay on the server. The modify policy is not widened.
--
-- Hard-rules:
--   SELECT policy only. No patient-table change. Do not log the message.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS social_card_turns_owner_select ON social_card_turns;
--   CREATE POLICY social_card_turns_owner_select
--     ON social_card_turns FOR SELECT
--     USING (doctor_id = auth.uid());
--   ALTER PUBLICATION supabase_realtime DROP TABLE social_card_turns;
--   DROP FUNCTION IF EXISTS public.editor_can_read_social_card_turn(UUID);
-- ============================================================================

CREATE OR REPLACE FUNCTION public.editor_can_read_social_card_turn(p_card_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM social_cards AS card
    JOIN clinic_staff AS staff ON staff.id = card.editor_staff_id
    WHERE card.id = p_card_id
      AND staff.staff_user_id = auth.uid()
      AND staff.role = 'editor'
      AND staff.status = 'active'
      AND (
        CARDINALITY(staff.capabilities) = 0
        OR 'cut' = ANY (staff.capabilities)
      )
      AND card.stage = 'making'
      AND card.handoff = 'with_editor'
      AND card.deleted_at IS NULL
  );
$$;

COMMENT ON FUNCTION public.editor_can_read_social_card_turn(UUID) IS
  'True when this login is the active editor on this Making card and can cut. Empty capabilities count as cut. Returns no row and no name. Do not log the message.';

REVOKE ALL ON FUNCTION public.editor_can_read_social_card_turn(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.editor_can_read_social_card_turn(UUID) TO authenticated;

DROP POLICY IF EXISTS social_card_turns_owner_select ON social_card_turns;
CREATE POLICY social_card_turns_owner_select
  ON social_card_turns FOR SELECT
  USING (
    doctor_id = auth.uid()
    OR public.editor_can_read_social_card_turn(card_id)
  );

COMMENT ON POLICY social_card_turns_owner_select ON social_card_turns IS
  'The doctor reads their own lines. The handed editor who can cut reads that card. Writes stay on the server.';

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE social_card_turns;
EXCEPTION
  WHEN duplicate_object THEN
    NULL;
  WHEN undefined_object THEN
    RAISE NOTICE 'supabase_realtime publication not found; skipping ADD TABLE social_card_turns';
END $$;

NOTIFY pgrst, 'reload schema';
