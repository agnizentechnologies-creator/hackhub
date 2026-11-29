-- HackHub Campus — Migration 0002: Student & Admin Profile Tables

-- Student academic & identity profiles linked 1:1 with auth.users.
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) >= 2),
  register_number text NOT NULL CHECK (char_length(btrim(register_number)) >= 1),
  college_email text NOT NULL CHECK (char_length(btrim(college_email)) >= 3),
  department text NOT NULL CHECK (public.is_valid_department(department)),
  academic_year smallint NOT NULL,
  semester smallint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT profiles_year_semester_valid
    CHECK (public.is_valid_year_semester(academic_year, semester)),
  CONSTRAINT profiles_register_number_unique UNIQUE (register_number),
  CONSTRAINT profiles_college_email_unique UNIQUE (college_email)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_register_number_ci
  ON public.profiles (lower(btrim(register_number)));

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_college_email_ci
  ON public.profiles (lower(btrim(college_email)));

CREATE INDEX IF NOT EXISTS idx_profiles_department
  ON public.profiles (department);

CREATE INDEX IF NOT EXISTS idx_profiles_dept_year_sem
  ON public.profiles (department, academic_year, semester);

DROP TRIGGER IF EXISTS trg_profiles_set_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Department administrator profiles linked 1:1 with auth.users.
-- Department assignment is immutable once created.
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) >= 2),
  email text NOT NULL CHECK (char_length(btrim(email)) >= 3),
  department text NOT NULL CHECK (public.is_valid_department(department)),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT admin_profiles_email_unique UNIQUE (email)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_profiles_email_ci
  ON public.admin_profiles (lower(btrim(email)));

CREATE INDEX IF NOT EXISTS idx_admin_profiles_department
  ON public.admin_profiles (department);

DROP TRIGGER IF EXISTS trg_admin_profiles_set_updated_at ON public.admin_profiles;
CREATE TRIGGER trg_admin_profiles_set_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_admin_profiles_lock_department ON public.admin_profiles;
CREATE TRIGGER trg_admin_profiles_lock_department
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admin_department_change();
