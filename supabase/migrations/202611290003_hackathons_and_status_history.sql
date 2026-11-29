-- HackHub Campus — Migration 0003: Hackathons & Status Audit History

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
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'published', 'registration_closed', 'completed', 'cancelled')
  ),
  created_by uuid NOT NULL REFERENCES public.admin_profiles(id) ON DELETE RESTRICT,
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

DROP TRIGGER IF EXISTS trg_hackathons_set_updated_at ON public.hackathons;
CREATE TRIGGER trg_hackathons_set_updated_at
  BEFORE UPDATE ON public.hackathons
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Immutable audit trail of hackathon status transitions.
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
