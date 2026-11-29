# HackHub Campus — Manual Phase 4A Database Setup

## Which SQL file to execute
Open and run **only** this single file:
- `supabase/manual/HACKHUB_PHASE4A_DATABASE_SETUP.sql`

*(It consolidates all pending Phase 4A changes into one clean script without duplicates.)*

## Where to execute it in Supabase
1. Open your Supabase Dashboard for project **`sbgubofdpmaexhymcdac`**.
2. Go to **SQL Editor** in the left sidebar and click **New query**.
3. Paste the entire contents of `supabase/manual/HACKHUB_PHASE4A_DATABASE_SETUP.sql`.
4. Click **Run**.

## Is it safe for my existing database?
**Yes.** It runs inside a single transaction (`BEGIN ... COMMIT`), uses `CREATE OR REPLACE`, `DROP POLICY IF EXISTS`, `DROP TRIGGER IF EXISTS`, and `DROP FUNCTION IF EXISTS`, and is safe to re-run without duplicating policies or triggers.

## What it changes
- Grants `SELECT` and `UPDATE` (and revokes `INSERT`/`DELETE` and all `anon` access) on `public.profiles`.
- Adds the 2 least-privilege RLS policies on `public.profiles` (`SELECT` and `UPDATE` scoped to `auth.uid() = id`), and removes direct student `INSERT` policy since profiles are created exclusively by the signup trigger.
- Locks `search_path = ''` on all helper and trigger functions.
- Adds `trg_profiles_normalize_insert` (`normalize_student_profile_fields`) and `trg_profiles_lock_identity` (`prevent_student_identity_change`), which blocks students from changing `id`, `register_number`, `college_email`, `department`, `academic_year`, or `semester` while still permitting `full_name` updates.
- Adds `on_auth_user_created_student_profile` (`handle_new_student_user`) to create student profiles on signup and abort invalid student signups instead of creating orphaned Auth accounts.
- Removes `check_register_number_available` if it was previously created.

## What it does NOT change
- Does **not** drop, reset, truncate, or recreate any tables or existing user/hackathon data.
- Does **not** disable RLS or add `USING (true)` / `WITH CHECK (true)` policies.
- Does **not** alter `admin_profiles`, `hackathons`, `hackathon_status_history`, `registrations`, `saved_hackathons`, or `notifications` policies (they remain default-deny until later phases).

## How to verify success
After running the script, run this verification query in SQL Editor:

```sql
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
```

You should see **2 rows** for `profiles`:
- `Students can update own profile` (`UPDATE`)
- `Students can view own profile` (`SELECT`)

## What to do if execution fails
Because the script is wrapped in `BEGIN; ... COMMIT;`, any failure rolls back cleanly without partial changes. Copy the exact PostgreSQL error message shown in the SQL Editor (and confirm migrations `0001`–`0005` were already applied in project `sbgubofdpmaexhymcdac`).
