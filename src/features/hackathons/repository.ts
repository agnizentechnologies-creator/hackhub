import { supabase } from "@/lib/supabase";
import { sanitizeExternalUrl } from "@/lib/utils";
import {
  getDepartmentById,
  isValidDepartmentId,
  resolveDepartmentId,
  type DepartmentId,
} from "@/features/departments";
import {
  ACADEMIC_YEARS,
  ALL_SEMESTERS,
  type AcademicYear,
  type AppRole,
  type Semester,
  type StudentProfile,
} from "@/types/academic";
import type {
  AdminRegistrationRecord,
  CompetitionMode,
  Hackathon,
  HackathonRegistrationRecord,
  HackathonStatus,
  HackathonWriteInput,
  ProjectGuide,
  ProjectGuideWriteInput,
  RegistrationProjectGuideSummary,
  RegistrationStatus,
  SavedHackathonRecord,
  TeamParticipation,
} from "./types";

export interface AdminAccessContext {
  userId: string;
  role: AppRole;
  departmentId: DepartmentId;
}

type DbHackathonStatus =
  | "draft"
  | "published"
  | "registration_closed"
  | "completed"
  | "cancelled";

interface HackathonRow {
  id: string;
  title: string;
  short_description: string | null;
  description: string;
  organizer: string;
  department: string;
  categories: string[];
  competition_type: string;
  mode: string;
  location_name: string | null;
  city: string | null;
  state: string | null;
  min_team_size: number;
  max_team_size: number;
  registration_start: string;
  registration_deadline: string;
  event_start_date: string;
  event_end_date: string;
  open_to_all_department_students: boolean;
  eligible_years: number[];
  eligible_semesters: number[];
  prize_pool: string | null;
  prize_details: string | null;
  event_url: string | null;
  registration_url: string | null;
  external_registration_url: string | null;
  status: DbHackathonStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

const HACKATHON_SELECT_COLUMNS = [
  "id",
  "title",
  "short_description",
  "description",
  "organizer",
  "department",
  "categories",
  "competition_type",
  "mode",
  "location_name",
  "city",
  "state",
  "min_team_size",
  "max_team_size",
  "registration_start",
  "registration_deadline",
  "event_start_date",
  "event_end_date",
  "open_to_all_department_students",
  "eligible_years",
  "eligible_semesters",
  "prize_pool",
  "prize_details",
  "event_url",
  "registration_url",
  "external_registration_url",
  "status",
  "created_by",
  "created_at",
  "updated_at",
].join(", ");

const UI_TO_DB_STATUS: Record<HackathonStatus, DbHackathonStatus> = {
  Draft: "draft",
  Published: "published",
  "Registration Closed": "registration_closed",
  Completed: "completed",
  Archived: "cancelled",
};

const DB_TO_UI_STATUS: Record<DbHackathonStatus, HackathonStatus> = {
  draft: "Draft",
  published: "Published",
  registration_closed: "Registration Closed",
  completed: "Completed",
  cancelled: "Archived",
};

function toDateOnlyString(value: string): string {
  if (!value) return "";
  return value.length >= 10 ? value.slice(0, 10) : value;
}

function toYearNumber(year: AcademicYear): number {
  const idx = ACADEMIC_YEARS.indexOf(year);
  return idx === -1 ? 1 : idx + 1;
}

function fromYearNumber(value: number): AcademicYear | null {
  if (!Number.isInteger(value) || value < 1 || value > ACADEMIC_YEARS.length) {
    return null;
  }
  return ACADEMIC_YEARS[value - 1];
}

function toSemesterNumber(semester: string): number | null {
  const idx = (ALL_SEMESTERS as readonly string[]).indexOf(semester);
  return idx === -1 ? null : idx + 1;
}

function fromSemesterNumber(value: number): Semester | null {
  if (!Number.isInteger(value) || value < 1 || value > ALL_SEMESTERS.length) {
    return null;
  }
  return ALL_SEMESTERS[value - 1];
}

function assertAdminScope(actor: AdminAccessContext): string {
  const dept = getDepartmentById(actor.departmentId);
  if (actor.role !== "department-admin" || !isValidDepartmentId(actor.departmentId) || !dept) {
    throw new Error("Unauthorized: department administrator session required.");
  }
  return dept.name;
}

function formatTeamSizeLabel(
  teamParticipation: TeamParticipation,
  minTeamSize: number,
  maxTeamSize: number,
): string {
  if (teamParticipation === "Solo") return "Solo (1 member)";
  if (minTeamSize === maxTeamSize) {
    return `${minTeamSize} ${minTeamSize === 1 ? "member" : "members"}`;
  }
  return `${minTeamSize}–${maxTeamSize} members`;
}

function mapRowToHackathon(row: HackathonRow): Hackathon | null {
  const departmentId = resolveDepartmentId(row.department);
  if (!departmentId) return null;

  const minTeamSize = Math.max(1, Number(row.min_team_size) || 1);
  const maxTeamSize = Math.max(minTeamSize, Number(row.max_team_size) || minTeamSize);
  const teamParticipation: TeamParticipation = maxTeamSize === 1 ? "Solo" : "Team";
  const mode: CompetitionMode =
    row.mode === "Online" || row.mode === "Offline" || row.mode === "Hybrid"
      ? row.mode
      : "Offline";

  const eligibleYears = (row.eligible_years ?? [])
    .map(fromYearNumber)
    .filter((y): y is AcademicYear => y !== null);

  const eligibleSemesters = (row.eligible_semesters ?? [])
    .map(fromSemesterNumber)
    .filter((s): s is Semester => s !== null);

  const registrationDeadline = toDateOnlyString(row.registration_deadline);
  const eventEndDate = toDateOnlyString(row.event_end_date);
  let effectiveStatus: HackathonStatus = DB_TO_UI_STATUS[row.status] ?? "Draft";
  const nowMs = Date.now();
  const eventEndMs = parseUtcDayEnd(eventEndDate);
  const regDeadlineMs = parseUtcDayEnd(registrationDeadline);

  if (effectiveStatus === "Published" || effectiveStatus === "Registration Closed") {
    if (eventEndMs !== null && nowMs > eventEndMs) {
      effectiveStatus = "Completed";
    } else if (
      effectiveStatus === "Published" &&
      regDeadlineMs !== null &&
      nowMs > regDeadlineMs
    ) {
      effectiveStatus = "Registration Closed";
    }
  }

  return {
    id: row.id,
    title: row.title,
    shortDescription: "",
    description: row.description,
    category: row.categories?.[0] ?? "Hackathon",
    organizer: row.organizer,
    competitionType: row.competition_type || row.categories?.[0] || "Hackathon",
    mode,
    location: {
      locationName: row.location_name ?? undefined,
      city: row.city ?? undefined,
      state: row.state ?? undefined,
    },
    locationName: row.location_name ?? undefined,
    city: row.city ?? undefined,
    state: row.state ?? undefined,
    isRemote: mode === "Online",
    registrationStart: toDateOnlyString(row.registration_start),
    registrationDeadline,
    eventStartDate: toDateOnlyString(row.event_start_date),
    eventEndDate,
    teamParticipation,
    minTeamSize,
    maxTeamSize,
    teamSizeLabel: formatTeamSizeLabel(teamParticipation, minTeamSize, maxTeamSize),
    prizePool: row.prize_pool ?? undefined,
    prizeDetails: row.prize_details ?? undefined,
    eventUrl: sanitizeExternalUrl(
      row.event_url ?? row.registration_url ?? row.external_registration_url,
    ),
    registrationUrl: null,
    departmentId,
    openToAllDepartmentStudents: Boolean(row.open_to_all_department_students),
    eligibleYears,
    eligibleSemesters,
    status: effectiveStatus,
    createdBy: row.created_by ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function logDevSupabaseError(context: string, error: unknown): void {
  if (import.meta.env.DEV) {
    console.error(`[HackHub:${context}]`, error);
  }
}

function formatHackathonDbError(error: unknown, fallback: string): string {
  if (!error || typeof error !== "object") return fallback;
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : "";
  const normalized = message.toLowerCase();

  if (normalized.includes("row-level security") || normalized.includes("permission denied")) {
    return "You do not have permission to perform this hackathon action.";
  }
  if (normalized.includes("hackathons_reg_dates_valid")) {
    return "Registration deadline must be on or after the opening date.";
  }
  if (normalized.includes("hackathons_event_dates_valid")) {
    return "Event end date must be on or after the event start date.";
  }
  if (normalized.includes("hackathons_reg_before_event_end")) {
    return "Registration deadline cannot be after the event end date.";
  }
  return fallback;
}

function validateHackathonWriteInput(input: HackathonWriteInput): void {
  const cleanTitle = input.title.trim();
  const cleanDescription = input.description.trim();
  const cleanOrganizer = input.organizer.trim();

  if (cleanTitle.length < 3) throw new Error("Hackathon title must be at least 3 characters.");
  if (cleanTitle.length > 160) throw new Error("Hackathon title must be 160 characters or fewer.");
  if (!cleanDescription) throw new Error("Description is required.");
  if (cleanDescription.length > 10000) throw new Error("Description must be 10,000 characters or fewer.");
  if (!cleanOrganizer) throw new Error("Organizer name is required.");
  if (cleanOrganizer.length > 160) throw new Error("Organizer name must be 160 characters or fewer.");

  if (input.registrationStart > input.registrationDeadline) {
    throw new Error("Registration deadline must be on or after the opening date.");
  }
  if (input.eventStartDate > input.eventEndDate) {
    throw new Error("Event end date must be on or after the event start date.");
  }
  if (input.registrationDeadline > input.eventEndDate) {
    throw new Error("Registration deadline cannot be after the event ends.");
  }

  if (input.teamParticipation === "Team") {
    if (input.minTeamSize < 1 || input.maxTeamSize < input.minTeamSize) {
      throw new Error("Maximum team size must be greater than or equal to minimum team size.");
    }
  }

  if (!input.openToAllDepartmentStudents) {
    if (input.eligibleYears.length === 0 || input.eligibleSemesters.length === 0) {
      throw new Error("Select eligible academic years and semesters.");
    }
  }

  if (input.eventUrl?.trim() && !sanitizeExternalUrl(input.eventUrl)) {
    throw new Error("Official Link must be a valid public http:// or https:// URL.");
  }
}

function buildDbWritePayload(
  departmentName: string,
  input: HackathonWriteInput,
) {
  const minTeamSize = input.teamParticipation === "Solo" ? 1 : input.minTeamSize;
  const maxTeamSize = input.teamParticipation === "Solo" ? 1 : input.maxTeamSize;
  const eligibleYears = input.openToAllDepartmentStudents
    ? []
    : input.eligibleYears.map(toYearNumber);
  const eligibleSemesters = input.openToAllDepartmentStudents
    ? []
    : input.eligibleSemesters
        .map(toSemesterNumber)
        .filter((n): n is number => n !== null);

  let dbStatus: DbHackathonStatus = UI_TO_DB_STATUS[input.status] ?? "draft";
  if (dbStatus === "published") {
    const nowMs = Date.now();
    const eventEndMs = parseUtcDayEnd(input.eventEndDate);
    const regDeadlineMs = parseUtcDayEnd(input.registrationDeadline);
    if (eventEndMs !== null && nowMs > eventEndMs) {
      dbStatus = "completed";
    } else if (regDeadlineMs !== null && nowMs > regDeadlineMs) {
      dbStatus = "registration_closed";
    }
  }

  return {
    title: input.title.trim(),
    short_description: null,
    description: input.description.trim(),
    organizer: input.organizer.trim(),
    department: departmentName,
    categories: [input.category.trim() || "Hackathon"],
    competition_type: input.competitionType?.trim() || input.category.trim() || "Hackathon",
    mode: input.mode,
    location_name: input.mode === "Online" ? null : input.locationName?.trim() || null,
    city: null,
    state: null,
    min_team_size: minTeamSize,
    max_team_size: maxTeamSize,
    registration_start: input.registrationStart,
    registration_deadline: input.registrationDeadline,
    event_start_date: input.eventStartDate,
    event_end_date: input.eventEndDate,
    open_to_all_department_students: input.openToAllDepartmentStudents,
    eligible_years: eligibleYears,
    eligible_semesters: eligibleSemesters,
    prize_pool: null,
    prize_details: null,
    event_url: sanitizeExternalUrl(input.eventUrl),
    registration_url: null,
    status: dbStatus,
  };
}

async function syncExpiredHackathonStatusesQuietly(): Promise<void> {
  try {
    await supabase.rpc("sync_expired_hackathon_statuses");
  } catch {
    // Non-blocking fallback when RPC is not yet deployed in older databases.
  }
}

/**
 * Lists hackathons owned strictly by the authenticated admin's department.
 * Enforced by Supabase RLS (`admin_profiles.department = hackathons.department`).
 */
export async function listDepartmentHackathonsForAdmin(
  actor: AdminAccessContext,
): Promise<Hackathon[]> {
  const departmentName = assertAdminScope(actor);
  await syncExpiredHackathonStatusesQuietly();

  const { data, error } = await supabase
    .from("hackathons")
    .select(HACKATHON_SELECT_COLUMNS)
    .eq("department", departmentName)
    .order("created_at", { ascending: false });

  if (error) {
    logDevSupabaseError("listDepartmentHackathonsForAdmin", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to load department hackathons."),
    );
  }

  return ((data ?? []) as unknown as HackathonRow[])
    .map(mapRowToHackathon)
    .filter((item): item is Hackathon => item !== null);
}

/**
 * Fetches a single hackathon owned by the admin's department.
 */
export async function getDepartmentHackathonByIdForAdmin(
  actor: AdminAccessContext,
  hackathonId: string,
): Promise<Hackathon | null> {
  const departmentName = assertAdminScope(actor);

  const { data, error } = await supabase
    .from("hackathons")
    .select(HACKATHON_SELECT_COLUMNS)
    .eq("id", hackathonId)
    .eq("department", departmentName)
    .maybeSingle();

  if (error) {
    logDevSupabaseError("getDepartmentHackathonByIdForAdmin", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to load hackathon details."),
    );
  }

  if (!data) return null;
  return mapRowToHackathon(data as unknown as HackathonRow);
}

/**
 * Creates a hackathon in Supabase assigned to the admin's department.
 */
export async function createDepartmentHackathon(
  actor: AdminAccessContext,
  input: HackathonWriteInput,
): Promise<Hackathon> {
  const departmentName = assertAdminScope(actor);
  validateHackathonWriteInput(input);

  const payload = {
    ...buildDbWritePayload(departmentName, input),
    created_by: actor.userId,
  };

  const { data, error } = await supabase
    .from("hackathons")
    .insert(payload)
    .select(HACKATHON_SELECT_COLUMNS)
    .single();

  if (error) {
    logDevSupabaseError("createDepartmentHackathon", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to create hackathon."),
    );
  }

  const mapped = mapRowToHackathon(data as unknown as HackathonRow);
  if (!mapped) {
    throw new Error("Created hackathon returned invalid department metadata.");
  }
  return mapped;
}

/**
 * Updates a hackathon owned by the admin's department.
 */
export async function updateDepartmentHackathon(
  actor: AdminAccessContext,
  hackathonId: string,
  input: HackathonWriteInput,
): Promise<Hackathon> {
  const departmentName = assertAdminScope(actor);
  validateHackathonWriteInput(input);

  const payload = buildDbWritePayload(departmentName, input);

  const { data, error } = await supabase
    .from("hackathons")
    .update(payload)
    .eq("id", hackathonId)
    .eq("department", departmentName)
    .select(HACKATHON_SELECT_COLUMNS)
    .single();

  if (error) {
    logDevSupabaseError("updateDepartmentHackathon", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to update hackathon."),
    );
  }

  const mapped = mapRowToHackathon(data as unknown as HackathonRow);
  if (!mapped) {
    throw new Error("Updated hackathon returned invalid department metadata.");
  }
  return mapped;
}

/**
 * Transitions hackathon publication/lifecycle status within the admin's department.
 */
export async function transitionDepartmentHackathonStatus(
  actor: AdminAccessContext,
  hackathonId: string,
  nextStatus: HackathonStatus,
): Promise<Hackathon> {
  const departmentName = assertAdminScope(actor);

  const { data, error } = await supabase
    .from("hackathons")
    .update({ status: UI_TO_DB_STATUS[nextStatus] })
    .eq("id", hackathonId)
    .eq("department", departmentName)
    .select(HACKATHON_SELECT_COLUMNS)
    .single();

  if (error) {
    logDevSupabaseError("transitionDepartmentHackathonStatus", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to update hackathon status."),
    );
  }

  const mapped = mapRowToHackathon(data as unknown as HackathonRow);
  if (!mapped) {
    throw new Error("Updated hackathon returned invalid department metadata.");
  }
  return mapped;
}

/**
 * Deletes a Draft hackathon owned by the admin's department.
 */
export async function deleteDepartmentDraftHackathon(
  actor: AdminAccessContext,
  hackathonId: string,
): Promise<void> {
  const departmentName = assertAdminScope(actor);

  const { error } = await supabase
    .from("hackathons")
    .delete()
    .eq("id", hackathonId)
    .eq("department", departmentName)
    .eq("status", "draft");

  if (error) {
    logDevSupabaseError("deleteDepartmentDraftHackathon", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to delete draft hackathon."),
    );
  }
}

export interface StudentEligibilityContext {
  departmentId: DepartmentId;
  academicYear: AcademicYear;
  semester: string;
}

export type HackathonRegistrationState =
  | "open"
  | "closing_soon"
  | "upcoming"
  | "registration_closed"
  | "not_eligible";

export interface HackathonDiscoveryState {
  state: HackathonRegistrationState;
  label: string;
  isEligible: boolean;
  isRegistrationOpen: boolean;
  isClosingSoon: boolean;
  isDeadlinePassed: boolean;
  isUpcoming: boolean;
  daysRemaining: number | null;
}

function parseUtcDayStart(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(`${trimmed}T00:00:00.000Z`);
    return Number.isNaN(ms) ? null : ms;
  }
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : ms;
}

function parseUtcDayEnd(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(`${trimmed}T23:59:59.999Z`);
    return Number.isNaN(ms) ? null : ms;
  }
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Single source of truth for combining publication status, registration window,
 * closing-soon urgency, and student eligibility.
 */
export function getHackathonDiscoveryState(
  hackathon: Hackathon,
  student?: StudentEligibilityContext | null,
  nowMs: number = Date.now(),
): HackathonDiscoveryState {
  const isEligible = student
    ? isHackathonVisibleToStudent(hackathon, student)
    : hackathon.status === "Published";

  const startMs = parseUtcDayStart(hackathon.registrationStart);
  const deadlineMs = parseUtcDayEnd(hackathon.registrationDeadline);

  const isDeadlinePassed = deadlineMs !== null && nowMs > deadlineMs;
  const isUpcoming = startMs !== null && nowMs < startMs && !isDeadlinePassed;
  const daysRemaining =
    deadlineMs !== null && deadlineMs >= nowMs
      ? Math.ceil((deadlineMs - nowMs) / (1000 * 60 * 60 * 24))
      : null;
  const isClosingSoon =
    hackathon.status === "Published" &&
    !isUpcoming &&
    !isDeadlinePassed &&
    daysRemaining !== null &&
    daysRemaining <= 3;

  if (hackathon.status !== "Published" || isDeadlinePassed) {
    const endMs = parseUtcDayEnd(hackathon.eventEndDate);
    const isEventEnded = endMs !== null && nowMs > endMs;
    return {
      state: "registration_closed",
      label:
        hackathon.status === "Completed" || (hackathon.status !== "Archived" && isEventEnded)
          ? "Completed"
          : hackathon.status === "Archived"
          ? "Archived"
          : "Registration closed",
      isEligible,
      isRegistrationOpen: false,
      isClosingSoon: false,
      isDeadlinePassed: true,
      isUpcoming: false,
      daysRemaining: 0,
    };
  }

  if (student && !isEligible) {
    return {
      state: "not_eligible",
      label: "Not eligible",
      isEligible: false,
      isRegistrationOpen: false,
      isClosingSoon: false,
      isDeadlinePassed: false,
      isUpcoming,
      daysRemaining,
    };
  }

  if (isUpcoming) {
    return {
      state: "upcoming",
      label: "Upcoming",
      isEligible,
      isRegistrationOpen: false,
      isClosingSoon: false,
      isDeadlinePassed: false,
      isUpcoming: true,
      daysRemaining,
    };
  }

  if (isClosingSoon) {
    return {
      state: "closing_soon",
      label:
        daysRemaining === 1 ? "Closes today" : `Closing in ${daysRemaining}d`,
      isEligible,
      isRegistrationOpen: true,
      isClosingSoon: true,
      isDeadlinePassed: false,
      isUpcoming: false,
      daysRemaining,
    };
  }

  return {
    state: "open",
    label: "Registration open",
    isEligible,
    isRegistrationOpen: true,
    isClosingSoon: false,
    isDeadlinePassed: false,
    isUpcoming: false,
    daysRemaining,
  };
}

/**
 * Evaluates student visibility rules:
 * 1. Hackathon status is Published.
 * 2. Hackathon department matches the student's department.
 * 3. Student meets the academic year eligibility (or open to all).
 * 4. Student meets the semester eligibility (or open to all).
 */
export function isHackathonVisibleToStudent(
  hackathon: Hackathon,
  student: StudentEligibilityContext,
): boolean {
  if (hackathon.status !== "Published") {
    return false;
  }

  if (hackathon.departmentId !== student.departmentId) {
    return false;
  }

  if (hackathon.openToAllDepartmentStudents) {
    return true;
  }

  const yearAllowed =
    hackathon.eligibleYears.length === 0 ||
    hackathon.eligibleYears.includes(student.academicYear);
  if (!yearAllowed) {
    return false;
  }

  const semesterAllowed =
    hackathon.eligibleSemesters.length === 0 ||
    hackathon.eligibleSemesters.includes(student.semester);

  return semesterAllowed;
}

/**
 * Lists student profiles belonging strictly to the authenticated admin's department.
 * Enforced by Supabase RLS (`admin_profiles.department = profiles.department`).
 */
export async function listDepartmentStudentsForAdmin(
  actor: AdminAccessContext,
): Promise<StudentProfile[]> {
  const departmentName = assertAdminScope(actor);

  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, student_uid, full_name, register_number, college_email, department, academic_year, semester, updated_at",
    )
    .eq("department", departmentName)
    .order("full_name", { ascending: true });

  if (error) {
    logDevSupabaseError("listDepartmentStudentsForAdmin", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to load department students."),
    );
  }

  interface AdminStudentRow {
    id: string;
    student_uid?: string | null;
    full_name: string;
    register_number: string;
    college_email: string;
    department: string;
    academic_year: number;
    semester: number;
    updated_at: string;
  }

  return ((data ?? []) as AdminStudentRow[])
    .map((row): StudentProfile | null => {
      const deptId = resolveDepartmentId(row.department);
      const dept = deptId ? getDepartmentById(deptId) : null;
      const academicYear = fromYearNumber(Number(row.academic_year));
      const semester = fromSemesterNumber(Number(row.semester));
      if (!dept || !academicYear || !semester) return null;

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
    })
    .filter((item): item is StudentProfile => item !== null);
}

/**
 * Fetches published competitions visible to the signed-in student from Supabase.
 * Enforced both by Supabase RLS (`status = 'published'` + department + eligibility)
 * and verified with `isHackathonVisibleToStudent`.
 */
export async function listEligibleHackathonsForStudent(
  student: StudentProfile | null,
): Promise<Hackathon[]> {
  if (!student) return [];
  await syncExpiredHackathonStatusesQuietly();

  const { data, error } = await supabase
    .from("hackathons")
    .select(HACKATHON_SELECT_COLUMNS)
    .eq("status", "published")
    .eq("department", student.department)
    .order("created_at", { ascending: false });

  if (error) {
    logDevSupabaseError("listEligibleHackathonsForStudent", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to load published hackathons."),
    );
  }

  const context: StudentEligibilityContext = {
    departmentId: student.departmentId,
    academicYear: student.academicYear,
    semester: student.semester,
  };

  return ((data ?? []) as unknown as HackathonRow[])
    .map(mapRowToHackathon)
    .filter(
      (hackathon): hackathon is Hackathon =>
        hackathon !== null && isHackathonVisibleToStudent(hackathon, context),
    );
}

/**
 * Fetches a single competition that the signed-in student registered for, even if
 * registration has since closed or the event has completed.
 */
export async function getRegisteredHackathonByIdForStudent(
  hackathonId: string,
): Promise<Hackathon | null> {
  const { data, error } = await supabase
    .from("hackathons")
    .select(HACKATHON_SELECT_COLUMNS)
    .eq("id", hackathonId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapRowToHackathon(data as unknown as HackathonRow);
}

interface SavedHackathonRow {
  id: string;
  student_id: string;
  hackathon_id: string;
  created_at: string;
}

interface RegistrationJoinedHackathonRow {
  id: string;
  title: string;
  registration_start: string;
  registration_deadline: string;
  event_start_date: string;
  event_end_date: string;
  min_team_size?: number;
  max_team_size?: number;
  mode: string;
  status: DbHackathonStatus;
}

interface RegistrationJoinedProjectGuideRow {
  id: string;
  full_name: string;
  designation: string | null;
}

interface RegistrationRow {
  id: string;
  student_id: string;
  hackathon_id: string;
  registration_status: RegistrationStatus;
  team_name: string | null;
  project_guide_id?: string | null;
  project_guides?: RegistrationJoinedProjectGuideRow | RegistrationJoinedProjectGuideRow[] | null;
  academic_year_snapshot: number;
  semester_snapshot: number;
  department_snapshot: string;
  registered_at: string;
  updated_at: string;
  hackathons: RegistrationJoinedHackathonRow | RegistrationJoinedHackathonRow[] | null;
}

interface ProjectGuideRow {
  id: string;
  department: string;
  full_name: string;
  designation: string | null;
  email: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

function isMissingProjectGuideSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error && typeof error.code === "string" ? error.code : "";
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message.toLowerCase()
      : "";
  const details =
    "details" in error && typeof error.details === "string"
      ? error.details.toLowerCase()
      : "";
  const combined = `${message} ${details}`;

  if (
    (code === "42P01" ||
      code === "42703" ||
      code === "PGRST200" ||
      code === "PGRST202" ||
      code === "PGRST204" ||
      code === "PGRST205") &&
    combined.includes("project_guide")
  ) {
    return true;
  }
  return (
    combined.includes("project_guides") ||
    combined.includes("project_guide_id") ||
    combined.includes("set_registration_project_guide")
  );
}

function mapProjectGuideRow(row: ProjectGuideRow): ProjectGuide {
  return {
    id: row.id,
    department: row.department,
    fullName: row.full_name,
    designation: row.designation ?? null,
    email: row.email ?? null,
    createdBy: row.created_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapJoinedProjectGuide(
  joined: RegistrationJoinedProjectGuideRow | RegistrationJoinedProjectGuideRow[] | null | undefined,
): RegistrationProjectGuideSummary | null {
  const row = Array.isArray(joined) ? joined[0] ?? null : joined ?? null;
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    designation: row.designation ?? null,
  };
}

async function requireAuthenticatedStudentId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error("Please sign in to continue.");
  }
  return data.user.id;
}

function formatStudentActionError(error: unknown, fallback: string): string {
  if (!error || typeof error !== "object") return fallback;
  const code = "code" in error && typeof error.code === "string" ? error.code : "";
  const message =
    "message" in error && typeof error.message === "string" ? error.message : "";
  const normalized = message.toLowerCase();

  if (code === "23505" || normalized.includes("duplicate key")) {
    if (normalized.includes("saved_hackathons")) {
      return "This hackathon is already saved.";
    }
    if (normalized.includes("registrations")) {
      return "You already have a registration record for this hackathon.";
    }
  }

  if (normalized.includes("row-level security") || normalized.includes("permission denied")) {
    return "You are not authorized or eligible to perform this action.";
  }

  if (message.trim()) {
    return message;
  }

  return fallback;
}

function mapSavedHackathonRow(row: SavedHackathonRow): SavedHackathonRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    hackathonId: row.hackathon_id,
    createdAt: row.created_at,
  };
}

function mapRegistrationRow(row: RegistrationRow): HackathonRegistrationRecord {
  const joined = Array.isArray(row.hackathons)
    ? row.hackathons[0] ?? null
    : row.hackathons ?? null;
  const guide = mapJoinedProjectGuide(row.project_guides);
  const mode: CompetitionMode =
    joined?.mode === "Online" || joined?.mode === "Offline" || joined?.mode === "Hybrid"
      ? joined.mode
      : "Offline";

  return {
    id: row.id,
    studentId: row.student_id,
    hackathonId: row.hackathon_id,
    registrationStatus: row.registration_status,
    teamName: row.team_name,
    projectGuideId: row.project_guide_id ?? guide?.id ?? null,
    projectGuide: guide,
    academicYearSnapshot: Number(row.academic_year_snapshot),
    semesterSnapshot: Number(row.semester_snapshot),
    departmentSnapshot: row.department_snapshot,
    registeredAt: row.registered_at,
    updatedAt: row.updated_at,
    hackathon: joined
      ? {
          id: joined.id,
          title: joined.title,
          registrationStart: toDateOnlyString(joined.registration_start),
          registrationDeadline: toDateOnlyString(joined.registration_deadline),
          eventStartDate: toDateOnlyString(joined.event_start_date),
          eventEndDate: toDateOnlyString(joined.event_end_date),
          minTeamSize: Number(joined.min_team_size ?? 1),
          maxTeamSize: Number(joined.max_team_size ?? 1),
          mode,
          status: DB_TO_UI_STATUS[joined.status] ?? "Published",
        }
      : null,
  };
}

/**
 * Lists the authenticated student's bookmarked hackathons from `public.saved_hackathons`.
 */
export async function listStudentSavedHackathons(): Promise<SavedHackathonRecord[]> {
  const studentId = await requireAuthenticatedStudentId();

  const { data, error } = await supabase
    .from("saved_hackathons")
    .select("id, student_id, hackathon_id, created_at")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false });

  if (error) {
    logDevSupabaseError("listStudentSavedHackathons", error);
    throw new Error(
      formatStudentActionError(error, "Unable to load saved hackathons."),
    );
  }

  return ((data ?? []) as SavedHackathonRow[]).map(mapSavedHackathonRow);
}

/**
 * Bookmarks an eligible published hackathon for the authenticated student.
 */
export async function saveStudentHackathon(
  hackathonId: string,
): Promise<SavedHackathonRecord> {
  const studentId = await requireAuthenticatedStudentId();

  const { data, error } = await supabase
    .from("saved_hackathons")
    .insert({
      student_id: studentId,
      hackathon_id: hackathonId,
    })
    .select("id, student_id, hackathon_id, created_at")
    .single();

  if (error) {
    logDevSupabaseError("saveStudentHackathon", error);
    throw new Error(
      formatStudentActionError(error, "Unable to save hackathon."),
    );
  }

  return mapSavedHackathonRow(data as SavedHackathonRow);
}

/**
 * Removes a bookmark owned by the authenticated student.
 */
export async function removeStudentSavedHackathon(
  hackathonId: string,
): Promise<void> {
  const studentId = await requireAuthenticatedStudentId();

  const { error } = await supabase
    .from("saved_hackathons")
    .delete()
    .eq("student_id", studentId)
    .eq("hackathon_id", hackathonId);

  if (error) {
    logDevSupabaseError("removeStudentSavedHackathon", error);
    throw new Error(
      formatStudentActionError(error, "Unable to remove saved hackathon."),
    );
  }
}

const LEGACY_REGISTRATION_SELECT_COLUMNS =
  "id, student_id, hackathon_id, registration_status, team_name, academic_year_snapshot, semester_snapshot, department_snapshot, registered_at, updated_at, hackathons (id, title, registration_start, registration_deadline, event_start_date, event_end_date, min_team_size, max_team_size, mode, status)";

const REGISTRATION_SELECT_COLUMNS =
  "id, student_id, hackathon_id, registration_status, team_name, project_guide_id, academic_year_snapshot, semester_snapshot, department_snapshot, registered_at, updated_at, project_guides (id, full_name, designation), hackathons (id, title, registration_start, registration_deadline, event_start_date, event_end_date, min_team_size, max_team_size, mode, status)";

const PROJECT_GUIDE_SELECT_COLUMNS =
  "id, department, full_name, designation, email, created_by, created_at, updated_at";

/**
 * Lists Project Guides managed by admins for the authenticated student's department.
 */
export async function listDepartmentProjectGuidesForStudent(
  student: StudentProfile | null,
): Promise<ProjectGuide[]> {
  if (!student) return [];

  const { data, error } = await supabase
    .from("project_guides")
    .select(PROJECT_GUIDE_SELECT_COLUMNS)
    .eq("department", student.department)
    .order("full_name", { ascending: true });

  if (error) {
    if (isMissingProjectGuideSchemaError(error)) {
      return [];
    }
    logDevSupabaseError("listDepartmentProjectGuidesForStudent", error);
    throw new Error(
      formatStudentActionError(error, "Unable to load project guides."),
    );
  }

  return ((data ?? []) as ProjectGuideRow[]).map(mapProjectGuideRow);
}

/**
 * Lists the authenticated student's internal hackathon registrations from `public.registrations`.
 */
export async function listStudentRegistrations(): Promise<HackathonRegistrationRecord[]> {
  const studentId = await requireAuthenticatedStudentId();

  const { data, error } = await supabase
    .from("registrations")
    .select(REGISTRATION_SELECT_COLUMNS)
    .eq("student_id", studentId)
    .order("registered_at", { ascending: false });

  if (error && isMissingProjectGuideSchemaError(error)) {
    const legacy = await supabase
      .from("registrations")
      .select(LEGACY_REGISTRATION_SELECT_COLUMNS)
      .eq("student_id", studentId)
      .order("registered_at", { ascending: false });
    if (legacy.error) {
      logDevSupabaseError("listStudentRegistrationsLegacy", legacy.error);
      throw new Error(
        formatStudentActionError(legacy.error, "Unable to load your registrations."),
      );
    }
    return ((legacy.data ?? []) as unknown as RegistrationRow[]).map(mapRegistrationRow);
  }

  if (error) {
    logDevSupabaseError("listStudentRegistrations", error);
    throw new Error(
      formatStudentActionError(error, "Unable to load your registrations."),
    );
  }

  return ((data ?? []) as unknown as RegistrationRow[]).map(mapRegistrationRow);
}

/**
 * Creates an internal hackathon registration for the authenticated student.
 * Academic/department snapshots, eligibility, and deadlines are enforced server-side.
 */
export async function registerStudentForHackathon(input: {
  hackathonId: string;
  teamName?: string;
  projectGuideId?: string | null;
  createTeamSquad?: boolean;
}): Promise<HackathonRegistrationRecord> {
  const studentId = await requireAuthenticatedStudentId();
  const cleanGuideId = input.projectGuideId?.trim() || null;
  const cleanTeamName = input.teamName?.trim() || null;

  // Liberal recovery: if student previously cancelled this hackathon, reactivate their row seamlessly.
  const { data: existing } = await supabase
    .from("registrations")
    .select("id, registration_status")
    .eq("student_id", studentId)
    .eq("hackathon_id", input.hackathonId)
    .maybeSingle();

  let registered: HackathonRegistrationRecord;

  if (existing && existing.registration_status === "cancelled") {
    registered = await reactivateStudentRegistration({
      registrationId: existing.id,
      teamName: cleanTeamName ?? undefined,
      projectGuideId: cleanGuideId,
    });
  } else {
    const insertPayload: Record<string, unknown> = {
      student_id: studentId,
      hackathon_id: input.hackathonId,
      team_name: cleanTeamName,
    };
    if (cleanGuideId) {
      insertPayload.project_guide_id = cleanGuideId;
    }

    const { data, error } = await supabase
      .from("registrations")
      .insert(insertPayload)
      .select(REGISTRATION_SELECT_COLUMNS)
      .single();

    if (error && !cleanGuideId && isMissingProjectGuideSchemaError(error)) {
      const legacy = await supabase
        .from("registrations")
        .insert({
          student_id: studentId,
          hackathon_id: input.hackathonId,
          team_name: cleanTeamName,
        })
        .select(LEGACY_REGISTRATION_SELECT_COLUMNS)
        .single();
      if (legacy.error) {
        logDevSupabaseError("registerStudentForHackathonLegacy", legacy.error);
        throw new Error(
          formatStudentActionError(legacy.error, "Unable to complete registration."),
        );
      }
      registered = mapRegistrationRow(legacy.data as unknown as RegistrationRow);
    } else if (error) {
      logDevSupabaseError("registerStudentForHackathon", error);
      if (isMissingProjectGuideSchemaError(error)) {
        throw new Error(
          "Project Guide database update is pending. Ask your admin to run HACKHUB_SECURITY_AND_SCHEMA_FIX.sql in Supabase SQL Editor.",
        );
      }
      throw new Error(
        formatStudentActionError(error, "Unable to complete registration."),
      );
    } else {
      registered = mapRegistrationRow(data as unknown as RegistrationRow);
    }
  }

  if (input.createTeamSquad && cleanTeamName && cleanTeamName.length >= 2) {
    try {
      await supabase.rpc("create_hackathon_team", {
        p_hackathon_id: input.hackathonId,
        p_team_name: cleanTeamName,
      });
    } catch {
      // Non-blocking: student can also create/join team from My Tracking -> Teams & Squads.
    }
  }

  return registered;
}

/**
 * Restores an accidentally cancelled registration while the hackathon is open.
 */
export async function reactivateStudentRegistration(input: {
  registrationId: string;
  teamName?: string;
  projectGuideId?: string | null;
}): Promise<HackathonRegistrationRecord> {
  const studentId = await requireAuthenticatedStudentId();
  const updatePayload: Record<string, unknown> = {
    registration_status: "registered",
  };
  if (input.teamName !== undefined) {
    updatePayload.team_name = input.teamName.trim() || null;
  }
  if (input.projectGuideId !== undefined) {
    updatePayload.project_guide_id = input.projectGuideId?.trim() || null;
  }

  const { data, error } = await supabase
    .from("registrations")
    .update(updatePayload)
    .eq("id", input.registrationId)
    .eq("student_id", studentId)
    .select(REGISTRATION_SELECT_COLUMNS)
    .single();

  if (error) {
    logDevSupabaseError("reactivateStudentRegistration", error);
    throw new Error(
      formatStudentActionError(error, "Unable to restore your cancelled registration."),
    );
  }

  return mapRegistrationRow(data as unknown as RegistrationRow);
}

/**
 * Selects or updates the Project Guide on an existing non-cancelled registration
 * (works even after initial registration and syncs across teammates in the same team).
 */
export async function updateStudentRegistrationProjectGuide(input: {
  registrationId: string;
  projectGuideId: string | null;
}): Promise<HackathonRegistrationRecord> {
  const studentId = await requireAuthenticatedStudentId();
  const cleanGuideId = input.projectGuideId?.trim() || null;

  const { error: rpcError } = await supabase.rpc(
    "set_registration_project_guide",
    {
      p_registration_id: input.registrationId,
      p_project_guide_id: cleanGuideId,
    },
  );

  if (rpcError) {
    if (isMissingProjectGuideSchemaError(rpcError)) {
      throw new Error(
        "Project Guide database migration is required. Ask your admin to run supabase/manual/HACKHUB_SECURITY_AND_SCHEMA_FIX.sql in Supabase SQL Editor.",
      );
    }
    logDevSupabaseError("updateStudentRegistrationProjectGuide", rpcError);
    throw new Error(
      formatStudentActionError(rpcError, "Unable to update project guide."),
    );
  }

  const { data, error } = await supabase
    .from("registrations")
    .select(REGISTRATION_SELECT_COLUMNS)
    .eq("id", input.registrationId)
    .eq("student_id", studentId)
    .single();

  if (error) {
    logDevSupabaseError("fetchUpdatedRegistrationProjectGuide", error);
    throw new Error(
      formatStudentActionError(error, "Project guide updated, but could not reload details."),
    );
  }

  return mapRegistrationRow(data as unknown as RegistrationRow);
}

/**
 * Cancels an active registration owned by the authenticated student.
 */
export async function cancelStudentRegistration(
  registrationId: string,
): Promise<HackathonRegistrationRecord> {
  const studentId = await requireAuthenticatedStudentId();

  const { data, error } = await supabase
    .from("registrations")
    .update({ registration_status: "cancelled" })
    .eq("id", registrationId)
    .eq("student_id", studentId)
    .select(REGISTRATION_SELECT_COLUMNS)
    .single();

  if (error && isMissingProjectGuideSchemaError(error)) {
    const legacy = await supabase
      .from("registrations")
      .update({ registration_status: "cancelled" })
      .eq("id", registrationId)
      .eq("student_id", studentId)
      .select(LEGACY_REGISTRATION_SELECT_COLUMNS)
      .single();
    if (legacy.error) {
      logDevSupabaseError("cancelStudentRegistrationLegacy", legacy.error);
      throw new Error(
        formatStudentActionError(legacy.error, "Unable to cancel registration."),
      );
    }
    return mapRegistrationRow(legacy.data as unknown as RegistrationRow);
  }

  if (error) {
    logDevSupabaseError("cancelStudentRegistration", error);
    throw new Error(
      formatStudentActionError(error, "Unable to cancel registration."),
    );
  }

  return mapRegistrationRow(data as unknown as RegistrationRow);
}

interface AdminRegistrationJoinedStudentRow {
  id: string;
  student_uid?: string | null;
  full_name: string;
  register_number: string;
  college_email: string;
  department: string;
}

interface AdminRegistrationJoinedHackathonRow extends RegistrationJoinedHackathonRow {
  department: string;
}

interface AdminRegistrationRow {
  id: string;
  student_id: string;
  hackathon_id: string;
  registration_status: RegistrationStatus;
  team_name: string | null;
  project_guide_id?: string | null;
  project_guides?: RegistrationJoinedProjectGuideRow | RegistrationJoinedProjectGuideRow[] | null;
  academic_year_snapshot: number;
  semester_snapshot: number;
  department_snapshot: string;
  registered_at: string;
  updated_at: string;
  profiles: AdminRegistrationJoinedStudentRow | AdminRegistrationJoinedStudentRow[] | null;
  hackathons: AdminRegistrationJoinedHackathonRow | AdminRegistrationJoinedHackathonRow[] | null;
}

const LEGACY_ADMIN_REGISTRATION_SELECT_COLUMNS =
  "id, student_id, hackathon_id, registration_status, team_name, academic_year_snapshot, semester_snapshot, department_snapshot, registered_at, updated_at, profiles (id, student_uid, full_name, register_number, college_email, department), hackathons!inner (id, title, department, registration_start, registration_deadline, event_start_date, event_end_date, min_team_size, max_team_size, mode, status)";

const ADMIN_REGISTRATION_SELECT_COLUMNS =
  "id, student_id, hackathon_id, registration_status, team_name, project_guide_id, academic_year_snapshot, semester_snapshot, department_snapshot, registered_at, updated_at, project_guides (id, full_name, designation), profiles (id, student_uid, full_name, register_number, college_email, department), hackathons!inner (id, title, department, registration_start, registration_deadline, event_start_date, event_end_date, min_team_size, max_team_size, mode, status)";

function mapAdminRegistrationRow(row: AdminRegistrationRow): AdminRegistrationRecord {
  const joinedHackathon = Array.isArray(row.hackathons)
    ? row.hackathons[0] ?? null
    : row.hackathons ?? null;
  const joinedStudent = Array.isArray(row.profiles)
    ? row.profiles[0] ?? null
    : row.profiles ?? null;
  const guide = mapJoinedProjectGuide(row.project_guides);
  const mode: CompetitionMode =
    joinedHackathon?.mode === "Online" ||
    joinedHackathon?.mode === "Offline" ||
    joinedHackathon?.mode === "Hybrid"
      ? joinedHackathon.mode
      : "Offline";

  return {
    id: row.id,
    studentId: row.student_id,
    hackathonId: row.hackathon_id,
    registrationStatus: row.registration_status,
    teamName: row.team_name,
    projectGuideId: row.project_guide_id ?? guide?.id ?? null,
    projectGuide: guide,
    academicYearSnapshot: Number(row.academic_year_snapshot),
    semesterSnapshot: Number(row.semester_snapshot),
    departmentSnapshot: row.department_snapshot,
    registeredAt: row.registered_at,
    updatedAt: row.updated_at,
    student: joinedStudent
      ? {
          id: joinedStudent.id,
          studentUid: joinedStudent.student_uid ?? "",
          fullName: joinedStudent.full_name,
          registerNumber: joinedStudent.register_number,
          collegeEmail: joinedStudent.college_email,
          department: joinedStudent.department,
        }
      : null,
    hackathon: joinedHackathon
      ? {
          id: joinedHackathon.id,
          title: joinedHackathon.title,
          department: joinedHackathon.department,
          registrationStart: toDateOnlyString(joinedHackathon.registration_start),
          registrationDeadline: toDateOnlyString(joinedHackathon.registration_deadline),
          eventStartDate: toDateOnlyString(joinedHackathon.event_start_date),
          eventEndDate: toDateOnlyString(joinedHackathon.event_end_date),
          minTeamSize: Number(joinedHackathon.min_team_size ?? 1),
          maxTeamSize: Number(joinedHackathon.max_team_size ?? 1),
          mode,
          status: DB_TO_UI_STATUS[joinedHackathon.status] ?? "Published",
        }
      : null,
  };
}

/**
 * Lists all hackathon registrations for the authenticated admin's department.
 * Enforced by Supabase RLS (`admin_profiles.department = hackathons.department`).
 */
export async function listDepartmentRegistrationsForAdmin(
  actor: AdminAccessContext,
): Promise<AdminRegistrationRecord[]> {
  const departmentName = assertAdminScope(actor);

  const { data, error } = await supabase
    .from("registrations")
    .select(ADMIN_REGISTRATION_SELECT_COLUMNS)
    .eq("hackathons.department", departmentName)
    .order("registered_at", { ascending: false });

  if (error && isMissingProjectGuideSchemaError(error)) {
    const legacy = await supabase
      .from("registrations")
      .select(LEGACY_ADMIN_REGISTRATION_SELECT_COLUMNS)
      .eq("hackathons.department", departmentName)
      .order("registered_at", { ascending: false });
    if (legacy.error) {
      logDevSupabaseError("listDepartmentRegistrationsForAdminLegacy", legacy.error);
      throw new Error(
        formatHackathonDbError(legacy.error, "Unable to load department registrations."),
      );
    }
    return ((legacy.data ?? []) as unknown as AdminRegistrationRow[]).map(mapAdminRegistrationRow);
  }

  if (error) {
    logDevSupabaseError("listDepartmentRegistrationsForAdmin", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to load department registrations."),
    );
  }

  return ((data ?? []) as unknown as AdminRegistrationRow[]).map(mapAdminRegistrationRow);
}

/**
 * Updates a student's registration status within the admin's department.
 */
export async function updateDepartmentRegistrationStatus(
  actor: AdminAccessContext,
  registrationId: string,
  nextStatus: RegistrationStatus,
): Promise<AdminRegistrationRecord> {
  assertAdminScope(actor);

  const { data, error } = await supabase
    .from("registrations")
    .update({ registration_status: nextStatus })
    .eq("id", registrationId)
    .select(ADMIN_REGISTRATION_SELECT_COLUMNS)
    .single();

  if (error && isMissingProjectGuideSchemaError(error)) {
    const legacy = await supabase
      .from("registrations")
      .update({ registration_status: nextStatus })
      .eq("id", registrationId)
      .select(LEGACY_ADMIN_REGISTRATION_SELECT_COLUMNS)
      .single();
    if (legacy.error) {
      logDevSupabaseError("updateDepartmentRegistrationStatusLegacy", legacy.error);
      throw new Error(
        formatStudentActionError(legacy.error, "Unable to update registration status."),
      );
    }
    return mapAdminRegistrationRow(legacy.data as unknown as AdminRegistrationRow);
  }

  if (error) {
    logDevSupabaseError("updateDepartmentRegistrationStatus", error);
    throw new Error(
      formatStudentActionError(error, "Unable to update registration status."),
    );
  }

  return mapAdminRegistrationRow(data as unknown as AdminRegistrationRow);
}

/**
 * Lists Project Guides belonging strictly to the authenticated admin's department.
 */
export async function listDepartmentProjectGuidesForAdmin(
  actor: AdminAccessContext,
): Promise<ProjectGuide[]> {
  const departmentName = assertAdminScope(actor);

  const { data, error } = await supabase
    .from("project_guides")
    .select(PROJECT_GUIDE_SELECT_COLUMNS)
    .eq("department", departmentName)
    .order("full_name", { ascending: true });

  if (error) {
    if (isMissingProjectGuideSchemaError(error)) {
      return [];
    }
    logDevSupabaseError("listDepartmentProjectGuidesForAdmin", error);
    throw new Error(
      formatHackathonDbError(error, "Unable to load project guides."),
    );
  }

  return ((data ?? []) as ProjectGuideRow[]).map(mapProjectGuideRow);
}

/**
 * Creates a Project Guide in the authenticated admin's department.
 */
export async function createDepartmentProjectGuide(
  actor: AdminAccessContext,
  input: ProjectGuideWriteInput,
): Promise<ProjectGuide> {
  const departmentName = assertAdminScope(actor);
  const fullName = input.fullName.trim();
  const designation = input.designation?.trim() || null;
  const email = input.email?.trim().toLowerCase() || null;

  if (fullName.length < 2) {
    throw new Error("Project guide name must be at least 2 characters.");
  }

  const { data, error } = await supabase
    .from("project_guides")
    .insert({
      department: departmentName,
      full_name: fullName,
      designation,
      email,
      created_by: actor.userId,
    })
    .select(PROJECT_GUIDE_SELECT_COLUMNS)
    .single();

  if (error) {
    logDevSupabaseError("createDepartmentProjectGuide", error);
    if (isMissingProjectGuideSchemaError(error)) {
      throw new Error(
        "Project Guides table is not created yet. Run supabase/manual/HACKHUB_SECURITY_AND_SCHEMA_FIX.sql in Supabase SQL Editor first.",
      );
    }
    const msg =
      "message" in error && typeof error.message === "string"
        ? error.message.toLowerCase()
        : "";
    if (msg.includes("duplicate key") || msg.includes("idx_project_guides_dept_name_ci")) {
      throw new Error("A project guide with this name already exists in your department.");
    }
    throw new Error(
      formatHackathonDbError(error, "Unable to add project guide."),
    );
  }

  return mapProjectGuideRow(data as ProjectGuideRow);
}

/**
 * Deletes a Project Guide from the authenticated admin's department.
 * Linked registrations automatically clear `project_guide_id` (`ON DELETE SET NULL`).
 */
export async function deleteDepartmentProjectGuide(
  actor: AdminAccessContext,
  guideId: string,
): Promise<void> {
  const departmentName = assertAdminScope(actor);

  const { error } = await supabase
    .from("project_guides")
    .delete()
    .eq("id", guideId)
    .eq("department", departmentName);

  if (error) {
    logDevSupabaseError("deleteDepartmentProjectGuide", error);
    if (isMissingProjectGuideSchemaError(error)) {
      throw new Error(
        "Project Guides table is not created yet. Run supabase/manual/HACKHUB_SECURITY_AND_SCHEMA_FIX.sql in Supabase SQL Editor first.",
      );
    }
    throw new Error(
      formatHackathonDbError(error, "Unable to remove project guide."),
    );
  }
}
