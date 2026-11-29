-- HackHub Campus — Migration 0009: Phase 4A Database Security Remediation
-- 1. Removes unauthenticated register-number enumeration RPC (`check_register_number_available`).
-- 2. Locks `id` (User ID) immutability alongside register_number, college_email, and department.
-- 3. Hardens `handle_new_student_user()` with `SET search_path = ''`, strict validation,
--    and explicit schema qualification while never creating admin accounts.

-- 1. Remove anonymous/public register-number enumeration RPC
REVOKE ALL ON FUNCTION public.check_register_number_available(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_register_number_available(text) FROM anon;
REVOKE ALL ON FUNCTION public.check_register_number_available(text) FROM authenticated;
DROP FUNCTION IF EXISTS public.check_register_number_available(text);

-- 2. Strengthen student identity-lock trigger to also guard `id` (User ID)
CREATE OR REPLACE FUNCTION public.prevent_student_identity_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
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
  RETURN NEW;
END;
$$;

-- 3. Harden signup profile creation trigger with `SET search_path = ''` and explicit validation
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
  meta_role := coalesce(NEW.raw_user_meta_data ->> 'role', 'student');

  -- Strictly restrict this trigger to student signups only; never create admin_profiles here.
  IF meta_role <> 'student' THEN
    RETURN NEW;
  END IF;

  meta_full_name := btrim(coalesce(NEW.raw_user_meta_data ->> 'full_name', ''));
  meta_register_number := upper(btrim(coalesce(NEW.raw_user_meta_data ->> 'register_number', '')));
  meta_college_email := lower(btrim(coalesce(NEW.raw_user_meta_data ->> 'college_email', NEW.email, '')));
  meta_department := btrim(coalesce(NEW.raw_user_meta_data ->> 'department', ''));

  IF char_length(meta_full_name) < 2
     OR char_length(meta_register_number) < 3
     OR char_length(meta_college_email) < 3
     OR NOT public.is_valid_department(meta_department) THEN
    RETURN NEW;
  END IF;

  IF (NEW.raw_user_meta_data ->> 'academic_year') ~ '^[1-4]$'
     AND (NEW.raw_user_meta_data ->> 'semester') ~ '^[1-8]$' THEN
    meta_academic_year := (NEW.raw_user_meta_data ->> 'academic_year')::smallint;
    meta_semester := (NEW.raw_user_meta_data ->> 'semester')::smallint;
  ELSE
    RETURN NEW;
  END IF;

  IF NOT public.is_valid_year_semester(meta_academic_year, meta_semester) THEN
    RETURN NEW;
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
