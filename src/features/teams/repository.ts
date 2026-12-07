import { supabase } from "@/lib/supabase";
import type { HackathonTeam, TeamMember, TeamMemberRole, TeamMemberStatus, TeamStatus } from "./types";

interface RpcTeamRow {
  id: string;
  hackathon_id: string;
  hackathon_title: string;
  min_team_size: number;
  max_team_size: number;
  name: string;
  department: string;
  leader_id: string;
  status: string;
  created_at: string;
  updated_at: string;
  my_role?: string;
  my_status?: string;
  members: unknown;
}

function normalizeTeamMembers(raw: unknown): TeamMember[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      id: String(item.id ?? ""),
      studentId: String(item.studentId ?? ""),
      fullName: String(item.fullName ?? "Student"),
      registerNumber: String(item.registerNumber ?? ""),
      academicYear: Number(item.academicYear ?? 1),
      semester: Number(item.semester ?? 1),
      role: (item.role === "leader" ? "leader" : "member") as TeamMemberRole,
      status: (item.status === "accepted" ? "accepted" : "pending") as TeamMemberStatus,
    }));
}

function mapRpcRowToTeam(row: RpcTeamRow): HackathonTeam {
  return {
    id: row.id,
    hackathonId: row.hackathon_id,
    hackathonTitle: row.hackathon_title,
    minTeamSize: Math.max(1, Number(row.min_team_size) || 1),
    maxTeamSize: Math.max(1, Number(row.max_team_size) || 1),
    name: row.name,
    department: row.department,
    leaderId: row.leader_id,
    status: (row.status === "locked" ? "locked" : "forming") as TeamStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    myRole: row.my_role === "leader" ? "leader" : row.my_role === "member" ? "member" : undefined,
    myStatus:
      row.my_status === "accepted" ? "accepted" : row.my_status === "pending" ? "pending" : undefined,
    members: normalizeTeamMembers(row.members),
  };
}

function formatTeamError(error: unknown, fallback: string): string {
  if (!error || typeof error !== "object") return fallback;
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : "";
  const normalized = message.toLowerCase();

  if (normalized.includes("idx_teams_unique_hackathon_name") || normalized.includes("duplicate key")) {
    return "A team with this name already exists for this hackathon.";
  }
  if (normalized.includes("row-level security") || normalized.includes("permission denied")) {
    return "You do not have permission to perform this team action.";
  }
  if (message.trim()) {
    return message;
  }
  return fallback;
}

export async function listMyTeams(): Promise<HackathonTeam[]> {
  const { data, error } = await supabase.rpc("get_my_teams");
  if (error) {
    throw new Error(formatTeamError(error, "Unable to load your teams."));
  }
  return ((data ?? []) as RpcTeamRow[]).map(mapRpcRowToTeam);
}

export async function listDepartmentTeamsForAdmin(): Promise<HackathonTeam[]> {
  const { data, error } = await supabase.rpc("get_department_teams_for_admin");
  if (error) {
    throw new Error(formatTeamError(error, "Unable to load department teams."));
  }
  return ((data ?? []) as RpcTeamRow[]).map(mapRpcRowToTeam);
}

export async function createHackathonTeam(input: {
  hackathonId: string;
  teamName: string;
}): Promise<string> {
  const cleanName = input.teamName.trim();
  if (cleanName.length < 2) {
    throw new Error("Team name must be at least 2 characters.");
  }

  const { data, error } = await supabase.rpc("create_hackathon_team", {
    p_hackathon_id: input.hackathonId,
    p_team_name: cleanName,
  });

  if (error) {
    throw new Error(formatTeamError(error, "Unable to create team."));
  }

  return String(data);
}

export async function inviteTeamMemberByRegister(input: {
  teamId: string;
  registerNumber: string;
}): Promise<string> {
  const cleanReg = input.registerNumber.trim().toUpperCase();
  if (!cleanReg) {
    throw new Error("Enter a student register number.");
  }

  const { data, error } = await supabase.rpc("invite_team_member_by_register", {
    p_team_id: input.teamId,
    p_register_number: cleanReg,
  });

  if (error) {
    throw new Error(formatTeamError(error, "Unable to send team invitation."));
  }

  return String(data);
}

export async function respondToTeamInvitation(input: {
  teamId: string;
  accept: boolean;
}): Promise<void> {
  const { error } = await supabase.rpc("respond_to_team_invitation", {
    p_team_id: input.teamId,
    p_accept: input.accept,
  });

  if (error) {
    throw new Error(formatTeamError(error, "Unable to respond to team invitation."));
  }
}

export async function updateTeamStatus(input: {
  teamId: string;
  status: TeamStatus;
}): Promise<void> {
  const { error } = await supabase
    .from("teams")
    .update({ status: input.status })
    .eq("id", input.teamId);

  if (error) {
    throw new Error(formatTeamError(error, "Unable to update team status."));
  }
}

export async function renameTeam(input: {
  teamId: string;
  name: string;
}): Promise<void> {
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    throw new Error("Team name must be at least 2 characters.");
  }

  const { error } = await supabase
    .from("teams")
    .update({ name: cleanName })
    .eq("id", input.teamId);

  if (error) {
    throw new Error(formatTeamError(error, "Unable to rename team."));
  }
}

export async function removeTeamMember(membershipId: string): Promise<void> {
  const { error } = await supabase
    .from("team_members")
    .delete()
    .eq("id", membershipId);

  if (error) {
    throw new Error(formatTeamError(error, "Unable to remove team member."));
  }
}

export async function disbandTeam(teamId: string): Promise<void> {
  const { error } = await supabase
    .from("teams")
    .delete()
    .eq("id", teamId);

  if (error) {
    throw new Error(formatTeamError(error, "Unable to disband team."));
  }
}

/**
 * Deletes an unwanted department team via RLS (`Admins can delete own department teams`).
 */
export async function deleteDepartmentTeamForAdmin(teamId: string): Promise<void> {
  const { data, error } = await supabase
    .from("teams")
    .delete()
    .eq("id", teamId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(formatTeamError(error, "Unable to remove team."));
  }

  if (!data) {
    throw new Error(
      "Unable to remove team. Run the latest HACKHUB_SECURITY_AND_SCHEMA_FIX.sql in Supabase SQL Editor or verify team ownership.",
    );
  }
}
