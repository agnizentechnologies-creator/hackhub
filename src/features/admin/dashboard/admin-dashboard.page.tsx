import { Link } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  ClipboardCheck,
  Clock,
  Globe,
  Trophy,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatShortDate } from "@/lib/utils";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  useAdminDepartmentHackathons,
  useAdminDepartmentRegistrations,
  useAdminDepartmentStudents,
} from "@/features/hackathons/use-admin-hackathons";
import { AdminMetricGrid, type AdminMetricItem } from "./components/admin-metric-grid";
import { AdminQuickActions } from "./components/admin-quick-actions";

/**
 * Department-scoped Admin Overview page.
 * Hierarchy: Page introduction -> Summary metrics -> Quick actions -> Activity & Deadlines.
 */
export function AdminDashboardPage() {
  const { adminDepartment } = useAdminAuth();
  const {
    data: hackathons = [],
    isError: isHackathonsError,
    error: hackathonsError,
  } = useAdminDepartmentHackathons();
  const { data: students = [] } = useAdminDepartmentStudents();
  const { data: registrations = [] } = useAdminDepartmentRegistrations();

  const publishedHackathons = hackathons.filter((h) => h.status === "Published");
  const draftHackathons = hackathons.filter((h) => h.status === "Draft");
  const activeRegistrations = registrations.filter(
    (r) => r.registrationStatus !== "cancelled",
  );
  const completedRegistrations = registrations.filter(
    (r) => r.registrationStatus === "completed",
  );

  const metrics: readonly AdminMetricItem[] = [
    {
      id: "total-hackathons",
      label: "Total Hackathons",
      value: hackathons.length,
      caption:
        hackathons.length === 0
          ? "No competitions created yet"
          : `${draftHackathons.length} draft · ${publishedHackathons.length} published`,
      icon: Trophy,
      tone: "indigo",
    },
    {
      id: "published-hackathons",
      label: "Published Hackathons",
      value: publishedHackathons.length,
      caption:
        publishedHackathons.length === 0
          ? "No published listings"
          : "Visible to eligible students",
      icon: Globe,
      tone: "emerald",
    },
    {
      id: "total-registrations",
      label: "Total Registrations",
      value: activeRegistrations.length,
      caption:
        registrations.length === 0
          ? "No registration records"
          : `${completedRegistrations.length} completed · ${registrations.length} total`,
      icon: ClipboardCheck,
      tone: "violet",
    },
    {
      id: "active-students",
      label: "Active Students",
      value: students.length,
      caption:
        students.length === 0
          ? "No student records synced"
          : `In ${adminDepartment?.name ?? "department"}`,
      icon: Users,
      tone: "amber",
    },
  ];

  const upcomingDeadlines = [...publishedHackathons]
    .sort((a, b) => Date.parse(a.registrationDeadline) - Date.parse(b.registrationDeadline))
    .slice(0, 5);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Admin Overview"
        description={`Manage campus hackathons, student participation, and competition activities for ${adminDepartment?.name ?? "your department"}.`}
        badge={
          adminDepartment ? (
            <Badge variant="primary">{adminDepartment.name}</Badge>
          ) : undefined
        }
        className="mb-0 pb-3 border-b border-border"
      />

      {/* Compact Summary Metrics */}
      {isHackathonsError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {hackathonsError instanceof Error
              ? hackathonsError.message
              : "Unable to load department hackathons."}
          </span>
        </div>
      )}
      <AdminMetricGrid metrics={metrics} />

      {/* Quick Actions */}
      <AdminQuickActions />

      {/* Recent Activity & Upcoming Deadlines */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-background/50 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-accent" aria-hidden="true" />
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-primary">
                Recent Registrations
              </h2>
            </div>
            <Link
              to="/admin/participation"
              className="text-xs font-medium text-accent hover:underline"
            >
              View all
            </Link>
          </div>
          {registrations.length === 0 ? (
            <EmptyState
              className="py-6"
              icon={Activity}
              tone="violet"
              title="No recent registrations"
              description={`New student registrations for ${adminDepartment?.name ?? "department"} competitions will appear here.`}
            />
          ) : (
            <ul className="divide-y divide-border">
              {registrations.slice(0, 5).map((reg) => (
                <li
                  key={reg.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-background/50"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-primary truncate">
                      {reg.student?.fullName ?? "Student"}{" "}
                      <span className="text-secondary-text font-normal tabular-nums">
                        ({reg.student?.registerNumber ?? "—"})
                      </span>
                    </p>
                    <p className="text-secondary-text truncate">
                      {reg.hackathon?.title ?? "Competition"} · {reg.registrationStatus}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium text-primary tabular-nums">
                    {formatShortDate(reg.registeredAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-background/50 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-700" aria-hidden="true" />
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-primary">
                Upcoming Deadlines
              </h2>
            </div>
            <Link
              to="/admin/hackathons"
              className="text-xs font-medium text-accent hover:underline"
            >
              Manage
            </Link>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              className="py-6"
              icon={Clock}
              tone="amber"
              title="No upcoming registration deadlines"
              description={`Published ${adminDepartment?.name ?? "department"} competition closing dates will be tracked here.`}
            />
          ) : (
            <ul className="divide-y divide-border">
              {upcomingDeadlines.map((hackathon) => (
                <li
                  key={hackathon.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-background/50"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-primary truncate">
                      {hackathon.title}
                    </p>
                    <p className="text-secondary-text">
                      {hackathon.category} · {hackathon.mode}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium text-primary tabular-nums">
                    Due {formatShortDate(hackathon.registrationDeadline)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </section>
  );
}
