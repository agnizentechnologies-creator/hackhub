import { supabase } from "@/lib/supabase";
import type {
  AdminDailyCheckinRecord,
  DailyCheckinRecord,
  PptStatus,
  ProjectStage,
  UpsertDailyCheckinInput,
} from "./types";

interface RpcDailyCheckinRow {
  id: string;
  hackathon_id: string;
  hackathon_title: string;
  team_id: string | null;
  team_name: string | null;
  solo_student_id: string | null;
  submitted_by: string;
  submitted_by_name: string;
  updated_by: string | null;
  updated_by_name: string | null;
  department: string;
  checkin_date: string;
  ppt_status: PptStatus;
  project_stage: ProjectStage | null;
  written_statement: string | null;
  created_at: string;
  updated_at: string;
}

interface RpcAdminDailyCheckinRow extends RpcDailyCheckinRow {
  student_name: string;
  register_number: string;
  student_uid: string | null;
  academic_year: number;
  semester: number;
}

function isMissingDailyCheckinsSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error && typeof error.code === "string" ? error.code : "";
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message.toLowerCase()
      : "";
  return (
    (code === "42P01" || code === "PGRST202" || code === "PGRST205") &&
    (message.includes("daily_checkin") || message.includes("get_my_daily_checkins"))
  );
}

function formatCheckinError(error: unknown, fallback: string): string {
  if (!error || typeof error !== "object") return fallback;
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : "";
  if (message.trim()) return message;
  return fallback;
}

function mapCheckinRow(row: RpcDailyCheckinRow): DailyCheckinRecord {
  return {
    id: row.id,
    hackathonId: row.hackathon_id,
    hackathonTitle: row.hackathon_title,
    teamId: row.team_id,
    teamName: row.team_name,
    soloStudentId: row.solo_student_id,
    submittedBy: row.submitted_by,
    submittedByName: row.submitted_by_name,
    updatedBy: row.updated_by,
    updatedByName: row.updated_by_name,
    department: row.department,
    checkinDate: String(row.checkin_date).slice(0, 10),
    pptStatus: row.ppt_status,
    projectStage: row.project_stage ?? null,
    writtenStatement: row.written_statement ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAdminCheckinRow(row: RpcAdminDailyCheckinRow): AdminDailyCheckinRecord {
  return {
    ...mapCheckinRow(row),
    studentName: row.student_name,
    registerNumber: row.register_number,
    studentUid: row.student_uid ?? "",
    academicYear: Number(row.academic_year),
    semester: Number(row.semester),
  };
}

/**
 * Fetches all daily PPT & project progress check-ins accessible to the signed-in student
 * (both solo entries and shared team entries).
 */
export async function listMyDailyCheckins(): Promise<DailyCheckinRecord[]> {
  const { data, error } = await supabase.rpc("get_my_daily_checkins");
  if (error) {
    if (isMissingDailyCheckinsSchemaError(error)) {
      return [];
    }
    throw new Error(formatCheckinError(error, "Unable to load daily check-ins."));
  }
  return ((data ?? []) as RpcDailyCheckinRow[]).map(mapCheckinRow);
}

/**
 * Submits or updates a daily check-in for the selected hackathon & date.
 * Automatically resolves shared team scope vs solo student scope server-side.
 */
export async function upsertDailyCheckin(
  input: UpsertDailyCheckinInput,
): Promise<string> {
  const cleanStatement = input.writtenStatement?.trim() || null;
  if (!input.projectStage && !cleanStatement) {
    throw new Error(
      "Choose a project stage option or enter a written progress statement.",
    );
  }

  const { data, error } = await supabase.rpc("upsert_daily_checkin", {
    p_hackathon_id: input.hackathonId,
    p_checkin_date: input.checkinDate,
    p_ppt_status: input.pptStatus,
    p_project_stage: input.projectStage ?? null,
    p_written_statement: cleanStatement,
  });

  if (error) {
    throw new Error(formatCheckinError(error, "Unable to save daily check-in."));
  }

  return String(data);
}

/**
 * Deletes an accidental daily check-in owned by the student or their accepted team.
 */
export async function deleteDailyCheckin(checkinId: string): Promise<void> {
  const { error } = await supabase.rpc("delete_daily_checkin", {
    p_checkin_id: checkinId,
  });

  if (error) {
    throw new Error(formatCheckinError(error, "Unable to delete daily check-in."));
  }
}

/**
 * Fetches all daily PPT & project progress check-ins for the signed-in admin's department.
 */
export async function listDepartmentDailyCheckinsForAdmin(): Promise<
  AdminDailyCheckinRecord[]
> {
  const { data, error } = await supabase.rpc(
    "get_department_daily_checkins_for_admin",
  );
  if (error) {
    if (isMissingDailyCheckinsSchemaError(error)) {
      return [];
    }
    throw new Error(
      formatCheckinError(error, "Unable to load department daily check-ins."),
    );
  }
  return ((data ?? []) as RpcAdminDailyCheckinRow[]).map(mapAdminCheckinRow);
}
