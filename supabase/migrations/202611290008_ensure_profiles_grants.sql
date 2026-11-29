-- HackHub Campus — Migration 0008: Ensure Least-Privilege Table Grants for Profiles
-- Guarantees `authenticated` has table-level SELECT/INSERT/UPDATE privileges on `public.profiles`
-- while RLS policies from Migration 0006 strictly restrict access to `auth.uid() = id`.
-- Revokes direct table privileges from `anon`.

GRANT USAGE ON SCHEMA public TO authenticated;
REVOKE ALL ON TABLE public.profiles FROM anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
