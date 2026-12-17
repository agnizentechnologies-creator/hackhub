import type { ExportTableSection } from "@/lib/export-utils";
import { formatShortDate } from "@/lib/utils";
import type { AdminRegistrationRecord } from "@/features/hackathons/types";
import type { HackathonTeam, TeamMember } from "@/features/teams/types";
import type { AdminDailyCheckinRecord } from "@/features/tracking/types";
import {
  formatPptStatusLabel,
  formatProjectStageLabel,
  getWeekStartIso,
} from "@/features/tracking/utils";

export type ExportTemplate = "full" | "attendance";
export type TeamGroupingMode = "grouped" | "individual";

export interface ParticipationExportBuildInput {
  departmentName: string;
  registrations: readonly AdminRegistrationRecord[];
  teams: readonly HackathonTeam[];
  allTeams: readonly HackathonTeam[];
  dailyCheckins?: readonly AdminDailyCheckinRecord[];
  yearScope: string;
  semesterScope?: string;
  template: ExportTemplate;
  teamGrouping: TeamGroupingMode;
  includeRegistrations: boolean;
  includeTeams: boolean;
  includeDailyCheckins?: boolean;
}

export interface ParticipationExportBuildResult {
  sections: ExportTableSection[];
  registrationEntryCount: number;
  teamRowCount: number;
  dailyCheckinCount: number;
}

interface ConsolidatedMemberLine {
  studentId: string;
  studentUid: string;
  fullName: string;
  registerNumber: string;
  collegeEmail: string;
  academicYear: number;
  semester: number;
  roleLabel: string;
}

function formatOptionalDate(value?: string | null): string {
  const trimmed = value?.trim();
  return trimmed ? formatShortDate(trimmed) : "—";
}

function findMatchingTeamForRegistration(
  reg: AdminRegistrationRecord,
  allTeams: readonly HackathonTeam[],
): HackathonTeam | null {
  const byMember = allTeams.find(
    (team) =>
      team.hackathonId === reg.hackathonId &&
      team.members.some((m) => m.studentId === reg.studentId),
  );
  if (byMember) return byMember;

  const regTeamName = reg.teamName?.trim().toLowerCase();
  if (!regTeamName) return null;

  return (
    allTeams.find(
      (team) =>
        team.hackathonId === reg.hackathonId &&
        team.name.trim().toLowerCase() === regTeamName,
    ) ?? null
  );
}

function sortTeamMembers(members: readonly TeamMember[]): TeamMember[] {
  return [...members].sort((a, b) => {
    if (a.role === "leader" && b.role !== "leader") return -1;
    if (b.role === "leader" && a.role !== "leader") return 1;
    if (a.status === "accepted" && b.status !== "accepted") return -1;
    if (b.status === "accepted" && a.status !== "accepted") return 1;
    return a.fullName.localeCompare(b.fullName);
  });
}

function buildGroupedRegistrationEntries(
  registrations: readonly AdminRegistrationRecord[],
  allTeams: readonly HackathonTeam[],
  yearScope: string,
  semesterScope: string,
): Array<{
  primary: AdminRegistrationRecord;
  isTeam: boolean;
  teamLabel: string;
  projectGuideLabel: string;
  members: ConsolidatedMemberLine[];
  statuses: string[];
}> {
  const groups = new Map<
    string,
    {
      matchedTeam: HackathonTeam | null;
      teamDisplayName: string;
      regs: AdminRegistrationRecord[];
    }
  >();

  for (const reg of registrations) {
    const matchedTeam = findMatchingTeamForRegistration(reg, allTeams);
    const trimmedName = reg.teamName?.trim() ?? "";

    let key: string;
    let displayName: string;
    if (matchedTeam) {
      key = `team:${matchedTeam.id}`;
      displayName = matchedTeam.name;
    } else if (trimmedName) {
      key = `named:${reg.hackathonId}:${trimmedName.toLowerCase()}`;
      displayName = trimmedName;
    } else {
      key = `solo:${reg.id}`;
      displayName = "Solo";
    }

    const existing = groups.get(key);
    if (existing) {
      existing.regs.push(reg);
    } else {
      groups.set(key, {
        matchedTeam,
        teamDisplayName: displayName,
        regs: [reg],
      });
    }
  }

  const entries: Array<{
    primary: AdminRegistrationRecord;
    isTeam: boolean;
    teamLabel: string;
    projectGuideLabel: string;
    members: ConsolidatedMemberLine[];
    statuses: string[];
  }> = [];

  for (const group of groups.values()) {
    const primary = group.regs[0];
    const regByStudentId = new Map<string, AdminRegistrationRecord>();
    for (const reg of group.regs) {
      regByStudentId.set(reg.studentId, reg);
    }

    const isTeam = Boolean(group.matchedTeam) || group.regs.length > 1 || Boolean(primary.teamName?.trim());
    const memberMap = new Map<string, ConsolidatedMemberLine>();

    if (group.matchedTeam) {
      const sortedRoster = sortTeamMembers(group.matchedTeam.members);
      for (const m of sortedRoster) {
        if (yearScope !== "all" && String(m.academicYear) !== yearScope) {
          continue;
        }
        if (semesterScope !== "all" && String(m.semester) !== semesterScope) {
          continue;
        }
        const linkedReg = regByStudentId.get(m.studentId);
        memberMap.set(m.studentId || m.registerNumber, {
          studentId: m.studentId,
          studentUid: linkedReg?.student?.studentUid || "—",
          fullName: linkedReg?.student?.fullName || m.fullName,
          registerNumber: linkedReg?.student?.registerNumber || m.registerNumber,
          collegeEmail: linkedReg?.student?.collegeEmail || "",
          academicYear: linkedReg?.academicYearSnapshot ?? m.academicYear,
          semester: linkedReg?.semesterSnapshot ?? m.semester,
          roleLabel:
            m.role === "leader"
              ? "Leader"
              : m.status === "pending"
                ? "Pending"
                : "Member",
        });
      }
    }

    for (const reg of group.regs) {
      const key = reg.studentId || reg.id;
      if (!memberMap.has(key)) {
        memberMap.set(key, {
          studentId: reg.studentId,
          studentUid: reg.student?.studentUid || "—",
          fullName: reg.student?.fullName ?? "Student",
          registerNumber: reg.student?.registerNumber ?? "—",
          collegeEmail: reg.student?.collegeEmail ?? "",
          academicYear: reg.academicYearSnapshot,
          semester: reg.semesterSnapshot,
          roleLabel: isTeam ? "Member" : "Solo",
        });
      }
    }

    const members = Array.from(memberMap.values());
    const statuses = Array.from(
      new Set(group.regs.map((r) => r.registrationStatus)),
    );
    const guideNames = Array.from(
      new Set(
        group.regs
          .map((r) => r.projectGuide?.fullName?.trim())
          .filter((name): name is string => Boolean(name)),
      ),
    );

    entries.push({
      primary,
      isTeam,
      teamLabel: isTeam
        ? `${group.teamDisplayName} (${members.length})`
        : "Solo",
      projectGuideLabel: guideNames.length > 0 ? guideNames.join("\n") : "—",
      members,
      statuses,
    });
  }

  return entries;
}

/**
 * Computes live preview counts and builds structured Excel/PDF sections for
 * Admin Participation Management.
 */
export function buildParticipationExportSections(
  input: ParticipationExportBuildInput,
): ParticipationExportBuildResult {
  const {
    departmentName,
    registrations,
    teams,
    allTeams,
    dailyCheckins = [],
    yearScope,
    semesterScope = "all",
    template,
    teamGrouping,
    includeRegistrations,
    includeTeams,
    includeDailyCheckins = false,
  } = input;

  const groupedEntries =
    teamGrouping === "grouped"
      ? buildGroupedRegistrationEntries(
          registrations,
          allTeams,
          yearScope,
          semesterScope,
        )
      : null;

  const registrationEntryCount = groupedEntries
    ? groupedEntries.length
    : registrations.length;

  const teamRowCount =
    teamGrouping === "grouped"
      ? teams.length
      : teams.reduce((total, team) => total + Math.max(1, team.members.length), 0);

  const dailyCheckinCount = dailyCheckins.length;

  const sections: ExportTableSection[] = [];

  if (includeRegistrations) {
    if (groupedEntries) {
      if (template === "attendance") {
        sections.push({
          name: "Attendance Sheet (By Team)",
          headers: [
            "S.No",
            "Team / Entry",
            "Participant / Teammates",
            "Register No(s).",
            "Year",
            "Sem",
            "Competition",
            "Reg. Start Date",
            "Reg. End Date",
            "Event Start Date",
            "Event End Date",
            "Project Guide",
            "Status",
            "Attendance",
            "Remarks / Signature",
          ],
          rows: groupedEntries.map((entry, idx) => [
            idx + 1,
            entry.teamLabel,
            entry.isTeam
              ? entry.members
                  .map((m, mIdx) => `${mIdx + 1}. ${m.fullName} [${m.roleLabel}]`)
                  .join("\n")
              : entry.members[0]?.fullName ?? "Student",
            entry.members.map((m) => m.registerNumber).join("\n"),
            entry.members.map((m) => `Y${m.academicYear}`).join("\n"),
            entry.members.map((m) => `S${m.semester}`).join("\n"),
            entry.primary.hackathon?.title ?? "Competition",
            formatOptionalDate(entry.primary.hackathon?.registrationStart),
            formatOptionalDate(entry.primary.hackathon?.registrationDeadline),
            formatOptionalDate(entry.primary.hackathon?.eventStartDate),
            formatOptionalDate(entry.primary.hackathon?.eventEndDate),
            entry.projectGuideLabel,
            entry.statuses.join(", "),
            "",
            "",
          ]),
        });
      } else {
        sections.push({
          name: "Registrations (By Team)",
          headers: [
            "S.No",
            "Team / Entry",
            "Student ID(s)",
            "Participant / Teammates",
            "Register No(s).",
            "Department",
            "Year",
            "Sem",
            "Competition",
            "Project Guide",
            "Mode",
            "Status",
            "Reg. Start Date",
            "Reg. End Date",
            "Event Start Date",
            "Event End Date",
            "Registered Date",
          ],
          rows: groupedEntries.map((entry, idx) => {
            const studentUids = Array.from(
              new Set(
                entry.members
                  .map((m) => m.studentUid)
                  .filter((uid) => Boolean(uid) && uid !== "—"),
              ),
            );
            return [
              idx + 1,
              entry.teamLabel,
              studentUids.length > 0 ? studentUids.join("\n") : "—",
              entry.isTeam
                ? entry.members
                    .map(
                      (m, mIdx) =>
                        `${mIdx + 1}. ${m.fullName} [${m.roleLabel}]${m.collegeEmail ? ` - ${m.collegeEmail}` : ""}`,
                    )
                    .join("\n")
                : `${entry.members[0]?.fullName ?? "Student"}${entry.members[0]?.collegeEmail ? `\n${entry.members[0].collegeEmail}` : ""}`,
              entry.members.map((m) => m.registerNumber).join("\n"),
              entry.primary.departmentSnapshot ||
                entry.primary.student?.department ||
                departmentName,
              entry.members.map((m) => `Y${m.academicYear}`).join("\n"),
              entry.members.map((m) => `S${m.semester}`).join("\n"),
              entry.primary.hackathon?.title ?? "Competition",
              entry.projectGuideLabel,
              entry.primary.hackathon?.mode ?? "—",
              entry.statuses.join(", "),
              formatOptionalDate(entry.primary.hackathon?.registrationStart),
              formatOptionalDate(entry.primary.hackathon?.registrationDeadline),
              formatOptionalDate(entry.primary.hackathon?.eventStartDate),
              formatOptionalDate(entry.primary.hackathon?.eventEndDate),
              formatShortDate(entry.primary.registeredAt),
            ];
          }),
        });
      }
    } else if (template === "attendance") {
      sections.push({
        name: "Attendance Sheet",
        headers: [
          "S.No",
          "Student ID",
          "Student Name",
          "Register No.",
          "Year / Sem",
          "Competition",
          "Reg. Start Date",
          "Reg. End Date",
          "Event Start Date",
          "Event End Date",
          "Team",
          "Project Guide",
          "Status",
          "Attendance",
          "Remarks / Signature",
        ],
        rows: registrations.map((reg, idx) => [
          idx + 1,
          reg.student?.studentUid || "—",
          reg.student?.fullName ?? "Student",
          reg.student?.registerNumber ?? "—",
          `Y${reg.academicYearSnapshot} · S${reg.semesterSnapshot}`,
          reg.hackathon?.title ?? "Competition",
          formatOptionalDate(reg.hackathon?.registrationStart),
          formatOptionalDate(reg.hackathon?.registrationDeadline),
          formatOptionalDate(reg.hackathon?.eventStartDate),
          formatOptionalDate(reg.hackathon?.eventEndDate),
          reg.teamName ?? "Solo",
          reg.projectGuide?.fullName ?? "—",
          reg.registrationStatus,
          "",
          "",
        ]),
      });
    } else {
      sections.push({
        name: "Registrations",
        headers: [
          "S.No",
          "Student ID",
          "Student Name",
          "Register No.",
          "College Email",
          "Department",
          "Academic Year",
          "Semester",
          "Competition",
          "Mode",
          "Team",
          "Project Guide",
          "Registration Status",
          "Reg. Start Date",
          "Reg. End Date",
          "Event Start Date",
          "Event End Date",
          "Registered Date",
          "Last Updated",
        ],
        rows: registrations.map((reg, idx) => [
          idx + 1,
          reg.student?.studentUid || "—",
          reg.student?.fullName ?? "Student",
          reg.student?.registerNumber ?? "—",
          reg.student?.collegeEmail ?? "—",
          reg.departmentSnapshot || reg.student?.department || departmentName,
          `Year ${reg.academicYearSnapshot}`,
          `Semester ${reg.semesterSnapshot}`,
          reg.hackathon?.title ?? "Competition",
          reg.hackathon?.mode ?? "—",
          reg.teamName ?? "Solo",
          reg.projectGuide?.fullName ?? "—",
          reg.registrationStatus,
          formatOptionalDate(reg.hackathon?.registrationStart),
          formatOptionalDate(reg.hackathon?.registrationDeadline),
          formatOptionalDate(reg.hackathon?.eventStartDate),
          formatOptionalDate(reg.hackathon?.eventEndDate),
          formatShortDate(reg.registeredAt),
          formatShortDate(reg.updatedAt),
        ]),
      });
    }
  }

  if (includeTeams) {
    if (teamGrouping === "grouped") {
      sections.push({
        name: "Team Rosters",
        headers: [
          "S.No",
          "Team Name",
          "Competition",
          "Department",
          "Team Status",
          "Size",
          "Team Leader",
          "All Teammates",
          "Created Date",
        ],
        rows: teams.map((team, idx) => {
          const acceptedCount = team.members.filter(
            (m) => m.status === "accepted",
          ).length;
          const sortedMembers = sortTeamMembers(team.members);
          const filteredMembers = sortedMembers.filter((m) => {
            if (yearScope !== "all" && String(m.academicYear) !== yearScope) {
              return false;
            }
            if (semesterScope !== "all" && String(m.semester) !== semesterScope) {
              return false;
            }
            return true;
          });
          const leader = sortedMembers.find((m) => m.role === "leader");
          const membersSummary =
            filteredMembers.length > 0
              ? filteredMembers
                  .map(
                    (m, mIdx) =>
                      `${mIdx + 1}. ${m.fullName} (${m.registerNumber}) · Y${m.academicYear}/S${m.semester} · ${m.role === "leader" ? "Leader" : m.status === "accepted" ? "Accepted" : "Pending"}`,
                  )
                  .join("\n")
              : "—";

          return [
            idx + 1,
            team.name,
            team.hackathonTitle,
            team.department,
            team.status === "locked" ? "Locked" : "Forming",
            `${acceptedCount} / ${team.maxTeamSize}`,
            leader ? `${leader.fullName} (${leader.registerNumber})` : "—",
            membersSummary,
            formatShortDate(team.createdAt),
          ];
        }),
      });
    } else {
      const teamMemberRows: Array<Array<string | number>> = [];
      for (const team of teams) {
        const acceptedCount = team.members.filter(
          (m) => m.status === "accepted",
        ).length;
        const membersToWrite = team.members.filter((m) => {
          if (yearScope !== "all" && String(m.academicYear) !== yearScope) {
            return false;
          }
          if (semesterScope !== "all" && String(m.semester) !== semesterScope) {
            return false;
          }
          return true;
        });

        if (membersToWrite.length === 0) {
          teamMemberRows.push([
            team.name,
            team.hackathonTitle,
            team.department,
            team.status === "locked" ? "Locked" : "Forming",
            `${acceptedCount} / ${team.maxTeamSize}`,
            "—",
            "—",
            "—",
            "—",
            "—",
            "—",
            formatShortDate(team.createdAt),
          ]);
          continue;
        }

        for (const member of membersToWrite) {
          teamMemberRows.push([
            team.name,
            team.hackathonTitle,
            team.department,
            team.status === "locked" ? "Locked" : "Forming",
            `${acceptedCount} / ${team.maxTeamSize}`,
            member.fullName,
            member.registerNumber,
            member.role === "leader" ? "Leader" : "Member",
            member.status === "accepted" ? "Accepted" : "Pending",
            `Year ${member.academicYear}`,
            `Semester ${member.semester}`,
            formatShortDate(team.createdAt),
          ]);
        }
      }

      sections.push({
        name: "Team Rosters",
        headers: [
          "Team Name",
          "Competition",
          "Department",
          "Team Status",
          "Accepted / Max Size",
          "Member Name",
          "Register No.",
          "Role",
          "Invite Status",
          "Academic Year",
          "Semester",
          "Team Created Date",
        ],
        rows: teamMemberRows,
      });
    }
  }

  if (includeDailyCheckins && dailyCheckins.length > 0) {
    sections.push({
      name: "Weekly Progress & PPT",
      headers: [
        "S.No",
        "Week Of",
        "Competition",
        "Team / Entry",
        "Student / Updated By",
        "Register No.",
        "Year / Sem",
        "PPT Confirmed?",
        "Project Stage",
        "Written Statement",
      ],
      rows: dailyCheckins.map((entry, idx) => [
        idx + 1,
        formatShortDate(getWeekStartIso(entry.checkinDate)),
        entry.hackathonTitle,
        entry.teamName ?? "Solo",
        entry.teamName
          ? `${entry.updatedByName || entry.submittedByName} (Team)`
          : entry.studentName,
        entry.registerNumber,
        `Y${entry.academicYear} · S${entry.semester}`,
        formatPptStatusLabel(entry.pptStatus, true),
        entry.projectStage ? formatProjectStageLabel(entry.projectStage) : "—",
        entry.writtenStatement ?? "—",
      ]),
    });
  }

  return {
    sections,
    registrationEntryCount,
    teamRowCount,
    dailyCheckinCount,
  };
}
