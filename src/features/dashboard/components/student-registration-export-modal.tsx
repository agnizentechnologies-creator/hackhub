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
import type { StudentProfile } from "@/types/academic";

export interface StudentRegistrationExportModalProps {
  open: boolean;
  onClose: () => void;
  student: StudentProfile;
  registrations: readonly HackathonRegistrationRecord[];
  teams: readonly HackathonTeam[];
  onExported: (summary: { registrationCount: number; filename: string }) => void;
}

/**
 * Student-facing download form allowing a signed-in student to export
 * their own hackathon registrations and team memberships to `.xlsx`.
 */
export function StudentRegistrationExportModal({
  open,
  onClose,
  student,
  registrations,
  teams,
  onExported,
}: StudentRegistrationExportModalProps) {
  const defaultBase = React.useMemo(() => {
    const idSlug = (student.studentUid || student.registerNumber || "student")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-");
    const today = new Date().toISOString().slice(0, 10);
    return `${idSlug}-registrations-${today}`;
  }, [student.studentUid, student.registerNumber]);

  const [statusScope, setStatusScope] = React.useState<"all" | "active">("all");
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>("xlsx");
  const [includeTeams, setIncludeTeams] = React.useState(true);
  const [filename, setFilename] = React.useState(defaultBase);

  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setStatusScope("all");
      setExportFormat("xlsx");
      setIncludeTeams(true);
      setFilename(defaultBase);
    }
  }

  const filteredRegistrations = React.useMemo(() => {
    if (statusScope === "active") {
      return registrations.filter((r) => r.registrationStatus !== "cancelled");
    }
    return registrations;
  }, [registrations, statusScope]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (filteredRegistrations.length === 0) return;

    const sheets: ExportTableSection[] = [
      {
        name: "My Registrations",
        headers: [
          "S.No",
          "Student ID",
          "Student Name",
          "Register No.",
          "Department",
          "Competition",
          "Event Start Date",
          "Event End Date",
          "Mode",
          "Team",
          "Project Guide",
          "Status",
          "Reg. Start Date",
          "Reg. End Date",
          "Registered Date",
        ],
        rows: filteredRegistrations.map((entry, idx) => [
          idx + 1,
          student.studentUid || "—",
          student.fullName,
          student.registerNumber,
          entry.departmentSnapshot || student.department,
          entry.hackathon?.title ?? "Competition",
          entry.hackathon?.eventStartDate
            ? formatShortDate(entry.hackathon.eventStartDate)
            : "—",
          entry.hackathon?.eventEndDate
            ? formatShortDate(entry.hackathon.eventEndDate)
            : "—",
          entry.hackathon?.mode ?? "—",
          entry.teamName ?? "Solo",
          entry.projectGuide?.fullName ?? "—",
          entry.registrationStatus,
          entry.hackathon?.registrationStart
            ? formatShortDate(entry.hackathon.registrationStart)
            : "—",
          entry.hackathon?.registrationDeadline
            ? formatShortDate(entry.hackathon.registrationDeadline)
            : "—",
          formatShortDate(entry.registeredAt),
        ]),
      },
    ];

    if (includeTeams && teams.length > 0) {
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
        rows: teams.map((team) => [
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
        title: `${student.fullName} - Registration Record`,
        subtitle: `ID: ${student.studentUid || student.registerNumber} | ${student.department} (${student.academicYear})`,
        generatedBy: `Student Portal (${student.registerNumber})`,
      },
    });
    onExported({
      registrationCount: filteredRegistrations.length,
      filename: result.filesLabel,
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabel="Download My Registrations Excel or PDF Copy"
      maxWidthClassName="max-w-md"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
        <div className="pr-8 border-b border-border pb-3.5 space-y-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Excel (.xlsx) &amp; PDF (.pdf) Copy
          </div>
          <h2 className="font-serif text-xl font-medium text-primary">
            Download Registration Copy
          </h2>
          <p className="text-xs text-secondary-text">
            Export your personal competition registrations and team details.
          </p>
        </div>

        <div className="space-y-4">
          <ExportFormatSelector value={exportFormat} onChange={setExportFormat} />
          <Select
            label="Registrations to Include"
            options={[
              { value: "all", label: "All registrations (including cancelled)" },
              { value: "active", label: "Active & completed only" },
            ]}
            value={statusScope}
            onChange={(e) => setStatusScope(e.target.value as "all" | "active")}
          />

          {teams.length > 0 && (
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
                  Include My Teams sheet
                </span>
                <span className="text-secondary-text tabular-nums">
                  {teams.length} {teams.length === 1 ? "team" : "teams"}
                </span>
              </span>
            </label>
          )}

          <Input
            label="File Name"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            helperText={getFilenameHelperText(exportFormat)}
          />
        </div>

        <div className="rounded-md border border-border bg-muted/45 px-3.5 py-2.5 text-xs text-secondary-text flex items-center justify-between gap-2">
          <span>Registrations included:</span>
          <span className="font-mono font-medium text-primary tabular-nums">
            {filteredRegistrations.length} entries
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
            disabled={filteredRegistrations.length === 0}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {getExportSubmitLabel(exportFormat)}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
