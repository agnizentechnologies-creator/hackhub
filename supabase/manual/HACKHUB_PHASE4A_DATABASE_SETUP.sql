-- ============================================================================
-- HackHub Campus — Consolidated Phase 4A Database Setup (Pending Changes Only)
-- ============================================================================
-- Target: Live Supabase database where migrations 0001 through 0005 are
--         already applied.
-- Safe & Idempotent: Preserves all existing tables, rows, and user accounts.
--                    Does not drop tables, disable RLS, or add permissive policies.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Ensure Row Level Security & Least-Privilege Table Grants on public.profiles
--    - Student profile creation happens exclusively via the SECURITY DEFINER
--      trigger on auth.users, so authenticated direct INSERT is not granted.
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
REVOKE ALL ON TABLE public.profiles FROM anon;
REVOKE ALL ON TABLE public.profiles FROM authenticated;
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;

DROP POLICY IF EXISTS "Students can view own profile" ON public.profiles;
CREATE POLICY "Students can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Remove direct student INSERT policy if it was previously created
DROP POLICY IF EXISTS "Students can insert own profile" ON public.profiles;

DROP POLICY IF EXISTS "Students can update own profile" ON public.profiles;
CREATE POLICY "Students can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 2. Lock search_path on Existing Helper Functions from Migration 0001
--    Verified against 0001: all 4 functions use only pg_catalog built-ins
--    (timezone, now) and pure SQL/PLpgSQL expressions, so search_path = '' is safe.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.set_updated_at() SET search_path = '';
ALTER FUNCTION public.is_valid_department(text) SET search_path = '';
ALTER FUNCTION public.is_valid_year_semester(smallint, smallint) SET search_path = '';
ALTER FUNCTION public.prevent_admin_department_change() SET search_path = '';

-- ----------------------------------------------------------------------------
-- 3. Remove Deprecated Register-Number Enumeration RPC (if present)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.check_register_number_available(text);

-- ----------------------------------------------------------------------------
-- 4. Student Profile Normalization Trigger (on INSERT)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_student_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.full_name := pg_catalog.btrim(NEW.full_name);
  NEW.register_number := pg_catalog.upper(pg_catalog.btrim(NEW.register_number));
  NEW.college_email := pg_catalog.lower(pg_catalog.btrim(NEW.college_email));
  NEW.department := pg_catalog.btrim(NEW.department);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_normalize_insert ON public.profiles;
CREATE TRIGGER trg_profiles_normalize_insert
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_student_profile_fields();

-- ----------------------------------------------------------------------------
-- 5. Student Identity & Academic Integrity Lock Trigger (on UPDATE)
--    - Blocks changing id, register_number, college_email, or department.
--    - Blocks self-service modification of academic_year or semester by
--      students (only service_role / DB admin roles may perform progression),
--      while still allowing updates to permitted fields such as full_name.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_student_identity_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  caller_role text;
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'id cannot be modified after profile creation.';
  END IF;
  IF NEW.register_number IS DISTINCT FROM OLD.register_number THEN
    RAISE EXCEPTION 'register_number cannot be modified after profile creation.';
  END IF;
  IF NEW.college_email IS DISTINCT FROM OLD.college_email THEN
    RAISE EXCEPTION 'college_email cannot be modified after profile creation.';
  END IF;
  IF NEW.department IS DISTINCT FROM OLD.department THEN
    RAISE EXCEPTION 'department cannot be modified after profile creation.';
  END IF;

  caller_role := coalesce(auth.role(), '');
  IF caller_role <> 'service_role'
     AND CURRENT_USER NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.academic_year IS DISTINCT FROM OLD.academic_year
       OR NEW.semester IS DISTINCT FROM OLD.semester THEN
      RAISE EXCEPTION 'academic_year and semester cannot be self-modified; contact your department administrator for academic progression.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_lock_identity ON public.profiles;
CREATE TRIGGER trg_profiles_lock_identity
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_student_identity_change();

-- ----------------------------------------------------------------------------
-- 6. Secure Student Signup Profile Trigger (on auth.users INSERT)
--    - Strictly creates student profiles only; never creates admin_profiles.
--    - Fails loudly (aborts Auth user creation) if student metadata is invalid
--      so incomplete/orphaned student accounts cannot be created silently.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_student_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  meta_role text;
  meta_full_name text;
  meta_register_number text;
  meta_college_email text;
  meta_department text;
  meta_academic_year smallint;
  meta_semester smallint;
BEGIN
  meta_role := NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data ->> 'role'), '');

  -- Strictly run student validation/profile creation only when role = 'student'.
  -- Manual admin/service-role users created in Supabase Auth (role omitted or non-student)
  -- bypass student profile creation and never receive admin_profiles from this trigger.
  IF meta_role IS DISTINCT FROM 'student' THEN
    RETURN NEW;
  END IF;

  meta_full_name := pg_catalog.btrim(coalesce(NEW.raw_user_meta_data ->> 'full_name', ''));
  meta_register_number := pg_catalog.upper(pg_catalog.btrim(coalesce(NEW.raw_user_meta_data ->> 'register_number', '')));
  meta_college_email := pg_catalog.lower(pg_catalog.btrim(coalesce(NEW.raw_user_meta_data ->> 'college_email', NEW.email, '')));
  meta_department := pg_catalog.btrim(coalesce(NEW.raw_user_meta_data ->> 'department', ''));

  IF pg_catalog.char_length(meta_full_name) < 2 THEN
    RAISE EXCEPTION 'Invalid student registration metadata: full_name is required.';
  END IF;

  IF pg_catalog.char_length(meta_register_number) < 3 THEN
    RAISE EXCEPTION 'Invalid student registration metadata: register_number is required.';
  END IF;

  IF pg_catalog.char_length(meta_college_email) < 3 THEN
    RAISE EXCEPTION 'Invalid student registration metadata: college_email is required.';
  END IF;

  IF NOT public.is_valid_department(meta_department) THEN
    RAISE EXCEPTION 'Invalid student registration metadata: unsupported department (%).', meta_department;
  END IF;

  IF (NEW.raw_user_meta_data ->> 'academic_year') ~ '^[1-4]$'
     AND (NEW.raw_user_meta_data ->> 'semester') ~ '^[1-8]$' THEN
    meta_academic_year := (NEW.raw_user_meta_data ->> 'academic_year')::smallint;
    meta_semester := (NEW.raw_user_meta_data ->> 'semester')::smallint;
  ELSE
    RAISE EXCEPTION 'Invalid student registration metadata: academic_year and semester are required.';
  END IF;

  IF NOT public.is_valid_year_semester(meta_academic_year, meta_semester) THEN
    RAISE EXCEPTION 'Invalid student registration metadata: incompatible academic_year (%) and semester (%).',
      meta_academic_year, meta_semester;
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    register_number,
    college_email,
    department,
    academic_year,
    semester
  )
  VALUES (
    NEW.id,
    meta_full_name,
    meta_register_number,
    meta_college_email,
    meta_department,
    meta_academic_year,
    meta_semester
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_student_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_student_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_student_user();

COMMIT;
