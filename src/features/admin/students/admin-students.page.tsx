import * as React from "react";
import { AlertCircle, Download, Search, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { useToast } from "@/components/shared/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { downloadExcelWorkbook } from "@/lib/excel-export";
import { formatShortDate } from "@/lib/utils";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  ACADEMIC_YEARS,
  ALL_SEMESTERS,
  YEAR_SEMESTERS,
  type AcademicYear,
} from "@/types/academic";
import { useAdminDepartmentStudents } from "@/features/hackathons/use-admin-hackathons";

/**
 * Department-scoped Student Management page (`/admin/students`).
 * Shows only student records belonging to the logged-in admin's department.
 */
export function AdminStudentsPage() {
  const { adminDepartment } = useAdminAuth();
  const { toast } = useToast();
  const { data: students = [], isLoading, isError } = useAdminDepartmentStudents();

  const [search, setSearch] = React.useState("");
  const [yearFilter, setYearFilter] = React.useState<string>("all");
  const [semesterFilter, setSemesterFilter] = React.useState<string>("all");

  const semesterOptions = React.useMemo(() => {
    if (
      yearFilter !== "all" &&
      (ACADEMIC_YEARS as readonly string[]).includes(yearFilter)
    ) {
      return YEAR_SEMESTERS[yearFilter as AcademicYear];
    }
    return ALL_SEMESTERS;
  }, [yearFilter]);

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

  const filteredStudents = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((student) => {
      if (yearFilter !== "all" && student.academicYear !== yearFilter) {
        return false;
      }
      if (semesterFilter !== "all" && student.semester !== semesterFilter) {
        return false;
      }
      if (q) {
        return (
          student.studentUid.toLowerCase().includes(q) ||
          student.fullName.toLowerCase().includes(q) ||
          student.registerNumber.toLowerCase().includes(q) ||
          student.collegeEmail.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, search, yearFilter, semesterFilter]);

  const handleDownloadStudentsExcel = () => {
    if (filteredStudents.length === 0) return;

    const rows = filteredStudents.map((student, index) => [
      index + 1,
      student.studentUid || "—",
      student.fullName,
      student.registerNumber,
      student.collegeEmail,
      student.department,
      student.academicYear,
      student.semester,
      formatShortDate(student.updatedAt),
    ]);

    const today = new Date().toISOString().slice(0, 10);
    const deptCode = adminDepartment?.code ?? "dept";
    downloadExcelWorkbook(`${deptCode}-students-${today}`, [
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
        rows,
      },
    ]);

    toast({
      variant: "success",
      title: "Student directory downloaded",
      description: `${filteredStudents.length} student records exported to Excel.`,
    });
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title="Student Management"
        description={`View and manage student profiles and academic information for ${adminDepartment?.name ?? "your department"}.`}
        badge={
          adminDepartment ? (
            <Badge variant="default">{adminDepartment.name}</Badge>
          ) : undefined
        }
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={filteredStudents.length === 0}
            onClick={handleDownloadStudentsExcel}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Excel (.xlsx)
          </Button>
        }
        className="mb-0"
      />

      {/* Search + Academic Year & Semester Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by student name, register number, or email..."
            aria-label="Search department students"
            className="flex h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 py-2 text-sm text-primary placeholder:text-secondary-text/70 transition-all duration-150 hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 focus-visible:border-accent"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <div className="sm:w-40">
            <Select
              aria-label="Filter by academic year"
              options={[
                { value: "all", label: "All years" },
                ...ACADEMIC_YEARS.map((y) => ({ value: y, label: y })),
              ]}
              value={yearFilter}
              onChange={(event) => handleYearChange(event.target.value)}
            />
          </div>
          <div className="sm:w-44">
            <Select
              aria-label="Filter by semester"
              options={[
                { value: "all", label: "All semesters" },
                ...semesterOptions.map((s) => ({ value: s, label: s })),
              ]}
              value={semesterFilter}
              onChange={(event) => setSemesterFilter(event.target.value)}
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <Card padding="lg" className="text-center text-sm text-secondary-text">
          Loading department students...
        </Card>
      ) : isError ? (
        <Card padding="none" className="border-rose-200 bg-rose-50/50">
          <EmptyState
            className="py-10"
            icon={AlertCircle}
            tone="rose"
            title="Unable to load department students."
            description="Please refresh the page or try again shortly."
          />
        </Card>
      ) : filteredStudents.length === 0 ? (
        <Card padding="none">
          <EmptyState
            className="py-10"
            icon={Users}
            tone={students.length === 0 ? "violet" : "amber"}
            title={
              students.length === 0
                ? "No student records available."
                : "No students match your filters."
            }
            description={
              students.length === 0
                ? `Student profiles registered under ${adminDepartment?.name ?? "this department"} will appear here.`
                : "Try clearing your search or academic filters."
            }
          />
        </Card>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredStudents.map((student) => (
              <Card key={student.id} padding="sm" className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-primary">{student.fullName}</p>
                    <p className="text-xs text-secondary-text">{student.collegeEmail}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {student.studentUid && (
                      <Badge variant="primary">{student.studentUid}</Badge>
                    )}
                    <Badge variant="default">{student.registerNumber}</Badge>
                  </div>
                </div>
                <p className="text-xs text-secondary-text">
                  {student.department} · {student.academicYear} · {student.semester}
                </p>
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <Card padding="none" className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-background/70 text-secondary-text">
                    <th className="py-3 px-4 font-semibold">Student ID</th>
                    <th className="py-3 px-3 font-semibold">Name</th>
                    <th className="py-3 px-3 font-semibold">Register number</th>
                    <th className="py-3 px-3 font-semibold">Email</th>
                    <th className="py-3 px-3 font-semibold">Department</th>
                    <th className="py-3 px-3 font-semibold">Academic year</th>
                    <th className="py-3 px-4 font-semibold">Semester</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-background/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold text-accent tabular-nums whitespace-nowrap">
                        {student.studentUid || "—"}
                      </td>
                      <td className="py-3.5 px-3 font-medium text-primary">
                        {student.fullName}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-primary tabular-nums">
                        {student.registerNumber}
                      </td>
                      <td className="py-3.5 px-3 text-secondary-text">
                        {student.collegeEmail}
                      </td>
                      <td className="py-3.5 px-3 text-secondary-text">
                        {student.department}
                      </td>
                      <td className="py-3.5 px-3 text-primary">
                        {student.academicYear}
                      </td>
                      <td className="py-3.5 px-4 text-primary">
                        {student.semester}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </section>
  );
}
