-- ============================================================================
-- 309_support_desk.sql
-- Help requests from clinics, and the bugs behind them
-- Date: 2026-12-23
-- ============================================================================
-- Purpose:
--   A doctor or the front desk asks for help inside the app. The Axolem team
--   answers on the Help requests page. Reports of one fault are put under one
--   bug, so marking it fixed tells every clinic that reported it. The app also
--   files its own crashes as bugs. Plan: docs/Work/Product plans/liora/v4.md.
--
-- Tables:
--   support_bugs      one fault. source 'crash' is filed by the app itself
--   support_requests  one request. A clinic sees Sent, Seen (seen_at) and
--                     Done (done_at)
--   support_messages  what was written after the request, by either side
--
-- Columns that are easy to misread:
--   asked_at          when the clinic last wrote. Not created_at
--   owner_told_at     when the team was emailed. NULL means still to tell
--   opened_at         when a bug was filed, or came back after being fixed
--   doctor_id         NULL once the account is deleted, so the job can delete
--                     the photo and then the row
--
-- PHI:
--   A request can name or show a patient, so its words and its photo are
--   handled as PHI. Never log body, title or details, never put a clinic's
--   words in an email, never send them to an AI service. A crash holds no
--   message from the error, because that can hold a patient's details.
--
-- Access:
--   Row level security is on with no policy, and the bucket has no policy, so
--   only the server gets in.
--
-- Safety:
--   Additive. Three new tables, one private bucket, one function. Safe to run
--   twice.
--
-- Rollback (documented only):
--   DROP FUNCTION IF EXISTS public.record_app_crash(text, text, text, text, text, text);
--   DROP TABLE IF EXISTS support_messages, support_requests, support_bugs;
--   -- Once the bucket is empty:
--   -- DELETE FROM storage.buckets WHERE id = 'support-photos';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Bugs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS support_bugs (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title          TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
    details        TEXT NOT NULL DEFAULT '' CHECK (char_length(details) <= 2000),
    source         TEXT NOT NULL DEFAULT 'person' CHECK (source IN ('person', 'crash')),
    crash_key      TEXT NULL UNIQUE,
    screen         TEXT NULL,
    error_kind     TEXT NULL,
    place          TEXT NULL,
    app_version    TEXT NULL,
    times          INTEGER NOT NULL DEFAULT 0,
    last_seen_at   TIMESTAMPTZ NULL,
    opened_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    owner_told_at  TIMESTAMPTZ NULL,
    fixed_at       TIMESTAMPTZ NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK ((source = 'crash') = (crash_key IS NOT NULL))
);

COMMENT ON TABLE support_bugs IS
  '309: a fault in the app. title and details are written by the team and name no patient or clinic.';

DROP TRIGGER IF EXISTS support_bugs_updated_at ON support_bugs;
CREATE TRIGGER support_bugs_updated_at
  BEFORE UPDATE ON support_bugs
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE support_bugs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 2. Requests
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS support_requests (
    id              UUID PRIMARY KEY,
    doctor_id       UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    sent_by         UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    from_desk       BOOLEAN NOT NULL DEFAULT false,
    kind            TEXT NOT NULL CHECK (kind IN
                      ('problem', 'question', 'idea', 'complaint', 'person', 'account')),
    urgency         TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN
                      ('normal', 'stuck', 'wrong_record', 'other_clinic')),
    body            TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
    screen          TEXT NOT NULL,
    device          TEXT NOT NULL,
    app_version     TEXT NOT NULL,
    has_photo       BOOLEAN NOT NULL DEFAULT false,
    bug_id          UUID NULL REFERENCES support_bugs(id) ON DELETE SET NULL,
    asked_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    owner_told_at   TIMESTAMPTZ NULL,
    seen_at         TIMESTAMPTZ NULL,
    done_at         TIMESTAMPTZ NULL,
    clinic_read_at  TIMESTAMPTZ NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE support_requests IS
  '309: a request for help from a doctor or the front desk. Can hold patient details. Do not log body.';

CREATE INDEX IF NOT EXISTS idx_support_requests_sender
  ON support_requests (sent_by, asked_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_requests_open
  ON support_requests (asked_at) WHERE done_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_support_requests_bug
  ON support_requests (bug_id) WHERE bug_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_support_requests_doctor
  ON support_requests (doctor_id);

DROP TRIGGER IF EXISTS support_requests_updated_at ON support_requests;
CREATE TRIGGER support_requests_updated_at
  BEFORE UPDATE ON support_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE support_requests ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. What was written after the request
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS support_messages (
    id          UUID PRIMARY KEY,
    request_id  UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
    from_team   BOOLEAN NOT NULL,
    body        TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE support_messages IS
  '309: replies on a help request, from the team or the clinic. Do not log body.';

CREATE INDEX IF NOT EXISTS idx_support_messages_request
  ON support_messages (request_id, created_at);

ALTER TABLE support_messages ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. Photos. The file name is the request's id. No storage policy.
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('support-photos', 'support-photos', false)
ON CONFLICT (id) DO NOTHING;

UPDATE storage.buckets
   SET public = false,
       file_size_limit = 4194304, -- 4 MB. The screen shrinks a photo first.
       allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
 WHERE id = 'support-photos';

-- ----------------------------------------------------------------------------
-- 5. Counting a crash. The same crash again adds one to its row.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_app_crash(
    p_key     text,
    p_title   text,
    p_screen  text,
    p_kind    text,
    p_place   text,
    p_version text
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO support_bugs AS b
    (title, source, crash_key, screen, error_kind, place, app_version, times, last_seen_at)
  VALUES
    (p_title, 'crash', p_key, p_screen, p_kind, p_place, p_version, 1, now())
  ON CONFLICT (crash_key) DO UPDATE
     SET times         = b.times + 1,
         last_seen_at  = now(),
         place         = COALESCE(EXCLUDED.place, b.place),
         app_version   = EXCLUDED.app_version,
         -- Back in a version it had not been seen in: the fix did not work. A tab
         -- still open on the old version does not bring it back.
         opened_at     = CASE WHEN b.fixed_at IS NOT NULL
                               AND b.app_version IS DISTINCT FROM EXCLUDED.app_version
                              THEN now() ELSE b.opened_at END,
         owner_told_at = CASE WHEN b.fixed_at IS NOT NULL
                               AND b.app_version IS DISTINCT FROM EXCLUDED.app_version
                              THEN NULL ELSE b.owner_told_at END,
         fixed_at      = CASE WHEN b.app_version IS DISTINCT FROM EXCLUDED.app_version
                              THEN NULL ELSE b.fixed_at END;
$$;

REVOKE ALL ON FUNCTION public.record_app_crash(text, text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_app_crash(text, text, text, text, text, text)
  FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_app_crash(text, text, text, text, text, text)
  TO service_role;

-- ============================================================================
-- Migration Complete
-- ============================================================================
