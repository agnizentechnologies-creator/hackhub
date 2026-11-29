# HackHub Campus — Supabase Database Schema & Migrations

This directory contains the version-controlled PostgreSQL migrations for HackHub Campus.

> **Status:** Migration files are prepared and verified locally. They have **not** been applied to the remote Supabase project yet (`supabase` CLI is not configured in this workspace).

---

## Tables & Relationships

```text
auth.users (Supabase Auth)
  ├── 1:1 ──▶ public.profiles (students)
  │             ├── 1:N ──▶ public.registrations ◀── N:1 ── public.hackathons
  │             └── 1:N ──▶ public.saved_hackathons ◀── N:1 ── public.hackathons
  ├── 1:1 ──▶ public.admin_profiles (department admins)
  │             ├── 1:N ──▶ public.hackathons (created_by)
  │             └── 1:N ──▶ public.hackathon_status_history (changed_by)
  └── 1:N ──▶ public.notifications (recipient_id; optional related_hackathon_id ──▶ public.hackathons)

public.hackathons
  └── 1:N ──▶ public.hackathon_status_history (hackathon_id)
```

---

## Key Constraints & Integrity Rules

1. **Department Restriction (`public.is_valid_department`)**:
   - Allowed values: `'Biomedical Engineering'`, `'Biotechnology'`.
   - Enforced on `profiles.department`, `admin_profiles.department`, `hackathons.department`, and `registrations.department_snapshot`.
   - `admin_profiles.department` is locked by trigger `trg_admin_profiles_lock_department` (`prevent_admin_department_change`).

2. **Academic Year & Semester Pairing (`public.is_valid_year_semester`)**:
   - Year `1` → Semester `1` or `2`
   - Year `2` → Semester `3` or `4`
   - Year `3` → Semester `5` or `6`
   - Year `4` → Semester `7` or `8`
   - Enforced on both `profiles` and `registrations` snapshots.

3. **Uniqueness & Snapshots**:
   - `profiles.register_number` and `profiles.college_email` are unique (including case-insensitive trimmed unique indexes).
   - `admin_profiles.email` is unique (including case-insensitive trimmed unique index).
   - `registrations` enforces `UNIQUE (student_id, hackathon_id)` and stores `academic_year_snapshot`, `semester_snapshot`, and `department_snapshot` so future student promotions do not rewrite historical participation records.
   - `saved_hackathons` enforces `UNIQUE (student_id, hackathon_id)`.

4. **Hackathon Dates, Team Size & Status**:
   - `min_team_size >= 1` and `max_team_size >= min_team_size`.
   - `registration_deadline >= registration_start`, `event_end_date >= event_start_date`, `registration_deadline <= event_end_date`.
   - `status IN ('draft', 'published', 'registration_closed', 'completed', 'cancelled')`.

5. **Row Level Security (RLS)**:
   - Enabled on all 7 tables in `202611290005_enable_rls_default_deny.sql` with **default-deny** behavior (no permissive policies until authentication & authorization phases).

---

## How to Apply Migrations

### Option A: Supabase CLI
1. Install the Supabase CLI and authenticate:
   ```bash
   supabase login
   supabase link --project-ref sbgubofdpmaexhymcdac
   ```
2. Push all migrations in order:
   ```bash
   supabase db push
   ```

### Option B: Supabase Dashboard SQL Editor
Run each file in `supabase/migrations/` sequentially in order (`0001` → `0009`):
1. `202611290001_extensions_and_helpers.sql`
2. `202611290002_profiles_and_admin_profiles.sql`
3. `202611290003_hackathons_and_status_history.sql`
4. `202611290004_registrations_bookmarks_notifications.sql`
5. `202611290005_enable_rls_default_deny.sql`
6. `202611290006_student_profile_rls_and_trigger.sql`
7. `202611290007_security_hardening.sql`
8. `202611290008_ensure_profiles_grants.sql`
9. `202611290009_phase4a_security_remediation.sql`
