import * as React from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  History,
  RefreshCw,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatShortDate } from "@/lib/utils";
import type { AdminRegistrationRecord } from "@/features/hackathons/types";
import type { HackathonTeam } from "@/features/teams/types";
import {
  PPT_STATUS_BADGE_VARIANT,
  PROJECT_STAGE_BADGE_VARIANT,
  type AdminDailyCheckinRecord,
} from "@/features/tracking/types";
import {
  formatPptStatusLabel,
  formatProjectStageLabel,
  getFollowUpDateBounds,
  getLocalTodayIsoDate,
  getWeekEndIso,
  getWeekStartIso,
} from "@/features/tracking/utils";

export interface AdminDailyFollowUpPanelProps {
  registrations: readonly AdminRegistrationRecord[];
  teams: readonly HackathonTeam[];
  dailyCheckins: readonly AdminDailyCheckinRecord[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRefresh: () => void;
  search: string;
  hackathonFilter: string;
  yearFilter: string;
  semesterFilter: string;
}

type FollowUpFilterMode =
  | "all"
  | "checked_in"
  | "missing"
  | "ppt_submitted"
  | "ppt_in_progress"
  | "ppt_not_submitted"
  | "blocked";

interface FollowUpRowItem {
  key: string;
  hackathonId: string;
  hackathonTitle: string;
  isTeam: boolean;
  teamName: string | null;
  participantLabel: string;
  participantSubtext: string;
  cohortLabel: string;
  guideName: string | null;
  startDate: string;
  endDate: string;
  inWindowForDate: boolean;
  logs: AdminDailyCheckinRecord[];
  dateCheckin: AdminDailyCheckinRecord | null;
  latestCheckin: AdminDailyCheckinRecord | null;
}

function buildFollowUpRows(
  registrations: readonly AdminRegistrationRecord[],
  teams: readonly HackathonTeam[],
  dailyCheckins: readonly AdminDailyCheckinRecord[],
  selectedDate: string,
  hackathonFilter: string,
  yearFilter: string,
  semesterFilter: string,
  search: string,
): FollowUpRowItem[] {
  const activeRegs = registrations.filter((reg) => {
    if (reg.registrationStatus === "cancelled") return false;
    if (hackathonFilter !== "all" && reg.hackathonId !== hackathonFilter) {
      return false;
    }
    if (yearFilter !== "all" && String(reg.academicYearSnapshot) !== yearFilter) {
      return false;
    }
    if (
      semesterFilter !== "all" &&
      String(reg.semesterSnapshot) !== semesterFilter
    ) {
      return false;
    }
    return true;
  });

  const groups = new Map<
    string,
    {
      matchedTeam: HackathonTeam | null;
      teamDisplayName: string | null;
      regs: AdminRegistrationRecord[];
    }
  >();

  for (const reg of activeRegs) {
    const matchedTeam =
      teams.find(
        (t) =>
          t.hackathonId === reg.hackathonId &&
          t.members.some((m) => m.studentId === reg.studentId),
      ) ??
      (reg.teamName?.trim()
        ? teams.find(
            (t) =>
              t.hackathonId === reg.hackathonId &&
              t.name.trim().toLowerCase() === reg.teamName!.trim().toLowerCase(),
          ) ?? null
        : null);

    const trimmedName = reg.teamName?.trim() || null;
    const key = matchedTeam
      ? `team:${matchedTeam.id}`
      : trimmedName
        ? `named:${reg.hackathonId}:${trimmedName.toLowerCase()}`
        : `solo:${reg.id}`;

    const existing = groups.get(key);
    if (existing) {
      existing.regs.push(reg);
    } else {
      groups.set(key, {
        matchedTeam,
        teamDisplayName: matchedTeam?.name ?? trimmedName,
        regs: [reg],
      });
    }
  }

  const q = search.trim().toLowerCase();
  const rows: FollowUpRowItem[] = [];

  for (const [key, group] of groups.entries()) {
    const primary = group.regs[0];
    const isTeam = Boolean(group.matchedTeam || group.teamDisplayName);
    const memberIds = new Set(group.regs.map((r) => r.studentId));
    if (group.matchedTeam) {
      for (const m of group.matchedTeam.members) {
        memberIds.add(m.studentId);
      }
    }

    const earliestRegisteredAt = group.regs.reduce(
      (min, r) => (r.registeredAt < min ? r.registeredAt : min),
      primary.registeredAt,
    );
    const selectedWeekStart = getWeekStartIso(selectedDate);
    const bounds = getFollowUpDateBounds(
      earliestRegisteredAt,
      primary.hackathon?.eventStartDate,
      primary.hackathon?.eventEndDate,
      selectedDate,
    );
    const inWindowForDate =
      selectedWeekStart >= getWeekStartIso(bounds.startDate) &&
      selectedWeekStart <= getWeekStartIso(bounds.endDate);

    const logs = dailyCheckins
      .filter((c) => {
        if (c.hackathonId !== primary.hackathonId) return false;
        if (group.matchedTeam && c.teamId === group.matchedTeam.id) return true;
        if (c.soloStudentId && memberIds.has(c.soloStudentId)) return true;
        return memberIds.has(c.submittedBy);
      })
      .sort((a, b) => b.checkinDate.localeCompare(a.checkinDate));

    const dateCheckin =
      logs.find((l) => getWeekStartIso(l.checkinDate) === selectedWeekStart) ??
      null;
    const latestCheckin = logs[0] ?? null;

    const participantNames = group.matchedTeam
      ? group.matchedTeam.members
          .filter((m) => m.status === "accepted")
          .map((m) => m.fullName)
      : group.regs.map((r) => r.student?.fullName ?? "Student");

    const regNumbers = group.matchedTeam
      ? group.matchedTeam.members
          .filter((m) => m.status === "accepted")
          .map((m) => m.registerNumber)
      : group.regs.map((r) => r.student?.registerNumber ?? "—");

    const participantLabel = isTeam
      ? group.teamDisplayName ?? "Team"
      : participantNames[0] ?? "Student";

    const participantSubtext = isTeam
      ? `${participantNames.join(", ")} (${regNumbers.join(", ")})`
      : `${primary.student?.studentUid ? `${primary.student.studentUid} · ` : ""}${regNumbers[0] ?? "—"}`;

    const cohortLabel = `Y${primary.academicYearSnapshot} · S${primary.semesterSnapshot}`;
    const guideName =
      group.regs.find((r) => r.projectGuide?.fullName)?.projectGuide?.fullName ??
      null;

    if (q) {
      const haystacks = [
        participantLabel,
        participantSubtext,
        primary.hackathon?.title ?? "",
        guideName ?? "",
        latestCheckin?.writtenStatement ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystacks.includes(q)) continue;
    }

    rows.push({
      key,
      hackathonId: primary.hackathonId,
      hackathonTitle: primary.hackathon?.title ?? "Competition",
      isTeam,
      teamName: group.teamDisplayName,
      participantLabel,
      participantSubtext,
      cohortLabel,
      guideName,
      startDate: bounds.startDate,
      endDate: bounds.endDate,
      inWindowForDate,
      logs,
      dateCheckin,
      latestCheckin,
    });
  }

  return rows;
}

export function AdminDailyFollowUpPanel({
  registrations,
  teams,
  dailyCheckins,
  isLoading,
  isError,
  error,
  onRefresh,
  search,
  hackathonFilter,
  yearFilter,
  semesterFilter,
}: AdminDailyFollowUpPanelProps) {
  const todayIso = getLocalTodayIsoDate();
  const currentWeekStart = getWeekStartIso(todayIso);
  const [selectedDate, setSelectedDate] = React.useState(todayIso);
  const selectedWeekStart = getWeekStartIso(selectedDate);
  const selectedWeekEnd = getWeekEndIso(selectedWeekStart);
  const [filterMode, setFilterMode] =
    React.useState<FollowUpFilterMode>("all");
  const [expandedRowKeys, setExpandedRowKeys] = React.useState<Set<string>>(
    () => new Set(),
  );

  const toggleExpanded = (key: string) => {
    setExpandedRowKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allFollowUpRows = React.useMemo(
    () =>
      buildFollowUpRows(
        registrations,
        teams,
        dailyCheckins,
        selectedDate,
        hackathonFilter,
        yearFilter,
        semesterFilter,
        search,
      ),
    [
      registrations,
      teams,
      dailyCheckins,
      selectedDate,
      hackathonFilter,
      yearFilter,
      semesterFilter,
      search,
    ],
  );

  const visibleRows = React.useMemo(() => {
    return allFollowUpRows.filter((row) => {
      if (filterMode === "checked_in") return Boolean(row.dateCheckin);
      if (filterMode === "missing")
        return row.inWindowForDate && !row.dateCheckin;
      const target = row.dateCheckin ?? row.latestCheckin;
      if (filterMode === "ppt_submitted")
        return target?.pptStatus === "submitted";
      if (filterMode === "ppt_in_progress")
        return target?.pptStatus === "in_progress";
      if (filterMode === "ppt_not_submitted")
        return !target || target.pptStatus === "not_submitted";
      if (filterMode === "blocked") return target?.projectStage === "blocked";
      return true;
    });
  }, [allFollowUpRows, filterMode]);

  const checkedInOnDateCount = allFollowUpRows.filter(
    (r) => r.dateCheckin,
  ).length;
  const missingOnDateCount = allFollowUpRows.filter(
    (r) => r.inWindowForDate && !r.dateCheckin,
  ).length;
  const pptSubmittedCount = allFollowUpRows.filter(
    (r) => (r.dateCheckin ?? r.latestCheckin)?.pptStatus === "submitted",
  ).length;

  if (isLoading) {
    return (
      <Card padding="lg" className="text-center text-sm text-secondary-text">
        Loading weekly progress and PPT check-ins...
      </Card>
    );
  }

  if (isError) {
    return (
      <Card padding="none" className="border-rose-200 bg-rose-50/50">
        <EmptyState
          className="py-10"
          icon={AlertCircle}
          tone="rose"
          title="Unable to load weekly follow-up check-ins."
          description={
            error instanceof Error
              ? error.message
              : "Please refresh the page or try again."
          }
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onRefresh}
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card padding="sm" className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
            Tracked Entries
          </p>
          <p className="font-serif text-2xl font-medium text-primary tabular-nums">
            {allFollowUpRows.length}
          </p>
        </Card>
        <Card padding="sm" className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
            Checked In (Wk of {formatShortDate(selectedWeekStart)})
          </p>
          <p className="font-serif text-2xl font-medium text-emerald-700 tabular-nums">
            {checkedInOnDateCount}
          </p>
        </Card>
        <Card padding="sm" className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
            PPT Submitted
          </p>
          <p className="font-serif text-2xl font-medium text-primary tabular-nums">
            {pptSubmittedCount}
          </p>
        </Card>
        <Card padding="sm" className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
            Pending (Wk of {formatShortDate(selectedWeekStart)})
          </p>
          <p className="font-serif text-2xl font-medium text-amber-700 tabular-nums">
            {missingOnDateCount}
          </p>
        </Card>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-48">
            <Input
              label="Inspect Week (Pick Date)"
              type="date"
              value={selectedDate}
              max={todayIso}
              onChange={(e) => setSelectedDate(e.target.value || todayIso)}
              className="h-9 text-xs"
            />
          </div>
          <div className="pb-1">
            <Badge variant="violet" className="whitespace-nowrap">
              Wk of {formatShortDate(selectedWeekStart)} –{" "}
              {formatShortDate(selectedWeekEnd)}
            </Badge>
          </div>
          {selectedWeekStart !== currentWeekStart && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setSelectedDate(todayIso)}
            >
              Jump to This Week
            </Button>
          )}
          <div className="w-56">
            <Select
              label="Filter Status"
              value={filterMode}
              onChange={(e) =>
                setFilterMode(e.target.value as FollowUpFilterMode)
              }
              options={[
                { value: "all", label: "All tracked entries" },
                { value: "missing", label: "Missing weekly check-in" },
                { value: "checked_in", label: "Checked in this week" },
                { value: "ppt_submitted", label: "PPT Submitted" },
                { value: "ppt_in_progress", label: "PPT Preparing" },
                { value: "ppt_not_submitted", label: "PPT Not Submitted / Pending" },
                { value: "blocked", label: "Blocked / Needs Guide Support" },
              ]}
              className="h-9 text-xs"
            />
          </div>
        </div>

        <Button type="button" variant="secondary" size="sm" onClick={onRefresh}>
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Refresh Status
        </Button>
      </div>

      {visibleRows.length === 0 ? (
        <Card padding="none">
          <EmptyState
            className="py-10"
            icon={FileText}
            tone="emerald"
            title={
              allFollowUpRows.length === 0
                ? "No active hackathon participants to follow yet."
                : "No entries match this weekly follow-up filter."
            }
            description="Once students register for hackathons and submit weekly PPT confirmations and project status check-ins, they will appear clearly here."
          />
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div
            tabIndex={0}
            role="region"
            aria-label="Weekly student follow-up and PPT status table"
            className="overflow-x-auto"
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-background/70 text-secondary-text">
                  <th className="py-3 px-4 font-semibold">Team / Student</th>
                  <th className="py-3 px-3 font-semibold">Competition</th>
                  <th className="py-3 px-3 font-semibold">
                    Wk of {formatShortDate(selectedWeekStart)} Check-In
                  </th>
                  <th className="py-3 px-3 font-semibold">PPT Status</th>
                  <th className="py-3 px-3 font-semibold">Project Status &amp; Statement</th>
                  <th className="py-3 px-4 font-semibold text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleRows.map((row) => {
                  const displayCheckin = row.dateCheckin ?? row.latestCheckin;
                  const isExpanded = expandedRowKeys.has(row.key);
                  return (
                    <React.Fragment key={row.key}>
                      <tr className="hover:bg-background/50 transition-colors align-top">
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-primary">
                              {row.participantLabel}
                            </span>
                            {row.isTeam ? (
                              <Badge variant="violet" className="gap-1">
                                <Users className="w-3 h-3" aria-hidden="true" />
                                Team
                              </Badge>
                            ) : (
                              <Badge variant="default">Solo</Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-secondary-text mt-0.5 max-w-xs break-words">
                            {row.participantSubtext}
                          </p>
                          <p className="text-[11px] font-mono text-secondary-text mt-0.5">
                            {row.cohortLabel}
                            {row.guideName ? ` · Guide: ${row.guideName}` : ""}
                          </p>
                        </td>

                        <td className="py-3 px-3">
                          <p className="font-medium text-primary">
                            {row.hackathonTitle}
                          </p>
                          <p className="text-[11px] text-secondary-text flex items-center gap-1 mt-0.5 whitespace-nowrap">
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            {formatShortDate(row.startDate)} –{" "}
                            {formatShortDate(row.endDate)}
                          </p>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {row.dateCheckin ? (
                            <div className="space-y-0.5">
                              <Badge variant="success" className="gap-1">
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                Updated
                              </Badge>
                              <p className="text-[11px] text-secondary-text">
                                By{" "}
                                {row.dateCheckin.updatedByName ||
                                  row.dateCheckin.submittedByName}
                              </p>
                            </div>
                          ) : row.inWindowForDate ? (
                            <Badge variant="warning" className="gap-1">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              Pending
                            </Badge>
                          ) : (
                            <Badge variant="default">Outside Window</Badge>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {displayCheckin ? (
                            <div className="space-y-0.5">
                              <Badge
                                variant={
                                  PPT_STATUS_BADGE_VARIANT[displayCheckin.pptStatus]
                                }
                              >
                                {formatPptStatusLabel(
                                  displayCheckin.pptStatus,
                                  true,
                                )}
                              </Badge>
                              {!row.dateCheckin && (
                                <p className="text-[10px] text-secondary-text">
                                  As of Wk of{" "}
                                  {formatShortDate(
                                    getWeekStartIso(displayCheckin.checkinDate),
                                  )}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-secondary-text">Not reported</span>
                          )}
                        </td>

                        <td className="py-3 px-3 max-w-md">
                          {displayCheckin ? (
                            <div className="space-y-1">
                              {displayCheckin.projectStage && (
                                <Badge
                                  variant={
                                    PROJECT_STAGE_BADGE_VARIANT[
                                      displayCheckin.projectStage
                                    ]
                                  }
                                >
                                  {formatProjectStageLabel(
                                    displayCheckin.projectStage,
                                  )}
                                </Badge>
                              )}
                              {displayCheckin.writtenStatement && (
                                <p className="text-xs text-primary leading-relaxed break-words">
                                  {displayCheckin.writtenStatement}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-secondary-text">
                              No progress update submitted yet.
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={row.logs.length === 0}
                            onClick={() => toggleExpanded(row.key)}
                          >
                            <History className="w-3.5 h-3.5" aria-hidden="true" />
                            {isExpanded
                              ? "Hide"
                              : `Logs (${row.logs.length})`}
                          </Button>
                        </td>
                      </tr>

                      {isExpanded && row.logs.length > 0 && (
                        <tr className="bg-muted/35">
                          <td colSpan={6} className="px-6 py-3">
                            <div className="space-y-2">
                              <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
                                Weekly Follow-Up Timeline ({row.logs.length}{" "}
                                {row.logs.length === 1 ? "week" : "weeks"})
                              </p>
                              <ul className="space-y-1.5">
                                {row.logs.map((log) => (
                                  <li
                                    key={log.id}
                                    className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs"
                                  >
                                    <div className="space-y-1 min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono font-semibold text-primary">
                                          Wk of{" "}
                                          {formatShortDate(
                                            getWeekStartIso(log.checkinDate),
                                          )}
                                        </span>
                                        <Badge
                                          variant={
                                            PPT_STATUS_BADGE_VARIANT[log.pptStatus]
                                          }
                                        >
                                          {formatPptStatusLabel(
                                            log.pptStatus,
                                            true,
                                          )}
                                        </Badge>
                                        {log.projectStage && (
                                          <Badge
                                            variant={
                                              PROJECT_STAGE_BADGE_VARIANT[
                                                log.projectStage
                                              ]
                                            }
                                          >
                                            {formatProjectStageLabel(
                                              log.projectStage,
                                            )}
                                          </Badge>
                                        )}
                                      </div>
                                      {log.writtenStatement && (
                                        <p className="text-primary leading-relaxed break-words">
                                          {log.writtenStatement}
                                        </p>
                                      )}
                                    </div>
                                    <span className="text-[11px] text-secondary-text shrink-0">
                                      By {log.updatedByName || log.submittedByName}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
