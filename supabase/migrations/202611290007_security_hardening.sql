-- HackHub Campus — Migration 0007: Database Function & Trigger Security Hardening
-- Fixes mutable search_path warnings, enforces DB-level student profile normalization,
-- and hardens check_register_number_available input validation.

-- 1. Lock search_path on all helper and trigger functions from Migrations 0001 and 0006.
ALTER FUNCTION public.set_updated_at() SET search_path = '';
ALTER FUNCTION public.is_valid_department(text) SET search_path = '';
ALTER FUNCTION public.is_valid_year_semester(smallint, smallint) SET search_path = '';
ALTER FUNCTION public.prevent_admin_department_change() SET search_path = '';
ALTER FUNCTION public.prevent_student_identity_change() SET search_path = '';

-- 2. Enforce database-level normalization of student identity fields on INSERT.
CREATE OR REPLACE FUNCTION public.normalize_student_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.full_name := btrim(NEW.full_name);
  NEW.register_number := upper(btrim(NEW.register_number));
  NEW.college_email := lower(btrim(NEW.college_email));
  NEW.department := btrim(NEW.department);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_normalize_insert ON public.profiles;
CREATE TRIGGER trg_profiles_normalize_insert
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_student_profile_fields();

-- 3. Harden register number availability check: require minimum length and locked search_path.
CREATE OR REPLACE FUNCTION public.check_register_number_available(p_register_number text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_register_number IS NULL OR char_length(btrim(p_register_number)) < 3 THEN false
    ELSE NOT EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE lower(btrim(register_number)) = lower(btrim(p_register_number))
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.check_register_number_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_register_number_available(text) TO anon, authenticated;
