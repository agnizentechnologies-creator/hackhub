import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  getDepartmentById,
  resolveDepartmentId,
  type DepartmentId,
  type DepartmentName,
} from "@/features/departments";

export const ADMIN_ROLES = ["super_admin", "admin", "moderator"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface AdminProfile {
  id: string;
  fullName: string;
  email: string;
  departmentId: DepartmentId;
  department: DepartmentName;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AdminProfileRow {
  id: string;
  full_name: string;
  email: string;
  department: string;
  role: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

function isValidAdminRole(value: string): value is AdminRole {
  return (ADMIN_ROLES as readonly string[]).includes(value);
}

export function mapAdminRowToAdminProfile(
  row: AdminProfileRow,
): AdminProfile | null {
  const departmentId = resolveDepartmentId(row.department);
  const dept = departmentId ? getDepartmentById(departmentId) : null;
  if (!dept || !isValidAdminRole(row.role) || !row.is_active) {
    return null;
  }

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    departmentId: dept.id,
    department: dept.name,
    role: row.role,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatAdminAuthError(error: unknown, fallback: string): string {
  if (!error || typeof error !== "object") return fallback;
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : fallback;
  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "Invalid administrator email or password.";
  }

  if (normalized.includes("email not confirmed")) {
    return "Administrator email address is not confirmed.";
  }

  if (normalized.includes("rate limit") || normalized.includes("too many requests")) {
    return "Too many sign-in attempts. Please wait a moment before trying again.";
  }

  if (normalized.includes("captcha")) {
    return "Security verification failed. Please complete the hCaptcha challenge and try again.";
  }

  if (normalized.includes("network") || normalized.includes("fetch")) {
    return "Unable to reach authentication service. Please check your connection and try again.";
  }

  return fallback;
}

/**
 * Fetches the authenticated user's row from `public.admin_profiles`.
 * Enforced by RLS (`auth.uid() = id AND is_active = true`).
 * Returns null for students, unauthenticated users, or inactive admins.
 */
export async function fetchAdminProfile(
  userId: string,
): Promise<AdminProfile | null> {
  const { data, error } = await supabase
    .from("admin_profiles")
    .select(
      "id, full_name, email, department, role, is_active, created_at, updated_at",
    )
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(
      formatAdminAuthError(error, "Unable to verify administrator authorization."),
    );
  }

  if (!data) return null;
  return mapAdminRowToAdminProfile(data as AdminProfileRow);
}

/**
 * Authenticates an administrator via Supabase Auth and verifies database-backed
 * authorization in `public.admin_profiles`.
 * Non-admin accounts (including students) are signed out and rejected.
 */
export async function signInAdmin(
  email: string,
  password: string,
  captchaToken?: string,
): Promise<{ user: User; session: Session; adminProfile: AdminProfile }> {
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });

  if (error) {
    throw new Error(formatAdminAuthError(error, "Unable to sign in."));
  }

  if (!data.user || !data.session) {
    throw new Error("Sign in did not return an active session.");
  }

  const adminProfile = await fetchAdminProfile(data.user.id);
  if (!adminProfile) {
    await supabase.auth.signOut();
    throw new Error("This account is not authorized for administrator access.");
  }

  return {
    user: data.user,
    session: data.session,
    adminProfile,
  };
}

/**
 * Signs out the active administrator session from Supabase Auth.
 */
export async function signOutAdmin(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(formatAdminAuthError(error, "Unable to sign out."));
  }
}
