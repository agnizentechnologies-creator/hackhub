import * as React from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Bell, ClipboardCheck, Clock, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatShortDate } from "@/lib/utils";
import {
  getHackathonsClosingSoon,
  getTeamsWithPendingInvites,
} from "@/features/admin/layout/admin-nav";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  useAdminDepartmentHackathons,
  useAdminDepartmentRegistrations,
} from "@/features/hackathons/use-admin-hackathons";
import { useAdminDepartmentTeams } from "@/features/teams/use-admin-teams";

/**
 * Department-scoped Admin Notifications & Activity Center (`/admin/notifications`).
 * Surfaces closing competition deadlines, pending team invitations, and latest student registrations.
 */
export function AdminNotificationsPage() {
  const { isAdminAuthenticated, adminDepartment } = useAdminAuth();
  const [snapshotNow] = React.useState(() => Date.now());
  const {
    data: hackathons = [],
    isError: isHackathonsError,
    error: hackathonsError,
  } = useAdminDepartmentHackathons();
  const {
    data: registrations = [],
    isError: isRegistrationsError,
    error: registrationsError,
  } = useAdminDepartmentRegistrations();
  const { data: teams = [] } = useAdminDepartmentTeams(isAdminAuthenticated);

  const closingSoon = getHackathonsClosingSoon(hackathons, snapshotNow);
  const formingTeams = getTeamsWithPendingInvites(teams);

  const recentRegistrations = registrations.slice(0, 8);

  const errors = [
    isHackathonsError
      ? hackathonsError instanceof Error
        ? hackathonsError.message
        : "Unable to load competition alerts."
      : null,
    isRegistrationsError
      ? registrationsError instanceof Error
        ? registrationsError.message
        : "Unable to load registration activity."
      : null,
  ].filter((msg): msg is string => Boolean(msg));

  const hasAnySignal =
    closingSoon.length > 0 || formingTeams.length > 0 || recentRegistrations.length > 0;

  return (
    <section className="space-y-5">
      <PageHeader
        title="Notifications & Activity"
        description={`Live deadline alerts, pending team invites, and recent registration activity for ${adminDepartment?.name ?? "your department"}.`}
        badge={
          adminDepartment ? (
            <Badge variant="primary">{adminDepartment.name}</Badge>
          ) : undefined
        }
        className="mb-0 pb-3 border-b-2 border-primary/80"
      />

      {errors.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-[#E0B1B1] bg-[#FAEDED] px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            {errors.map((msg) => (
              <p key={msg}>{msg}</p>
            ))}
          </div>
        </div>
      )}

      {!hasAnySignal ? (
        <Card padding="none">
          <EmptyState
            className="py-10"
            icon={Bell}
            tone="amber"
            title="All clear — no pending alerts."
            description={`Closing competition deadlines, team formation notices, and student entries for ${adminDepartment?.name ?? "your department"} will appear here.`}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left column: Closing Deadlines & Pending Team Invites */}
          <div className="space-y-5 lg:col-span-5">
            <Card padding="none" className="overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-warning" aria-hidden="true" />
                  <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-primary">
                    Closing Within 7 Days ({closingSoon.length})
                  </h2>
                </div>
                <Link
                  to="/admin/hackathons"
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Manage
                </Link>
              </div>
              {closingSoon.length === 0 ? (
                <p className="p-4 text-xs text-secondary-text">
                  No published competitions closing in the next 7 days.
                </p>
              ) : (
                <ul className="divide-y divide-dashed divide-border text-xs">
                  {closingSoon.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-primary truncate">{item.title}</p>
                        <p className="text-secondary-text">{item.mode}</p>
                      </div>
                      <Badge variant="warning" className="shrink-0">
                        Due {formatShortDate(item.registrationDeadline)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padding="none" className="overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-accent" aria-hidden="true" />
                  <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-primary">
                    Pending Team Invites ({formingTeams.length})
                  </h2>
                </div>
                <Link
                  to="/admin/participation"
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Inspect Teams
                </Link>
              </div>
              {formingTeams.length === 0 ? (
                <p className="p-4 text-xs text-secondary-text">
                  All active teams have resolved pending invitations.
                </p>
              ) : (
                <ul className="divide-y divide-dashed divide-border text-xs">
                  {formingTeams.map((team) => {
                    const pendingCount = team.members.filter(
                      (m) => m.status === "pending",
                    ).length;
                    return (
                      <li
                        key={team.id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-primary truncate">{team.name}</p>
                          <p className="text-secondary-text truncate">
                            {team.hackathonTitle}
                          </p>
                        </div>
                        <Badge variant="warning" className="shrink-0">
                          {pendingCount} pending
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          {/* Right column: Recent Registration Feed */}
          <Card padding="none" className="overflow-hidden lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-accent" aria-hidden="true" />
                <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-primary">
                  Latest Registration Activity
                </h2>
              </div>
              <Link
                to="/admin/participation"
                className="text-xs font-medium text-accent hover:underline"
              >
                Open Participation Ledger
              </Link>
            </div>
            {recentRegistrations.length === 0 ? (
              <p className="p-4 text-xs text-secondary-text">
                No student registrations recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-dashed divide-border text-xs">
                {recentRegistrations.map((reg) => (
                  <li
                    key={reg.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-background/50"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-primary truncate">
                        {reg.student?.fullName ?? "Student"}{" "}
                        <span className="font-mono font-normal text-secondary-text">
                          ({reg.student?.studentUid || reg.student?.registerNumber || "—"})
                        </span>
                      </p>
                      <p className="text-secondary-text truncate">
                        {reg.hackathon?.title ?? "Competition"} ·{" "}
                        {reg.teamName ?? "Solo entry"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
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
                      <span className="font-mono text-[11px] text-secondary-text tabular-nums">
                        {formatShortDate(reg.registeredAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </section>
  );
}
