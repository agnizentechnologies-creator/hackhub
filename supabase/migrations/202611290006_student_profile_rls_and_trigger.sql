-- HackHub Campus — Migration 0006: Student Profile RLS Policies, Identity Lock & Signup Trigger
-- Strictly scopes student profile access to auth.uid() = id.
-- Never creates admin accounts or admin roles from student signup.

-- 1. Least-privilege RLS policies on public.profiles
DROP POLICY IF EXISTS "Students can view own profile" ON public.profiles;
CREATE POLICY "Students can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Students can insert own profile" ON public.profiles;
CREATE POLICY "Students can insert own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Students can update own profile" ON public.profiles;
CREATE POLICY "Students can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2. Prevent students from arbitrarily modifying register_number, college_email, or department
CREATE OR REPLACE FUNCTION public.prevent_student_identity_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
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

DROP TRIGGER IF EXISTS trg_profiles_lock_identity ON public.profiles;
CREATE TRIGGER trg_profiles_lock_identity
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_student_identity_change();

-- 3. Automatic student profile creation on auth.users insert (handles email-confirmation flows cleanly)
CREATE OR REPLACE FUNCTION public.handle_new_student_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

  IF meta_full_name = '' OR meta_register_number = '' OR meta_college_email = '' OR meta_department = '' THEN
    RETURN NEW;
  END IF;

  IF (NEW.raw_user_meta_data ->> 'academic_year') ~ '^[1-4]$'
     AND (NEW.raw_user_meta_data ->> 'semester') ~ '^[1-8]$' THEN
    meta_academic_year := (NEW.raw_user_meta_data ->> 'academic_year')::smallint;
    meta_semester := (NEW.raw_user_meta_data ->> 'semester')::smallint;
  ELSE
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

DROP TRIGGER IF EXISTS on_auth_user_created_student_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_student_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_student_user();

-- 4. Privacy-preserving register number availability check (returns boolean only; exposes zero PII)
CREATE OR REPLACE FUNCTION public.check_register_number_available(p_register_number text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE lower(btrim(register_number)) = lower(btrim(p_register_number))
  );
$$;

REVOKE ALL ON FUNCTION public.check_register_number_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_register_number_available(text) TO anon, authenticated;
