import type { HackathonRegistrationRecord } from "@/features/hackathons/types";
import type { HackathonTeam } from "@/features/teams/types";
import { formatShortDate } from "@/lib/utils";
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

export interface WeekWindowItem {
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  label: string;
  shortLabel: string;
}

export interface FollowUpDateBounds {
  startDate: string;
  endDate: string;
  graceEndDate: string;
  maxLoggableDate: string;
  currentWeekStart: string;
  maxWeekStart: string;
  hasStarted: boolean;
  hasEnded: boolean;
  canLogToday: boolean;
  canLogThisWeek: boolean;
  loggableDates: string[];
  loggableWeeks: WeekWindowItem[];
}

function addUtcDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Returns the ISO Monday (YYYY-MM-DD) for the calendar week containing `isoDate`,
 * matching Postgres `date_trunc('week', ...)::date`.
 */
export function getWeekStartIso(isoDate: string): string {
  const normalized = toIsoCalendarDate(isoDate) ?? getLocalTodayIsoDate();
  const d = new Date(`${normalized}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return normalized;
  const day = d.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  return d.toISOString().slice(0, 10);
}

export function getWeekEndIso(weekStartIso: string): string {
  return addUtcDays(getWeekStartIso(weekStartIso), 6);
}

export function enumerateWeekWindows(
  startDate: string,
  endDate: string,
  maxWeeks: number = 30,
): WeekWindowItem[] {
  if (!startDate || !endDate || startDate > endDate) return [];
  const firstWeek = getWeekStartIso(startDate);
  const lastWeek = getWeekStartIso(endDate);
  if (firstWeek > lastWeek) return [];

  const allStarts: string[] = [];
  let cursor = firstWeek;
  let guard = 0;
  while (cursor <= lastWeek && guard < 104) {
    allStarts.push(cursor);
    cursor = addUtcDays(cursor, 7);
    guard += 1;
  }

  const trimmed =
    allStarts.length > maxWeeks
      ? allStarts.slice(allStarts.length - maxWeeks)
      : allStarts;

  return trimmed.map((weekStart, index) => {
    const weekEnd = getWeekEndIso(weekStart);
    const rangeText = `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`;
    return {
      weekNumber: index + 1,
      weekStart,
      weekEnd,
      label: `Week ${index + 1} (${rangeText})`,
      shortLabel: `Wk ${index + 1} · ${formatShortDate(weekStart)}`,
    };
  });
}

/**
 * Computes the post-registration follow-up window (weekly cadence from registration/event
 * start week through the hackathon event end week + 7-day grace period).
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
  const graceEndDate = addUtcDays(endDate, 7);
  const maxLoggableDate = todayIso <= graceEndDate ? todayIso : graceEndDate;
  const currentWeekStart = getWeekStartIso(todayIso);
  const startWeekStart = getWeekStartIso(startDate);
  const endWeekStart = getWeekStartIso(graceEndDate);
  const maxWeekStart =
    currentWeekStart <= endWeekStart ? currentWeekStart : endWeekStart;

  const hasEnded = todayIso > endDate;
  const hasStarted = todayIso >= startDate;
  const canLogThisWeek =
    startWeekStart <= currentWeekStart && currentWeekStart <= endWeekStart;
  const loggableDates =
    startDate <= maxLoggableDate
      ? enumerateDateWindow(startDate, maxLoggableDate)
      : [];
  const loggableWeeks =
    startWeekStart <= maxWeekStart
      ? enumerateWeekWindows(startWeekStart, maxWeekStart)
      : [];

  return {
    startDate,
    endDate,
    graceEndDate,
    maxLoggableDate,
    currentWeekStart,
    maxWeekStart,
    hasStarted,
    hasEnded,
    canLogToday: canLogThisWeek,
    canLogThisWeek,
    loggableDates,
    loggableWeeks,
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
  dateOrWeekIso?: string,
): DailyCheckinRecord | undefined {
  const targetWeek = dateOrWeekIso ? getWeekStartIso(dateOrWeekIso) : null;
  return checkins.find((c) => {
    if (c.hackathonId !== registration.hackathonId) return false;
    if (targetWeek && getWeekStartIso(c.checkinDate) !== targetWeek) return false;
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
