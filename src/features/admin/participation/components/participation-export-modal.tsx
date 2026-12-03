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
import {
  REGISTRATION_STATUSES,
  type AdminRegistrationRecord,
} from "@/features/hackathons/types";
import type { HackathonTeam } from "@/features/teams/types";
import { ACADEMIC_YEARS } from "@/types/academic";

export interface ParticipationExportModalProps {
  open: boolean;
  onClose: () => void;
  departmentName: string;
  departmentCode: string;
  registrations: readonly AdminRegistrationRecord[];
  teams: readonly HackathonTeam[];
  hackathonOptions: ReadonlyArray<{ value: string; label: string }>;
  initialHackathonId: string;
  initialStatusFilter: string;
  onExported: (summary: {
    registrationCount: number;
    teamRowCount: number;
    filename: string;
  }) => void;
}

type ExportTemplate = "full" | "attendance";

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

/**
 * Structured form modal for configuring and downloading department registrations
 * and team rosters as an `.xlsx` workbook.
 */
export function ParticipationExportModal({
  open,
  onClose,
  departmentName,
  departmentCode,
  registrations,
  teams,
  hackathonOptions,
  initialHackathonId,
  initialStatusFilter,
  onExported,
}: ParticipationExportModalProps) {
  const [hackathonId, setHackathonId] = React.useState(initialHackathonId);
  const [statusScope, setStatusScope] = React.useState(initialStatusFilter);
  const [yearScope, setYearScope] = React.useState("all");
  const [template, setTemplate] = React.useState<ExportTemplate>("full");
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>("xlsx");
  const [includeRegistrations, setIncludeRegistrations] = React.useState(true);
  const [includeTeams, setIncludeTeams] = React.useState(true);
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
      setYearScope("all");
      setTemplate("full");
      setExportFormat("xlsx");
      setIncludeRegistrations(true);
      setIncludeTeams(true);
      setWasManuallyRenamed(false);
      setFilename(
        buildDefaultFilename(departmentCode, initialHackathonId, hackathonOptions),
      );
    }
  }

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
      return true;
    });
  }, [registrations, hackathonId, statusScope, yearScope]);

  const matchingTeams = React.useMemo(() => {
    return teams.filter((team) => {
      if (hackathonId !== "all" && team.hackathonId !== hackathonId) {
        return false;
      }
      if (yearScope !== "all") {
        return team.members.some((m) => String(m.academicYear) === yearScope);
      }
      return true;
    });
  }, [teams, hackathonId, yearScope]);

  const matchingTeamRowsCount = React.useMemo(
    () =>
      matchingTeams.reduce(
        (total, team) => total + Math.max(1, team.members.length),
        0,
      ),
    [matchingTeams],
  );

  const hasSelectedSheet = includeRegistrations || includeTeams;
  const totalExportRows =
    (includeRegistrations ? matchingRegistrations.length : 0) +
    (includeTeams ? matchingTeamRowsCount : 0);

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
    if (!hasSelectedSheet || totalExportRows === 0) return;

    const sheets: ExportTableSection[] = [];

    if (includeRegistrations) {
      if (template === "attendance") {
        sheets.push({
          name: "Attendance Sheet",
          headers: [
            "S.No",
            "Student ID",
            "Student Name",
            "Register No.",
            "Year / Sem",
            "Competition",
            "Team",
            "Status",
            "Attendance",
            "Remarks / Signature",
          ],
          rows: matchingRegistrations.map((reg, idx) => [
            idx + 1,
            reg.student?.studentUid || "—",
            reg.student?.fullName ?? "Student",
            reg.student?.registerNumber ?? "—",
            `Y${reg.academicYearSnapshot} · S${reg.semesterSnapshot}`,
            reg.hackathon?.title ?? "Competition",
            reg.teamName ?? "Solo",
            reg.registrationStatus,
            "",
            "",
          ]),
        });
      } else {
        sheets.push({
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
            "Registration Status",
            "Registered Date",
            "Last Updated",
          ],
          rows: matchingRegistrations.map((reg, idx) => [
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
            reg.registrationStatus,
            formatShortDate(reg.registeredAt),
            formatShortDate(reg.updatedAt),
          ]),
        });
      }
    }

    let exportedTeamRows = 0;
    if (includeTeams) {
      const teamMemberRows: Array<Array<string | number>> = [];
      for (const team of matchingTeams) {
        const acceptedCount = team.members.filter(
          (m) => m.status === "accepted",
        ).length;
        const membersToWrite =
          yearScope === "all"
            ? team.members
            : team.members.filter((m) => String(m.academicYear) === yearScope);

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
      exportedTeamRows = teamMemberRows.length;
      sheets.push({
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

    const selectedCompetition =
      hackathonId === "all"
        ? "All department competitions"
        : hackathonOptions.find((opt) => opt.value === hackathonId)?.label ??
          "Selected competition";

    const result = exportTabularReport({
      filenameBase: filename,
      fallbackBaseName: "hackhub-registrations",
      format: exportFormat,
      sections: sheets,
      pdfOptions: {
        title:
          template === "attendance"
            ? `${departmentName} - Attendance & Check-In Sheet`
            : `${departmentName} - Participation Ledger`,
        subtitle: `Competition: ${selectedCompetition} | Status: ${statusScope} | Year: ${yearScope === "all" ? "All" : `Year ${yearScope}`}`,
        generatedBy: `${departmentName} (${departmentCode}) Admin Console`,
      },
    });
    onExported({
      registrationCount: includeRegistrations ? matchingRegistrations.length : 0,
      teamRowCount: exportedTeamRows,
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
            Choose format, competition filters, layout, and file name for{" "}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                { value: "all", label: "All academic years" },
                ...ACADEMIC_YEARS.map((label, idx) => ({
                  value: String(idx + 1),
                  label,
                })),
              ]}
              value={yearScope}
              onChange={(e) => setYearScope(e.target.value)}
            />
          </div>

          <Select
            label="Sheet Format"
            options={[
              {
                value: "full",
                label: "Full Registered Details (email, UID, mode, timestamps)",
              },
              {
                value: "attendance",
                label: "Attendance / Check-In Sheet (sign-in & remarks columns)",
              },
            ]}
            value={template}
            onChange={(e) => setTemplate(e.target.value as ExportTemplate)}
          />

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
                    Registrations
                  </span>
                  <span className="text-secondary-text tabular-nums">
                    {matchingRegistrations.length} matching records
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
                    Team Rosters
                  </span>
                  <span className="text-secondary-text tabular-nums">
                    {matchingTeams.length} teams · {matchingTeamRowsCount} rows
                  </span>
                </span>
              </label>
            </div>
            {!hasSelectedSheet && (
              <p className="text-xs text-danger" role="alert">
                Select at least one sheet to include in the Excel file.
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
            {includeRegistrations ? matchingRegistrations.length : 0} registrations ·{" "}
            {includeTeams ? matchingTeamRowsCount : 0} team rows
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
            disabled={!hasSelectedSheet || totalExportRows === 0}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {getExportSubmitLabel(exportFormat)}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
