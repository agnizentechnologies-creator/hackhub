import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Crown,
  Download,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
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
  REGISTRATION_STATUSES,
  type RegistrationStatus,
} from "@/features/hackathons/types";
import {
  useAdminDepartmentHackathons,
  useAdminDepartmentRegistrations,
  useAdminRegistrationStatusMutation,
} from "@/features/hackathons/use-admin-hackathons";
import { useAdminDepartmentTeams } from "@/features/teams/use-admin-teams";
import type { ColorVariant } from "@/types";

const REGISTRATION_STATUS_VARIANT: Record<RegistrationStatus, ColorVariant> = {
  registered: "success",
  pending: "warning",
  waitlisted: "violet",
  cancelled: "danger",
  completed: "primary",
};

/**
 * Department-scoped Admin Participation & Team Roster page (`/admin/participation`).
 * Displays both individual/hackathon registrations (`public.registrations`) and team rosters (`public.teams`).
 */
export function AdminParticipationPage() {
  const { isAdminAuthenticated, adminDepartment } = useAdminAuth();
  const { toast } = useToast();
  const { data: hackathons = [] } = useAdminDepartmentHackathons();
  const {
    data: registrations = [],
    isLoading: isRegsLoading,
    isError: isRegsError,
    error: regsError,
    refetch: refetchRegs,
  } = useAdminDepartmentRegistrations();
  const statusMutation = useAdminRegistrationStatusMutation();

  const {
    data: teams = [],
    isLoading: isTeamsLoading,
    isError: isTeamsError,
    error: teamsError,
    refetch: refetchTeams,
  } = useAdminDepartmentTeams(isAdminAuthenticated);

  const [activeTab, setActiveTab] = React.useState<"registrations" | "teams">(
    "registrations",
  );
  const [search, setSearch] = React.useState("");
  const [hackathonFilter, setHackathonFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");

  const hackathonOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const h of hackathons) {
      map.set(h.id, h.title);
    }
    for (const reg of registrations) {
      if (reg.hackathon?.id && reg.hackathon.title && !map.has(reg.hackathon.id)) {
        map.set(reg.hackathon.id, reg.hackathon.title);
      }
    }
    for (const team of teams) {
      if (team.hackathonId && team.hackathonTitle && !map.has(team.hackathonId)) {
        map.set(team.hackathonId, team.hackathonTitle);
      }
    }
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [hackathons, registrations, teams]);

  const filteredRegistrations = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return registrations.filter((reg) => {
      if (hackathonFilter !== "all" && reg.hackathonId !== hackathonFilter) {
        return false;
      }
      if (statusFilter !== "all" && reg.registrationStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (reg.student?.studentUid.toLowerCase().includes(q) ?? false) ||
        (reg.student?.fullName.toLowerCase().includes(q) ?? false) ||
        (reg.student?.registerNumber.toLowerCase().includes(q) ?? false) ||
        (reg.student?.collegeEmail.toLowerCase().includes(q) ?? false) ||
        (reg.hackathon?.title.toLowerCase().includes(q) ?? false) ||
        (reg.teamName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [registrations, search, hackathonFilter, statusFilter]);

  const filteredTeams = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((team) => {
      if (hackathonFilter !== "all" && team.hackathonId !== hackathonFilter) {
        return false;
      }
      if (!q) return true;
      return (
        team.name.toLowerCase().includes(q) ||
        team.hackathonTitle.toLowerCase().includes(q) ||
        team.members.some(
          (m) =>
            m.fullName.toLowerCase().includes(q) ||
            m.registerNumber.toLowerCase().includes(q),
        )
      );
    });
  }, [teams, search, hackathonFilter]);

  const canExportExcel = filteredRegistrations.length > 0 || filteredTeams.length > 0;

  const handleDownloadExcel = () => {
    if (!canExportExcel) return;

    const registrationRows = filteredRegistrations.map((reg, index) => [
      index + 1,
      reg.student?.studentUid || "—",
      reg.student?.fullName ?? "Student",
      reg.student?.registerNumber ?? "—",
      reg.student?.collegeEmail ?? "—",
      reg.departmentSnapshot || reg.student?.department || adminDepartment?.name || "—",
      `Year ${reg.academicYearSnapshot}`,
      `Semester ${reg.semesterSnapshot}`,
      reg.hackathon?.title ?? "Competition",
      reg.hackathon?.mode ?? "—",
      reg.teamName ?? "Solo",
      reg.registrationStatus,
      formatShortDate(reg.registeredAt),
      formatShortDate(reg.updatedAt),
    ]);

    const teamMemberRows: Array<Array<string | number>> = [];
    for (const team of filteredTeams) {
      const acceptedCount = team.members.filter((m) => m.status === "accepted").length;
      if (team.members.length === 0) {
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
      for (const member of team.members) {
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

    const today = new Date().toISOString().slice(0, 10);
    const deptCode = adminDepartment?.code ?? "dept";
    downloadExcelWorkbook(`${deptCode}-registered-details-${today}`, [
      {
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
        rows: registrationRows,
      },
      {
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
      },
    ]);

    toast({
      variant: "success",
      title: "Excel report downloaded",
      description: `${filteredRegistrations.length} registrations and ${teamMemberRows.length} team entries exported.`,
    });
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title="Participation Management"
        description={`Monitor student registrations, team rosters, and competition participation for ${adminDepartment?.name ?? "your department"}.`}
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
            disabled={!canExportExcel}
            onClick={handleDownloadExcel}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Excel (.xlsx)
          </Button>
        }
        className="mb-0"
      />

      {/* Tab Switcher + Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface p-1 self-start">
          <button
            type="button"
            onClick={() => setActiveTab("registrations")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "registrations"
                ? "bg-accent text-white"
                : "text-secondary-text hover:text-primary"
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Student Registrations ({filteredRegistrations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("teams")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "teams"
                ? "bg-accent text-white"
                : "text-secondary-text hover:text-primary"
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            Teams ({filteredTeams.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:items-center flex-1 lg:max-w-2xl">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === "registrations"
                  ? "Search student UID, name, register no., hackathon..."
                  : "Search teams, hackathons, or register numbers..."
              }
              aria-label="Search department participation"
              className="flex h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 py-2 text-sm text-primary placeholder:text-secondary-text/70 transition-all duration-150 hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 focus-visible:border-accent"
            />
          </div>

          <div className="sm:w-48">
            <Select
              aria-label="Filter by competition"
              options={[
                { value: "all", label: "All competitions" },
                ...hackathonOptions,
              ]}
              value={hackathonFilter}
              onChange={(e) => setHackathonFilter(e.target.value)}
            />
          </div>

          {activeTab === "registrations" && (
            <div className="sm:w-40">
              <Select
                aria-label="Filter by registration status"
                options={[
                  { value: "all", label: "All statuses" },
                  ...REGISTRATION_STATUSES.map((s) => ({ value: s, label: s })),
                ]}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {activeTab === "registrations" ? (
        isRegsLoading ? (
          <Card padding="lg" className="text-center text-sm text-secondary-text">
            Loading student registrations...
          </Card>
        ) : isRegsError ? (
          <Card padding="none" className="border-rose-200 bg-rose-50/50">
            <EmptyState
              className="py-10"
              icon={AlertCircle}
              tone="rose"
              title="Unable to load department registrations."
              description={
                regsError instanceof Error
                  ? regsError.message
                  : "Please refresh the page or try again."
              }
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => refetchRegs()}
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Retry
                </Button>
              }
            />
          </Card>
        ) : filteredRegistrations.length === 0 ? (
          <Card padding="none">
            <EmptyState
              className="py-10"
              icon={ClipboardCheck}
              tone="emerald"
              title={
                registrations.length === 0
                  ? "No student registrations yet."
                  : "No registrations match your filters."
              }
              description={
                registrations.length === 0
                  ? `Students who register for ${adminDepartment?.name ?? "this department"} competitions will appear here.`
                  : "Try adjusting your search query or status filter."
              }
            />
          </Card>
        ) : (
          <>
            {/* Mobile Registration Cards */}
            <div className="space-y-3 md:hidden">
              {filteredRegistrations.map((reg) => (
                <Card key={reg.id} padding="sm" className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-primary truncate">
                        {reg.student?.fullName ?? "Student"}
                      </p>
                      <p className="text-xs text-secondary-text tabular-nums">
                        {reg.student?.studentUid ? `${reg.student.studentUid} · ` : ""}
                        {reg.student?.registerNumber ?? "—"} · Year {reg.academicYearSnapshot} · Sem {reg.semesterSnapshot}
                      </p>
                    </div>
                    <Badge variant={REGISTRATION_STATUS_VARIANT[reg.registrationStatus]}>
                      {reg.registrationStatus}
                    </Badge>
                  </div>
                  <p className="text-xs font-medium text-primary">
                    {reg.hackathon?.title ?? "Competition"}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-secondary-text pt-1 border-t border-border">
                    <span>Team: {reg.teamName ?? "Solo"}</span>
                    <span>{formatShortDate(reg.registeredAt)}</span>
                  </div>
                  {reg.registrationStatus === "registered" && (
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            registrationId: reg.id,
                            status: "completed",
                          })
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Mark Completed
                      </Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>

            {/* Desktop Registrations Table */}
            <Card padding="none" className="hidden md:block overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-background/70 text-secondary-text">
                      <th className="py-3 px-4 font-semibold">Student</th>
                      <th className="py-3 px-3 font-semibold">Register No.</th>
                      <th className="py-3 px-3 font-semibold">Competition</th>
                      <th className="py-3 px-3 font-semibold">Team</th>
                      <th className="py-3 px-3 font-semibold">Year / Sem</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                      <th className="py-3 px-3 font-semibold">Registered</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredRegistrations.map((reg) => (
                      <tr key={reg.id} className="hover:bg-background/50 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-medium text-primary">
                            {reg.student?.fullName ?? "Student"}
                          </p>
                          <p className="text-[11px] text-secondary-text">
                            {reg.student?.collegeEmail ?? "—"}
                          </p>
                        </td>
                        <td className="py-3 px-3 font-mono font-medium text-primary tabular-nums">
                          {reg.student?.studentUid && (
                            <p className="text-[11px] font-semibold text-accent">
                              {reg.student.studentUid}
                            </p>
                          )}
                          <span>{reg.student?.registerNumber ?? "—"}</span>
                        </td>
                        <td className="py-3 px-3 font-medium text-primary">
                          {reg.hackathon?.title ?? "Competition"}
                        </td>
                        <td className="py-3 px-3 text-secondary-text">
                          {reg.teamName ?? "Solo"}
                        </td>
                        <td className="py-3 px-3 text-secondary-text whitespace-nowrap">
                          Y{reg.academicYearSnapshot} · S{reg.semesterSnapshot}
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant={REGISTRATION_STATUS_VARIANT[reg.registrationStatus]}>
                            {reg.registrationStatus}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-secondary-text tabular-nums whitespace-nowrap">
                          {formatShortDate(reg.registeredAt)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {reg.registrationStatus === "registered" ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={statusMutation.isPending}
                                onClick={() =>
                                  statusMutation.mutate({
                                    registrationId: reg.id,
                                    status: "completed",
                                  })
                                }
                              >
                                Complete
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-danger hover:text-danger"
                                disabled={statusMutation.isPending}
                                onClick={() =>
                                  statusMutation.mutate({
                                    registrationId: reg.id,
                                    status: "cancelled",
                                  })
                                }
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : reg.registrationStatus === "waitlisted" ||
                            reg.registrationStatus === "pending" ? (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={statusMutation.isPending}
                              onClick={() =>
                                statusMutation.mutate({
                                  registrationId: reg.id,
                                  status: "registered",
                                })
                              }
                            >
                              Approve
                            </Button>
                          ) : (
                            <span className="text-secondary-text">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )
      ) : isTeamsLoading ? (
        <Card padding="lg" className="text-center text-sm text-secondary-text">
          Loading department teams...
        </Card>
      ) : isTeamsError ? (
        <Card padding="none" className="border-rose-200 bg-rose-50/50">
          <EmptyState
            className="py-10"
            icon={AlertCircle}
            tone="rose"
            title="Unable to load department teams."
            description={
              teamsError instanceof Error
                ? teamsError.message
                : "Please refresh the page or try again."
            }
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => refetchTeams()}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry
              </Button>
            }
          />
        </Card>
      ) : filteredTeams.length === 0 ? (
        <Card padding="none">
          <EmptyState
            className="py-10"
            icon={ClipboardCheck}
            tone="emerald"
            title={
              teams.length === 0
                ? "No participation teams yet."
                : "No teams match your search."
            }
            description={
              teams.length === 0
                ? `Student teams created for ${adminDepartment?.name ?? "this department"} competitions will appear here.`
                : "Try adjusting your search query."
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredTeams.map((team) => {
            const acceptedCount = team.members.filter(
              (m) => m.status === "accepted",
            ).length;
            return (
              <Card key={team.id} padding="md" className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-primary break-words">
                        {team.name}
                      </h2>
                      <Badge
                        variant={team.status === "locked" ? "warning" : "success"}
                      >
                        {team.status === "locked" ? "Locked" : "Forming"}
                      </Badge>
                    </div>
                    <p className="text-xs text-secondary-text break-words">
                      {team.hackathonTitle}
                    </p>
                  </div>
                  <Badge variant="default" className="shrink-0 gap-1">
                    <Users className="w-3 h-3" aria-hidden="true" />
                    {acceptedCount} / {team.maxTeamSize}
                  </Badge>
                </div>

                <ul className="space-y-1.5 text-xs">
                  {team.members.map((member) => (
                    <li
                      key={member.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-background/70 px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-primary truncate">
                          {member.fullName}
                        </span>
                        <span className="text-secondary-text tabular-nums">
                          {member.registerNumber}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {member.role === "leader" && (
                          <Badge variant="primary" className="gap-1">
                            <Crown className="w-3 h-3" aria-hidden="true" />
                            Leader
                          </Badge>
                        )}
                        {member.status === "pending" && (
                          <Badge variant="warning">Pending</Badge>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
