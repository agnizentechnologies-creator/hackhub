-- ============================================================================
-- HackHub Campus — Phase 5D.1: Project Submission Database Infrastructure
-- ============================================================================
-- Target: Live Supabase database where Migrations 0001..0009, Phase 4A,
--         Phase 4B, and Phase 5B.1 are already applied.
-- Scope:  Adds `submission_deadline` to `public.hackathons`, creates
--         `public.submissions`, constraints, indexes, helper functions,
--         integrity triggers, RLS policies, and least-privilege grants.
-- Safe & Idempotent: Preserves all existing tables, rows, and policies.
--                    Does not create Storage buckets or modify Phase 4A/4B/5B.1 SQL.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Schema Changes (public.hackathons.submission_deadline)
--    - Existing `registration_deadline` and `event_end_date` cannot safely
--      substitute for a project submission cutoff.
--    - Explicit `submission_deadline` is enforced as an exact timestamptz.
--    - Nullable for backward compatibility with existing hackathon records.
-- ----------------------------------------------------------------------------
ALTER TABLE public.hackathons
  ADD COLUMN IF NOT EXISTS submission_deadline timestamptz;

ALTER TABLE public.hackathons
  DROP CONSTRAINT IF EXISTS hackathons_submission_deadline_valid;

ALTER TABLE public.hackathons
  ADD CONSTRAINT hackathons_submission_deadline_valid
  CHECK (
    submission_deadline IS NULL
    OR submission_deadline >= registration_start
  );

-- ----------------------------------------------------------------------------
-- 2. Submission Table (public.submissions)
--    Ownership model:
--    - Individual submission: `team_id IS NULL`, owned by `submitted_by`.
--    - Team submission: `team_id IS NOT NULL`, `submitted_by` is the team
--      leader (`teams.leader_id`) and all accepted `team_members` can view.
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 3. Constraints and Indexes
--    - Prevent duplicate individual submissions per (hackathon_id, submitted_by).
--    - Prevent duplicate team submissions per (hackathon_id, team_id).
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 4. Functions
-- ----------------------------------------------------------------------------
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
GRANT EXECUTE ON FUNCTION public.is_accepted_team_member(uuid) TO authenticated;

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

  -- Caller ownership enforcement (never rely on CURRENT_USER inside SECURITY DEFINER)
  IF NOT v_is_service_role THEN
    IF v_uid IS NULL OR NEW.submitted_by IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'You are not authorized to create or modify this submission.';
    END IF;
  END IF;

  -- Lock submitter profile row to serialize concurrent submission checks for this student
  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = NEW.submitted_by
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student profile is required for project submissions.';
  END IF;

  SELECT * INTO v_hackathon
  FROM public.hackathons
  WHERE id = NEW.hackathon_id;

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

  -- Revalidate individual vs team ownership & mutual exclusion on both INSERT and UPDATE.
  -- Deadlock-free locking order:
  --   1. Team path locks `public.teams` FOR UPDATE (serializes with Phase 4B invite/accept RPCs).
  --   2. Both paths acquire transaction-scoped advisory locks per (hackathon_id, student_id)
  --      in ascending student_id order so concurrent individual & team submissions serialize.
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

    -- Lock team row first to serialize with team invitation acceptances & concurrent team writes
    SELECT * INTO v_team
    FROM public.teams
    WHERE id = NEW.team_id
    FOR UPDATE;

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

    -- Acquire per-(hackathon_id, student_id) advisory locks in ascending student_id order
    -- to serialize against any concurrent individual submission by an accepted member.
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
    WHERE tm.team_id = NEW.team_id
      AND tm.status = 'accepted';

    IF v_accepted_members < v_hackathon.min_team_size
       OR v_accepted_members > v_hackathon.max_team_size THEN
      RAISE EXCEPTION 'Accepted team size does not meet the hackathon team size requirements.';
    END IF;

    -- Reject if ANY accepted member of this team already has an individual submission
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

  -- Deadline check:
  -- Explicit `submission_deadline` is enforced as an exact timestamp.
  -- Fallback `event_end_date` normalizes midnight UTC date-only values through end of day.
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

  -- Server-controlled field normalization, status, and timestamps
  NEW.project_title := btrim(NEW.project_title);
  NEW.abstract := nullif(btrim(coalesce(NEW.abstract, '')), '');
  NEW.problem_statement := nullif(btrim(coalesce(NEW.problem_statement, '')), '');
  NEW.solution_description := nullif(btrim(coalesce(NEW.solution_description, '')), '');
  NEW.github_url := nullif(btrim(coalesce(NEW.github_url, '')), '');
  NEW.demo_url := nullif(btrim(coalesce(NEW.demo_url, '')), '');
  NEW.video_url := nullif(btrim(coalesce(NEW.video_url, '')), '');
  NEW.presentation_url := nullif(btrim(coalesce(NEW.presentation_url, '')), '');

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
    -- Alphabetically precedes trg_submissions_set_updated_at
    NEW.updated_at := v_now;
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger-only function: revoke PUBLIC and do not grant EXECUTE to authenticated/anon.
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
  -- Serialize member removal/leave with team submission validation & finalization.
  -- If the parent team row is already gone (ON DELETE CASCADE from teams), allow cleanup.
  PERFORM 1
  FROM public.teams t
  WHERE t.id = OLD.team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN OLD;
  END IF;

  IF OLD.status = 'accepted' AND EXISTS (
    SELECT 1
    FROM public.submissions s
    WHERE s.team_id = OLD.team_id
      AND s.status = 'submitted'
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
  -- `DELETE FROM public.teams` already holds an exclusive row lock on `OLD.id`,
  -- serializing with `enforce_submission_integrity()` and `guard_team_member_delete_for_submission()`.
  IF EXISTS (
    SELECT 1
    FROM public.submissions s
    WHERE s.team_id = OLD.id
      AND s.status = 'submitted'
  ) THEN
    RAISE EXCEPTION 'Cannot disband a team after its project submission has been finalized.';
  END IF;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_team_delete_for_submission() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.guard_team_delete_for_submission() FROM anon;
REVOKE ALL ON FUNCTION public.guard_team_delete_for_submission() FROM authenticated;

-- ----------------------------------------------------------------------------
-- 5. Triggers
--    - Alphabetical order: `trg_submissions_enforce_integrity` runs before
--      `trg_submissions_set_updated_at`.
-- ----------------------------------------------------------------------------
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

DROP TRIGGER IF EXISTS trg_team_members_lock_team_on_delete ON public.team_members;
CREATE TRIGGER trg_team_members_lock_team_on_delete
  BEFORE DELETE ON public.team_members
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_team_member_delete_for_submission();

DROP TRIGGER IF EXISTS trg_teams_guard_finalized_submission_delete ON public.teams;
CREATE TRIGGER trg_teams_guard_finalized_submission_delete
  BEFORE DELETE ON public.teams
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_team_delete_for_submission();

-- ----------------------------------------------------------------------------
-- 6. RLS
--    - Department-scoped admin read access preserves HackHub's existing
--      department isolation across all admin roles ('super_admin', 'admin', 'moderator').
-- ----------------------------------------------------------------------------
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can view own or team submissions" ON public.submissions;
CREATE POLICY "Students can view own or team submissions"
  ON public.submissions
  FOR SELECT
  TO authenticated
  USING (
    submitted_by = auth.uid()
    OR (
      team_id IS NOT NULL
      AND public.is_accepted_team_member(team_id)
    )
  );

DROP POLICY IF EXISTS "Students can create eligible draft submissions" ON public.submissions;
CREATE POLICY "Students can create eligible draft submissions"
  ON public.submissions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    submitted_by = auth.uid()
    AND status = 'draft'
  );

DROP POLICY IF EXISTS "Students can update own draft submissions" ON public.submissions;
CREATE POLICY "Students can update own draft submissions"
  ON public.submissions
  FOR UPDATE
  TO authenticated
  USING (
    submitted_by = auth.uid()
    AND status = 'draft'
  )
  WITH CHECK (
    submitted_by = auth.uid()
    AND status IN ('draft', 'submitted')
  );

DROP POLICY IF EXISTS "Admins can view own department submissions" ON public.submissions;
CREATE POLICY "Admins can view own department submissions"
  ON public.submissions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND ap.is_active = true
        AND ap.role IN ('super_admin', 'admin', 'moderator')
        AND ap.department = submissions.department
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Grants
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;
REVOKE ALL ON TABLE public.submissions FROM anon;
REVOKE ALL ON TABLE public.submissions FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.submissions TO authenticated;

COMMIT;

-- ----------------------------------------------------------------------------
-- 8. Verification Queries (Run manually after applying in SQL Editor)
-- ----------------------------------------------------------------------------
-- SELECT tablename, rowsecurity
-- FROM pg_tables
-- WHERE schemaname = 'public' AND tablename = 'submissions';
--
-- SELECT policyname, cmd, roles
-- FROM pg_policies
-- WHERE schemaname = 'public' AND tablename = 'submissions'
-- ORDER BY policyname;
--
-- SELECT indexname, indexdef
-- FROM pg_indexes
-- WHERE schemaname = 'public' AND tablename = 'submissions'
-- ORDER BY indexname;
