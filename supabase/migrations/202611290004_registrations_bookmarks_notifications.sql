-- HackHub Campus — Migration 0004: Registrations, Saved Bookmarks & Notifications

-- Student hackathon registrations with historical academic/department snapshots.
-- Snapshots ensure academic promotions do not alter past participation records.
CREATE TABLE IF NOT EXISTS public.registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hackathon_id uuid NOT NULL REFERENCES public.hackathons(id) ON DELETE CASCADE,
  registration_status text NOT NULL DEFAULT 'registered' CHECK (
    registration_status IN ('registered', 'pending', 'waitlisted', 'cancelled', 'completed')
  ),
  team_name text,
  academic_year_snapshot smallint NOT NULL,
  semester_snapshot smallint NOT NULL,
  department_snapshot text NOT NULL CHECK (public.is_valid_department(department_snapshot)),
  registered_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT registrations_unique_student_hackathon UNIQUE (student_id, hackathon_id),
  CONSTRAINT registrations_snapshot_year_semester_valid
    CHECK (public.is_valid_year_semester(academic_year_snapshot, semester_snapshot))
);

CREATE INDEX IF NOT EXISTS idx_registrations_hackathon_status
  ON public.registrations (hackathon_id, registration_status);

CREATE INDEX IF NOT EXISTS idx_registrations_student_registered_at
  ON public.registrations (student_id, registered_at DESC);

CREATE INDEX IF NOT EXISTS idx_registrations_department_snapshot
  ON public.registrations (department_snapshot);

DROP TRIGGER IF EXISTS trg_registrations_set_updated_at ON public.registrations;
CREATE TRIGGER trg_registrations_set_updated_at
  BEFORE UPDATE ON public.registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Student hackathon bookmarks (one bookmark per student per hackathon).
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

-- User-targeted notifications & announcements.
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
