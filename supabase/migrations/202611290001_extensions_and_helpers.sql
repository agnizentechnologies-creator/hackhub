-- HackHub Campus — Migration 0001: Extensions & Shared Helper Functions
-- Provides reusable validation, timestamp, and immutability trigger helpers.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Automatically keeps `updated_at` synchronized on row updates.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- Restricts department values to the officially supported campus departments.
CREATE OR REPLACE FUNCTION public.is_valid_department(dept text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT dept IN ('Biomedical Engineering', 'Biotechnology');
$$;

-- Enforces valid academic year (1..4) and semester (1..8) pairings:
-- Year 1 -> Sem 1,2 | Year 2 -> Sem 3,4 | Year 3 -> Sem 5,6 | Year 4 -> Sem 7,8.
CREATE OR REPLACE FUNCTION public.is_valid_year_semester(yr smallint, sem smallint)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT yr BETWEEN 1 AND 4
     AND sem BETWEEN 1 AND 8
     AND sem IN ((yr * 2 - 1)::smallint, (yr * 2)::smallint);
$$;

-- Prevents reassigning an admin's department after provisioning.
CREATE OR REPLACE FUNCTION public.prevent_admin_department_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.department IS DISTINCT FROM OLD.department THEN
    RAISE EXCEPTION 'admin_profiles.department is immutable and cannot be changed.';
  END IF;
  RETURN NEW;
END;
$$;
