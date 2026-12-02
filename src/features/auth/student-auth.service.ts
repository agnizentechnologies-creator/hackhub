import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  getDepartmentById,
  resolveDepartmentId,
  type DepartmentId,
} from "@/features/departments";
import {
  ACADEMIC_YEARS,
  ALL_SEMESTERS,
  YEAR_SEMESTERS,
  type AcademicYear,
  type Semester,
  type StudentProfile,
} from "@/types/academic";

export interface StudentSignupInput {
  fullName: string;
  registerNumber: string;
  collegeEmail: string;
  departmentId: DepartmentId;
  academicYear: AcademicYear;
  semester: Semester;
  password: string;
  captchaToken?: string;
}

export interface StudentProfileWriteInput {
  fullName: string;
  registerNumber: string;
  collegeEmail: string;
  departmentId: DepartmentId;
  academicYear: AcademicYear;
  semester: Semester;
}

export interface StudentSignupResult {
  user: User;
  session: Session | null;
  profile: StudentProfile | null;
  requiresEmailConfirmation: boolean;
}

interface ProfileRow {
  id: string;
  student_uid?: string | null;
  full_name: string;
  register_number: string;
  college_email: string;
  department: string;
  academic_year: number;
  semester: number;
  created_at: string;
  updated_at: string;
}

export function normalizeRegisterNumber(value: string): string {
  return value.trim().toUpperCase();
}

export function normalizeCollegeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function toAcademicYearNumber(year: AcademicYear): number {
  const index = ACADEMIC_YEARS.indexOf(year);
  if (index === -1) {
    throw new Error(`Invalid academic year: ${year}`);
  }
  return index + 1;
}

export function fromAcademicYearNumber(value: number): AcademicYear | null {
  if (!Number.isInteger(value) || value < 1 || value > ACADEMIC_YEARS.length) {
    return null;
  }
  return ACADEMIC_YEARS[value - 1];
}

export function toSemesterNumber(semester: Semester): number {
  const index = ALL_SEMESTERS.indexOf(semester);
  if (index === -1) {
    throw new Error(`Invalid semester: ${semester}`);
  }
  return index + 1;
}

export function fromSemesterNumber(value: number): Semester | null {
  if (!Number.isInteger(value) || value < 1 || value > ALL_SEMESTERS.length) {
    return null;
  }
  return ALL_SEMESTERS[value - 1];
}

export function isValidYearSemesterPair(
  academicYear: AcademicYear,
  semester: Semester,
): boolean {
  return (YEAR_SEMESTERS[academicYear] as readonly string[]).includes(semester);
}

export function mapProfileRowToStudentProfile(row: ProfileRow): StudentProfile | null {
  const departmentId = resolveDepartmentId(row.department);
  const dept = departmentId ? getDepartmentById(departmentId) : null;
  const academicYear = fromAcademicYearNumber(row.academic_year);
  const semester = fromSemesterNumber(row.semester);

  if (!dept || !academicYear || !semester) {
    return null;
  }

  return {
    id: row.id,
    studentUid: row.student_uid ?? "",
    fullName: row.full_name,
    registerNumber: row.register_number,
    collegeEmail: row.college_email,
    departmentId: dept.id,
    department: dept.name,
    academicYear,
    semester,
    updatedAt: row.updated_at,
  };
}

export function isCompleteStudentProfile(
  profile: StudentProfile | null,
): profile is StudentProfile {
  if (!profile) return false;
  if (
    !profile.fullName.trim() ||
    !profile.registerNumber.trim() ||
    !profile.collegeEmail.trim()
  ) {
    return false;
  }
  return isValidYearSemesterPair(profile.academicYear, profile.semester);
}

function formatSupabaseAuthError(error: unknown, fallback: string): string {
  if (!error || typeof error !== "object") return fallback;
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : fallback;
  const code = "code" in error && typeof error.code === "string" ? error.code : "";

  const normalized = message.toLowerCase();

  if (
    code === "23505" ||
    normalized.includes("duplicate key") ||
    normalized.includes("already registered") ||
    normalized.includes("user_already_exists")
  ) {
    if (normalized.includes("register_number")) {
      return "This register number is already associated with an existing student account.";
    }
    return "An account with this college email already exists. Try signing in instead.";
  }

  if (normalized.includes("invalid login credentials")) {
    return "Invalid college email or password. Please check your credentials and try again.";
  }

  if (normalized.includes("email not confirmed")) {
    return "Please verify your college email address using the confirmation link sent to your inbox before signing in.";
  }

  if (normalized.includes("rate limit") || normalized.includes("too many requests")) {
    return "Too many attempts. Please wait a moment before trying again.";
  }

  if (normalized.includes("captcha")) {
    return "Security verification failed. Please complete the hCaptcha challenge and try again.";
  }

  if (normalized.includes("same_password") || normalized.includes("different from the old password")) {
    return "Your new password must be different from your current password.";
  }

  if (normalized.includes("database error saving new user")) {
    return "Unable to complete registration. Your college email or register number may already be registered.";
  }

  return message || fallback;
}

/**
 * Fetches the authenticated student's own profile row from `public.profiles`.
 * Protected by RLS (`auth.uid() = id`).
 */
export async function fetchStudentProfile(
  userId: string,
): Promise<StudentProfile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, student_uid, full_name, register_number, college_email, department, academic_year, semester, created_at, updated_at",
    )
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(formatSupabaseAuthError(error, "Unable to load student profile."));
  }

  if (!data) return null;
  return mapProfileRowToStudentProfile(data as ProfileRow);
}

/**
 * Registers a new student account via Supabase Auth and ensures their `profiles` row is created.
 * Enforces role = "student" and never creates admin accounts.
 */
export async function signUpStudent(
  input: StudentSignupInput,
): Promise<StudentSignupResult> {
  const dept = getDepartmentById(input.departmentId);
  if (!dept) {
    throw new Error("Please select a supported department.");
  }

  if (!isValidYearSemesterPair(input.academicYear, input.semester)) {
    throw new Error(
      `Invalid semester (${input.semester}) for ${input.academicYear}.`,
    );
  }

  const normalizedReg = normalizeRegisterNumber(input.registerNumber);
  const normalizedEmail = normalizeCollegeEmail(input.collegeEmail);
  const fullName = input.fullName.trim();
  const academicYearNum = toAcademicYearNumber(input.academicYear);
  const semesterNum = toSemesterNumber(input.semester);

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: input.password,
    options: {
      emailRedirectTo: `${window.location.origin}/login`,
      captchaToken: input.captchaToken,
      data: {
        role: "student",
        full_name: fullName,
        register_number: normalizedReg,
        college_email: normalizedEmail,
        department: dept.name,
        academic_year: academicYearNum,
        semester: semesterNum,
      },
    },
  });

  if (error) {
    throw new Error(
      formatSupabaseAuthError(error, "Unable to create student account."),
    );
  }

  if (!data.user) {
    throw new Error("Account creation did not return a user record.");
  }

  // Supabase returns an empty identities array when the email already exists (with confirmation enabled)
  if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error(
      "An account with this college email already exists. Try signing in instead.",
    );
  }

  let profile: StudentProfile | null = null;

  // If an authenticated session is immediately active, ensure the profile exists and load it
  if (data.session) {
    profile = await fetchStudentProfile(data.user.id);
    if (!profile) {
      profile = await saveStudentProfileRecord(
        data.user.id,
        {
          fullName,
          registerNumber: normalizedReg,
          collegeEmail: normalizedEmail,
          departmentId: dept.id,
          academicYear: input.academicYear,
          semester: input.semester,
        },
        "create",
      );
    }
  }

  return {
    user: data.user,
    session: data.session,
    profile,
    requiresEmailConfirmation: !data.session,
  };
}

/**
 * Signs in a student with college email and password via Supabase Auth.
 */
export async function signInStudent(
  email: string,
  password: string,
  captchaToken?: string,
): Promise<{ user: User; session: Session }> {
  const normalizedEmail = normalizeCollegeEmail(email);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });

  if (error) {
    throw new Error(formatSupabaseAuthError(error, "Unable to sign in."));
  }

  if (!data.user || !data.session) {
    throw new Error("Sign in did not return an active session.");
  }

  // Prevent administrator accounts (even inactive ones) from signing into the Student Portal
  const { data: isAdminRpc, error: rpcError } = await supabase.rpc("is_admin_account");
  let isAdmin = Boolean(isAdminRpc);

  if (rpcError) {
    const { data: adminRow } = await supabase
      .from("admin_profiles")
      .select("id")
      .eq("id", data.user.id)
      .maybeSingle();
    isAdmin = Boolean(adminRow);
  }

  if (isAdmin) {
    await supabase.auth.signOut();
    throw new Error(
      "Administrator accounts cannot sign in to the Student Portal. Please use the Admin Portal.",
    );
  }

  return { user: data.user, session: data.session };
}

/**
 * Signs out the active Supabase Auth user.
 */
export async function signOutStudent(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(formatSupabaseAuthError(error, "Unable to sign out."));
  }
}

/**
 * Creates a missing student profile or updates editable fields (full_name, academic_year, semester).
 * Register number, college email, and department are immutable once created.
 */
export async function saveStudentProfileRecord(
  userId: string,
  input: StudentProfileWriteInput,
  mode: "create" | "edit",
): Promise<StudentProfile> {
  const dept = getDepartmentById(input.departmentId);
  if (!dept) {
    throw new Error("Please select a supported department.");
  }

  if (!isValidYearSemesterPair(input.academicYear, input.semester)) {
    throw new Error(
      `Invalid semester (${input.semester}) for ${input.academicYear}.`,
    );
  }

  const fullName = input.fullName.trim();
  const academicYearNum = toAcademicYearNumber(input.academicYear);
  const semesterNum = toSemesterNumber(input.semester);

  if (mode === "edit") {
    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
      })
      .eq("id", userId)
      .select(
        "id, student_uid, full_name, register_number, college_email, department, academic_year, semester, created_at, updated_at",
      )
      .single();

    if (error) {
      throw new Error(
        formatSupabaseAuthError(error, "Unable to update student profile."),
      );
    }

    const mapped = mapProfileRowToStudentProfile(data as ProfileRow);
    if (!mapped) {
      throw new Error("Updated profile contains invalid academic details.");
    }
    return mapped;
  }

  const normalizedReg = normalizeRegisterNumber(input.registerNumber);
  const normalizedEmail = normalizeCollegeEmail(input.collegeEmail);

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "create_own_student_profile",
    {
      p_full_name: fullName,
      p_register_number: normalizedReg,
      p_department: dept.name,
      p_academic_year: academicYearNum,
      p_semester: semesterNum,
    },
  );

  if (!rpcError && rpcData) {
    const mapped = mapProfileRowToStudentProfile(rpcData as ProfileRow);
    if (!mapped) {
      throw new Error("Saved profile contains invalid academic details.");
    }
    return mapped;
  }

  // Fallback for environments where `create_own_student_profile` RPC has not been applied yet
  const rpcMessage =
    rpcError && typeof rpcError.message === "string"
      ? rpcError.message.toLowerCase()
      : "";
  const isMissingRpc =
    rpcError?.code === "PGRST202" ||
    rpcError?.code === "42883" ||
    rpcMessage.includes("could not find the function") ||
    rpcMessage.includes("does not exist");

  if (rpcError && !isMissingRpc) {
    throw new Error(
      formatSupabaseAuthError(rpcError, "Unable to save student profile."),
    );
  }

  const { data, error } = await supabase
    .from("profiles")
    .insert({
      id: userId,
      full_name: fullName,
      register_number: normalizedReg,
      college_email: normalizedEmail,
      department: dept.name,
      academic_year: academicYearNum,
      semester: semesterNum,
    })
    .select(
      "id, student_uid, full_name, register_number, college_email, department, academic_year, semester, created_at, updated_at",
    )
    .single();

  if (error) {
    throw new Error(
      formatSupabaseAuthError(error, "Unable to save student profile."),
    );
  }

  const mapped = mapProfileRowToStudentProfile(data as ProfileRow);
  if (!mapped) {
    throw new Error("Saved profile contains invalid academic details.");
  }
  return mapped;
}

/**
 * Sends a password reset email pointing to `/reset-password`.
 */
export async function requestPasswordReset(
  email: string,
  captchaToken?: string,
): Promise<void> {
  const normalizedEmail = normalizeCollegeEmail(email);
  const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: `${window.location.origin}/reset-password`,
    captchaToken,
  });

  if (error) {
    throw new Error(
      formatSupabaseAuthError(error, "Unable to send password reset email."),
    );
  }
}

/**
 * Updates the authenticated user's password during password recovery.
 */
export async function updateStudentPassword(newPassword: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw new Error(
      formatSupabaseAuthError(error, "Unable to update password."),
    );
  }
}
