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
 * Department-scoped Admin Overview page (Rearranged Vintage Ledger Layout).
 * Top band: 2x2 Summary Ledger (left) + Vertical Quick Actions (right).
 * Bottom band: Upcoming Deadlines (left) + Recent Registrations (right).
 */
export function AdminDashboardPage() {
  const { adminDepartment } = useAdminAuth();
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
      value: isHackathonsLoading || isHackathonsError ? null : hackathons.length,
      caption: isHackathonsError
        ? "Unable to load competitions"
        : isHackathonsLoading
          ? "Loading department catalog…"
          : hackathons.length === 0
            ? "No competitions created yet"
            : `${draftHackathons.length} draft · ${publishedHackathons.length} published`,
      icon: Trophy,
      tone: "indigo",
    },
    {
      id: "published-hackathons",
      label: "Published Hackathons",
      value: isHackathonsLoading || isHackathonsError ? null : publishedHackathons.length,
      caption: isHackathonsError
        ? "Sync failed"
        : isHackathonsLoading
          ? "Checking published listings…"
          : publishedHackathons.length === 0
            ? "No published listings"
            : "Visible to eligible students",
      icon: Globe,
      tone: "emerald",
    },
    {
      id: "total-registrations",
      label: "Active Registrations",
      value:
        isRegistrationsLoading || isRegistrationsError
          ? null
          : activeRegistrations.length,
      caption: isRegistrationsError
        ? "Unable to load registrations"
        : isRegistrationsLoading
          ? "Loading participation ledger…"
          : registrations.length === 0
            ? "No registration records"
            : `${completedRegistrations.length} completed · ${registrations.length} total`,
      icon: ClipboardCheck,
      tone: "violet",
    },
    {
      id: "active-students",
      label: "Department Students",
      value: isStudentsLoading || isStudentsError ? null : students.length,
      caption: isStudentsError
        ? "Unable to load roster"
        : isStudentsLoading
          ? "Loading student roster…"
          : students.length === 0
            ? "No student records synced"
            : `In ${adminDepartment?.name ?? "department"}`,
      icon: Users,
      tone: "amber",
    },
  ];

  const loadErrors = [
    isHackathonsError
      ? hackathonsError instanceof Error
        ? hackathonsError.message
        : "Unable to load department hackathons."
      : null,
    isRegistrationsError
      ? registrationsError instanceof Error
        ? registrationsError.message
        : "Unable to load student registrations."
      : null,
    isStudentsError
      ? studentsError instanceof Error
        ? studentsError.message
        : "Unable to load department students."
      : null,
  ].filter((msg): msg is string => Boolean(msg));

  const upcomingDeadlines = [...publishedHackathons]
    .sort((a, b) => Date.parse(a.registrationDeadline) - Date.parse(b.registrationDeadline))
    .slice(0, 5);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Admin Overview"
        description={`Manage campus hackathons, student participation, and competition rosters for ${adminDepartment?.name ?? "your department"}.`}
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

      {/* Top Split: 2x2 Summary Ledger (Left 8) + Quick Actions Stack (Right 4) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8">
          <AdminMetricGrid metrics={metrics} />
        </div>
        <div className="lg:col-span-4">
          <AdminQuickActions />
        </div>
      </div>

      {/* Bottom Split: Upcoming Deadlines (Left 5) + Recent Registrations (Right 7) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card padding="none" className="overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-warning" aria-hidden="true" />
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
            <ul className="divide-y divide-dashed divide-border">
              {upcomingDeadlines.map((hackathon) => (
                <li
                  key={hackathon.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-background/50"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-primary truncate">
                      {hackathon.title}
                    </p>
                    <p className="text-secondary-text">
                      {hackathon.category} · {hackathon.mode}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono font-medium text-primary tabular-nums">
                    Due {formatShortDate(hackathon.registrationDeadline)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padding="none" className="overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-2.5">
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
              View &amp; Export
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
            <ul className="divide-y divide-dashed divide-border">
              {registrations.slice(0, 6).map((reg) => (
                <li
                  key={reg.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-background/50"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-primary truncate">
                      {reg.student?.fullName ?? "Student"}{" "}
                      <span className="font-mono text-secondary-text font-normal tabular-nums">
                        ({reg.student?.studentUid || reg.student?.registerNumber || "—"})
                      </span>
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-secondary-text">
                      <span className="truncate">{reg.hackathon?.title ?? "Competition"}</span>
                      <Badge
                        variant={
                          reg.registrationStatus === "registered"
                            ? "success"
                            : reg.registrationStatus === "cancelled"
                              ? "danger"
                              : reg.registrationStatus === "completed"
                                ? "primary"
                                : "warning"
                        }
                      >
                        {reg.registrationStatus}
                      </Badge>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono font-medium text-primary tabular-nums">
                    {formatShortDate(reg.registeredAt)}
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
