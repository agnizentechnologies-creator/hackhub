import { AlertCircle, BarChart3, CheckCircle2, ClipboardCheck, Trophy, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ACADEMIC_YEARS } from "@/types/academic";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  useAdminDepartmentHackathons,
  useAdminDepartmentRegistrations,
  useAdminDepartmentStudents,
} from "@/features/hackathons/use-admin-hackathons";
import { useAdminDepartmentTeams } from "@/features/teams/use-admin-teams";

/**
 * Department-scoped Admin Analytics page (`/admin/analytics`).
 */
export function AdminAnalyticsPage() {
  const { isAdminAuthenticated, adminDepartment } = useAdminAuth();
  const {
    data: hackathons = [],
    isLoading: isHackathonsLoading,
    isError: isHackathonsError,
    error: hackathonsError,
  } = useAdminDepartmentHackathons();
  const {
    data: students = [],
    isLoading: isStudentsLoading,
    isError: isStudentsError,
    error: studentsError,
  } = useAdminDepartmentStudents();
  const {
    data: registrations = [],
    isLoading: isRegistrationsLoading,
    isError: isRegistrationsError,
    error: registrationsError,
  } = useAdminDepartmentRegistrations();
  const {
    data: teams = [],
    isLoading: isTeamsLoading,
    isError: isTeamsError,
    error: teamsError,
  } = useAdminDepartmentTeams(isAdminAuthenticated);

  const activeRegs = registrations.filter((r) => r.registrationStatus !== "cancelled");
  const completedRegs = registrations.filter((r) => r.registrationStatus === "completed");

  const loadErrors = [
    isHackathonsError
      ? hackathonsError instanceof Error
        ? hackathonsError.message
        : "Unable to load competitions."
      : null,
    isRegistrationsError
      ? registrationsError instanceof Error
        ? registrationsError.message
        : "Unable to load registrations."
      : null,
    isStudentsError
      ? studentsError instanceof Error
        ? studentsError.message
        : "Unable to load students."
      : null,
    isTeamsError
      ? teamsError instanceof Error
        ? teamsError.message
        : "Unable to load teams."
      : null,
  ].filter((msg): msg is string => Boolean(msg));

  const registrationsByHackathon = hackathons.map((h) => {
    const count = activeRegs.filter((r) => r.hackathonId === h.id).length;
    return { id: h.id, title: h.title, status: h.status, count };
  });

  const yearCounts = ACADEMIC_YEARS.map((label, idx) => {
    const yearNum = idx + 1;
    return {
      year: label,
      students: students.filter((s) => s.academicYear === label).length,
      registrations: activeRegs.filter((r) => r.academicYearSnapshot === yearNum).length,
    };
  });

  return (
    <section className="space-y-5">
      <PageHeader
        title="Campus Analytics"
        description={`Explore hackathon participation and student engagement for ${adminDepartment?.name ?? "your department"}.`}
        badge={
          adminDepartment ? (
            <Badge variant="primary">{adminDepartment.name}</Badge>
          ) : undefined
        }
        className="mb-0 pb-3 border-b-2 border-primary/80"
      />

      {loadErrors.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-[#E0B1B1] bg-[#FAEDED] px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            {loadErrors.map((msg) => (
              <p key={msg}>{msg}</p>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-secondary-text">
              Active Registrations
            </span>
            <ClipboardCheck className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-medium text-primary tabular-nums leading-none">
            {isRegistrationsLoading || isRegistrationsError ? "—" : activeRegs.length}
          </p>
        </Card>
        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-secondary-text">
              Completed
            </span>
            <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-medium text-primary tabular-nums leading-none">
            {isRegistrationsLoading || isRegistrationsError ? "—" : completedRegs.length}
          </p>
        </Card>
        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-secondary-text">
              Formed Teams
            </span>
            <Users className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-medium text-primary tabular-nums leading-none">
            {isTeamsLoading || isTeamsError ? "—" : teams.length}
          </p>
        </Card>
        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-secondary-text">
              Department Students
            </span>
            <Trophy className="w-4 h-4 text-warning shrink-0" aria-hidden="true" />
          </div>
          <p className="font-serif text-3xl font-medium text-primary tabular-nums leading-none">
            {isStudentsLoading || isStudentsError ? "—" : students.length}
          </p>
        </Card>
      </div>

      {registrations.length === 0 && hackathons.length === 0 && !isHackathonsLoading ? (
        <Card padding="none">
          <EmptyState
            className="py-10"
            icon={BarChart3}
            tone="violet"
            title="No analytics data available."
            description={`Department engagement metrics and participation breakdowns for ${adminDepartment?.name ?? "this department"} will appear once competitions and registrations are recorded.`}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card padding="none" className="overflow-hidden">
            <div className="border-b border-border bg-muted/45 px-4 py-2.5">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-primary">
                Registrations by Competition
              </h2>
            </div>
            {registrationsByHackathon.length === 0 ? (
              <p className="p-4 text-xs text-secondary-text">No competitions created yet.</p>
            ) : (
              <ul className="divide-y divide-dashed divide-border text-xs">
                {registrationsByHackathon.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-background/50"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-primary truncate">{item.title}</p>
                      <p className="text-secondary-text">{item.status}</p>
                    </div>
                    <Badge variant="primary" className="tabular-nums shrink-0">
                      {item.count} {item.count === 1 ? "registration" : "registrations"}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card padding="none" className="overflow-hidden">
            <div className="border-b border-border bg-muted/45 px-4 py-2.5">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-primary">
                Participation by Academic Year
              </h2>
            </div>
            <ul className="divide-y divide-dashed divide-border text-xs">
              {yearCounts.map((row) => (
                <li
                  key={row.year}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-background/50"
                >
                  <span className="font-medium text-primary">{row.year}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-secondary-text">{row.students} students</span>
                    <Badge variant="default">{row.registrations} registrations</Badge>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </section>
  );
}
