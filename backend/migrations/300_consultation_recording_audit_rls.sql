-- ============================================================================
-- 300 · Turn on row-level security for `consultation_recording_audit`
-- ============================================================================
-- Found in browser-recording bvr-19 (6 Dec 2026). Migration 064 created the
-- recording ledger as "service-role-only" but never turned on row-level
-- security. Its sibling `recording_access_audit` (065) did. Without RLS, a
-- client using the public anon or an authenticated key may be able to read
-- the ledger if the table has the default grants.
--
-- The server reads and writes this table only with the service role, which
-- bypasses RLS, so turning it on changes nothing for the app. No policy is
-- added: no client should read it. Patients learn of pauses through
-- `consultation_messages` system rows, as before.
--
-- Safe to run twice. The owner applies migrations.
-- ============================================================================

ALTER TABLE consultation_recording_audit ENABLE ROW LEVEL SECURITY;
