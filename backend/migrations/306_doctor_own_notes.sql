-- ============================================================================
-- 306_doctor_own_notes.sql
-- My notes: things a doctor writes down for later, during a busy OPD
-- Date: 2026-12-21
-- ============================================================================
-- Purpose:
--   One line the doctor writes for themselves: a topic to study, or something
--   to do. Opened from the My notes button on every doctor page. Not part of a
--   patient's record.
--
-- Columns:
--   body            the doctor's own words
--   label           'study' or 'todo'
--   appointment_id  the visit it was written in. NULL when written elsewhere,
--                   or when that visit is gone; the note itself stays
--   done_at         set when ticked off
--
-- PHI:
--   Free text, and it can point at a visit, so it is handled as PHI. Never log
--   body. It is never printed, never shown to a patient or clinic staff, and
--   never sent to an AI service.
--
-- Safety:
--   Additive. One new table. A SELECT-own policy only. The service role writes.
--
-- Rollback (documented only):
--   DROP TABLE IF EXISTS doctor_own_notes;
-- ============================================================================

CREATE TABLE IF NOT EXISTS doctor_own_notes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    body            TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
    label           TEXT NOT NULL DEFAULT 'study' CHECK (label IN ('study', 'todo')),
    appointment_id  UUID NULL REFERENCES appointments(id) ON DELETE SET NULL,
    done_at         TIMESTAMPTZ NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE doctor_own_notes IS
  '306: a doctor''s private notes to themselves. Not part of a patient''s record. Do not log body.';
COMMENT ON COLUMN doctor_own_notes.appointment_id IS
  '306: the visit the note was written in, so the doctor can open it again. NULL otherwise.';

CREATE INDEX IF NOT EXISTS idx_doctor_own_notes_open
  ON doctor_own_notes (doctor_id, created_at DESC) WHERE done_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_doctor_own_notes_done
  ON doctor_own_notes (doctor_id, done_at DESC) WHERE done_at IS NOT NULL;
-- Deleting a visit looks its notes up by this column.
CREATE INDEX IF NOT EXISTS idx_doctor_own_notes_appointment
  ON doctor_own_notes (appointment_id) WHERE appointment_id IS NOT NULL;

DROP TRIGGER IF EXISTS doctor_own_notes_updated_at ON doctor_own_notes;
CREATE TRIGGER doctor_own_notes_updated_at
  BEFORE UPDATE ON doctor_own_notes
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- A doctor reads their own rows. No write policies.
ALTER TABLE doctor_own_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS doctor_own_notes_select_own ON doctor_own_notes;
CREATE POLICY doctor_own_notes_select_own
  ON doctor_own_notes FOR SELECT
  USING (auth.uid() = doctor_id);

-- ============================================================================
-- Migration Complete
-- ============================================================================
