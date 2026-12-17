import * as React from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { ExportFormatSelector } from "@/components/shared/export-format-selector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalShell } from "@/components/ui/modal-shell";
import { Select } from "@/components/ui/select";
import type { ExportFormat, ExportTableSection } from "@/lib/export-utils";
import {
  exportTabularReport,
  getExportSubmitLabel,
  getFilenameHelperText,
} from "@/lib/tabular-export";
import { formatShortDate } from "@/lib/utils";
import type { HackathonRegistrationRecord } from "@/features/hackathons/types";
import type { HackathonTeam } from "@/features/teams/types";
import type { DailyCheckinRecord } from "@/features/tracking/types";
import {
  classifyStudentRegistration,
  formatPptStatusLabel,
  formatProjectStageLabel,
  listCheckinsForRegistration,
  toIsoCalendarDate,
} from "@/features/tracking/utils";
import type { StudentProfile } from "@/types/academic";

export type StudentReportPreset = "complete" | "registrations" | "daily_logs";
export type StudentParticipationTypeScope = "all" | "solo" | "team";
export type StudentStatusScope = "active" | "all" | "registered" | "completed";

export interface StudentRegistrationExportModalProps {
  open: boolean;
  onClose: () => void;
  student: StudentProfile;
  registrations: readonly HackathonRegistrationRecord[];
  teams: readonly HackathonTeam[];
  dailyCheckins?: readonly DailyCheckinRecord[];
  onExported: (summary: { registrationCount: number; filename: string }) => void;
}

/**
 * Student-facing report generator allowing filtered Excel (.xlsx) and PDF (.pdf)
 * downloads covering Solo/Team participation, project guides, and daily PPT/status check-ins.
 */
export function StudentRegistrationExportModal({
  open,
  onClose,
  student,
  registrations,
  teams,
  dailyCheckins = [],
  onExported,
}: StudentRegistrationExportModalProps) {
  const defaultBase = React.useMemo(() => {
    const idSlug = (student.studentUid || student.registerNumber || "student")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-");
    const today = new Date().toISOString().slice(0, 10);
    return `${idSlug}-participation-report-${today}`;
  }, [student.studentUid, student.registerNumber]);

  const [reportPreset, setReportPreset] =
    React.useState<StudentReportPreset>("complete");
  const [participationType, setParticipationType] =
    React.useState<StudentParticipationTypeScope>("all");
  const [hackathonId, setHackathonId] = React.useState<string>("all");
  const [statusScope, setStatusScope] =
    React.useState<StudentStatusScope>("active");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>("pdf");
  const [includeTeams, setIncludeTeams] = React.useState(true);
  const [includeDailyLogs, setIncludeDailyLogs] = React.useState(true);
  const [filename, setFilename] = React.useState(defaultBase);

  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setReportPreset("complete");
      setParticipationType("all");
      setHackathonId("all");
      setStatusScope("active");
      setDateFrom("");
      setDateTo("");
      setExportFormat("pdf");
      setIncludeTeams(true);
      setIncludeDailyLogs(true);
      setFilename(defaultBase);
    }
  }

  const hackathonOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const reg of registrations) {
      if (reg.hackathon?.id && reg.hackathon.title) {
        map.set(reg.hackathon.id, reg.hackathon.title);
      }
    }
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [registrations]);

  const classifiedFilteredRegistrations = React.useMemo(() => {
    return registrations
      .map((reg) => ({
        reg,
        ...classifyStudentRegistration(reg, teams, student.id),
      }))
      .filter(({ reg, participationKind }) => {
        if (hackathonId !== "all" && reg.hackathonId !== hackathonId) {
          return false;
        }
        if (
          participationType !== "all" &&
          participationKind !== participationType
        ) {
          return false;
        }
        if (statusScope === "active") {
          if (reg.registrationStatus === "cancelled") return false;
        } else if (statusScope !== "all" && reg.registrationStatus !== statusScope) {
          return false;
        }
        if (dateFrom || dateTo) {
          const regDay = toIsoCalendarDate(reg.registeredAt) ?? "";
          if (dateFrom && regDay < dateFrom) return false;
          if (dateTo && regDay > dateTo) return false;
        }
        return true;
      });
  }, [
    registrations,
    teams,
    student.id,
    hackathonId,
    participationType,
    statusScope,
    dateFrom,
    dateTo,
  ]);

  const matchingDailyLogs = React.useMemo(() => {
    const seenIds = new Set<string>();
    const collected: Array<{
      log: DailyCheckinRecord;
      participationKind: "solo" | "team";
      teamDisplayName: string | null;
    }> = [];

    for (const { reg, participationKind, team, teamDisplayName } of classifiedFilteredRegistrations) {
      const logs = listCheckinsForRegistration(
        dailyCheckins,
        reg.hackathonId,
        student.id,
        team?.id ?? null,
      );
      for (const log of logs) {
        if (seenIds.has(log.id)) continue;
        if (dateFrom && log.checkinDate < dateFrom) continue;
        if (dateTo && log.checkinDate > dateTo) continue;
        seenIds.add(log.id);
        collected.push({ log, participationKind, teamDisplayName });
      }
    }

    return collected.sort((a, b) =>
      b.log.checkinDate.localeCompare(a.log.checkinDate),
    );
  }, [classifiedFilteredRegistrations, dailyCheckins, student.id, dateFrom, dateTo]);

  const matchingTeams = React.useMemo(() => {
    const allowedHackathons = new Set(
      classifiedFilteredRegistrations.map((item) => item.reg.hackathonId),
    );
    return teams.filter((team) => {
      if (hackathonId !== "all" && team.hackathonId !== hackathonId) return false;
      if (participationType === "solo") return false;
      return allowedHackathons.size === 0 || allowedHackathons.has(team.hackathonId);
    });
  }, [teams, classifiedFilteredRegistrations, hackathonId, participationType]);

  const hasInvalidDateRange = Boolean(dateFrom && dateTo) && dateFrom > dateTo;

  const canSubmit =
    !hasInvalidDateRange &&
    (reportPreset === "daily_logs"
      ? matchingDailyLogs.length > 0
      : classifiedFilteredRegistrations.length > 0);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;

    const sheets: ExportTableSection[] = [];

    if (reportPreset !== "daily_logs") {
      sheets.push({
        name: "Participation Summary",
        headers: [
          "S.No",
          "Type",
          "Competition",
          "Team Name",
          "Project Guide",
          "Reg. Status",
          "PPT Status",
          "Latest Project Status",
          "Event Start Date",
          "Event End Date",
          "Reg. Start Date",
          "Reg. End Date",
          "Registered Date",
        ],
        rows: classifiedFilteredRegistrations.map(
          ({ reg, participationKind, team, teamDisplayName }, idx) => {
            const logs = listCheckinsForRegistration(
              dailyCheckins,
              reg.hackathonId,
              student.id,
              team?.id ?? null,
            );
            const latest = logs[0];
            const projectStatusSummary = latest
              ? latest.projectStage && latest.writtenStatement
                ? `${formatProjectStageLabel(latest.projectStage)} — ${latest.writtenStatement}`
                : latest.projectStage
                  ? formatProjectStageLabel(latest.projectStage)
                  : latest.writtenStatement || "—"
              : "No update yet";

            return [
              idx + 1,
              participationKind === "team" ? "Team" : "Solo",
              reg.hackathon?.title ?? "Competition",
              teamDisplayName ?? "Solo",
              reg.projectGuide?.fullName ?? "—",
              reg.registrationStatus,
              latest ? formatPptStatusLabel(latest.pptStatus, true) : "Pending",
              projectStatusSummary,
              reg.hackathon?.eventStartDate
                ? formatShortDate(reg.hackathon.eventStartDate)
                : "—",
              reg.hackathon?.eventEndDate
                ? formatShortDate(reg.hackathon.eventEndDate)
                : "—",
              reg.hackathon?.registrationStart
                ? formatShortDate(reg.hackathon.registrationStart)
                : "—",
              reg.hackathon?.registrationDeadline
                ? formatShortDate(reg.hackathon.registrationDeadline)
                : "—",
              formatShortDate(reg.registeredAt),
            ];
          },
        ),
      });
    }

    if (
      (reportPreset === "daily_logs" ||
        (reportPreset === "complete" && includeDailyLogs)) &&
      matchingDailyLogs.length > 0
    ) {
      sheets.push({
        name: "Daily PPT & Progress",
        headers: [
          "S.No",
          "Date",
          "Competition",
          "Type",
          "Team Name",
          "PPT Confirmed",
          "Project Stage",
          "Written Statement",
          "Updated By",
        ],
        rows: matchingDailyLogs.map(
          ({ log, participationKind, teamDisplayName }, idx) => [
            idx + 1,
            formatShortDate(log.checkinDate),
            log.hackathonTitle,
            participationKind === "team" ? "Team" : "Solo",
            log.teamName ?? teamDisplayName ?? "Solo",
            formatPptStatusLabel(log.pptStatus, true),
            log.projectStage ? formatProjectStageLabel(log.projectStage) : "—",
            log.writtenStatement ?? "—",
            log.updatedByName || log.submittedByName,
          ],
        ),
      });
    }

    if (
      reportPreset === "complete" &&
      includeTeams &&
      matchingTeams.length > 0
    ) {
      sheets.push({
        name: "My Teams",
        headers: [
          "Team Name",
          "Competition",
          "Team Status",
          "My Role",
          "Invite Status",
          "Members",
          "Created Date",
        ],
        rows: matchingTeams.map((team) => [
          team.name,
          team.hackathonTitle,
          team.status === "locked" ? "Locked" : "Forming",
          team.myRole === "leader" ? "Leader" : "Member",
          team.myStatus === "accepted" ? "Accepted" : "Pending",
          team.members
            .map((m) => `${m.fullName} (${m.registerNumber})`)
            .join(", "),
          formatShortDate(team.createdAt),
        ]),
      });
    }

    const result = exportTabularReport({
      filenameBase: filename,
      fallbackBaseName: defaultBase,
      format: exportFormat,
      sections: sheets,
      pdfOptions: {
        title: `${student.fullName} - Hackathon Participation Report`,
        subtitle: `ID: ${student.studentUid || student.registerNumber} | ${student.department} (${student.academicYear}) | Scope: ${participationType.toUpperCase()} · ${statusScope}`,
        generatedBy: `Student Portal (${student.registerNumber})`,
      },
    });
    onExported({
      registrationCount: classifiedFilteredRegistrations.length,
      filename: result.filesLabel,
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabel="Download Hackathon Participation Report"
      maxWidthClassName="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
        <div className="pr-8 border-b border-border pb-3.5 space-y-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Participation Report · PDF &amp; Excel
          </div>
          <h2 className="font-serif text-xl font-medium text-primary">
            Download Participation Report
          </h2>
          <p className="text-xs text-secondary-text">
            Filter Solo or Team participations, competition scope, and daily PPT/status check-ins in one simple report.
          </p>
        </div>

        <div className="space-y-3.5">
          <ExportFormatSelector value={exportFormat} onChange={setExportFormat} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Report Type"
              options={[
                {
                  value: "complete",
                  label: "Complete Participation Report",
                },
                {
                  value: "registrations",
                  label: "Registrations Summary Only",
                },
                {
                  value: "daily_logs",
                  label: "Daily PPT & Project Logs Only",
                },
              ]}
              value={reportPreset}
              onChange={(e) =>
                setReportPreset(e.target.value as StudentReportPreset)
              }
            />

            <Select
              label="Participation Type"
              options={[
                { value: "all", label: "All (Solo & Team)" },
                { value: "solo", label: "Solo only" },
                { value: "team", label: "Team only" },
              ]}
              value={participationType}
              onChange={(e) =>
                setParticipationType(
                  e.target.value as StudentParticipationTypeScope,
                )
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Competition"
              options={[
                { value: "all", label: "All competitions" },
                ...hackathonOptions,
              ]}
              value={hackathonId}
              onChange={(e) => setHackathonId(e.target.value)}
            />

            <Select
              label="Registration Status"
              options={[
                { value: "active", label: "Active & completed only" },
                { value: "registered", label: "Registered only" },
                { value: "completed", label: "Completed only" },
                { value: "all", label: "All (including cancelled)" },
              ]}
              value={statusScope}
              onChange={(e) =>
                setStatusScope(e.target.value as StudentStatusScope)
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="From Date (Optional)"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <Input
              label="To Date (Optional)"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              error={
                hasInvalidDateRange
                  ? "End date must be on or after start date."
                  : undefined
              }
            />
          </div>

          {reportPreset === "complete" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-start gap-2.5 rounded-md border border-border bg-background/60 px-3 py-2.5 text-xs cursor-pointer hover:border-primary/30">
                <input
                  id="export-include-daily-logs"
                  name="includeDailyLogs"
                  type="checkbox"
                  checked={includeDailyLogs}
                  onChange={(e) => setIncludeDailyLogs(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
                />
                <span>
                  <span className="block font-medium text-primary">
                    Daily PPT &amp; Status Logs
                  </span>
                  <span className="text-secondary-text tabular-nums">
                    {matchingDailyLogs.length} check-ins
                  </span>
                </span>
              </label>

              {matchingTeams.length > 0 && (
                <label className="flex items-start gap-2.5 rounded-md border border-border bg-background/60 px-3 py-2.5 text-xs cursor-pointer hover:border-primary/30">
                  <input
                    id="export-include-my-teams"
                    name="includeTeams"
                    type="checkbox"
                    checked={includeTeams}
                    onChange={(e) => setIncludeTeams(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
                  />
                  <span>
                    <span className="block font-medium text-primary">
                      Include My Teams Roster
                    </span>
                    <span className="text-secondary-text tabular-nums">
                      {matchingTeams.length}{" "}
                      {matchingTeams.length === 1 ? "team" : "teams"}
                    </span>
                  </span>
                </label>
              )}
            </div>
          )}

          <Input
            label="File Name"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            helperText={getFilenameHelperText(exportFormat)}
          />
        </div>

        <div className="rounded-md border border-border bg-muted/45 px-3.5 py-2.5 text-xs text-secondary-text flex flex-wrap items-center justify-between gap-2">
          <span>Included in report:</span>
          <span className="font-mono font-medium text-primary tabular-nums">
            {reportPreset === "daily_logs"
              ? `${matchingDailyLogs.length} daily check-ins`
              : `${classifiedFilteredRegistrations.length} registrations · ${matchingDailyLogs.length} check-ins`}
          </span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={!canSubmit}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {getExportSubmitLabel(exportFormat)}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
