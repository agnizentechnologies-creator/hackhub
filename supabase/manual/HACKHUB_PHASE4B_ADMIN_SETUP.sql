-- ============================================================================
-- HackHub Campus — Consolidated Phase 4B Admin Authentication Setup
-- ============================================================================
-- Target: Live Supabase database where Phase 4A (`public.admin_profiles` table,
--         helper functions, and RLS default-deny) is already applied.
-- Safe & Idempotent: Preserves all existing tables, rows, and Auth users.
--                    Does not create demo admins or public admin signup.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Extend public.admin_profiles with Role & Active Status
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'admin';

ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.admin_profiles
  DROP CONSTRAINT IF EXISTS admin_profiles_role_valid;

ALTER TABLE public.admin_profiles
  ADD CONSTRAINT admin_profiles_role_valid
  CHECK (role IN ('super_admin', 'admin', 'moderator'));

-- ----------------------------------------------------------------------------
-- 2. Harden Admin Immutability Trigger (department, role, is_active, id, email)
--    Blocks any non-privileged update to role, department, is_active, id, email.
-- ----------------------------------------------------------------------------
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

DROP TRIGGER IF EXISTS trg_admin_profiles_lock_department ON public.admin_profiles;
CREATE TRIGGER trg_admin_profiles_lock_department
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admin_department_change();

-- ----------------------------------------------------------------------------
-- 3. Row Level Security & Least-Privilege Grants on public.admin_profiles
--    - No INSERT, UPDATE, or DELETE privileges for anon or authenticated.
--    - Only active admins can SELECT their own admin_profiles row.
--    - Students and inactive admins receive 0 rows.
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
REVOKE ALL ON TABLE public.admin_profiles FROM anon;
REVOKE ALL ON TABLE public.admin_profiles FROM authenticated;
GRANT SELECT ON TABLE public.admin_profiles TO authenticated;

DROP POLICY IF EXISTS "Admins can view own admin profile" ON public.admin_profiles;
CREATE POLICY "Admins can view own admin profile"
  ON public.admin_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id AND is_active = true);

-- ----------------------------------------------------------------------------
-- 4. Database-Backed Admin Authorization Helper (for Phase 4C+ RLS policies)
-- ----------------------------------------------------------------------------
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
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Optional External Event & Registration Links on public.hackathons
-- ----------------------------------------------------------------------------
ALTER TABLE public.hackathons
  ADD COLUMN IF NOT EXISTS event_url text;

ALTER TABLE public.hackathons
  ADD COLUMN IF NOT EXISTS registration_url text;

ALTER TABLE public.hackathons
  DROP CONSTRAINT IF EXISTS hackathons_event_url_http;

ALTER TABLE public.hackathons
  ADD CONSTRAINT hackathons_event_url_http
  CHECK (event_url IS NULL OR event_url ~* '^https?://');

ALTER TABLE public.hackathons
  DROP CONSTRAINT IF EXISTS hackathons_registration_url_http;

ALTER TABLE public.hackathons
  ADD CONSTRAINT hackathons_registration_url_http
  CHECK (registration_url IS NULL OR registration_url ~* '^https?://');

-- ----------------------------------------------------------------------------
-- 6. Department-Scoped RLS Policies & Grants on public.hackathons
--    - Admins can manage ONLY hackathons in their own department.
--    - Students can SELECT ONLY published hackathons matching their department
--      and academic year/semester eligibility.
--    - Students have zero INSERT, UPDATE, or DELETE permissions on hackathons.
-- ----------------------------------------------------------------------------
ALTER TABLE public.hackathons ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.hackathons FROM anon;
REVOKE ALL ON TABLE public.hackathons FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.hackathons TO authenticated;

DROP POLICY IF EXISTS "Admins can view own department hackathons" ON public.hackathons;
CREATE POLICY "Admins can view own department hackathons"
  ON public.hackathons
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.department = hackathons.department
    )
  );

DROP POLICY IF EXISTS "Admins can create own department hackathons" ON public.hackathons;
CREATE POLICY "Admins can create own department hackathons"
  ON public.hackathons
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.department = hackathons.department
    )
  );

DROP POLICY IF EXISTS "Admins can update own department hackathons" ON public.hackathons;
CREATE POLICY "Admins can update own department hackathons"
  ON public.hackathons
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.department = hackathons.department
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.department = hackathons.department
    )
  );

DROP POLICY IF EXISTS "Admins can delete own department draft hackathons" ON public.hackathons;
CREATE POLICY "Admins can delete own department draft hackathons"
  ON public.hackathons
  FOR DELETE
  TO authenticated
  USING (
    status = 'draft'
    AND EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.department = hackathons.department
    )
  );

DROP POLICY IF EXISTS "Students can view eligible published hackathons" ON public.hackathons;
CREATE POLICY "Students can view eligible published hackathons"
  ON public.hackathons
  FOR SELECT
  TO authenticated
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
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

-- ----------------------------------------------------------------------------
-- 7. Department-Scoped Admin Student Visibility on public.profiles
--    - Active admins can SELECT student profiles ONLY in their own department.
--    - Does not grant admins INSERT/UPDATE/DELETE on student profiles.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins can view own department students" ON public.profiles;
CREATE POLICY "Admins can view own department students"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.department = profiles.department
    )
  );

-- ----------------------------------------------------------------------------
-- 8. Team Management Tables (public.teams & public.team_members)
-- ----------------------------------------------------------------------------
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

DROP TRIGGER IF EXISTS trg_teams_set_updated_at ON public.teams;
CREATE TRIGGER trg_teams_set_updated_at
  BEFORE UPDATE ON public.teams
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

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
  NEW.name := btrim(NEW.name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_teams_lock_identity ON public.teams;
CREATE TRIGGER trg_teams_lock_identity
  BEFORE UPDATE ON public.teams
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_team_identity_change();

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

-- ----------------------------------------------------------------------------
-- 9. Row Level Security & Least-Privilege Grants on Teams
-- ----------------------------------------------------------------------------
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
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.teams FROM anon;
REVOKE ALL ON TABLE public.teams FROM authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.teams TO authenticated;

REVOKE ALL ON TABLE public.team_members FROM anon;
REVOKE ALL ON TABLE public.team_members FROM authenticated;
GRANT SELECT, DELETE ON TABLE public.team_members TO authenticated;

DROP POLICY IF EXISTS "Students can view own teams" ON public.teams;
CREATE POLICY "Students can view own teams"
  ON public.teams
  FOR SELECT
  TO authenticated
  USING (
    leader_id = auth.uid()
    OR public.is_team_member(id)
  );

DROP POLICY IF EXISTS "Admins can view department teams" ON public.teams;
CREATE POLICY "Admins can view department teams"
  ON public.teams
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.department = teams.department
    )
  );

DROP POLICY IF EXISTS "Team leaders can update own team" ON public.teams;
CREATE POLICY "Team leaders can update own team"
  ON public.teams
  FOR UPDATE
  TO authenticated
  USING (leader_id = auth.uid())
  WITH CHECK (leader_id = auth.uid());

DROP POLICY IF EXISTS "Team leaders can delete own team" ON public.teams;
CREATE POLICY "Team leaders can delete own team"
  ON public.teams
  FOR DELETE
  TO authenticated
  USING (leader_id = auth.uid());

DROP POLICY IF EXISTS "Students can view members of own teams" ON public.team_members;
CREATE POLICY "Students can view members of own teams"
  ON public.team_members
  FOR SELECT
  TO authenticated
  USING (public.is_team_member(team_id));

DROP POLICY IF EXISTS "Admins can view department team members" ON public.team_members;
CREATE POLICY "Admins can view department team members"
  ON public.team_members
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.teams t
      JOIN public.admin_profiles ap ON ap.department = t.department
      WHERE t.id = team_members.team_id
        AND ap.id = auth.uid()
        AND ap.is_active = true
    )
  );

DROP POLICY IF EXISTS "Leaders can remove members or members can leave" ON public.team_members;
CREATE POLICY "Leaders can remove members or members can leave"
  ON public.team_members
  FOR DELETE
  TO authenticated
  USING (
    role = 'member'
    AND (
      student_id = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.teams t
        WHERE t.id = team_members.team_id
          AND t.leader_id = auth.uid()
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 10. Team Management RPC Functions (SECURITY DEFINER, safe search_path)
-- ----------------------------------------------------------------------------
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
  v_clean_name text := btrim(coalesce(p_team_name, ''));
  v_profile public.profiles%ROWTYPE;
  v_hackathon public.hackathons%ROWTYPE;
  v_team_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Team name must be at least 2 characters.';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student profile is required to create a team.';
  END IF;

  SELECT * INTO v_hackathon
  FROM public.hackathons
  WHERE id = p_hackathon_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Hackathon not found.';
  END IF;

  IF v_hackathon.status <> 'published' THEN
    RAISE EXCEPTION 'Teams can only be created for published hackathons.';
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
  v_reg text := upper(btrim(coalesce(p_register_number, '')));
  v_team public.teams%ROWTYPE;
  v_hackathon public.hackathons%ROWTYPE;
  v_target public.profiles%ROWTYPE;
  v_accepted_count integer;
  v_member_id uuid;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF v_reg = '' THEN
    RAISE EXCEPTION 'Student register number is required.';
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = p_team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found.';
  END IF;

  IF v_team.leader_id <> v_caller_id THEN
    RAISE EXCEPTION 'Only the team leader can invite members.';
  END IF;

  IF v_team.status <> 'forming' THEN
    RAISE EXCEPTION 'Unlock the team before inviting new members.';
  END IF;

  SELECT * INTO v_hackathon
  FROM public.hackathons
  WHERE id = v_team.hackathon_id;

  IF NOT FOUND OR v_hackathon.status <> 'published' THEN
    RAISE EXCEPTION 'Hackathon is no longer open for team changes.';
  END IF;

  SELECT * INTO v_target
  FROM public.profiles
  WHERE upper(btrim(register_number)) = v_reg;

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
    SELECT 1
    FROM public.team_members
    WHERE team_id = p_team_id
      AND student_id = v_target.id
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
  WHERE team_id = p_team_id
    AND status = 'accepted';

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
  WHERE team_id = p_team_id
    AND student_id = v_user_id
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No pending invitation found for this team.';
  END IF;

  IF NOT p_accept THEN
    DELETE FROM public.team_members WHERE id = v_member.id;
    RETURN;
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = p_team_id
  FOR UPDATE;

  IF NOT FOUND OR v_team.status <> 'forming' THEN
    RAISE EXCEPTION 'This team is locked and no longer accepting members.';
  END IF;

  SELECT * INTO v_hackathon
  FROM public.hackathons
  WHERE id = v_team.hackathon_id;

  IF NOT FOUND OR v_hackathon.status <> 'published' THEN
    RAISE EXCEPTION 'This hackathon is no longer open.';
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
  WHERE team_id = p_team_id
    AND status = 'accepted';

  IF v_accepted_count >= v_hackathon.max_team_size THEN
    RAISE EXCEPTION 'This team has already reached the maximum team size.';
  END IF;

  UPDATE public.team_members
  SET status = 'accepted'
  WHERE id = v_member.id;
END;
$$;

REVOKE ALL ON FUNCTION public.respond_to_team_invitation(uuid, boolean) FROM PUBLIC;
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
GRANT EXECUTE ON FUNCTION public.get_department_teams_for_admin() TO authenticated;

COMMIT;

-- ============================================================================
-- HOW TO PROVISION THE FIRST ADMIN ACCOUNT (Authorized Manual Process Only)
-- ============================================================================
-- 1. In Supabase Dashboard -> Authentication -> Users -> Add user:
--    Create the administrator's Auth user with their institutional email and
--    a strong password (check "Auto Confirm User"). Copy the generated User UID.
--
-- 2. In Supabase Dashboard -> SQL Editor, insert the corresponding row into
--    public.admin_profiles (replace placeholders with real values):
--
--    INSERT INTO public.admin_profiles (id, full_name, email, department, role, is_active)
--    VALUES (
--      '00000000-0000-0000-0000-000000000000', -- Auth User UID from step 1
--      'Dr. Kavita Rao',
--      'admin.bme@university.edu',
--      'Biomedical Engineering',               -- or 'Biotechnology'
--      'admin',                                -- 'super_admin', 'admin', or 'moderator'
--      true
--    );
-- ============================================================================
