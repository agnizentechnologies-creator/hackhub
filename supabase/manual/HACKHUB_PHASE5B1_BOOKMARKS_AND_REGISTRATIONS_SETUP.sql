-- ============================================================================
-- HackHub Campus — Phase 5B.1: Student Bookmarks & Registration Security
-- ============================================================================
-- Target: Live Supabase database where Migrations 0001..0009, Phase 4A, and
--         Phase 4B are already applied.
-- Scope:  Adds least-privilege grants, RLS policies, and integrity triggers
--         for `public.saved_hackathons` and `public.registrations`.
-- Safe & Idempotent: Preserves all existing tables, rows, and policies.
--                    Does not modify Phase 4A or Phase 4B SQL files.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. public.saved_hackathons — Grants & Row Level Security
--    - Students can SELECT, INSERT, and DELETE only their own bookmarks.
--    - INSERT validates the referenced hackathon is published and eligible for
--      the student's department, academic year, and semester.
--    - No UPDATE privilege is needed or granted.
-- ----------------------------------------------------------------------------
ALTER TABLE public.saved_hackathons ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
REVOKE ALL ON TABLE public.saved_hackathons FROM anon;
REVOKE ALL ON TABLE public.saved_hackathons FROM authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.saved_hackathons TO authenticated;

DROP POLICY IF EXISTS "Students can view own saved hackathons" ON public.saved_hackathons;
CREATE POLICY "Students can view own saved hackathons"
  ON public.saved_hackathons
  FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Students can save eligible published hackathons" ON public.saved_hackathons;
CREATE POLICY "Students can save eligible published hackathons"
  ON public.saved_hackathons
  FOR INSERT
  TO authenticated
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
  ON public.saved_hackathons
  FOR DELETE
  TO authenticated
  USING (student_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 2. public.registrations — Snapshot & Immutability Integrity Trigger
--    - On INSERT: derives academic/department snapshots directly from
--      public.profiles for auth.uid() so clients cannot forge snapshots or
--      bypass eligibility/deadline rules.
--    - On UPDATE: locks immutable identity and snapshot columns; restricts
--      non-admin updates strictly to cancelling active registrations.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_registration_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_caller_role text := coalesce(auth.role(), '');
  v_profile public.profiles%ROWTYPE;
  v_hackathon public.hackathons%ROWTYPE;
  v_now timestamptz := timezone('utc', now());
  v_start_utc timestamptz;
  v_deadline_end_utc timestamptz;
  v_is_dept_admin boolean := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_caller_role <> 'service_role'
       AND CURRENT_USER NOT IN ('postgres', 'supabase_admin') THEN
      IF v_uid IS NULL OR NEW.student_id IS DISTINCT FROM v_uid THEN
        RAISE EXCEPTION 'Students may only register themselves.';
      END IF;
    END IF;

    SELECT * INTO v_profile
    FROM public.profiles
    WHERE id = NEW.student_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Student profile is required before registering.';
    END IF;

    SELECT * INTO v_hackathon
    FROM public.hackathons
    WHERE id = NEW.hackathon_id;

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

    -- Authoritative server-side snapshot, initial status, and timestamp assignment
    NEW.academic_year_snapshot := v_profile.academic_year;
    NEW.semester_snapshot := v_profile.semester;
    NEW.department_snapshot := v_profile.department;
    NEW.registration_status := 'registered';
    NEW.team_name := nullif(btrim(coalesce(NEW.team_name, '')), '');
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
    IF NEW.team_name IS DISTINCT FROM OLD.team_name THEN
      RAISE EXCEPTION 'registrations.team_name cannot be modified after registration.';
    END IF;

    IF v_caller_role <> 'service_role'
       AND CURRENT_USER NOT IN ('postgres', 'supabase_admin') THEN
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
        -- Enforce valid admin registration_status transitions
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
          ELSIF OLD.registration_status = 'completed' THEN
            RAISE EXCEPTION 'Completed registrations are terminal and cannot transition to %.',
              NEW.registration_status;
          END IF;
        END IF;
      ELSE
        IF OLD.student_id IS DISTINCT FROM v_uid THEN
          RAISE EXCEPTION 'You do not have permission to update this registration.';
        END IF;
        IF OLD.registration_status NOT IN ('registered', 'pending', 'waitlisted')
           OR NEW.registration_status <> 'cancelled' THEN
          RAISE EXCEPTION 'Students may only cancel an active registration.';
        END IF;
      END IF;
    END IF;

    -- Server-controlled updated_at (coordinates with trg_registrations_set_updated_at,
    -- which fires after trg_registrations_enforce_integrity in alphabetical order).
    NEW.updated_at := v_now;

    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_registration_integrity() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enforce_registration_integrity() TO authenticated;

DROP TRIGGER IF EXISTS trg_registrations_enforce_integrity ON public.registrations;
CREATE TRIGGER trg_registrations_enforce_integrity
  BEFORE INSERT OR UPDATE ON public.registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_registration_integrity();

-- ----------------------------------------------------------------------------
-- 3. public.registrations — Grants & Row Level Security
--    - Students can SELECT their own registrations, INSERT eligible
--      registrations before the deadline, and UPDATE only to cancel active ones.
--    - Active department admins can SELECT and UPDATE registrations for
--      hackathons owned by their department.
--    - No DELETE grant is issued (preserves historical participation records).
-- ----------------------------------------------------------------------------
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.registrations FROM anon;
REVOKE ALL ON TABLE public.registrations FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.registrations TO authenticated;

DROP POLICY IF EXISTS "Students can view own registrations" ON public.registrations;
CREATE POLICY "Students can view own registrations"
  ON public.registrations
  FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Admins can view own department registrations" ON public.registrations;
CREATE POLICY "Admins can view own department registrations"
  ON public.registrations
  FOR SELECT
  TO authenticated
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
  ON public.registrations
  FOR INSERT
  TO authenticated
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
CREATE POLICY "Students can cancel own active registration"
  ON public.registrations
  FOR UPDATE
  TO authenticated
  USING (
    student_id = auth.uid()
    AND registration_status IN ('registered', 'pending', 'waitlisted')
  )
  WITH CHECK (
    student_id = auth.uid()
    AND registration_status = 'cancelled'
  );

DROP POLICY IF EXISTS "Admins can update own department registrations" ON public.registrations;
CREATE POLICY "Admins can update own department registrations"
  ON public.registrations
  FOR UPDATE
  TO authenticated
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

COMMIT;
