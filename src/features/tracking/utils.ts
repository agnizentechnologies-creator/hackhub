import type { HackathonRegistrationRecord } from "@/features/hackathons/types";
import type { HackathonTeam } from "@/features/teams/types";
import {
  PPT_STATUS_OPTIONS,
  PROJECT_STAGE_OPTIONS,
  type DailyCheckinRecord,
  type PptStatus,
  type ProjectStage,
} from "./types";

/**
 * Returns today's calendar date as YYYY-MM-DD in the user's local timezone.
 */
export function getLocalTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Normalizes an ISO timestamp or date string into a YYYY-MM-DD calendar date.
 */
export function toIsoCalendarDate(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) return trimmed.slice(0, 10);
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return getLocalTodayIsoDate(parsed);
}

/**
 * Lists every calendar YYYY-MM-DD string from `startDate` through `endDate` (inclusive),
 * capped safely at 180 days to prevent unbounded calendar lists for very long events.
 */
export function enumerateDateWindow(
  startDate: string,
  endDate: string,
  maxDays: number = 180,
): string[] {
  if (!startDate || !endDate || startDate > endDate) return [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];

  const totalDays = Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const cursor = new Date(
    totalDays > maxDays
      ? end.getTime() - (maxDays - 1) * 86_400_000
      : start.getTime(),
  );

  const days: string[] = [];
  while (cursor <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export interface FollowUpDateBounds {
  startDate: string;
  endDate: string;
  maxLoggableDate: string;
  hasStarted: boolean;
  hasEnded: boolean;
  canLogToday: boolean;
  loggableDates: string[];
}

/**
 * Computes the post-registration follow-up date window for a hackathon registration:
 * from registration/event start date through the hackathon event end date.
 */
export function getFollowUpDateBounds(
  registeredAt: string,
  eventStartDate?: string | null,
  eventEndDate?: string | null,
  todayIso: string = getLocalTodayIsoDate(),
): FollowUpDateBounds {
  const regDay = toIsoCalendarDate(registeredAt) ?? todayIso;
  const eventStart = toIsoCalendarDate(eventStartDate);
  const startDate =
    eventStart && eventStart < regDay ? eventStart : regDay;
  const endDate = toIsoCalendarDate(eventEndDate) ?? todayIso;
  const maxLoggableDate = todayIso <= endDate ? todayIso : endDate;
  const hasEnded = todayIso > endDate;
  const hasStarted = todayIso >= startDate;
  const canLogToday = hasStarted && !hasEnded;
  const loggableDates =
    startDate <= maxLoggableDate
      ? enumerateDateWindow(startDate, maxLoggableDate)
      : [];

  return {
    startDate,
    endDate,
    maxLoggableDate,
    hasStarted,
    hasEnded,
    canLogToday,
    loggableDates,
  };
}

export interface ClassifiedRegistration {
  participationKind: "solo" | "team";
  team: HackathonTeam | null;
  teamDisplayName: string | null;
}

/**
 * Distinguishes true Solo registrations from Team registrations using both
 * hackathon format (`maxTeamSize`) and `teams` / `teamName` membership.
 */
export function classifyStudentRegistration(
  registration: Pick<
    HackathonRegistrationRecord,
    "hackathonId" | "teamName" | "hackathon"
  >,
  teams: readonly HackathonTeam[],
  studentId?: string,
): ClassifiedRegistration {
  const matchedTeam =
    teams.find(
      (team) =>
        team.hackathonId === registration.hackathonId &&
        (!studentId ||
          team.myStatus === "accepted" ||
          team.members.some(
            (m) => m.studentId === studentId && m.status === "accepted",
          )),
    ) ?? null;

  const isExplicitSoloEvent = registration.hackathon?.maxTeamSize === 1;
  if (isExplicitSoloEvent && !matchedTeam) {
    return {
      participationKind: "solo",
      team: null,
      teamDisplayName: null,
    };
  }

  const trimmedTeamName = registration.teamName?.trim() || null;
  if (matchedTeam || trimmedTeamName) {
    return {
      participationKind: "team",
      team: matchedTeam,
      teamDisplayName: matchedTeam?.name ?? trimmedTeamName,
    };
  }

  return {
    participationKind: "solo",
    team: null,
    teamDisplayName: null,
  };
}

export function findCheckinForRegistration(
  checkins: readonly DailyCheckinRecord[],
  registration: Pick<HackathonRegistrationRecord, "hackathonId" | "studentId">,
  teamId: string | null,
  dateIso?: string,
): DailyCheckinRecord | undefined {
  return checkins.find((c) => {
    if (c.hackathonId !== registration.hackathonId) return false;
    if (dateIso && c.checkinDate !== dateIso) return false;
    if (teamId && c.teamId === teamId) return true;
    return c.soloStudentId === registration.studentId || c.submittedBy === registration.studentId;
  });
}

export function listCheckinsForRegistration(
  checkins: readonly DailyCheckinRecord[],
  hackathonId: string,
  studentId: string,
  teamId: string | null,
): DailyCheckinRecord[] {
  return checkins
    .filter((c) => {
      if (c.hackathonId !== hackathonId) return false;
      if (teamId && c.teamId === teamId) return true;
      return c.soloStudentId === studentId || c.submittedBy === studentId;
    })
    .sort((a, b) => b.checkinDate.localeCompare(a.checkinDate));
}

export function formatPptStatusLabel(
  status?: PptStatus | null,
  short: boolean = false,
): string {
  if (!status) return "Pending";
  const matched = PPT_STATUS_OPTIONS.find((item) => item.value === status);
  if (!matched) return status;
  return short ? matched.shortLabel : matched.label;
}

export function formatProjectStageLabel(stage?: ProjectStage | null): string {
  if (!stage) return "Written update only";
  const matched = PROJECT_STAGE_OPTIONS.find((item) => item.value === stage);
  return matched ? matched.label : stage;
}
