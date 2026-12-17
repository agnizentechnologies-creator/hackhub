import * as React from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { ExportFormatSelector } from "@/components/shared/export-format-selector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalShell } from "@/components/ui/modal-shell";
import { Select } from "@/components/ui/select";
import type { ExportFormat } from "@/lib/export-utils";
import {
  exportTabularReport,
  getExportSubmitLabel,
  getFilenameHelperText,
} from "@/lib/tabular-export";
import { formatShortDate } from "@/lib/utils";
import {
  REGISTRATION_STATUSES,
  type AdminRegistrationRecord,
} from "@/features/hackathons/types";
import type { HackathonTeam } from "@/features/teams/types";
import type { AdminDailyCheckinRecord } from "@/features/tracking/types";
import {
  ACADEMIC_YEARS,
  ALL_SEMESTERS,
  YEAR_SEMESTERS,
  type AcademicYear,
} from "@/types/academic";
import {
  buildParticipationExportSections,
  type ExportTemplate,
  type TeamGroupingMode,
} from "../participation-export-builder";

export interface ParticipationExportModalProps {
  open: boolean;
  onClose: () => void;
  departmentName: string;
  departmentCode: string;
  registrations: readonly AdminRegistrationRecord[];
  teams: readonly HackathonTeam[];
  dailyCheckins?: readonly AdminDailyCheckinRecord[];
  hackathonOptions: ReadonlyArray<{ value: string; label: string }>;
  initialHackathonId: string;
  initialStatusFilter: string;
  initialYearFilter?: string;
  initialSemesterFilter?: string;
  onExported: (summary: {
    registrationCount: number;
    teamRowCount: number;
    filename: string;
  }) => void;
}

function buildDefaultFilename(
  departmentCode: string,
  hackathonId: string,
  hackathonOptions: ReadonlyArray<{ value: string; label: string }>,
): string {
  const today = new Date().toISOString().slice(0, 10);
  const dept = departmentCode.toLowerCase();
  if (hackathonId !== "all") {
    const title = hackathonOptions.find((opt) => opt.value === hackathonId)?.label;
    const slug = (title ?? "competition")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28);
    return `${dept}-${slug}-registrations-${today}`;
  }
  return `${dept}-registered-details-${today}`;
}

function toDateInputKey(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed.slice(0, 10);
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Structured form modal for configuring and downloading department registrations
 * and team rosters in Excel (.xlsx) and/or PDF (.pdf) format.
 */
export function ParticipationExportModal({
  open,
  onClose,
  departmentName,
  departmentCode,
  registrations,
  teams,
  dailyCheckins = [],
  hackathonOptions,
  initialHackathonId,
  initialStatusFilter,
  initialYearFilter = "all",
  initialSemesterFilter = "all",
  onExported,
}: ParticipationExportModalProps) {
  const [hackathonId, setHackathonId] = React.useState(initialHackathonId);
  const [statusScope, setStatusScope] = React.useState(initialStatusFilter);
  const [yearScope, setYearScope] = React.useState(initialYearFilter);
  const [semesterScope, setSemesterScope] = React.useState(initialSemesterFilter);
  const [regDateFrom, setRegDateFrom] = React.useState("");
  const [regDateTo, setRegDateTo] = React.useState("");
  const [template, setTemplate] = React.useState<ExportTemplate>("full");
  const [teamGrouping, setTeamGrouping] = React.useState<TeamGroupingMode>("grouped");
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>("xlsx");
  const [includeRegistrations, setIncludeRegistrations] = React.useState(true);
  const [includeTeams, setIncludeTeams] = React.useState(false);
  const [includeDailyCheckins, setIncludeDailyCheckins] = React.useState(false);
  const [filename, setFilename] = React.useState(() =>
    buildDefaultFilename(departmentCode, initialHackathonId, hackathonOptions),
  );
  const [wasManuallyRenamed, setWasManuallyRenamed] = React.useState(false);

  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setHackathonId(initialHackathonId);
      setStatusScope(initialStatusFilter);
      setYearScope(initialYearFilter);
      setSemesterScope(initialSemesterFilter);
      setRegDateFrom("");
      setRegDateTo("");
      setTemplate("full");
      setTeamGrouping("grouped");
      setExportFormat("xlsx");
      setIncludeRegistrations(true);
      setIncludeTeams(false);
      setIncludeDailyCheckins(false);
      setWasManuallyRenamed(false);
      setFilename(
        buildDefaultFilename(departmentCode, initialHackathonId, hackathonOptions),
      );
    }
  }

  const semesterOptions = React.useMemo(() => {
    if (yearScope !== "all") {
      const yearLabel = ACADEMIC_YEARS[Number(yearScope) - 1] as
        | AcademicYear
        | undefined;
      if (yearLabel && YEAR_SEMESTERS[yearLabel]) {
        return YEAR_SEMESTERS[yearLabel].map((label) => ({
          value: String((ALL_SEMESTERS as readonly string[]).indexOf(label) + 1),
          label,
        }));
      }
    }
    return ALL_SEMESTERS.map((label, idx) => ({
      value: String(idx + 1),
      label,
    }));
  }, [yearScope]);

  const handleYearScopeChange = (nextYear: string) => {
    setYearScope(nextYear);
    if (nextYear !== "all") {
      const yearLabel = ACADEMIC_YEARS[Number(nextYear) - 1] as
        | AcademicYear
        | undefined;
      if (yearLabel && semesterScope !== "all") {
        const validSemNums = YEAR_SEMESTERS[yearLabel].map((s) =>
          String((ALL_SEMESTERS as readonly string[]).indexOf(s) + 1),
        );
        if (!validSemNums.includes(semesterScope)) {
          setSemesterScope("all");
        }
      }
    }
  };

  const matchingRegistrations = React.useMemo(() => {
    return registrations.filter((reg) => {
      if (hackathonId !== "all" && reg.hackathonId !== hackathonId) {
        return false;
      }
      if (statusScope === "active") {
        if (reg.registrationStatus === "cancelled") return false;
      } else if (
        statusScope !== "all" &&
        reg.registrationStatus !== statusScope
      ) {
        return false;
      }
      if (yearScope !== "all" && String(reg.academicYearSnapshot) !== yearScope) {
        return false;
      }
      if (
        semesterScope !== "all" &&
        String(reg.semesterSnapshot) !== semesterScope
      ) {
        return false;
      }
      if (regDateFrom || regDateTo) {
        const regDay = toDateInputKey(reg.registeredAt);
        if (regDateFrom && regDay < regDateFrom) return false;
        if (regDateTo && regDay > regDateTo) return false;
      }
      return true;
    });
  }, [
    registrations,
    hackathonId,
    statusScope,
    yearScope,
    semesterScope,
    regDateFrom,
    regDateTo,
  ]);

  const matchingTeams = React.useMemo(() => {
    return teams.filter((team) => {
      if (hackathonId !== "all" && team.hackathonId !== hackathonId) {
        return false;
      }
      if (
        yearScope !== "all" &&
        !team.members.some((m) => String(m.academicYear) === yearScope)
      ) {
        return false;
      }
      if (
        semesterScope !== "all" &&
        !team.members.some((m) => String(m.semester) === semesterScope)
      ) {
        return false;
      }
      return true;
    });
  }, [teams, hackathonId, yearScope, semesterScope]);

  const matchingDailyCheckins = React.useMemo(() => {
    return dailyCheckins.filter((entry) => {
      if (hackathonId !== "all" && entry.hackathonId !== hackathonId) {
        return false;
      }
      if (yearScope !== "all" && String(entry.academicYear) !== yearScope) {
        return false;
      }
      if (semesterScope !== "all" && String(entry.semester) !== semesterScope) {
        return false;
      }
      if (regDateFrom && entry.checkinDate < regDateFrom) return false;
      if (regDateTo && entry.checkinDate > regDateTo) return false;
      return true;
    });
  }, [dailyCheckins, hackathonId, yearScope, semesterScope, regDateFrom, regDateTo]);

  const builtExport = React.useMemo(
    () =>
      buildParticipationExportSections({
        departmentName,
        registrations: matchingRegistrations,
        teams: matchingTeams,
        allTeams: teams,
        dailyCheckins: matchingDailyCheckins,
        yearScope,
        semesterScope,
        template,
        teamGrouping,
        includeRegistrations,
        includeTeams,
        includeDailyCheckins,
      }),
    [
      departmentName,
      matchingRegistrations,
      matchingTeams,
      teams,
      matchingDailyCheckins,
      yearScope,
      semesterScope,
      template,
      teamGrouping,
      includeRegistrations,
      includeTeams,
      includeDailyCheckins,
    ],
  );

  const hasInvalidDateRange =
    Boolean(regDateFrom && regDateTo) && regDateFrom > regDateTo;
  const hasSelectedSheet =
    includeRegistrations || includeTeams || includeDailyCheckins;
  const totalExportRows =
    (includeRegistrations ? builtExport.registrationEntryCount : 0) +
    (includeTeams ? builtExport.teamRowCount : 0) +
    (includeDailyCheckins ? builtExport.dailyCheckinCount : 0);

  const handleHackathonChange = (nextHackathonId: string) => {
    setHackathonId(nextHackathonId);
    if (!wasManuallyRenamed) {
      setFilename(
        buildDefaultFilename(departmentCode, nextHackathonId, hackathonOptions),
      );
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hasInvalidDateRange || !hasSelectedSheet || totalExportRows === 0) return;

    const selectedCompetition =
      hackathonId === "all"
        ? "All department competitions"
        : hackathonOptions.find((opt) => opt.value === hackathonId)?.label ??
          "Selected competition";

    const dateRangeLabel =
      regDateFrom || regDateTo
        ? ` | Registered: ${regDateFrom ? formatShortDate(regDateFrom) : "Start"} - ${regDateTo ? formatShortDate(regDateTo) : "Latest"}`
        : "";

    const result = exportTabularReport({
      filenameBase: filename,
      fallbackBaseName: "hackhub-registrations",
      format: exportFormat,
      sections: builtExport.sections,
      pdfOptions: {
        title:
          template === "attendance"
            ? `${departmentName} - Attendance & Check-In Sheet`
            : `${departmentName} - Participation Ledger`,
        subtitle: `Competition: ${selectedCompetition} | Status: ${statusScope} | Year: ${yearScope === "all" ? "All" : `Year ${yearScope}`} | Sem: ${semesterScope === "all" ? "All" : `Sem ${semesterScope}`}${dateRangeLabel} | View: ${teamGrouping === "grouped" ? "Grouped by Team" : "Individual Rows"}`,
        generatedBy: `${departmentName} (${departmentCode}) Admin Console`,
      },
    });
    onExported({
      registrationCount: includeRegistrations ? builtExport.registrationEntryCount : 0,
      teamRowCount: includeTeams ? builtExport.teamRowCount : 0,
      filename: result.filesLabel,
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabel="Download Registered Details Excel or PDF"
      maxWidthClassName="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
        <div className="pr-8 border-b border-border pb-3.5 space-y-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Excel (.xlsx) &amp; PDF (.pdf) Export
          </div>
          <h2 className="font-serif text-xl font-medium text-primary">
            Download Registered Details
          </h2>
          <p className="text-xs text-secondary-text">
            Choose format, competition filters, team layout, and file name for{" "}
            <span className="font-medium text-primary">{departmentName}</span>.
          </p>
        </div>

        <div className="space-y-4">
          <ExportFormatSelector value={exportFormat} onChange={setExportFormat} />
          <Select
            label="Competition"
            options={[
              { value: "all", label: "All department competitions" },
              ...hackathonOptions,
            ]}
            value={hackathonId}
            onChange={(e) => handleHackathonChange(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Select
              label="Registration Status"
              options={[
                { value: "all", label: "All statuses" },
                { value: "active", label: "Active only (exclude cancelled)" },
                ...REGISTRATION_STATUSES.map((s) => ({ value: s, label: s })),
              ]}
              value={statusScope}
              onChange={(e) => setStatusScope(e.target.value)}
            />

            <Select
              label="Academic Year"
              options={[
                { value: "all", label: "All years" },
                ...ACADEMIC_YEARS.map((label, idx) => ({
                  value: String(idx + 1),
                  label,
                })),
              ]}
              value={yearScope}
              onChange={(e) => handleYearScopeChange(e.target.value)}
            />

            <Select
              label="Semester"
              options={[
                { value: "all", label: "All semesters" },
                ...semesterOptions,
              ]}
              value={semesterScope}
              onChange={(e) => setSemesterScope(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Registration Start Date (From)"
              type="date"
              value={regDateFrom}
              onChange={(e) => setRegDateFrom(e.target.value)}
            />
            <Input
              label="Registration End Date (To)"
              type="date"
              value={regDateTo}
              onChange={(e) => setRegDateTo(e.target.value)}
              error={
                hasInvalidDateRange
                  ? "End date must be on or after start date."
                  : undefined
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Select
              label="Sheet Format"
              options={[
                {
                  value: "full",
                  label: "Full Registered Details",
                },
                {
                  value: "attendance",
                  label: "Attendance / Check-In Sheet",
                },
              ]}
              value={template}
              onChange={(e) => setTemplate(e.target.value as ExportTemplate)}
            />

            <Select
              label="Team Entries Layout"
              options={[
                {
                  value: "grouped",
                  label: "One entry per team (Recommended)",
                },
                {
                  value: "individual",
                  label: "Separate row per teammate",
                },
              ]}
              value={teamGrouping}
              onChange={(e) => setTeamGrouping(e.target.value as TeamGroupingMode)}
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="block text-xs font-medium text-primary">
              Sheets to Include
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-start gap-2.5 rounded-md border border-border bg-background/60 px-3 py-2.5 text-xs cursor-pointer hover:border-primary/30">
                <input
                  id="export-include-registrations"
                  name="includeRegistrations"
                  type="checkbox"
                  checked={includeRegistrations}
                  onChange={(e) => setIncludeRegistrations(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
                />
                <span>
                  <span className="block font-medium text-primary">
                    {template === "attendance"
                      ? teamGrouping === "grouped"
                        ? "Attendance Sheet (By Team)"
                        : "Attendance Sheet"
                      : teamGrouping === "grouped"
                        ? "Registrations (By Team)"
                        : "Registrations"}
                  </span>
                  <span className="text-secondary-text tabular-nums">
                    {builtExport.registrationEntryCount}{" "}
                    {teamGrouping === "grouped" ? "entries" : "records"}
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-md border border-border bg-background/60 px-3 py-2.5 text-xs cursor-pointer hover:border-primary/30">
                <input
                  id="export-include-teams"
                  name="includeTeams"
                  type="checkbox"
                  checked={includeTeams}
                  onChange={(e) => setIncludeTeams(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
                />
                <span>
                  <span className="block font-medium text-primary">
                    Team Rosters (Optional)
                  </span>
                  <span className="text-secondary-text tabular-nums">
                    {matchingTeams.length} teams · {builtExport.teamRowCount}{" "}
                    {teamGrouping === "grouped" ? "entries" : "rows"}
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-md border border-border bg-background/60 px-3 py-2.5 text-xs cursor-pointer hover:border-primary/30 sm:col-span-2">
                <input
                  id="export-include-daily-checkins"
                  name="includeDailyCheckins"
                  type="checkbox"
                  checked={includeDailyCheckins}
                  onChange={(e) => setIncludeDailyCheckins(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
                />
                <span>
                  <span className="block font-medium text-primary">
                    Weekly Progress &amp; PPT Confirmations
                  </span>
                  <span className="text-secondary-text tabular-nums">
                    {builtExport.dailyCheckinCount}{" "}
                    {builtExport.dailyCheckinCount === 1
                      ? "weekly log"
                      : "weekly logs"}
                  </span>
                </span>
              </label>
            </div>
            {!hasSelectedSheet && (
              <p className="text-xs text-danger" role="alert">
                Select at least one sheet to include in the export.
              </p>
            )}
          </fieldset>

          <Input
            label="File Name"
            value={filename}
            onChange={(e) => {
              setWasManuallyRenamed(true);
              setFilename(e.target.value);
            }}
            helperText={getFilenameHelperText(exportFormat)}
          />
        </div>

        <div className="rounded-md border border-border bg-muted/45 px-3.5 py-2.5 text-xs text-secondary-text flex flex-wrap items-center justify-between gap-2">
          <span>Ready to export:</span>
          <span className="font-mono font-medium text-primary tabular-nums">
            {[
              includeRegistrations
                ? `${builtExport.registrationEntryCount} ${teamGrouping === "grouped" ? "team entries" : "registration rows"}`
                : null,
              includeTeams
                ? `${builtExport.teamRowCount} team ${teamGrouping === "grouped" ? "entries" : "rows"}`
                : null,
              includeDailyCheckins
                ? `${builtExport.dailyCheckinCount} weekly check-ins`
                : null,
            ]
              .filter(Boolean)
              .join(" · ") || "No sheet selected"}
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
            disabled={hasInvalidDateRange || !hasSelectedSheet || totalExportRows === 0}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {getExportSubmitLabel(exportFormat)}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
