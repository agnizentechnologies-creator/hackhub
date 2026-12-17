-- ============================================================================
-- HackHub Campus — Complete Self-Contained Supabase Database & Security Setup
-- ============================================================================
-- Paste and run this single script in Supabase Dashboard -> SQL Editor.
--
-- Safe & Idempotent:
--   - Works on both a brand-new database and an existing database.
--   - Preserves all existing tables, rows, and user accounts.
--   - Enables Row Level Security (RLS) on all 11 tables and revokes all `anon`
--     and `PUBLIC` table/function privileges.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. Extensions & Schema Privileges
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

-- Remove deprecated register-number enumeration RPC if present
DROP FUNCTION IF EXISTS public.check_register_number_available(text);

-- ----------------------------------------------------------------------------
-- 1. Core Pure Helper Functions (locked search_path = '')
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_valid_department(dept text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT dept IN ('Biomedical Engineering', 'Biotechnology');
$$;

CREATE OR REPLACE FUNCTION public.is_valid_year_semester(yr smallint, sem smallint)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT yr BETWEEN 1 AND 4
     AND sem BETWEEN 1 AND 8
     AND sem IN ((yr * 2 - 1)::smallint, (yr * 2)::smallint);
$$;

-- ----------------------------------------------------------------------------
-- 2. Tables, Columns, Constraints & Indexes
-- ----------------------------------------------------------------------------

-- 2A. Student profiles (1:1 with auth.users)
CREATE SEQUENCE IF NOT EXISTS public.student_uid_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  student_uid text UNIQUE,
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

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS student_uid text;

CREATE OR REPLACE FUNCTION public.generate_student_uid(p_department text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_dept_code text;
  v_seq bigint;
BEGIN
  v_dept_code := CASE pg_catalog.btrim(coalesce(p_department, ''))
    WHEN 'Biomedical Engineering' THEN 'BME'
    WHEN 'Biotechnology' THEN 'BT'
    ELSE 'STU'
  END;
  v_seq := pg_catalog.nextval('public.student_uid_seq');
  RETURN 'HH-' || v_dept_code || '-' || pg_catalog.lpad(v_seq::text, 4, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.generate_student_uid(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.generate_student_uid(text) FROM anon;
REVOKE ALL ON FUNCTION public.generate_student_uid(text) FROM authenticated;

UPDATE public.profiles
SET student_uid = public.generate_student_uid(department)
WHERE student_uid IS NULL OR pg_catalog.btrim(student_uid) = '';

ALTER TABLE public.profiles ALTER COLUMN student_uid SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_student_uid
  ON public.profiles (student_uid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_register_number_ci
  ON public.profiles (lower(btrim(register_number)));
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_college_email_ci
  ON public.profiles (lower(btrim(college_email)));
CREATE INDEX IF NOT EXISTS idx_profiles_department
  ON public.profiles (department);
CREATE INDEX IF NOT EXISTS idx_profiles_dept_year_sem
  ON public.profiles (department, academic_year, semester);

-- 2B. Department admin profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) >= 2),
  email text NOT NULL CHECK (char_length(btrim(email)) >= 3),
  department text NOT NULL CHECK (public.is_valid_department(department)),
  role text NOT NULL DEFAULT 'admin',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT admin_profiles_email_unique UNIQUE (email)
);

ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'admin';
ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.admin_profiles
  DROP CONSTRAINT IF EXISTS admin_profiles_role_valid;
ALTER TABLE public.admin_profiles
  ADD CONSTRAINT admin_profiles_role_valid
  CHECK (role IN ('super_admin', 'admin', 'moderator'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_profiles_email_ci
  ON public.admin_profiles (lower(btrim(email)));
CREATE INDEX IF NOT EXISTS idx_admin_profiles_department
  ON public.admin_profiles (department);

-- 2B2. Department project guides / faculty mentors
CREATE TABLE IF NOT EXISTS public.project_guides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department text NOT NULL CHECK (public.is_valid_department(department)),
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  designation text CHECK (designation IS NULL OR char_length(btrim(designation)) <= 120),
  email text CHECK (email IS NULL OR char_length(btrim(email)) BETWEEN 3 AND 160),
  created_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_project_guides_dept_name_ci
  ON public.project_guides (department, lower(btrim(full_name)));
CREATE INDEX IF NOT EXISTS idx_project_guides_department
  ON public.project_guides (department, full_name);

-- 2C. Hackathons
CREATE TABLE IF NOT EXISTS public.hackathons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(btrim(title)) >= 3),
  short_description text,
  description text NOT NULL CHECK (char_length(btrim(description)) >= 1),
  organizer text NOT NULL CHECK (char_length(btrim(organizer)) >= 1),
  department text NOT NULL CHECK (public.is_valid_department(department)),
  categories text[] NOT NULL DEFAULT ARRAY[]::text[] CHECK (cardinality(categories) >= 1),
  competition_type text NOT NULL DEFAULT 'Hackathon',
  mode text NOT NULL CHECK (mode IN ('Online', 'Offline', 'Hybrid')),
  location_name text,
  city text,
  state text,
  min_team_size smallint NOT NULL DEFAULT 1 CHECK (min_team_size >= 1),
  max_team_size smallint NOT NULL DEFAULT 1 CHECK (max_team_size >= min_team_size),
  registration_start timestamptz NOT NULL,
  registration_deadline timestamptz NOT NULL,
  event_start_date timestamptz NOT NULL,
  event_end_date timestamptz NOT NULL,
  open_to_all_department_students boolean NOT NULL DEFAULT true,
  eligible_years smallint[] NOT NULL DEFAULT ARRAY[]::smallint[],
  eligible_semesters smallint[] NOT NULL DEFAULT ARRAY[]::smallint[],
  prize_pool text,
  prize_details text,
  external_registration_url text CHECK (
    external_registration_url IS NULL
    OR external_registration_url ~* '^https?://'
  ),
  event_url text,
  registration_url text,
  submission_deadline timestamptz,
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'published', 'registration_closed', 'completed', 'cancelled')
  ),
  created_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT hackathons_reg_dates_valid
    CHECK (registration_deadline >= registration_start),
  CONSTRAINT hackathons_event_dates_valid
    CHECK (event_end_date >= event_start_date),
  CONSTRAINT hackathons_reg_before_event_end
    CHECK (registration_deadline <= event_end_date),
  CONSTRAINT hackathons_eligible_years_valid
    CHECK (eligible_years <@ ARRAY[1, 2, 3, 4]::smallint[]),
  CONSTRAINT hackathons_eligible_semesters_valid
    CHECK (eligible_semesters <@ ARRAY[1, 2, 3, 4, 5, 6, 7, 8]::smallint[]),
  CONSTRAINT hackathons_eligibility_scope_valid
    CHECK (
      open_to_all_department_students = true
      OR (cardinality(eligible_years) > 0 AND cardinality(eligible_semesters) > 0)
    )
);

ALTER TABLE public.hackathons ADD COLUMN IF NOT EXISTS event_url text;
ALTER TABLE public.hackathons ADD COLUMN IF NOT EXISTS registration_url text;
ALTER TABLE public.hackathons ADD COLUMN IF NOT EXISTS submission_deadline timestamptz;

UPDATE public.hackathons
SET
  event_url = nullif(pg_catalog.btrim(event_url), ''),
  registration_url = nullif(pg_catalog.btrim(registration_url), '')
WHERE event_url IS NOT NULL OR registration_url IS NOT NULL;

ALTER TABLE public.hackathons DROP CONSTRAINT IF EXISTS hackathons_event_url_http;
ALTER TABLE public.hackathons
  ADD CONSTRAINT hackathons_event_url_http
  CHECK (
    event_url IS NULL
    OR (
      event_url ~* '^https?://[^\s@]+$'
      AND pg_catalog.char_length(event_url) <= 1024
    )
  );

ALTER TABLE public.hackathons DROP CONSTRAINT IF EXISTS hackathons_registration_url_http;
ALTER TABLE public.hackathons
  ADD CONSTRAINT hackathons_registration_url_http
  CHECK (
    registration_url IS NULL
    OR (
      registration_url ~* '^https?://[^\s@]+$'
      AND pg_catalog.char_length(registration_url) <= 1024
    )
  );

ALTER TABLE public.hackathons DROP CONSTRAINT IF EXISTS hackathons_text_bounds_valid;
ALTER TABLE public.hackathons
  ADD CONSTRAINT hackathons_text_bounds_valid
  CHECK (
    char_length(btrim(title)) BETWEEN 3 AND 160
    AND char_length(btrim(organizer)) BETWEEN 1 AND 160
    AND char_length(btrim(description)) BETWEEN 1 AND 10000
  );

ALTER TABLE public.hackathons ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.hackathons DROP CONSTRAINT IF EXISTS hackathons_created_by_fkey;
ALTER TABLE public.hackathons
  ADD CONSTRAINT hackathons_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES public.admin_profiles(id) ON DELETE SET NULL;

ALTER TABLE public.hackathons DROP CONSTRAINT IF EXISTS hackathons_submission_deadline_valid;
ALTER TABLE public.hackathons
  ADD CONSTRAINT hackathons_submission_deadline_valid
  CHECK (submission_deadline IS NULL OR submission_deadline >= registration_start);

CREATE INDEX IF NOT EXISTS idx_hackathons_department_status
  ON public.hackathons (department, status);
CREATE INDEX IF NOT EXISTS idx_hackathons_registration_deadline
  ON public.hackathons (registration_deadline);
CREATE INDEX IF NOT EXISTS idx_hackathons_event_start_date
  ON public.hackathons (event_start_date);
CREATE INDEX IF NOT EXISTS idx_hackathons_created_by
  ON public.hackathons (created_by);
CREATE INDEX IF NOT EXISTS idx_hackathons_categories_gin
  ON public.hackathons USING gin (categories);
CREATE INDEX IF NOT EXISTS idx_hackathons_eligible_years_gin
  ON public.hackathons USING gin (eligible_years);
CREATE INDEX IF NOT EXISTS idx_hackathons_eligible_semesters_gin
  ON public.hackathons USING gin (eligible_semesters);

-- 2D. Hackathon status audit history
CREATE TABLE IF NOT EXISTS public.hackathon_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hackathon_id uuid NOT NULL REFERENCES public.hackathons(id) ON DELETE CASCADE,
  previous_status text CHECK (
    previous_status IS NULL
    OR previous_status IN ('draft', 'published', 'registration_closed', 'completed', 'cancelled')
  ),
  new_status text NOT NULL CHECK (
    new_status IN ('draft', 'published', 'registration_closed', 'completed', 'cancelled')
  ),
  changed_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  changed_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_hackathon_status_history_hackathon_time
  ON public.hackathon_status_history (hackathon_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_hackathon_status_history_changed_by
  ON public.hackathon_status_history (changed_by);

-- 2E. Student hackathon registrations
CREATE TABLE IF NOT EXISTS public.registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hackathon_id uuid NOT NULL REFERENCES public.hackathons(id) ON DELETE CASCADE,
  registration_status text NOT NULL DEFAULT 'registered' CHECK (
    registration_status IN ('registered', 'pending', 'waitlisted', 'cancelled', 'completed')
  ),
  team_name text,
  project_guide_id uuid REFERENCES public.project_guides(id) ON DELETE SET NULL,
  academic_year_snapshot smallint NOT NULL,
  semester_snapshot smallint NOT NULL,
  department_snapshot text NOT NULL CHECK (public.is_valid_department(department_snapshot)),
  registered_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT registrations_unique_student_hackathon UNIQUE (student_id, hackathon_id),
  CONSTRAINT registrations_snapshot_year_semester_valid
    CHECK (public.is_valid_year_semester(academic_year_snapshot, semester_snapshot))
);

ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS project_guide_id uuid REFERENCES public.project_guides(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_registrations_hackathon_status
  ON public.registrations (hackathon_id, registration_status);
CREATE INDEX IF NOT EXISTS idx_registrations_student_registered_at
  ON public.registrations (student_id, registered_at DESC);
CREATE INDEX IF NOT EXISTS idx_registrations_department_snapshot
  ON public.registrations (department_snapshot);
CREATE INDEX IF NOT EXISTS idx_registrations_project_guide
  ON public.registrations (project_guide_id)
  WHERE project_guide_id IS NOT NULL;

-- 2F. Saved hackathons (bookmarks)
CREATE TABLE IF NOT EXISTS public.saved_hackathons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hackathon_id uuid NOT NULL REFERENCES public.hackathons(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT saved_hackathons_unique_bookmark UNIQUE (student_id, hackathon_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_hackathons_student_created
  ON public.saved_hackathons (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_hackathons_hackathon
  ON public.saved_hackathons (hackathon_id);

-- 2G. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) >= 1),
  message text NOT NULL CHECK (char_length(btrim(message)) >= 1),
  notification_type text NOT NULL DEFAULT 'general' CHECK (
    notification_type IN (
      'general',
      'hackathon_published',
      'deadline_reminder',
      'registration_update',
      'status_change',
      'announcement'
    )
  ),
  related_hackathon_id uuid REFERENCES public.hackathons(id) ON DELETE SET NULL,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread_created
  ON public.notifications (recipient_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_related_hackathon
  ON public.notifications (related_hackathon_id);

-- 2H. Teams & Team Members
CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hackathon_id uuid NOT NULL REFERENCES public.hackathons(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) >= 2),
  department text NOT NULL CHECK (public.is_valid_department(department)),
  leader_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'forming' CHECK (status IN ('forming', 'locked')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_unique_hackathon_name
  ON public.teams (hackathon_id, lower(btrim(name)));
CREATE INDEX IF NOT EXISTS idx_teams_hackathon_department
  ON public.teams (hackathon_id, department);
CREATE INDEX IF NOT EXISTS idx_teams_leader
  ON public.teams (leader_id);

CREATE TABLE IF NOT EXISTS public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT team_members_unique_team_student UNIQUE (team_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_team_members_student_status
  ON public.team_members (student_id, status);
CREATE INDEX IF NOT EXISTS idx_team_members_team_status
  ON public.team_members (team_id, status);

-- 2I. Project Submissions
CREATE TABLE IF NOT EXISTS public.submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hackathon_id uuid NOT NULL REFERENCES public.hackathons(id) ON DELETE CASCADE,
  team_id uuid REFERENCES public.teams(id) ON DELETE CASCADE,
  submitted_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  department text NOT NULL CHECK (public.is_valid_department(department)),
  project_title text NOT NULL CHECK (char_length(btrim(project_title)) BETWEEN 3 AND 160),
  abstract text CHECK (abstract IS NULL OR char_length(btrim(abstract)) <= 2000),
  problem_statement text CHECK (
    problem_statement IS NULL OR char_length(btrim(problem_statement)) <= 5000
  ),
  solution_description text CHECK (
    solution_description IS NULL OR char_length(btrim(solution_description)) <= 10000
  ),
  technologies_used text[] NOT NULL DEFAULT ARRAY[]::text[] CHECK (
    cardinality(technologies_used) <= 30
  ),
  github_url text CHECK (github_url IS NULL OR github_url ~* '^https?://'),
  demo_url text CHECK (demo_url IS NULL OR demo_url ~* '^https?://'),
  video_url text CHECK (video_url IS NULL OR video_url ~* '^https?://'),
  presentation_url text CHECK (presentation_url IS NULL OR presentation_url ~* '^https?://'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT submissions_submitted_at_status_consistent CHECK (
    (status = 'draft' AND submitted_at IS NULL)
    OR (status = 'submitted' AND submitted_at IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_unique_individual
  ON public.submissions (hackathon_id, submitted_by)
  WHERE team_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_unique_team
  ON public.submissions (hackathon_id, team_id)
  WHERE team_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_submissions_hackathon_status
  ON public.submissions (hackathon_id, status);
CREATE INDEX IF NOT EXISTS idx_submissions_department_status
  ON public.submissions (department, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_submitted_by
  ON public.submissions (submitted_by);
CREATE INDEX IF NOT EXISTS idx_submissions_team_id
  ON public.submissions (team_id)
  WHERE team_id IS NOT NULL;

-- 2J. Daily Progress & PPT Confirmation Check-Ins
CREATE TABLE IF NOT EXISTS public.daily_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hackathon_id uuid NOT NULL REFERENCES public.hackathons(id) ON DELETE CASCADE,
  team_id uuid REFERENCES public.teams(id) ON DELETE CASCADE,
  solo_student_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  submitted_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  department text NOT NULL CHECK (public.is_valid_department(department)),
  checkin_date date NOT NULL,
  ppt_status text NOT NULL CHECK (ppt_status IN ('submitted', 'in_progress', 'not_submitted')),
  project_stage text CHECK (
    project_stage IS NULL
    OR project_stage IN (
      'ideation',
      'research_planning',
      'ppt_design',
      'development',
      'testing',
      'ready_for_demo',
      'completed',
      'blocked'
    )
  ),
  written_statement text CHECK (
    written_statement IS NULL
    OR char_length(btrim(written_statement)) <= 2000
  ),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT daily_checkins_scope_xor CHECK (
    (team_id IS NOT NULL AND solo_student_id IS NULL)
    OR (team_id IS NULL AND solo_student_id IS NOT NULL)
  ),
  CONSTRAINT daily_checkins_response_required CHECK (
    project_stage IS NOT NULL
    OR nullif(pg_catalog.btrim(coalesce(written_statement, '')), '') IS NOT NULL
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_checkins_unique_solo
  ON public.daily_checkins (hackathon_id, solo_student_id, checkin_date)
  WHERE team_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_checkins_unique_team
  ON public.daily_checkins (hackathon_id, team_id, checkin_date)
  WHERE team_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_daily_checkins_dept_date
  ON public.daily_checkins (department, checkin_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_checkins_hackathon_date
  ON public.daily_checkins (hackathon_id, checkin_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_checkins_team_id
  ON public.daily_checkins (team_id)
  WHERE team_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_daily_checkins_solo_student_id
  ON public.daily_checkins (solo_student_id)
  WHERE solo_student_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. Trigger Functions, Security Helpers & RPCs
-- ----------------------------------------------------------------------------

-- 3A. Student normalization & identity lock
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
  NEW.student_uid := public.generate_student_uid(NEW.department);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_student_identity_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'id cannot be modified after profile creation.';
  END IF;
  IF NEW.student_uid IS DISTINCT FROM OLD.student_uid THEN
    RAISE EXCEPTION 'student_uid cannot be modified after profile creation.';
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

  NEW.full_name := pg_catalog.btrim(NEW.full_name);
  RETURN NEW;
END;
$$;

-- 3B. Secure student signup trigger (derives college_email strictly from auth.users.email)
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

  IF meta_role IS DISTINCT FROM 'student' THEN
    RETURN NEW;
  END IF;

  meta_full_name := pg_catalog.btrim(coalesce(NEW.raw_user_meta_data ->> 'full_name', ''));
  meta_register_number := pg_catalog.upper(pg_catalog.btrim(coalesce(NEW.raw_user_meta_data ->> 'register_number', '')));
  meta_college_email := pg_catalog.lower(pg_catalog.btrim(coalesce(NEW.email, '')));
  meta_department := pg_catalog.btrim(coalesce(NEW.raw_user_meta_data ->> 'department', ''));

  IF pg_catalog.char_length(meta_full_name) < 2 THEN
    RAISE EXCEPTION 'Invalid student registration metadata: full_name is required.';
  END IF;
  IF pg_catalog.char_length(meta_register_number) < 3 THEN
    RAISE EXCEPTION 'Invalid student registration metadata: register_number is required.';
  END IF;
  IF pg_catalog.char_length(meta_college_email) < 3 THEN
    RAISE EXCEPTION 'Invalid student registration metadata: verified email is required.';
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
    id, full_name, register_number, college_email, department, academic_year, semester
  )
  VALUES (
    NEW.id, meta_full_name, meta_register_number, meta_college_email, meta_department, meta_academic_year, meta_semester
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 3C. Secure onboarding RPC when an Auth student has no profiles row yet
CREATE OR REPLACE FUNCTION public.create_own_student_profile(
  p_full_name text,
  p_register_number text,
  p_department text,
  p_academic_year smallint,
  p_semester smallint
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_clean_name text := pg_catalog.btrim(coalesce(p_full_name, ''));
  v_clean_reg text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_register_number, '')));
  v_clean_dept text := pg_catalog.btrim(coalesce(p_department, ''));
  v_row public.profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.admin_profiles ap WHERE ap.id = v_uid) THEN
    RAISE EXCEPTION 'Administrator accounts cannot create student profiles.';
  END IF;

  SELECT pg_catalog.lower(pg_catalog.btrim(u.email))
  INTO v_email
  FROM auth.users u
  WHERE u.id = v_uid;

  IF v_email IS NULL OR pg_catalog.char_length(v_email) < 3 THEN
    RAISE EXCEPTION 'Verified account email is required.';
  END IF;
  IF pg_catalog.char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Full name must be at least 2 characters.';
  END IF;
  IF pg_catalog.char_length(v_clean_reg) < 3 THEN
    RAISE EXCEPTION 'Register number must be at least 3 characters.';
  END IF;
  IF NOT public.is_valid_department(v_clean_dept) THEN
    RAISE EXCEPTION 'Unsupported department (%).', v_clean_dept;
  END IF;
  IF NOT public.is_valid_year_semester(p_academic_year, p_semester) THEN
    RAISE EXCEPTION 'Invalid academic year and semester combination.';
  END IF;

  INSERT INTO public.profiles (
    id, full_name, register_number, college_email, department, academic_year, semester
  )
  VALUES (
    v_uid, v_clean_name, v_clean_reg, v_email, v_clean_dept, p_academic_year, p_semester
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.create_own_student_profile(text, text, text, smallint, smallint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_own_student_profile(text, text, text, smallint, smallint) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_own_student_profile(text, text, text, smallint, smallint) TO authenticated;

-- 3D. Admin immutability & authorization helpers
CREATE OR REPLACE FUNCTION public.prevent_admin_department_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  caller_role text;
BEGIN
  IF NEW.department IS DISTINCT FROM OLD.department THEN
    RAISE EXCEPTION 'admin_profiles.department is immutable and cannot be changed.';
  END IF;

  caller_role := coalesce(auth.role(), '');
  IF caller_role <> 'service_role'
     AND CURRENT_USER NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'admin_profiles.id cannot be modified.';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'admin_profiles.email cannot be modified.';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'admin_profiles.role cannot be self-modified.';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'admin_profiles.is_active cannot be self-modified.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE id = auth.uid()
      AND is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_active_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin_account()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin_account() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin_account() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_admin_account() TO authenticated;

CREATE OR REPLACE FUNCTION public.prevent_hackathon_identity_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  caller_role text := coalesce(auth.role(), '');
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'hackathons.id cannot be modified.';
  END IF;
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'hackathons.created_at cannot be modified.';
  END IF;

  IF caller_role <> 'service_role'
     AND CURRENT_USER NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.department IS DISTINCT FROM OLD.department THEN
      RAISE EXCEPTION 'hackathons.department cannot be changed after creation.';
    END IF;
    IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
      RAISE EXCEPTION 'hackathons.created_by cannot be modified.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 3E. Non-recursive RLS membership/registration helpers
CREATE OR REPLACE FUNCTION public.is_student_registered_for_hackathon(p_hackathon_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.registrations r
    WHERE r.hackathon_id = p_hackathon_id
      AND r.student_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_student_registered_for_hackathon(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_student_registered_for_hackathon(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_student_registered_for_hackathon(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_team_member(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.team_members
    WHERE team_id = p_team_id
      AND student_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_team_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_team_member(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_accepted_team_member(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.team_members
    WHERE team_id = p_team_id
      AND student_id = auth.uid()
      AND status = 'accepted'
  );
$$;

REVOKE ALL ON FUNCTION public.is_accepted_team_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_accepted_team_member(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_accepted_team_member(uuid) TO authenticated;

-- 3F. Registration integrity trigger function (fixed service_role check)
CREATE OR REPLACE FUNCTION public.enforce_registration_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_caller_role text := coalesce(auth.role(), '');
  v_is_service_role boolean := (v_caller_role = 'service_role' AND v_uid IS NULL);
  v_profile public.profiles%ROWTYPE;
  v_hackathon public.hackathons%ROWTYPE;
  v_now timestamptz := timezone('utc', now());
  v_start_utc timestamptz;
  v_deadline_end_utc timestamptz;
  v_is_dept_admin boolean := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT v_is_service_role THEN
      IF v_uid IS NULL OR NEW.student_id IS DISTINCT FROM v_uid THEN
        RAISE EXCEPTION 'Students may only register themselves.';
      END IF;
    END IF;

    SELECT * INTO v_profile FROM public.profiles WHERE id = NEW.student_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Student profile is required before registering.';
    END IF;

    SELECT * INTO v_hackathon FROM public.hackathons WHERE id = NEW.hackathon_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Hackathon not found.';
    END IF;

    IF v_hackathon.status <> 'published' THEN
      RAISE EXCEPTION 'Registrations are only accepted for published hackathons.';
    END IF;

    IF v_profile.department <> v_hackathon.department THEN
      RAISE EXCEPTION 'You can only register for hackathons in your department.';
    END IF;

    IF NOT v_hackathon.open_to_all_department_students THEN
      IF (cardinality(v_hackathon.eligible_years) > 0 AND NOT (v_profile.academic_year = ANY(v_hackathon.eligible_years)))
         OR (cardinality(v_hackathon.eligible_semesters) > 0 AND NOT (v_profile.semester = ANY(v_hackathon.eligible_semesters))) THEN
        RAISE EXCEPTION 'Your academic year or semester is not eligible for this hackathon.';
      END IF;
    END IF;

    v_start_utc := date_trunc('day', v_hackathon.registration_start AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
    IF v_hackathon.registration_deadline = (date_trunc('day', v_hackathon.registration_deadline AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') THEN
      v_deadline_end_utc := v_hackathon.registration_deadline + interval '1 day';
    ELSE
      v_deadline_end_utc := v_hackathon.registration_deadline;
    END IF;

    IF v_now < v_start_utc THEN
      RAISE EXCEPTION 'Registration for this hackathon has not opened yet.';
    END IF;
    IF v_now >= v_deadline_end_utc THEN
      RAISE EXCEPTION 'The registration deadline for this hackathon has passed.';
    END IF;

    IF NEW.project_guide_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.project_guides pg
        WHERE pg.id = NEW.project_guide_id
          AND pg.department = v_hackathon.department
      ) THEN
        RAISE EXCEPTION 'Selected project guide does not belong to this department.';
      END IF;
    END IF;

    NEW.academic_year_snapshot := v_profile.academic_year;
    NEW.semester_snapshot := v_profile.semester;
    NEW.department_snapshot := v_profile.department;
    NEW.registration_status := 'registered';
    NEW.team_name := nullif(pg_catalog.btrim(coalesce(NEW.team_name, '')), '');
    NEW.registered_at := v_now;
    NEW.updated_at := v_now;

    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'registrations.id is immutable.';
    END IF;
    IF NEW.student_id IS DISTINCT FROM OLD.student_id THEN
      RAISE EXCEPTION 'registrations.student_id is immutable.';
    END IF;
    IF NEW.hackathon_id IS DISTINCT FROM OLD.hackathon_id THEN
      RAISE EXCEPTION 'registrations.hackathon_id is immutable.';
    END IF;
    IF NEW.academic_year_snapshot IS DISTINCT FROM OLD.academic_year_snapshot
       OR NEW.semester_snapshot IS DISTINCT FROM OLD.semester_snapshot
       OR NEW.department_snapshot IS DISTINCT FROM OLD.department_snapshot THEN
      RAISE EXCEPTION 'Registration academic snapshots are immutable.';
    END IF;
    IF NEW.registered_at IS DISTINCT FROM OLD.registered_at THEN
      RAISE EXCEPTION 'registrations.registered_at is immutable.';
    END IF;

    NEW.team_name := nullif(pg_catalog.btrim(coalesce(NEW.team_name, '')), '');

    IF NEW.project_guide_id IS DISTINCT FROM OLD.project_guide_id
       AND NEW.project_guide_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.project_guides pg
        WHERE pg.id = NEW.project_guide_id
          AND pg.department = OLD.department_snapshot
      ) THEN
        RAISE EXCEPTION 'Selected project guide does not belong to this department.';
      END IF;
    END IF;

    IF NOT v_is_service_role THEN
      IF pg_catalog.current_setting('hackhub.allow_team_guide_sync', true) = 'on'
         AND CURRENT_USER IN ('postgres', 'supabase_admin') THEN
        IF NEW.registration_status IS DISTINCT FROM OLD.registration_status THEN
          RAISE EXCEPTION 'Guide sync cannot change registration status.';
        END IF;
        NEW.updated_at := v_now;
        RETURN NEW;
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.hackathons h
        JOIN public.admin_profiles ap ON ap.department = h.department
        WHERE h.id = OLD.hackathon_id
          AND ap.id = v_uid
          AND ap.is_active = true
          AND ap.role IN ('super_admin', 'admin', 'moderator')
      ) INTO v_is_dept_admin;

      IF v_is_dept_admin THEN
        IF NEW.registration_status IS DISTINCT FROM OLD.registration_status THEN
          IF OLD.registration_status = 'pending'
             AND NEW.registration_status NOT IN ('registered', 'waitlisted', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid registration status transition from % to %.',
              OLD.registration_status, NEW.registration_status;
          ELSIF OLD.registration_status = 'waitlisted'
                AND NEW.registration_status NOT IN ('registered', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid registration status transition from % to %.',
              OLD.registration_status, NEW.registration_status;
          ELSIF OLD.registration_status = 'registered'
                AND NEW.registration_status NOT IN ('waitlisted', 'completed', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid registration status transition from % to %.',
              OLD.registration_status, NEW.registration_status;
          ELSIF OLD.registration_status = 'cancelled'
                AND NEW.registration_status NOT IN ('registered', 'waitlisted') THEN
            RAISE EXCEPTION 'Invalid registration status transition from % to %.',
              OLD.registration_status, NEW.registration_status;
          ELSIF OLD.registration_status = 'completed'
                AND NEW.registration_status NOT IN ('registered', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid registration status transition from % to %.',
              OLD.registration_status, NEW.registration_status;
          END IF;
        END IF;
      ELSE
        IF OLD.student_id IS DISTINCT FROM v_uid THEN
          RAISE EXCEPTION 'You do not have permission to update this registration.';
        END IF;
        IF OLD.registration_status = 'cancelled' AND NEW.registration_status = 'registered' THEN
          SELECT * INTO v_hackathon FROM public.hackathons WHERE id = OLD.hackathon_id;
          IF NOT FOUND OR v_hackathon.status <> 'published' THEN
            RAISE EXCEPTION 'This competition is no longer open to reactivate your registration.';
          END IF;
          IF v_hackathon.registration_deadline = (date_trunc('day', v_hackathon.registration_deadline AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') THEN
            v_deadline_end_utc := v_hackathon.registration_deadline + interval '1 day';
          ELSE
            v_deadline_end_utc := v_hackathon.registration_deadline;
          END IF;
          IF v_now >= v_deadline_end_utc THEN
            RAISE EXCEPTION 'The registration deadline has passed; ask your department admin to restore your registration.';
          END IF;
        ELSIF NEW.registration_status IS DISTINCT FROM OLD.registration_status THEN
          IF OLD.registration_status NOT IN ('registered', 'pending', 'waitlisted')
             OR NEW.registration_status <> 'cancelled' THEN
            RAISE EXCEPTION 'Students may cancel an active registration or reactivate a cancelled one while open.';
          END IF;
        ELSIF OLD.registration_status = 'cancelled' THEN
          RAISE EXCEPTION 'Reactivate your cancelled registration first to modify details.';
        END IF;
      END IF;
    END IF;

    NEW.updated_at := v_now;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_registration_integrity() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_registration_integrity() FROM anon;
REVOKE ALL ON FUNCTION public.enforce_registration_integrity() FROM authenticated;

-- 3G. Hackathon status audit, auto-expiry & Notification update guard
CREATE OR REPLACE FUNCTION public.log_hackathon_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin_actor uuid;
BEGIN
  SELECT ap.id INTO v_admin_actor
  FROM public.admin_profiles ap
  WHERE ap.id = auth.uid()
  LIMIT 1;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.hackathon_status_history (
      hackathon_id, previous_status, new_status, changed_by
    )
    VALUES (NEW.id, NULL, NEW.status, v_admin_actor);
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.hackathon_status_history (
      hackathon_id, previous_status, new_status, changed_by
    )
    VALUES (NEW.id, OLD.status, NEW.status, v_admin_actor);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.log_hackathon_status_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_hackathon_status_change() FROM anon;
REVOKE ALL ON FUNCTION public.log_hackathon_status_change() FROM authenticated;

CREATE OR REPLACE FUNCTION public.auto_close_expired_hackathon_on_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := timezone('utc', now());
  v_reg_deadline_end_utc timestamptz;
  v_event_end_utc timestamptz;
BEGIN
  IF NEW.status IN ('published', 'registration_closed') THEN
    IF NEW.event_end_date = (date_trunc('day', NEW.event_end_date AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') THEN
      v_event_end_utc := NEW.event_end_date + interval '1 day';
    ELSE
      v_event_end_utc := NEW.event_end_date;
    END IF;

    IF NEW.registration_deadline = (date_trunc('day', NEW.registration_deadline AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') THEN
      v_reg_deadline_end_utc := NEW.registration_deadline + interval '1 day';
    ELSE
      v_reg_deadline_end_utc := NEW.registration_deadline;
    END IF;

    IF v_now >= v_event_end_utc THEN
      NEW.status := 'completed';
    ELSIF NEW.status = 'published' AND v_now >= v_reg_deadline_end_utc THEN
      NEW.status := 'registration_closed';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.auto_close_expired_hackathon_on_write() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auto_close_expired_hackathon_on_write() FROM anon;
REVOKE ALL ON FUNCTION public.auto_close_expired_hackathon_on_write() FROM authenticated;

CREATE OR REPLACE FUNCTION public.sync_expired_hackathon_statuses()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := timezone('utc', now());
  v_completed_count integer := 0;
  v_closed_count integer := 0;
BEGIN
  UPDATE public.hackathons h
  SET status = 'completed'
  WHERE h.status IN ('published', 'registration_closed')
    AND (
      CASE
        WHEN h.event_end_date = (date_trunc('day', h.event_end_date AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')
          THEN h.event_end_date + interval '1 day'
        ELSE h.event_end_date
      END
    ) <= v_now;
  GET DIAGNOSTICS v_completed_count = ROW_COUNT;

  UPDATE public.hackathons h
  SET status = 'registration_closed'
  WHERE h.status = 'published'
    AND (
      CASE
        WHEN h.registration_deadline = (date_trunc('day', h.registration_deadline AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')
          THEN h.registration_deadline + interval '1 day'
        ELSE h.registration_deadline
      END
    ) <= v_now;
  GET DIAGNOSTICS v_closed_count = ROW_COUNT;

  RETURN v_completed_count + v_closed_count;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_expired_hackathon_statuses() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_expired_hackathon_statuses() FROM anon;
GRANT EXECUTE ON FUNCTION public.sync_expired_hackathon_statuses() TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_notification_update_integrity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.recipient_id IS DISTINCT FROM OLD.recipient_id
     OR NEW.title IS DISTINCT FROM OLD.title
     OR NEW.message IS DISTINCT FROM OLD.message
     OR NEW.notification_type IS DISTINCT FROM OLD.notification_type
     OR NEW.related_hackathon_id IS DISTINCT FROM OLD.related_hackathon_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Only notification read status may be updated.';
  END IF;

  IF NEW.is_read = true THEN
    IF OLD.is_read = false THEN
      NEW.read_at := timezone('utc', now());
    ELSE
      NEW.read_at := OLD.read_at;
    END IF;
  ELSE
    NEW.read_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

-- 3H. Team & Submission trigger functions
CREATE OR REPLACE FUNCTION public.prevent_team_identity_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'teams.id is immutable.';
  END IF;
  IF NEW.hackathon_id IS DISTINCT FROM OLD.hackathon_id THEN
    RAISE EXCEPTION 'teams.hackathon_id is immutable.';
  END IF;
  IF NEW.department IS DISTINCT FROM OLD.department THEN
    RAISE EXCEPTION 'teams.department is immutable.';
  END IF;
  IF NEW.leader_id IS DISTINCT FROM OLD.leader_id THEN
    RAISE EXCEPTION 'teams.leader_id is immutable.';
  END IF;
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'teams.created_at is immutable.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.submissions s
    WHERE s.team_id = OLD.id
      AND s.status = 'submitted'
  ) THEN
    RAISE EXCEPTION 'Teams with a finalized submission cannot be modified.';
  END IF;

  NEW.name := pg_catalog.btrim(NEW.name);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_submission_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_caller_role text := coalesce(auth.role(), '');
  v_is_service_role boolean := (v_caller_role = 'service_role' AND v_uid IS NULL);
  v_profile public.profiles%ROWTYPE;
  v_hackathon public.hackathons%ROWTYPE;
  v_team public.teams%ROWTYPE;
  v_accepted_members integer;
  v_member_id uuid;
  v_now timestamptz := timezone('utc', now());
  v_effective_deadline timestamptz;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'submissions.id is immutable.';
    END IF;
    IF NEW.hackathon_id IS DISTINCT FROM OLD.hackathon_id THEN
      RAISE EXCEPTION 'submissions.hackathon_id is immutable.';
    END IF;
    IF NEW.team_id IS DISTINCT FROM OLD.team_id THEN
      RAISE EXCEPTION 'submissions.team_id is immutable.';
    END IF;
    IF NEW.submitted_by IS DISTINCT FROM OLD.submitted_by THEN
      RAISE EXCEPTION 'submissions.submitted_by is immutable.';
    END IF;
    IF NEW.department IS DISTINCT FROM OLD.department THEN
      RAISE EXCEPTION 'submissions.department is immutable.';
    END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'submissions.created_at is immutable.';
    END IF;
    IF OLD.status = 'submitted' THEN
      RAISE EXCEPTION 'Finalized submissions cannot be modified or reopened.';
    END IF;
    IF NEW.status NOT IN ('draft', 'submitted') THEN
      RAISE EXCEPTION 'Invalid submission status transition.';
    END IF;
  END IF;

  IF NOT v_is_service_role THEN
    IF v_uid IS NULL OR NEW.submitted_by IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'You are not authorized to create or modify this submission.';
    END IF;
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = NEW.submitted_by FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student profile is required for project submissions.';
  END IF;

  SELECT * INTO v_hackathon FROM public.hackathons WHERE id = NEW.hackathon_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Hackathon not found.';
  END IF;

  IF v_hackathon.status <> 'published' THEN
    RAISE EXCEPTION 'Submissions are only accepted while the hackathon is published.';
  END IF;
  IF v_profile.department <> v_hackathon.department THEN
    RAISE EXCEPTION 'You can only submit projects for hackathons in your department.';
  END IF;

  IF NOT v_hackathon.open_to_all_department_students THEN
    IF (cardinality(v_hackathon.eligible_years) > 0 AND NOT (v_profile.academic_year = ANY(v_hackathon.eligible_years)))
       OR (cardinality(v_hackathon.eligible_semesters) > 0 AND NOT (v_profile.semester = ANY(v_hackathon.eligible_semesters))) THEN
      RAISE EXCEPTION 'Your academic year or semester is not eligible for this hackathon.';
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.registrations r
    WHERE r.hackathon_id = NEW.hackathon_id
      AND r.student_id = NEW.submitted_by
      AND r.registration_status = 'registered'
  ) THEN
    RAISE EXCEPTION 'An active registration is required for project submissions.';
  END IF;

  IF NEW.team_id IS NULL THEN
    IF v_hackathon.min_team_size >= 2 THEN
      RAISE EXCEPTION 'This hackathon requires a team submission.';
    END IF;

    PERFORM pg_advisory_xact_lock(
      hashtextextended(NEW.hackathon_id::text || ':' || NEW.submitted_by::text, 0)
    );

    IF EXISTS (
      SELECT 1
      FROM public.submissions s
      JOIN public.team_members tm ON tm.team_id = s.team_id
      WHERE s.hackathon_id = NEW.hackathon_id
        AND s.team_id IS NOT NULL
        AND tm.student_id = NEW.submitted_by
        AND tm.status = 'accepted'
    ) THEN
      RAISE EXCEPTION 'You are already an accepted member of a team with a submission for this hackathon.';
    END IF;
  ELSE
    IF v_hackathon.max_team_size < 2 THEN
      RAISE EXCEPTION 'This hackathon only accepts individual submissions.';
    END IF;

    SELECT * INTO v_team FROM public.teams WHERE id = NEW.team_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Team not found.';
    END IF;
    IF v_team.hackathon_id <> NEW.hackathon_id THEN
      RAISE EXCEPTION 'Team does not belong to the selected hackathon.';
    END IF;
    IF v_team.department <> v_hackathon.department THEN
      RAISE EXCEPTION 'Team department does not match the hackathon department.';
    END IF;
    IF v_team.leader_id <> NEW.submitted_by THEN
      RAISE EXCEPTION 'Only the team leader may manage or finalize the team submission.';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.team_id = NEW.team_id
        AND tm.student_id = NEW.submitted_by
        AND tm.role = 'leader'
        AND tm.status = 'accepted'
    ) THEN
      RAISE EXCEPTION 'Team leader must hold an accepted team membership.';
    END IF;

    FOR v_member_id IN
      SELECT tm.student_id
      FROM public.team_members tm
      WHERE tm.team_id = NEW.team_id
        AND tm.status = 'accepted'
      ORDER BY tm.student_id ASC
    LOOP
      PERFORM pg_advisory_xact_lock(
        hashtextextended(NEW.hackathon_id::text || ':' || v_member_id::text, 0)
      );
    END LOOP;

    SELECT count(*) INTO v_accepted_members
    FROM public.team_members tm
    WHERE tm.team_id = NEW.team_id AND tm.status = 'accepted';

    IF v_accepted_members < v_hackathon.min_team_size
       OR v_accepted_members > v_hackathon.max_team_size THEN
      RAISE EXCEPTION 'Accepted team size does not meet the hackathon team size requirements.';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.team_members tm
      JOIN public.submissions s
        ON s.hackathon_id = NEW.hackathon_id
       AND s.team_id IS NULL
       AND s.submitted_by = tm.student_id
      WHERE tm.team_id = NEW.team_id
        AND tm.status = 'accepted'
    ) THEN
      RAISE EXCEPTION 'An accepted member of this team already has an individual submission for this hackathon.';
    END IF;
  END IF;

  IF v_hackathon.submission_deadline IS NOT NULL THEN
    v_effective_deadline := v_hackathon.submission_deadline;
  ELSIF v_hackathon.event_end_date = (date_trunc('day', v_hackathon.event_end_date AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') THEN
    v_effective_deadline := v_hackathon.event_end_date + interval '1 day';
  ELSE
    v_effective_deadline := v_hackathon.event_end_date;
  END IF;

  IF v_now >= v_effective_deadline THEN
    RAISE EXCEPTION 'The project submission deadline for this hackathon has passed.';
  END IF;

  NEW.project_title := pg_catalog.btrim(NEW.project_title);
  NEW.abstract := nullif(pg_catalog.btrim(coalesce(NEW.abstract, '')), '');
  NEW.problem_statement := nullif(pg_catalog.btrim(coalesce(NEW.problem_statement, '')), '');
  NEW.solution_description := nullif(pg_catalog.btrim(coalesce(NEW.solution_description, '')), '');
  NEW.github_url := nullif(pg_catalog.btrim(coalesce(NEW.github_url, '')), '');
  NEW.demo_url := nullif(pg_catalog.btrim(coalesce(NEW.demo_url, '')), '');
  NEW.video_url := nullif(pg_catalog.btrim(coalesce(NEW.video_url, '')), '');
  NEW.presentation_url := nullif(pg_catalog.btrim(coalesce(NEW.presentation_url, '')), '');

  IF TG_OP = 'INSERT' THEN
    NEW.department := v_hackathon.department;
    NEW.status := 'draft';
    NEW.submitted_at := NULL;
    NEW.created_at := v_now;
    NEW.updated_at := v_now;
  ELSE
    IF NEW.status = 'submitted' THEN
      NEW.submitted_at := v_now;
    ELSE
      NEW.status := 'draft';
      NEW.submitted_at := NULL;
    END IF;
    NEW.updated_at := v_now;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_submission_integrity() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_submission_integrity() FROM anon;
REVOKE ALL ON FUNCTION public.enforce_submission_integrity() FROM authenticated;

CREATE OR REPLACE FUNCTION public.guard_team_member_delete_for_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM 1 FROM public.teams t WHERE t.id = OLD.team_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN OLD;
  END IF;

  IF OLD.status = 'accepted' AND EXISTS (
    SELECT 1 FROM public.submissions s
    WHERE s.team_id = OLD.team_id AND s.status = 'submitted'
  ) THEN
    RAISE EXCEPTION 'Cannot remove an accepted member after the team submission has been finalized.';
  END IF;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_team_member_delete_for_submission() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.guard_team_member_delete_for_submission() FROM anon;
REVOKE ALL ON FUNCTION public.guard_team_member_delete_for_submission() FROM authenticated;

CREATE OR REPLACE FUNCTION public.guard_team_delete_for_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.submissions s
    WHERE s.team_id = OLD.id AND s.status = 'submitted'
  ) THEN
    RAISE EXCEPTION 'Cannot disband a team after its project submission has been finalized.';
  END IF;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_team_delete_for_submission() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.guard_team_delete_for_submission() FROM anon;
REVOKE ALL ON FUNCTION public.guard_team_delete_for_submission() FROM authenticated;

-- 3I. Team Management RPCs
CREATE OR REPLACE FUNCTION public.create_hackathon_team(
  p_hackathon_id uuid,
  p_team_name text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_clean_name text := pg_catalog.btrim(coalesce(p_team_name, ''));
  v_profile public.profiles%ROWTYPE;
  v_hackathon public.hackathons%ROWTYPE;
  v_now timestamptz := timezone('utc', now());
  v_deadline_end_utc timestamptz;
  v_team_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;
  IF pg_catalog.char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Team name must be at least 2 characters.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student profile is required to create a team.';
  END IF;

  SELECT * INTO v_hackathon FROM public.hackathons WHERE id = p_hackathon_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Hackathon not found.';
  END IF;
  IF v_hackathon.status NOT IN ('published', 'registration_closed') THEN
    RAISE EXCEPTION 'Teams can only be created for active hackathons.';
  END IF;

  IF v_hackathon.event_end_date = (date_trunc('day', v_hackathon.event_end_date AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') THEN
    v_deadline_end_utc := v_hackathon.event_end_date + interval '1 day';
  ELSE
    v_deadline_end_utc := v_hackathon.event_end_date;
  END IF;
  IF v_now >= v_deadline_end_utc THEN
    RAISE EXCEPTION 'This hackathon has ended; new teams can no longer be created.';
  END IF;

  IF v_hackathon.max_team_size < 2 THEN
    RAISE EXCEPTION 'This competition is configured for solo participation only.';
  END IF;
  IF v_profile.department <> v_hackathon.department THEN
    RAISE EXCEPTION 'You can only create teams for hackathons in your department.';
  END IF;

  IF NOT v_hackathon.open_to_all_department_students THEN
    IF (cardinality(v_hackathon.eligible_years) > 0 AND NOT (v_profile.academic_year = ANY(v_hackathon.eligible_years)))
       OR (cardinality(v_hackathon.eligible_semesters) > 0 AND NOT (v_profile.semester = ANY(v_hackathon.eligible_semesters))) THEN
      RAISE EXCEPTION 'Your academic year or semester is not eligible for this hackathon.';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.hackathon_id = p_hackathon_id
      AND tm.student_id = v_user_id
      AND tm.status = 'accepted'
  ) THEN
    RAISE EXCEPTION 'You are already part of a team for this hackathon.';
  END IF;

  INSERT INTO public.teams (hackathon_id, name, department, leader_id, status)
  VALUES (p_hackathon_id, v_clean_name, v_hackathon.department, v_user_id, 'forming')
  RETURNING id INTO v_team_id;

  INSERT INTO public.team_members (team_id, student_id, role, status, invited_by)
  VALUES (v_team_id, v_user_id, 'leader', 'accepted', v_user_id);

  RETURN v_team_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_hackathon_team(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_hackathon_team(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_hackathon_team(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.invite_team_member_by_register(
  p_team_id uuid,
  p_register_number text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_reg text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_register_number, '')));
  v_team public.teams%ROWTYPE;
  v_hackathon public.hackathons%ROWTYPE;
  v_target public.profiles%ROWTYPE;
  v_accepted_count integer;
  v_total_roster_count integer;
  v_now timestamptz := timezone('utc', now());
  v_deadline_end_utc timestamptz;
  v_member_id uuid;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;
  IF pg_catalog.char_length(v_reg) < 3 THEN
    RAISE EXCEPTION 'Enter a valid student register number.';
  END IF;

  SELECT * INTO v_team FROM public.teams WHERE id = p_team_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found.';
  END IF;
  IF v_team.leader_id <> v_caller_id THEN
    RAISE EXCEPTION 'Only the team leader can invite members.';
  END IF;
  IF v_team.status <> 'forming' THEN
    RAISE EXCEPTION 'Unlock the team before inviting new members.';
  END IF;

  SELECT * INTO v_hackathon FROM public.hackathons WHERE id = v_team.hackathon_id;
  IF NOT FOUND OR v_hackathon.status NOT IN ('published', 'registration_closed') THEN
    RAISE EXCEPTION 'Hackathon is no longer open for team changes.';
  END IF;

  IF v_hackathon.event_end_date = (date_trunc('day', v_hackathon.event_end_date AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') THEN
    v_deadline_end_utc := v_hackathon.event_end_date + interval '1 day';
  ELSE
    v_deadline_end_utc := v_hackathon.event_end_date;
  END IF;
  IF v_now >= v_deadline_end_utc THEN
    RAISE EXCEPTION 'This hackathon has ended; invitations are closed.';
  END IF;

  SELECT count(*) INTO v_total_roster_count
  FROM public.team_members
  WHERE team_id = p_team_id;

  IF v_total_roster_count >= GREATEST(v_hackathon.max_team_size * 3, 12) THEN
    RAISE EXCEPTION 'Too many pending invitations for this team. Cancel unused invites first.';
  END IF;

  SELECT * INTO v_target
  FROM public.profiles
  WHERE pg_catalog.upper(pg_catalog.btrim(register_number)) = v_reg;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No registered student found with that register number.';
  END IF;
  IF v_target.id = v_caller_id THEN
    RAISE EXCEPTION 'You are already the leader of this team.';
  END IF;
  IF v_target.department <> v_team.department THEN
    RAISE EXCEPTION 'Invited student must belong to the same department.';
  END IF;

  IF NOT v_hackathon.open_to_all_department_students THEN
    IF (cardinality(v_hackathon.eligible_years) > 0 AND NOT (v_target.academic_year = ANY(v_hackathon.eligible_years)))
       OR (cardinality(v_hackathon.eligible_semesters) > 0 AND NOT (v_target.semester = ANY(v_hackathon.eligible_semesters))) THEN
      RAISE EXCEPTION 'Invited student does not meet the academic eligibility for this hackathon.';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.team_members
    WHERE team_id = p_team_id AND student_id = v_target.id
  ) THEN
    RAISE EXCEPTION 'This student is already in or invited to your team.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.hackathon_id = v_team.hackathon_id
      AND tm.student_id = v_target.id
      AND tm.status = 'accepted'
  ) THEN
    RAISE EXCEPTION 'This student has already joined another team for this hackathon.';
  END IF;

  SELECT count(*) INTO v_accepted_count
  FROM public.team_members
  WHERE team_id = p_team_id AND status = 'accepted';

  IF v_accepted_count >= v_hackathon.max_team_size THEN
    RAISE EXCEPTION 'This team has already reached the maximum team size.';
  END IF;

  INSERT INTO public.team_members (team_id, student_id, role, status, invited_by)
  VALUES (p_team_id, v_target.id, 'member', 'pending', v_caller_id)
  RETURNING id INTO v_member_id;

  RETURN v_member_id;
END;
$$;

REVOKE ALL ON FUNCTION public.invite_team_member_by_register(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.invite_team_member_by_register(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.invite_team_member_by_register(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.respond_to_team_invitation(
  p_team_id uuid,
  p_accept boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_member public.team_members%ROWTYPE;
  v_team public.teams%ROWTYPE;
  v_hackathon public.hackathons%ROWTYPE;
  v_accepted_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_member
  FROM public.team_members
  WHERE team_id = p_team_id AND student_id = v_user_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No pending invitation found for this team.';
  END IF;

  IF NOT p_accept THEN
    DELETE FROM public.team_members WHERE id = v_member.id;
    RETURN;
  END IF;

  SELECT * INTO v_team FROM public.teams WHERE id = p_team_id FOR UPDATE;
  IF NOT FOUND OR v_team.status <> 'forming' THEN
    RAISE EXCEPTION 'This team is locked and no longer accepting members.';
  END IF;

  SELECT * INTO v_hackathon FROM public.hackathons WHERE id = v_team.hackathon_id;
  IF NOT FOUND OR v_hackathon.status NOT IN ('published', 'registration_closed') THEN
    RAISE EXCEPTION 'This hackathon is no longer open for team updates.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.hackathon_id = v_team.hackathon_id
      AND tm.student_id = v_user_id
      AND tm.status = 'accepted'
  ) THEN
    RAISE EXCEPTION 'You are already an accepted member of another team for this hackathon.';
  END IF;

  SELECT count(*) INTO v_accepted_count
  FROM public.team_members
  WHERE team_id = p_team_id AND status = 'accepted';

  IF v_accepted_count >= v_hackathon.max_team_size THEN
    RAISE EXCEPTION 'This team has already reached the maximum team size.';
  END IF;

  UPDATE public.team_members SET status = 'accepted' WHERE id = v_member.id;
END;
$$;

REVOKE ALL ON FUNCTION public.respond_to_team_invitation(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.respond_to_team_invitation(uuid, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.respond_to_team_invitation(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_teams()
RETURNS TABLE (
  id uuid,
  hackathon_id uuid,
  hackathon_title text,
  min_team_size integer,
  max_team_size integer,
  name text,
  department text,
  leader_id uuid,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  my_role text,
  my_status text,
  members jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    t.id,
    t.hackathon_id,
    h.title AS hackathon_title,
    h.min_team_size::integer,
    h.max_team_size::integer,
    t.name,
    t.department,
    t.leader_id,
    t.status,
    t.created_at,
    t.updated_at,
    my_tm.role AS my_role,
    my_tm.status AS my_status,
    (
      SELECT coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', tm.id,
            'studentId', tm.student_id,
            'fullName', p.full_name,
            'registerNumber', p.register_number,
            'academicYear', p.academic_year,
            'semester', p.semester,
            'role', tm.role,
            'status', tm.status
          )
          ORDER BY (tm.role = 'leader') DESC, tm.created_at ASC
        ),
        '[]'::jsonb
      )
      FROM public.team_members tm
      JOIN public.profiles p ON p.id = tm.student_id
      WHERE tm.team_id = t.id
    ) AS members
  FROM public.teams t
  JOIN public.hackathons h ON h.id = t.hackathon_id
  JOIN public.team_members my_tm ON my_tm.team_id = t.id AND my_tm.student_id = auth.uid()
  ORDER BY t.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_my_teams() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_teams() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_teams() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_department_teams_for_admin()
RETURNS TABLE (
  id uuid,
  hackathon_id uuid,
  hackathon_title text,
  min_team_size integer,
  max_team_size integer,
  name text,
  department text,
  leader_id uuid,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  members jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    t.id,
    t.hackathon_id,
    h.title AS hackathon_title,
    h.min_team_size::integer,
    h.max_team_size::integer,
    t.name,
    t.department,
    t.leader_id,
    t.status,
    t.created_at,
    t.updated_at,
    (
      SELECT coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', tm.id,
            'studentId', tm.student_id,
            'fullName', p.full_name,
            'registerNumber', p.register_number,
            'academicYear', p.academic_year,
            'semester', p.semester,
            'role', tm.role,
            'status', tm.status
          )
          ORDER BY (tm.role = 'leader') DESC, tm.created_at ASC
        ),
        '[]'::jsonb
      )
      FROM public.team_members tm
      JOIN public.profiles p ON p.id = tm.student_id
      WHERE tm.team_id = t.id
    ) AS members
  FROM public.teams t
  JOIN public.hackathons h ON h.id = t.hackathon_id
  JOIN public.admin_profiles ap ON ap.id = auth.uid() AND ap.is_active = true AND ap.department = t.department
  ORDER BY t.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_department_teams_for_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_department_teams_for_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_department_teams_for_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.set_registration_project_guide(
  p_registration_id uuid,
  p_project_guide_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_reg public.registrations%ROWTYPE;
  v_team_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_reg
  FROM public.registrations
  WHERE id = p_registration_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registration record not found.';
  END IF;

  IF v_reg.student_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'You do not have permission to update this registration.';
  END IF;

  IF v_reg.registration_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cancelled registrations cannot be updated.';
  END IF;

  IF p_project_guide_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.project_guides pg
      WHERE pg.id = p_project_guide_id
        AND pg.department = v_reg.department_snapshot
    ) THEN
      RAISE EXCEPTION 'Selected project guide is unavailable for your department.';
    END IF;
  END IF;

  SELECT t.id INTO v_team_id
  FROM public.teams t
  JOIN public.team_members tm ON tm.team_id = t.id
  WHERE t.hackathon_id = v_reg.hackathon_id
    AND tm.student_id = v_reg.student_id
    AND tm.status = 'accepted'
  LIMIT 1;

  PERFORM pg_catalog.set_config('hackhub.allow_team_guide_sync', 'on', true);

  UPDATE public.registrations
  SET project_guide_id = p_project_guide_id
  WHERE id = v_reg.id;

  IF v_team_id IS NOT NULL THEN
    UPDATE public.registrations r
    SET project_guide_id = p_project_guide_id
    WHERE r.hackathon_id = v_reg.hackathon_id
      AND r.registration_status <> 'cancelled'
      AND r.id <> v_reg.id
      AND EXISTS (
        SELECT 1
        FROM public.team_members tm
        WHERE tm.team_id = v_team_id
          AND tm.student_id = r.student_id
          AND tm.status = 'accepted'
      );
  ELSIF v_reg.team_name IS NOT NULL AND pg_catalog.btrim(v_reg.team_name) <> '' THEN
    UPDATE public.registrations r
    SET project_guide_id = p_project_guide_id
    WHERE r.hackathon_id = v_reg.hackathon_id
      AND r.registration_status <> 'cancelled'
      AND r.id <> v_reg.id
      AND lower(pg_catalog.btrim(coalesce(r.team_name, ''))) = lower(pg_catalog.btrim(v_reg.team_name));
  END IF;

  PERFORM pg_catalog.set_config('hackhub.allow_team_guide_sync', 'off', true);

  RETURN p_project_guide_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_registration_project_guide(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_registration_project_guide(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_registration_project_guide(uuid, uuid) TO authenticated;

-- 3J. Daily Progress & PPT Confirmation RPCs
CREATE OR REPLACE FUNCTION public.upsert_daily_checkin(
  p_hackathon_id uuid,
  p_checkin_date date,
  p_ppt_status text,
  p_project_stage text DEFAULT NULL,
  p_written_statement text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_hackathon public.hackathons%ROWTYPE;
  v_reg public.registrations%ROWTYPE;
  v_team_id uuid;
  v_ppt text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_ppt_status, '')));
  v_stage text := nullif(pg_catalog.lower(pg_catalog.btrim(coalesce(p_project_stage, ''))), '');
  v_statement text := nullif(pg_catalog.btrim(coalesce(p_written_statement, '')), '');
  v_start_date date;
  v_end_date date;
  v_max_today date;
  v_week_start date;
  v_start_week date;
  v_end_week date;
  v_current_week date;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_checkin_date IS NULL THEN
    RAISE EXCEPTION 'Check-in week date is required.';
  END IF;

  IF v_ppt NOT IN ('submitted', 'in_progress', 'not_submitted') THEN
    RAISE EXCEPTION 'Select whether PPT has been submitted or not.';
  END IF;

  IF v_stage IS NOT NULL AND v_stage NOT IN (
    'ideation',
    'research_planning',
    'ppt_design',
    'development',
    'testing',
    'ready_for_demo',
    'completed',
    'blocked'
  ) THEN
    RAISE EXCEPTION 'Invalid project status stage selected.';
  END IF;

  IF v_stage IS NULL AND v_statement IS NULL THEN
    RAISE EXCEPTION 'Provide either a project status option or a written progress statement.';
  END IF;

  IF v_statement IS NOT NULL AND pg_catalog.char_length(v_statement) > 2000 THEN
    RAISE EXCEPTION 'Written statement must be 2,000 characters or fewer.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student profile is required before submitting check-ins.';
  END IF;

  SELECT * INTO v_hackathon FROM public.hackathons WHERE id = p_hackathon_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Hackathon not found.';
  END IF;

  IF v_hackathon.department <> v_profile.department THEN
    RAISE EXCEPTION 'You can only update progress for hackathons in your department.';
  END IF;

  IF v_hackathon.status NOT IN ('published', 'registration_closed', 'completed') THEN
    RAISE EXCEPTION 'Weekly check-ins are only available for active or completed hackathons.';
  END IF;

  SELECT t.id INTO v_team_id
  FROM public.teams t
  JOIN public.team_members tm ON tm.team_id = t.id
  WHERE t.hackathon_id = p_hackathon_id
    AND tm.student_id = v_uid
    AND tm.status = 'accepted'
  LIMIT 1;

  SELECT * INTO v_reg
  FROM public.registrations r
  WHERE r.hackathon_id = p_hackathon_id
    AND r.student_id = v_uid
    AND r.registration_status IN ('registered', 'completed')
  LIMIT 1;

  IF NOT FOUND AND v_team_id IS NOT NULL THEN
    SELECT r.* INTO v_reg
    FROM public.registrations r
    JOIN public.team_members tm ON tm.student_id = r.student_id
    WHERE tm.team_id = v_team_id
      AND tm.status = 'accepted'
      AND r.hackathon_id = p_hackathon_id
      AND r.registration_status IN ('registered', 'completed')
    ORDER BY r.registered_at ASC
    LIMIT 1;
  END IF;

  IF v_reg.id IS NULL THEN
    RAISE EXCEPTION 'An active registration is required before submitting weekly progress check-ins.';
  END IF;

  v_start_date := LEAST(
    (v_reg.registered_at AT TIME ZONE 'UTC')::date,
    (v_reg.registered_at AT TIME ZONE 'Asia/Kolkata')::date,
    (v_hackathon.event_start_date AT TIME ZONE 'UTC')::date
  );
  v_end_date := (v_hackathon.event_end_date AT TIME ZONE 'UTC')::date + 7;
  v_max_today := GREATEST(
    (timezone('Asia/Kolkata', now()))::date,
    (timezone('UTC', now()))::date
  );

  v_week_start := date_trunc('week', p_checkin_date::timestamp)::date;
  v_start_week := date_trunc('week', v_start_date::timestamp)::date;
  v_end_week := date_trunc('week', v_end_date::timestamp)::date;
  v_current_week := date_trunc('week', v_max_today::timestamp)::date;

  IF v_week_start > v_current_week THEN
    RAISE EXCEPTION 'Weekly check-ins cannot be logged for future weeks.';
  END IF;

  IF v_week_start < v_start_week THEN
    RAISE EXCEPTION 'Weekly check-ins open starting the week of %.', v_start_week;
  END IF;

  IF v_week_start > v_end_week THEN
    RAISE EXCEPTION 'Weekly check-ins closed after the event end window (%).', v_end_date;
  END IF;

  IF v_team_id IS NOT NULL THEN
    INSERT INTO public.daily_checkins (
      hackathon_id,
      team_id,
      solo_student_id,
      submitted_by,
      updated_by,
      department,
      checkin_date,
      ppt_status,
      project_stage,
      written_statement
    )
    VALUES (
      p_hackathon_id,
      v_team_id,
      NULL,
      v_uid,
      v_uid,
      v_hackathon.department,
      v_week_start,
      v_ppt,
      v_stage,
      v_statement
    )
    ON CONFLICT (hackathon_id, team_id, checkin_date)
    WHERE team_id IS NOT NULL
    DO UPDATE SET
      ppt_status = EXCLUDED.ppt_status,
      project_stage = EXCLUDED.project_stage,
      written_statement = EXCLUDED.written_statement,
      updated_by = v_uid,
      updated_at = timezone('utc', now())
    RETURNING id INTO v_id;
  ELSE
    INSERT INTO public.daily_checkins (
      hackathon_id,
      team_id,
      solo_student_id,
      submitted_by,
      updated_by,
      department,
      checkin_date,
      ppt_status,
      project_stage,
      written_statement
    )
    VALUES (
      p_hackathon_id,
      NULL,
      v_uid,
      v_uid,
      v_uid,
      v_hackathon.department,
      v_week_start,
      v_ppt,
      v_stage,
      v_statement
    )
    ON CONFLICT (hackathon_id, solo_student_id, checkin_date)
    WHERE team_id IS NULL
    DO UPDATE SET
      ppt_status = EXCLUDED.ppt_status,
      project_stage = EXCLUDED.project_stage,
      written_statement = EXCLUDED.written_statement,
      updated_by = v_uid,
      updated_at = timezone('utc', now())
    RETURNING id INTO v_id;
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_daily_checkin(uuid, date, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_daily_checkin(uuid, date, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_daily_checkin(uuid, date, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_daily_checkin(p_checkin_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.daily_checkins%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_row FROM public.daily_checkins WHERE id = p_checkin_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_row.solo_student_id = v_uid
     OR (v_row.team_id IS NOT NULL AND public.is_accepted_team_member(v_row.team_id)) THEN
    DELETE FROM public.daily_checkins WHERE id = p_checkin_id;
    RETURN;
  END IF;

  RAISE EXCEPTION 'You do not have permission to delete this check-in.';
END;
$$;

REVOKE ALL ON FUNCTION public.delete_daily_checkin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_daily_checkin(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_daily_checkin(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_daily_checkins()
RETURNS TABLE (
  id uuid,
  hackathon_id uuid,
  hackathon_title text,
  team_id uuid,
  team_name text,
  solo_student_id uuid,
  submitted_by uuid,
  submitted_by_name text,
  updated_by uuid,
  updated_by_name text,
  department text,
  checkin_date date,
  ppt_status text,
  project_stage text,
  written_statement text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    dc.id,
    dc.hackathon_id,
    h.title AS hackathon_title,
    dc.team_id,
    t.name AS team_name,
    dc.solo_student_id,
    dc.submitted_by,
    sp.full_name AS submitted_by_name,
    dc.updated_by,
    up.full_name AS updated_by_name,
    dc.department,
    dc.checkin_date,
    dc.ppt_status,
    dc.project_stage,
    dc.written_statement,
    dc.created_at,
    dc.updated_at
  FROM public.daily_checkins dc
  JOIN public.hackathons h ON h.id = dc.hackathon_id
  LEFT JOIN public.teams t ON t.id = dc.team_id
  JOIN public.profiles sp ON sp.id = dc.submitted_by
  LEFT JOIN public.profiles up ON up.id = dc.updated_by
  WHERE auth.uid() IS NOT NULL
    AND (
      dc.solo_student_id = auth.uid()
      OR (
        dc.team_id IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.team_members tm
          WHERE tm.team_id = dc.team_id
            AND tm.student_id = auth.uid()
            AND tm.status = 'accepted'
        )
      )
    )
  ORDER BY dc.checkin_date DESC, dc.updated_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_my_daily_checkins() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_daily_checkins() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_daily_checkins() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_department_daily_checkins_for_admin()
RETURNS TABLE (
  id uuid,
  hackathon_id uuid,
  hackathon_title text,
  team_id uuid,
  team_name text,
  solo_student_id uuid,
  student_name text,
  register_number text,
  student_uid text,
  academic_year smallint,
  semester smallint,
  submitted_by uuid,
  submitted_by_name text,
  updated_by uuid,
  updated_by_name text,
  department text,
  checkin_date date,
  ppt_status text,
  project_stage text,
  written_statement text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    dc.id,
    dc.hackathon_id,
    h.title AS hackathon_title,
    dc.team_id,
    t.name AS team_name,
    dc.solo_student_id,
    coalesce(solo_p.full_name, sp.full_name) AS student_name,
    coalesce(solo_p.register_number, sp.register_number) AS register_number,
    coalesce(solo_p.student_uid, sp.student_uid) AS student_uid,
    coalesce(solo_p.academic_year, sp.academic_year) AS academic_year,
    coalesce(solo_p.semester, sp.semester) AS semester,
    dc.submitted_by,
    sp.full_name AS submitted_by_name,
    dc.updated_by,
    up.full_name AS updated_by_name,
    dc.department,
    dc.checkin_date,
    dc.ppt_status,
    dc.project_stage,
    dc.written_statement,
    dc.created_at,
    dc.updated_at
  FROM public.daily_checkins dc
  JOIN public.admin_profiles ap
    ON ap.id = auth.uid()
   AND ap.is_active = true
   AND ap.role IN ('super_admin', 'admin', 'moderator')
   AND ap.department = dc.department
  JOIN public.hackathons h ON h.id = dc.hackathon_id
  LEFT JOIN public.teams t ON t.id = dc.team_id
  LEFT JOIN public.profiles solo_p ON solo_p.id = dc.solo_student_id
  JOIN public.profiles sp ON sp.id = dc.submitted_by
  LEFT JOIN public.profiles up ON up.id = dc.updated_by
  ORDER BY dc.checkin_date DESC, dc.updated_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_department_daily_checkins_for_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_department_daily_checkins_for_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_department_daily_checkins_for_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Triggers
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_profiles_set_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_normalize_insert ON public.profiles;
CREATE TRIGGER trg_profiles_normalize_insert
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_student_profile_fields();

DROP TRIGGER IF EXISTS trg_profiles_lock_identity ON public.profiles;
CREATE TRIGGER trg_profiles_lock_identity
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_student_identity_change();

DROP TRIGGER IF EXISTS on_auth_user_created_student_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_student_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_student_user();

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

DROP TRIGGER IF EXISTS trg_project_guides_set_updated_at ON public.project_guides;
CREATE TRIGGER trg_project_guides_set_updated_at
  BEFORE UPDATE ON public.project_guides
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_hackathons_set_updated_at ON public.hackathons;
CREATE TRIGGER trg_hackathons_set_updated_at
  BEFORE UPDATE ON public.hackathons
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_hackathons_auto_close_expired ON public.hackathons;
CREATE TRIGGER trg_hackathons_auto_close_expired
  BEFORE INSERT OR UPDATE ON public.hackathons
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_close_expired_hackathon_on_write();

DROP TRIGGER IF EXISTS trg_hackathons_lock_identity ON public.hackathons;
CREATE TRIGGER trg_hackathons_lock_identity
  BEFORE UPDATE ON public.hackathons
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_hackathon_identity_change();

DROP TRIGGER IF EXISTS trg_hackathons_audit_status ON public.hackathons;
CREATE TRIGGER trg_hackathons_audit_status
  AFTER INSERT OR UPDATE OF status ON public.hackathons
  FOR EACH ROW
  EXECUTE FUNCTION public.log_hackathon_status_change();

DROP TRIGGER IF EXISTS trg_registrations_enforce_integrity ON public.registrations;
CREATE TRIGGER trg_registrations_enforce_integrity
  BEFORE INSERT OR UPDATE ON public.registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_registration_integrity();

DROP TRIGGER IF EXISTS trg_registrations_set_updated_at ON public.registrations;
CREATE TRIGGER trg_registrations_set_updated_at
  BEFORE UPDATE ON public.registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_notifications_enforce_update ON public.notifications;
CREATE TRIGGER trg_notifications_enforce_update
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_notification_update_integrity();

DROP TRIGGER IF EXISTS trg_teams_set_updated_at ON public.teams;
CREATE TRIGGER trg_teams_set_updated_at
  BEFORE UPDATE ON public.teams
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_teams_lock_identity ON public.teams;
CREATE TRIGGER trg_teams_lock_identity
  BEFORE UPDATE ON public.teams
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_team_identity_change();

DROP TRIGGER IF EXISTS trg_teams_guard_finalized_submission_delete ON public.teams;
CREATE TRIGGER trg_teams_guard_finalized_submission_delete
  BEFORE DELETE ON public.teams
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_team_delete_for_submission();

DROP TRIGGER IF EXISTS trg_team_members_lock_team_on_delete ON public.team_members;
CREATE TRIGGER trg_team_members_lock_team_on_delete
  BEFORE DELETE ON public.team_members
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_team_member_delete_for_submission();

DROP TRIGGER IF EXISTS trg_submissions_enforce_integrity ON public.submissions;
CREATE TRIGGER trg_submissions_enforce_integrity
  BEFORE INSERT OR UPDATE ON public.submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_submission_integrity();

DROP TRIGGER IF EXISTS trg_submissions_set_updated_at ON public.submissions;
CREATE TRIGGER trg_submissions_set_updated_at
  BEFORE UPDATE ON public.submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_daily_checkins_set_updated_at ON public.daily_checkins;
CREATE TRIGGER trg_daily_checkins_set_updated_at
  BEFORE UPDATE ON public.daily_checkins
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS) & Least-Privilege Table Grants (All 11 Tables)
-- ----------------------------------------------------------------------------

-- 5A. public.profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profiles FROM anon;
REVOKE ALL ON TABLE public.profiles FROM authenticated;
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;

DROP POLICY IF EXISTS "Students can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Students can view own profile" ON public.profiles;
CREATE POLICY "Students can view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Students can update own profile" ON public.profiles;
CREATE POLICY "Students can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can view own department students" ON public.profiles;
CREATE POLICY "Admins can view own department students"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.department = profiles.department
    )
  );

-- 5B. public.admin_profiles
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_profiles FROM anon;
REVOKE ALL ON TABLE public.admin_profiles FROM authenticated;
GRANT SELECT ON TABLE public.admin_profiles TO authenticated;

DROP POLICY IF EXISTS "Admins can view own admin profile" ON public.admin_profiles;
CREATE POLICY "Admins can view own admin profile"
  ON public.admin_profiles FOR SELECT TO authenticated
  USING (auth.uid() = id AND is_active = true);

-- 5B2. public.project_guides
ALTER TABLE public.project_guides ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.project_guides FROM anon;
REVOKE ALL ON TABLE public.project_guides FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.project_guides TO authenticated;

DROP POLICY IF EXISTS "Admins can view own department project guides" ON public.project_guides;
CREATE POLICY "Admins can view own department project guides"
  ON public.project_guides FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.department = project_guides.department
    )
  );

DROP POLICY IF EXISTS "Admins can create own department project guides" ON public.project_guides;
CREATE POLICY "Admins can create own department project guides"
  ON public.project_guides FOR INSERT TO authenticated
  WITH CHECK (
    (created_by IS NULL OR created_by = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = project_guides.department
    )
  );

DROP POLICY IF EXISTS "Admins can update own department project guides" ON public.project_guides;
CREATE POLICY "Admins can update own department project guides"
  ON public.project_guides FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = project_guides.department
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = project_guides.department
    )
  );

DROP POLICY IF EXISTS "Admins can delete own department project guides" ON public.project_guides;
CREATE POLICY "Admins can delete own department project guides"
  ON public.project_guides FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = project_guides.department
    )
  );

DROP POLICY IF EXISTS "Students can view own department project guides" ON public.project_guides;
CREATE POLICY "Students can view own department project guides"
  ON public.project_guides FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.department = project_guides.department
    )
  );

-- 5C. public.hackathons
ALTER TABLE public.hackathons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.hackathons FROM anon;
REVOKE ALL ON TABLE public.hackathons FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.hackathons TO authenticated;

DROP POLICY IF EXISTS "Admins can view own department hackathons" ON public.hackathons;
CREATE POLICY "Admins can view own department hackathons"
  ON public.hackathons FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = hackathons.department
    )
  );

DROP POLICY IF EXISTS "Admins can create own department hackathons" ON public.hackathons;
CREATE POLICY "Admins can create own department hackathons"
  ON public.hackathons FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = hackathons.department
    )
  );

DROP POLICY IF EXISTS "Admins can update own department hackathons" ON public.hackathons;
CREATE POLICY "Admins can update own department hackathons"
  ON public.hackathons FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = hackathons.department
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = hackathons.department
    )
  );

DROP POLICY IF EXISTS "Admins can delete own department draft hackathons" ON public.hackathons;
CREATE POLICY "Admins can delete own department draft hackathons"
  ON public.hackathons FOR DELETE TO authenticated
  USING (
    status = 'draft'
    AND EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = hackathons.department
    )
  );

DROP POLICY IF EXISTS "Students can view eligible published hackathons" ON public.hackathons;
CREATE POLICY "Students can view eligible published hackathons"
  ON public.hackathons FOR SELECT TO authenticated
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.department = hackathons.department
        AND (
          hackathons.open_to_all_department_students = true
          OR (
            (cardinality(hackathons.eligible_years) = 0 OR p.academic_year = ANY(hackathons.eligible_years))
            AND (cardinality(hackathons.eligible_semesters) = 0 OR p.semester = ANY(hackathons.eligible_semesters))
          )
        )
    )
  );

DROP POLICY IF EXISTS "Students can view hackathons they registered for" ON public.hackathons;
CREATE POLICY "Students can view hackathons they registered for"
  ON public.hackathons FOR SELECT TO authenticated
  USING (public.is_student_registered_for_hackathon(id));

-- 5D. public.hackathon_status_history
ALTER TABLE public.hackathon_status_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.hackathon_status_history FROM anon;
REVOKE ALL ON TABLE public.hackathon_status_history FROM authenticated;
GRANT SELECT ON TABLE public.hackathon_status_history TO authenticated;

DROP POLICY IF EXISTS "Admins can view own department status history" ON public.hackathon_status_history;
CREATE POLICY "Admins can view own department status history"
  ON public.hackathon_status_history FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.hackathons h
      JOIN public.admin_profiles ap ON ap.department = h.department
      WHERE h.id = hackathon_status_history.hackathon_id
        AND ap.id = auth.uid()
        AND ap.is_active = true
    )
  );

-- 5E. public.registrations
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.registrations FROM anon;
REVOKE ALL ON TABLE public.registrations FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.registrations TO authenticated;

DROP POLICY IF EXISTS "Students can view own registrations" ON public.registrations;
CREATE POLICY "Students can view own registrations"
  ON public.registrations FOR SELECT TO authenticated
  USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Admins can view own department registrations" ON public.registrations;
CREATE POLICY "Admins can view own department registrations"
  ON public.registrations FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.hackathons h
      JOIN public.admin_profiles ap ON ap.department = h.department
      WHERE h.id = registrations.hackathon_id
        AND ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
    )
  );

DROP POLICY IF EXISTS "Students can create own eligible registration" ON public.registrations;
CREATE POLICY "Students can create own eligible registration"
  ON public.registrations FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND registration_status = 'registered'
    AND EXISTS (
      SELECT 1
      FROM public.hackathons h
      JOIN public.profiles p ON p.id = auth.uid()
      WHERE h.id = registrations.hackathon_id
        AND h.status = 'published'
        AND p.department = h.department
        AND (
          h.open_to_all_department_students = true
          OR (
            (cardinality(h.eligible_years) = 0 OR p.academic_year = ANY(h.eligible_years))
            AND (cardinality(h.eligible_semesters) = 0 OR p.semester = ANY(h.eligible_semesters))
          )
        )
        AND timezone('utc', now()) >= (date_trunc('day', h.registration_start AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')
        AND timezone('utc', now()) < (
          CASE
            WHEN h.registration_deadline = (date_trunc('day', h.registration_deadline AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')
              THEN h.registration_deadline + interval '1 day'
            ELSE h.registration_deadline
          END
        )
    )
  );

DROP POLICY IF EXISTS "Students can cancel own active registration" ON public.registrations;
DROP POLICY IF EXISTS "Students can update own non-cancelled registration" ON public.registrations;
CREATE POLICY "Students can update own non-cancelled registration"
  ON public.registrations FOR UPDATE TO authenticated
  USING (
    student_id = auth.uid()
    AND registration_status IN ('registered', 'pending', 'waitlisted', 'cancelled')
  )
  WITH CHECK (
    student_id = auth.uid()
    AND (
      registration_status = 'cancelled'
      OR (
        registration_status IN ('registered', 'pending', 'waitlisted', 'completed')
        AND (
          project_guide_id IS NULL
          OR EXISTS (
            SELECT 1 FROM public.project_guides pg
            WHERE pg.id = project_guide_id
              AND pg.department = department_snapshot
          )
        )
      )
    )
  );

DROP POLICY IF EXISTS "Admins can update own department registrations" ON public.registrations;
CREATE POLICY "Admins can update own department registrations"
  ON public.registrations FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.hackathons h
      JOIN public.admin_profiles ap ON ap.department = h.department
      WHERE h.id = registrations.hackathon_id
        AND ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.hackathons h
      JOIN public.admin_profiles ap ON ap.department = h.department
      WHERE h.id = registrations.hackathon_id
        AND ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
    )
  );

-- 5F. public.saved_hackathons
ALTER TABLE public.saved_hackathons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.saved_hackathons FROM anon;
REVOKE ALL ON TABLE public.saved_hackathons FROM authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.saved_hackathons TO authenticated;

DROP POLICY IF EXISTS "Students can view own saved hackathons" ON public.saved_hackathons;
CREATE POLICY "Students can view own saved hackathons"
  ON public.saved_hackathons FOR SELECT TO authenticated
  USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Students can save eligible published hackathons" ON public.saved_hackathons;
CREATE POLICY "Students can save eligible published hackathons"
  ON public.saved_hackathons FOR INSERT TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.hackathons h
      JOIN public.profiles p ON p.id = auth.uid()
      WHERE h.id = saved_hackathons.hackathon_id
        AND h.status = 'published'
        AND p.department = h.department
        AND (
          h.open_to_all_department_students = true
          OR (
            (cardinality(h.eligible_years) = 0 OR p.academic_year = ANY(h.eligible_years))
            AND (cardinality(h.eligible_semesters) = 0 OR p.semester = ANY(h.eligible_semesters))
          )
        )
    )
  );

DROP POLICY IF EXISTS "Students can remove own saved hackathons" ON public.saved_hackathons;
CREATE POLICY "Students can remove own saved hackathons"
  ON public.saved_hackathons FOR DELETE TO authenticated
  USING (student_id = auth.uid());

-- 5G. public.notifications
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.notifications FROM anon;
REVOKE ALL ON TABLE public.notifications FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.notifications TO authenticated;

DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT TO authenticated
  USING (recipient_id = auth.uid());

DROP POLICY IF EXISTS "Users can mark own notifications read" ON public.notifications;
CREATE POLICY "Users can mark own notifications read"
  ON public.notifications FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

DROP POLICY IF EXISTS "Admins can send notifications to own department students" ON public.notifications;
CREATE POLICY "Admins can send notifications to own department students"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      JOIN public.profiles p ON p.department = ap.department
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND p.id = notifications.recipient_id
    )
  );

-- 5H. public.teams & public.team_members
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.teams FROM anon;
REVOKE ALL ON TABLE public.teams FROM authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.teams TO authenticated;

DROP POLICY IF EXISTS "Students can view own teams" ON public.teams;
CREATE POLICY "Students can view own teams"
  ON public.teams FOR SELECT TO authenticated
  USING (leader_id = auth.uid() OR public.is_team_member(id));

DROP POLICY IF EXISTS "Admins can view department teams" ON public.teams;
CREATE POLICY "Admins can view department teams"
  ON public.teams FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = teams.department
    )
  );

DROP POLICY IF EXISTS "Team leaders can update own team" ON public.teams;
CREATE POLICY "Team leaders can update own team"
  ON public.teams FOR UPDATE TO authenticated
  USING (leader_id = auth.uid())
  WITH CHECK (leader_id = auth.uid());

DROP POLICY IF EXISTS "Team leaders can delete own team" ON public.teams;
CREATE POLICY "Team leaders can delete own team"
  ON public.teams FOR DELETE TO authenticated
  USING (leader_id = auth.uid());

DROP POLICY IF EXISTS "Admins can delete own department teams" ON public.teams;
CREATE POLICY "Admins can delete own department teams"
  ON public.teams FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = teams.department
    )
  );

ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.team_members FROM anon;
REVOKE ALL ON TABLE public.team_members FROM authenticated;
GRANT SELECT, DELETE ON TABLE public.team_members TO authenticated;

DROP POLICY IF EXISTS "Students can view members of own teams" ON public.team_members;
CREATE POLICY "Students can view members of own teams"
  ON public.team_members FOR SELECT TO authenticated
  USING (public.is_team_member(team_id));

DROP POLICY IF EXISTS "Admins can view department team members" ON public.team_members;
CREATE POLICY "Admins can view department team members"
  ON public.team_members FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.teams t
      JOIN public.admin_profiles ap ON ap.department = t.department
      WHERE t.id = team_members.team_id
        AND ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
    )
  );

DROP POLICY IF EXISTS "Leaders can remove members or members can leave" ON public.team_members;
CREATE POLICY "Leaders can remove members or members can leave"
  ON public.team_members FOR DELETE TO authenticated
  USING (
    role = 'member'
    AND (
      student_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.teams t
        WHERE t.id = team_members.team_id AND t.leader_id = auth.uid()
      )
    )
  );

-- 5I. public.submissions
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.submissions FROM anon;
REVOKE ALL ON TABLE public.submissions FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.submissions TO authenticated;

DROP POLICY IF EXISTS "Students can view own or team submissions" ON public.submissions;
CREATE POLICY "Students can view own or team submissions"
  ON public.submissions FOR SELECT TO authenticated
  USING (
    submitted_by = auth.uid()
    OR (team_id IS NOT NULL AND public.is_accepted_team_member(team_id))
  );

DROP POLICY IF EXISTS "Students can create eligible draft submissions" ON public.submissions;
CREATE POLICY "Students can create eligible draft submissions"
  ON public.submissions FOR INSERT TO authenticated
  WITH CHECK (submitted_by = auth.uid() AND status = 'draft');

DROP POLICY IF EXISTS "Students can update own draft submissions" ON public.submissions;
CREATE POLICY "Students can update own draft submissions"
  ON public.submissions FOR UPDATE TO authenticated
  USING (submitted_by = auth.uid() AND status = 'draft')
  WITH CHECK (submitted_by = auth.uid() AND status IN ('draft', 'submitted'));

DROP POLICY IF EXISTS "Admins can view own department submissions" ON public.submissions;
CREATE POLICY "Admins can view own department submissions"
  ON public.submissions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = submissions.department
    )
  );

-- 5J. public.daily_checkins
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.daily_checkins FROM anon;
REVOKE ALL ON TABLE public.daily_checkins FROM authenticated;
GRANT SELECT ON TABLE public.daily_checkins TO authenticated;

DROP POLICY IF EXISTS "View own, team, or department daily check-ins" ON public.daily_checkins;
CREATE POLICY "View own, team, or department daily check-ins"
  ON public.daily_checkins FOR SELECT TO authenticated
  USING (
    solo_student_id = (SELECT auth.uid())
    OR (team_id IS NOT NULL AND public.is_accepted_team_member(team_id))
    OR EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = (SELECT auth.uid())
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = daily_checkins.department
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Idempotent Cleanup & Auto-Close for Existing Hackathons
-- ----------------------------------------------------------------------------
UPDATE public.hackathons
SET
  event_url = coalesce(
    nullif(pg_catalog.btrim(event_url), ''),
    nullif(pg_catalog.btrim(registration_url), ''),
    nullif(pg_catalog.btrim(external_registration_url), '')
  ),
  short_description = NULL,
  registration_url = NULL,
  external_registration_url = NULL
WHERE short_description IS NOT NULL
   OR registration_url IS NOT NULL
   OR external_registration_url IS NOT NULL;

SELECT public.sync_expired_hackathon_statuses();

COMMIT;
