import { BarChart3, CheckCircle2, ClipboardCheck, Trophy, Users } from "lucide-react";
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
  const { data: hackathons = [] } = useAdminDepartmentHackathons();
  const { data: students = [] } = useAdminDepartmentStudents();
  const { data: registrations = [] } = useAdminDepartmentRegistrations();
  const { data: teams = [] } = useAdminDepartmentTeams(isAdminAuthenticated);

  const activeRegs = registrations.filter((r) => r.registrationStatus !== "cancelled");
  const completedRegs = registrations.filter((r) => r.registrationStatus === "completed");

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
            <Badge variant="default">{adminDepartment.name}</Badge>
          ) : undefined
        }
        className="mb-0"
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between text-xs text-secondary-text">
            <span>Active Registrations</span>
            <ClipboardCheck className="w-4 h-4 text-violet-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-primary tabular-nums">{activeRegs.length}</p>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between text-xs text-secondary-text">
            <span>Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-primary tabular-nums">{completedRegs.length}</p>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between text-xs text-secondary-text">
            <span>Formed Teams</span>
            <Users className="w-4 h-4 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-primary tabular-nums">{teams.length}</p>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between text-xs text-secondary-text">
            <span>Department Students</span>
            <Trophy className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-primary tabular-nums">{students.length}</p>
        </Card>
      </div>

      {registrations.length === 0 && hackathons.length === 0 ? (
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
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-primary">
                Registrations by Competition
              </h2>
            </div>
            {registrationsByHackathon.length === 0 ? (
              <p className="p-4 text-xs text-secondary-text">No competitions created yet.</p>
            ) : (
              <ul className="divide-y divide-border text-xs">
                {registrationsByHackathon.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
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
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-primary">
                Participation by Academic Year
              </h2>
            </div>
            <ul className="divide-y divide-border text-xs">
              {yearCounts.map((row) => (
                <li
                  key={row.year}
                  className="flex items-center justify-between gap-3 px-4 py-3"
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
