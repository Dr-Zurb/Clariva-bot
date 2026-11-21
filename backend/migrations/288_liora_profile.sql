-- ============================================================================
-- 288_liora_profile.sql
-- Date: 2026-11-19
-- ============================================================================
-- Purpose:
--   Halo Sense's only memory of the doctor, besides specialty.
--   Specialty stays in doctor_settings and is edited in Practice setup.
--   This table holds the three fields the app does not already have:
--   city, the languages they make content in, and claims they will not make.
--   It is its own table so clearing it does not touch the agreement, the
--   daily count, or specialty, and turning Halo Sense off does not clear it.
--
-- Hard-rules:
--   SELECT policy only. No write policy. The service role writes.
--   A doctor reads only their own row. A desk login is not the doctor.
--   Owner reviews this file before it is applied.
--
-- Rollback (document only):
--   DROP POLICY IF EXISTS liora_profiles_select_own ON liora_profiles;
--   DROP TRIGGER IF EXISTS liora_profiles_limits ON liora_profiles;
--   DROP FUNCTION IF EXISTS public.liora_profile_limits();
--   DROP TABLE IF EXISTS liora_profiles;
-- ============================================================================

CREATE TABLE IF NOT EXISTS liora_profiles (
  doctor_id   UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  city        TEXT NULL,
  languages   TEXT[] NOT NULL DEFAULT '{}',
  claims      TEXT[] NOT NULL DEFAULT '{}',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT liora_profiles_city_len CHECK (
    city IS NULL OR (char_length(btrim(city)) >= 1 AND char_length(city) <= 80)
  )
);

COMMENT ON TABLE liora_profiles IS
  'City, content languages, and claims this doctor will not make. Specialty stays in doctor_settings. No questions or answers.';

COMMENT ON COLUMN liora_profiles.city IS
  'Optional city, at most 80 characters. Not the letterhead address.';

COMMENT ON COLUMN liora_profiles.languages IS
  'Up to 8 languages, each 1 to 40 characters.';

COMMENT ON COLUMN liora_profiles.claims IS
  'Up to 12 claims the doctor will not make, each 1 to 160 characters.';

CREATE OR REPLACE FUNCTION public.liora_profile_limits()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  line text;
  language_count integer := 0;
  claim_count integer := 0;
BEGIN
  IF NEW.languages IS NULL OR NEW.claims IS NULL THEN
    RAISE EXCEPTION 'profile lists are required';
  END IF;
  FOREACH line IN ARRAY NEW.languages LOOP
    language_count := language_count + 1;
    IF line IS NULL OR char_length(btrim(line)) = 0 OR char_length(line) > 40 OR language_count > 8 THEN
      RAISE EXCEPTION 'language limit';
    END IF;
  END LOOP;
  FOREACH line IN ARRAY NEW.claims LOOP
    claim_count := claim_count + 1;
    IF line IS NULL OR char_length(btrim(line)) = 0 OR char_length(line) > 160 OR claim_count > 12 THEN
      RAISE EXCEPTION 'claim limit';
    END IF;
  END LOOP;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS liora_profiles_limits ON liora_profiles;
CREATE TRIGGER liora_profiles_limits
  BEFORE INSERT OR UPDATE ON liora_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.liora_profile_limits();

REVOKE ALL ON FUNCTION public.liora_profile_limits() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.liora_profile_limits() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.liora_profile_limits() TO service_role;

ALTER TABLE liora_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS liora_profiles_select_own ON liora_profiles;
CREATE POLICY liora_profiles_select_own
  ON liora_profiles FOR SELECT
  USING (doctor_id = auth.uid());

COMMENT ON POLICY liora_profiles_select_own ON liora_profiles IS
  'A doctor reads their own profile. Writes stay on the server. A desk login has no row.';
