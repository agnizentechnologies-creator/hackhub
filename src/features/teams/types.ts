export type TeamStatus = "forming" | "locked";
export type TeamMemberRole = "leader" | "member";
export type TeamMemberStatus = "pending" | "accepted";

export interface TeamMember {
  id: string;
  studentId: string;
  fullName: string;
  registerNumber: string;
  academicYear: number;
  semester: number;
  role: TeamMemberRole;
  status: TeamMemberStatus;
}

export interface HackathonTeam {
  id: string;
  hackathonId: string;
  hackathonTitle: string;
  minTeamSize: number;
  maxTeamSize: number;
  name: string;
  department: string;
  leaderId: string;
  status: TeamStatus;
  createdAt: string;
  updatedAt: string;
  myRole?: TeamMemberRole;
  myStatus?: TeamMemberStatus;
  members: TeamMember[];
}
