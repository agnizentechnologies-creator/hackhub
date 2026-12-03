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
  ACADEMIC_YEARS,
  ALL_SEMESTERS,
  YEAR_SEMESTERS,
  type AcademicYear,
  type StudentProfile,
} from "@/types/academic";

export interface StudentsExportModalProps {
  open: boolean;
  onClose: () => void;
  departmentName: string;
  departmentCode: string;
  students: readonly StudentProfile[];
  initialYearFilter: string;
  initialSemesterFilter: string;
  onExported: (summary: { count: number; filename: string }) => void;
}

/**
 * Form modal allowing department admins to filter and download the student
 * directory as an `.xlsx` spreadsheet.
 */
export function StudentsExportModal({
  open,
  onClose,
  departmentName,
  departmentCode,
  students,
  initialYearFilter,
  initialSemesterFilter,
  onExported,
}: StudentsExportModalProps) {
  const [yearFilter, setYearFilter] = React.useState(initialYearFilter);
  const [semesterFilter, setSemesterFilter] = React.useState(initialSemesterFilter);
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>("xlsx");
  const [filename, setFilename] = React.useState(() => {
    const today = new Date().toISOString().slice(0, 10);
    return `${departmentCode.toLowerCase()}-students-${today}`;
  });

  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setYearFilter(initialYearFilter);
      setSemesterFilter(initialSemesterFilter);
      setExportFormat("xlsx");
      const today = new Date().toISOString().slice(0, 10);
      setFilename(`${departmentCode.toLowerCase()}-students-${today}`);
    }
  }

  const semesterOptions = React.useMemo(() => {
    if (
      yearFilter !== "all" &&
      (ACADEMIC_YEARS as readonly string[]).includes(yearFilter)
    ) {
      return YEAR_SEMESTERS[yearFilter as AcademicYear];
    }
    return ALL_SEMESTERS;
  }, [yearFilter]);

  const matchingStudents = React.useMemo(() => {
    return students.filter((student) => {
      if (yearFilter !== "all" && student.academicYear !== yearFilter) {
        return false;
      }
      if (semesterFilter !== "all" && student.semester !== semesterFilter) {
        return false;
      }
      return true;
    });
  }, [students, yearFilter, semesterFilter]);

  const handleYearChange = (nextYear: string) => {
    setYearFilter(nextYear);
    if (
      nextYear !== "all" &&
      (ACADEMIC_YEARS as readonly string[]).includes(nextYear)
    ) {
      const valid = YEAR_SEMESTERS[nextYear as AcademicYear] as readonly string[];
      if (semesterFilter !== "all" && !valid.includes(semesterFilter)) {
        setSemesterFilter("all");
      }
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (matchingStudents.length === 0) return;

    const result = exportTabularReport({
      filenameBase: filename,
      fallbackBaseName: "department-students",
      format: exportFormat,
      sections: [
        {
          name: "Students",
          headers: [
            "S.No",
            "Student ID",
            "Full Name",
            "Register Number",
            "College Email",
            "Department",
            "Academic Year",
            "Semester",
            "Last Updated",
          ],
          rows: matchingStudents.map((student, index) => [
            index + 1,
            student.studentUid || "—",
            student.fullName,
            student.registerNumber,
            student.collegeEmail,
            student.department,
            student.academicYear,
            student.semester,
            formatShortDate(student.updatedAt),
          ]),
        },
      ],
      pdfOptions: {
        title: `${departmentName} - Student Directory`,
        subtitle: `Year: ${yearFilter === "all" ? "All Years" : yearFilter} | Semester: ${semesterFilter === "all" ? "All Semesters" : semesterFilter}`,
        generatedBy: `${departmentName} (${departmentCode}) Admin Console`,
      },
    });

    onExported({
      count: matchingStudents.length,
      filename: result.filesLabel,
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabel="Download Student Directory Excel or PDF"
      maxWidthClassName="max-w-md"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
        <div className="pr-8 border-b border-border pb-3.5 space-y-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Excel (.xlsx) &amp; PDF (.pdf) Export
          </div>
          <h2 className="font-serif text-xl font-medium text-primary">
            Download Student Directory
          </h2>
          <p className="text-xs text-secondary-text">
            Export verified student IDs and academic profiles for{" "}
            <span className="font-medium text-primary">{departmentName}</span>.
          </p>
        </div>

        <div className="space-y-4">
          <ExportFormatSelector value={exportFormat} onChange={setExportFormat} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Select
              label="Academic Year"
              options={[
                { value: "all", label: "All years" },
                ...ACADEMIC_YEARS.map((y) => ({ value: y, label: y })),
              ]}
              value={yearFilter}
              onChange={(e) => handleYearChange(e.target.value)}
            />

            <Select
              label="Semester"
              options={[
                { value: "all", label: "All semesters" },
                ...semesterOptions.map((s) => ({ value: s, label: s })),
              ]}
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
            />
          </div>

          <Input
            label="File Name"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            helperText={getFilenameHelperText(exportFormat)}
          />
        </div>

        <div className="rounded-md border border-border bg-muted/45 px-3.5 py-2.5 text-xs text-secondary-text flex items-center justify-between gap-2">
          <span>Students included:</span>
          <span className="font-mono font-medium text-primary tabular-nums">
            {matchingStudents.length} records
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
            disabled={matchingStudents.length === 0}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {getExportSubmitLabel(exportFormat)}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
