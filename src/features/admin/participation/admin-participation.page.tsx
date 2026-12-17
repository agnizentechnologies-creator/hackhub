import * as React from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Crown,
  Download,
  GraduationCap,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { useToast } from "@/components/shared/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatShortDate } from "@/lib/utils";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  REGISTRATION_STATUSES,
  type RegistrationStatus,
} from "@/features/hackathons/types";
import {
  useAdminDepartmentHackathons,
  useAdminDepartmentProjectGuides,
  useAdminDepartmentRegistrations,
  useAdminProjectGuideMutations,
  useAdminRegistrationStatusMutation,
} from "@/features/hackathons/use-admin-hackathons";
import {
  useAdminDeleteTeamMutation,
  useAdminDepartmentTeams,
} from "@/features/teams/use-admin-teams";
import { useAdminDepartmentDailyCheckins } from "@/features/tracking/use-tracking";
import {
  PPT_STATUS_BADGE_VARIANT,
  type AdminDailyCheckinRecord,
} from "@/features/tracking/types";
import {
  formatPptStatusLabel,
  formatProjectStageLabel,
} from "@/features/tracking/utils";
import {
  ACADEMIC_YEARS,
  ALL_SEMESTERS,
  YEAR_SEMESTERS,
  type AcademicYear,
} from "@/types/academic";
import type { ColorVariant } from "@/types";
import { AdminDailyFollowUpPanel } from "./components/admin-daily-followup-panel";
import { ParticipationExportModal } from "./components/participation-export-modal";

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
  const deleteTeamMutation = useAdminDeleteTeamMutation();

  const {
    data: dailyCheckins = [],
    isLoading: isDailyCheckinsLoading,
    isError: isDailyCheckinsError,
    error: dailyCheckinsError,
    refetch: refetchDailyCheckins,
  } = useAdminDepartmentDailyCheckins(isAdminAuthenticated);

  const {
    data: projectGuides = [],
    isLoading: isGuidesLoading,
    isError: isGuidesError,
    error: guidesError,
    refetch: refetchGuides,
  } = useAdminDepartmentProjectGuides();
  const { createGuideMutation, deleteGuideMutation } =
    useAdminProjectGuideMutations();

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const activeTab: "registrations" | "followup" | "teams" | "guides" =
    rawTab === "followup" || rawTab === "teams" || rawTab === "guides"
      ? rawTab
      : "registrations";
  const setActiveTab = (
    nextTab: "registrations" | "followup" | "teams" | "guides",
  ) => {
    const next = new URLSearchParams(searchParams);
    if (nextTab === "registrations") {
      next.delete("tab");
    } else {
      next.set("tab", nextTab);
    }
    setSearchParams(next, { replace: true });
  };
  const [guideFullName, setGuideFullName] = React.useState("");
  const [guideDesignation, setGuideDesignation] = React.useState("");
  const [guideEmail, setGuideEmail] = React.useState("");
  const [confirmRemoveGuideId, setConfirmRemoveGuideId] = React.useState<string | null>(
    null,
  );
  const [confirmRemoveTeamId, setConfirmRemoveTeamId] = React.useState<string | null>(
    null,
  );
  const [search, setSearch] = React.useState("");
  const [hackathonFilter, setHackathonFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [yearFilter, setYearFilter] = React.useState<string>("all");
  const [semesterFilter, setSemesterFilter] = React.useState<string>("all");
  const [groupByYearSemester, setGroupByYearSemester] = React.useState(true);

  const semesterOptions = React.useMemo(() => {
    if (yearFilter !== "all") {
      const yearIdx = Number(yearFilter) - 1;
      const yearLabel = ACADEMIC_YEARS[yearIdx] as AcademicYear | undefined;
      if (yearLabel && YEAR_SEMESTERS[yearLabel]) {
        return YEAR_SEMESTERS[yearLabel].map((label) => ({
          value: String((ALL_SEMESTERS as readonly string[]).indexOf(label) + 1),
          label,
        }));
      }
    }
    return ALL_SEMESTERS.map((label, idx) => ({
      value: String(idx + 1),
      label,
    }));
  }, [yearFilter]);

  const handleYearFilterChange = (nextYear: string) => {
    setYearFilter(nextYear);
    if (nextYear !== "all") {
      const yearLabel = ACADEMIC_YEARS[Number(nextYear) - 1] as
        | AcademicYear
        | undefined;
      if (yearLabel && semesterFilter !== "all") {
        const validSemNums = YEAR_SEMESTERS[yearLabel].map((s) =>
          String((ALL_SEMESTERS as readonly string[]).indexOf(s) + 1),
        );
        if (!validSemNums.includes(semesterFilter)) {
          setSemesterFilter("all");
        }
      }
    }
  };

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
      if (yearFilter !== "all" && String(reg.academicYearSnapshot) !== yearFilter) {
        return false;
      }
      if (
        semesterFilter !== "all" &&
        String(reg.semesterSnapshot) !== semesterFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (reg.student?.studentUid.toLowerCase().includes(q) ?? false) ||
        (reg.student?.fullName.toLowerCase().includes(q) ?? false) ||
        (reg.student?.registerNumber.toLowerCase().includes(q) ?? false) ||
        (reg.student?.collegeEmail.toLowerCase().includes(q) ?? false) ||
        (reg.hackathon?.title.toLowerCase().includes(q) ?? false) ||
        (reg.teamName?.toLowerCase().includes(q) ?? false) ||
        (reg.projectGuide?.fullName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [registrations, search, hackathonFilter, statusFilter, yearFilter, semesterFilter]);

  const registrationGroupsByCohort = React.useMemo(() => {
    if (!groupByYearSemester) {
      return [
        {
          key: "all",
          title: "All Registrations",
          items: filteredRegistrations,
        },
      ];
    }

    const groups = new Map<
      string,
      {
        year: number;
        semester: number;
        title: string;
        items: typeof filteredRegistrations;
      }
    >();

    for (const reg of filteredRegistrations) {
      const year = reg.academicYearSnapshot;
      const semester = reg.semesterSnapshot;
      const key = `${year}-${semester}`;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(reg);
      } else {
        const yearLabel = ACADEMIC_YEARS[year - 1] ?? `Year ${year}`;
        const semLabel = ALL_SEMESTERS[semester - 1] ?? `Semester ${semester}`;
        groups.set(key, {
          year,
          semester,
          title: `${yearLabel} · ${semLabel}`,
          items: [reg],
        });
      }
    }

    return Array.from(groups.entries())
      .sort(([, a], [, b]) =>
        a.year !== b.year ? a.year - b.year : a.semester - b.semester,
      )
      .map(([key, group]) => ({
        key,
        title: group.title,
        items: group.items,
      }));
  }, [filteredRegistrations, groupByYearSemester]);

  const filteredProjectGuides = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projectGuides;
    return projectGuides.filter(
      (guide) =>
        guide.fullName.toLowerCase().includes(q) ||
        (guide.designation?.toLowerCase().includes(q) ?? false) ||
        (guide.email?.toLowerCase().includes(q) ?? false),
    );
  }, [projectGuides, search]);

  const guideAssignmentCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const reg of registrations) {
      if (reg.projectGuideId && reg.registrationStatus !== "cancelled") {
        counts.set(reg.projectGuideId, (counts.get(reg.projectGuideId) ?? 0) + 1);
      }
    }
    return counts;
  }, [registrations]);

  const handleAddGuide = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (guideFullName.trim().length < 2) return;
    try {
      await createGuideMutation.mutateAsync({
        fullName: guideFullName.trim(),
        designation: guideDesignation.trim() || undefined,
        email: guideEmail.trim() || undefined,
      });
      setGuideFullName("");
      setGuideDesignation("");
      setGuideEmail("");
    } catch {
      // Error toast is handled by mutation.
    }
  };

  const filteredTeams = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((team) => {
      if (hackathonFilter !== "all" && team.hackathonId !== hackathonFilter) {
        return false;
      }
      if (
        yearFilter !== "all" &&
        !team.members.some((m) => String(m.academicYear) === yearFilter)
      ) {
        return false;
      }
      if (
        semesterFilter !== "all" &&
        !team.members.some((m) => String(m.semester) === semesterFilter)
      ) {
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
  }, [teams, search, hackathonFilter, yearFilter, semesterFilter]);

  const latestCheckinByRegId = React.useMemo(() => {
    const map = new Map<string, AdminDailyCheckinRecord>();
    for (const reg of registrations) {
      const matchedTeam =
        teams.find(
          (t) =>
            t.hackathonId === reg.hackathonId &&
            t.members.some((m) => m.studentId === reg.studentId),
        ) ?? null;
      const latest = dailyCheckins.find((c) => {
        if (c.hackathonId !== reg.hackathonId) return false;
        if (matchedTeam && c.teamId === matchedTeam.id) return true;
        return (
          c.soloStudentId === reg.studentId || c.submittedBy === reg.studentId
        );
      });
      if (latest) {
        map.set(reg.id, latest);
      }
    }
    return map;
  }, [registrations, teams, dailyCheckins]);

  const [isExportModalOpen, setIsExportModalOpen] = React.useState(false);

  const canExportExcel =
    registrations.length > 0 || teams.length > 0 || dailyCheckins.length > 0;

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
            onClick={() => setIsExportModalOpen(true)}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Excel / PDF
          </Button>
        }
        className="mb-0"
      />

      {/* Tab Switcher + Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-1 self-start">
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
            onClick={() => setActiveTab("followup")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "followup"
                ? "bg-accent text-white"
                : "text-secondary-text hover:text-primary"
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Weekly Follow-Up ({dailyCheckins.length})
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
          <button
            type="button"
            onClick={() => setActiveTab("guides")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "guides"
                ? "bg-accent text-white"
                : "text-secondary-text hover:text-primary"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
            Project Guides ({projectGuides.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:items-center flex-1 lg:max-w-2xl">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text"
              aria-hidden="true"
            />
            <input
              id="admin-participation-search"
              name="q"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === "registrations"
                  ? "Search student UID, name, register no., guide, hackathon..."
                  : activeTab === "teams"
                    ? "Search teams, hackathons, or register numbers..."
                    : "Search project guides by name, designation, or email..."
              }
              aria-label="Search department participation"
              className="flex h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 py-2 text-base sm:text-sm text-primary placeholder:text-secondary-text/70 transition-colors duration-150 hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:border-accent"
            />
          </div>

          {activeTab !== "guides" && (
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
          )}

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

      {activeTab !== "guides" && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border bg-surface px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-secondary-text mr-1">
              Academic Cohort:
            </span>
            <div className="w-36">
              <Select
                aria-label="Filter by academic year"
                options={[
                  { value: "all", label: "All years" },
                  ...ACADEMIC_YEARS.map((label, idx) => ({
                    value: String(idx + 1),
                    label,
                  })),
                ]}
                value={yearFilter}
                onChange={(e) => handleYearFilterChange(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div className="w-40">
              <Select
                aria-label="Filter by semester"
                options={[
                  { value: "all", label: "All semesters" },
                  ...semesterOptions,
                ]}
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            {(yearFilter !== "all" || semesterFilter !== "all") && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setYearFilter("all");
                  setSemesterFilter("all");
                }}
              >
                Reset Year/Sem
              </Button>
            )}
          </div>

          {activeTab === "registrations" && (
            <label className="inline-flex items-center gap-2 text-xs text-primary cursor-pointer select-none">
              <input
                id="group-registrations-by-year-sem"
                name="groupByYearSemester"
                type="checkbox"
                checked={groupByYearSemester}
                onChange={(e) => setGroupByYearSemester(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
              />
              <span>Separate by Year &amp; Semester</span>
            </label>
          )}
        </div>
      )}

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
          <div className="space-y-5">
            {registrationGroupsByCohort.map((group) => (
              <div key={group.key} className="space-y-3">
                {groupByYearSemester && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-4 py-2.5">
                    <h2 className="text-sm font-semibold text-primary">
                      {group.title}
                    </h2>
                    <Badge variant="default">
                      {group.items.length}{" "}
                      {group.items.length === 1 ? "registration" : "registrations"}
                    </Badge>
                  </div>
                )}

                {/* Mobile Registration Cards */}
                <div className="space-y-3 md:hidden">
                  {group.items.map((reg) => (
                    <Card key={reg.id} padding="sm" className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-primary truncate">
                            {reg.student?.fullName ?? "Student"}
                          </p>
                          <p className="text-xs text-secondary-text tabular-nums">
                            {reg.student?.studentUid ? `${reg.student.studentUid} · ` : ""}
                            {reg.student?.registerNumber ?? "—"}
                          </p>
                          <p className="text-[11px] font-mono text-secondary-text mt-0.5">
                            Year {reg.academicYearSnapshot} · Semester {reg.semesterSnapshot}
                          </p>
                        </div>
                        <Badge variant={REGISTRATION_STATUS_VARIANT[reg.registrationStatus]}>
                          {reg.registrationStatus}
                        </Badge>
                      </div>
                      <p className="text-xs font-medium text-primary">
                        {reg.hackathon?.title ?? "Competition"}
                      </p>
                      {(() => {
                        const latest = latestCheckinByRegId.get(reg.id);
                        if (!latest) return null;
                        return (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <Badge variant={PPT_STATUS_BADGE_VARIANT[latest.pptStatus]}>
                              {formatPptStatusLabel(latest.pptStatus, true)}
                            </Badge>
                            <span className="text-secondary-text truncate">
                              {latest.projectStage
                                ? formatProjectStageLabel(latest.projectStage)
                                : latest.writtenStatement}
                            </span>
                          </div>
                        );
                      })()}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-secondary-text pt-1 border-t border-border">
                        <span>Team: {reg.teamName ?? "Solo"}</span>
                        <span>
                          Guide:{" "}
                          <span className="font-medium text-primary">
                            {reg.projectGuide?.fullName ?? "Not selected"}
                          </span>
                        </span>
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
                          <th className="py-3 px-3 font-semibold">Year</th>
                          <th className="py-3 px-3 font-semibold">Semester</th>
                          <th className="py-3 px-3 font-semibold">Competition</th>
                          <th className="py-3 px-3 font-semibold">Team</th>
                          <th className="py-3 px-3 font-semibold">Project Guide</th>
                          <th className="py-3 px-3 font-semibold">PPT &amp; Progress</th>
                          <th className="py-3 px-3 font-semibold">Status</th>
                          <th className="py-3 px-3 font-semibold">Registered</th>
                          <th className="py-3 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {group.items.map((reg) => (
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
                            <td className="py-3 px-3 font-medium text-primary whitespace-nowrap">
                              {ACADEMIC_YEARS[reg.academicYearSnapshot - 1] ??
                                `Year ${reg.academicYearSnapshot}`}
                            </td>
                            <td className="py-3 px-3 text-secondary-text whitespace-nowrap">
                              {ALL_SEMESTERS[reg.semesterSnapshot - 1] ??
                                `Sem ${reg.semesterSnapshot}`}
                            </td>
                            <td className="py-3 px-3 font-medium text-primary">
                              {reg.hackathon?.title ?? "Competition"}
                            </td>
                            <td className="py-3 px-3 text-secondary-text">
                              {reg.teamName ?? "Solo"}
                            </td>
                            <td className="py-3 px-3 text-primary font-medium">
                              {reg.projectGuide ? (
                                <span>
                                  {reg.projectGuide.fullName}
                                  {reg.projectGuide.designation ? (
                                    <span className="block text-[11px] font-normal text-secondary-text">
                                      {reg.projectGuide.designation}
                                    </span>
                                  ) : null}
                                </span>
                              ) : (
                                <span className="font-normal text-secondary-text">—</span>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              {(() => {
                                const latest = latestCheckinByRegId.get(reg.id);
                                if (!latest) {
                                  return (
                                    <span className="text-secondary-text">
                                      No check-in yet
                                    </span>
                                  );
                                }
                                return (
                                  <div className="space-y-0.5 max-w-[180px]">
                                    <Badge
                                      variant={
                                        PPT_STATUS_BADGE_VARIANT[latest.pptStatus]
                                      }
                                    >
                                      {formatPptStatusLabel(latest.pptStatus, true)}
                                    </Badge>
                                    <p className="text-[11px] text-secondary-text truncate">
                                      {latest.projectStage
                                        ? formatProjectStageLabel(latest.projectStage)
                                        : latest.writtenStatement}
                                    </p>
                                  </div>
                                );
                              })()}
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
                              ) : reg.registrationStatus === "cancelled" ? (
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
                                  Restore
                                </Button>
                              ) : reg.registrationStatus === "completed" ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={statusMutation.isPending}
                                  onClick={() =>
                                    statusMutation.mutate({
                                      registrationId: reg.id,
                                      status: "registered",
                                    })
                                  }
                                >
                                  Reopen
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
              </div>
            ))}
          </div>
        )
      ) : activeTab === "followup" ? (
        <AdminDailyFollowUpPanel
          registrations={registrations}
          teams={teams}
          dailyCheckins={dailyCheckins}
          isLoading={isDailyCheckinsLoading || isRegsLoading || isTeamsLoading}
          isError={isDailyCheckinsError}
          error={dailyCheckinsError}
          onRefresh={() => {
            refetchDailyCheckins().catch(() => undefined);
          }}
          search={search}
          hackathonFilter={hackathonFilter}
          yearFilter={yearFilter}
          semesterFilter={semesterFilter}
        />
      ) : activeTab === "teams" ? (
        isTeamsLoading ? (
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
            const isConfirmingRemove = confirmRemoveTeamId === team.id;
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
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-medium text-primary truncate">
                          {member.fullName}
                        </span>
                        <span className="text-secondary-text tabular-nums">
                          {member.registerNumber}
                        </span>
                        <span className="font-mono text-[11px] text-secondary-text">
                          Y{member.academicYear} · S{member.semester}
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

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                  {isConfirmingRemove ? (
                    <>
                      <span className="text-[11px] text-danger mr-auto">
                        Remove this team and all its invites?
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={deleteTeamMutation.isPending}
                        onClick={() => setConfirmRemoveTeamId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        isLoading={deleteTeamMutation.isPending}
                        onClick={async () => {
                          try {
                            await deleteTeamMutation.mutateAsync({
                              teamId: team.id,
                              teamName: team.name,
                            });
                            setConfirmRemoveTeamId(null);
                          } catch {
                            // Error toast handled by mutation.
                          }
                        }}
                      >
                        Confirm Remove
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-danger hover:text-danger"
                      onClick={() => setConfirmRemoveTeamId(team.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Remove Team
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )
      ) : (
        <div className="space-y-4">
          <Card padding="md" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-primary">
                  Add Project Guide
                </h2>
                <p className="text-xs text-secondary-text">
                  Guides added here appear for all{" "}
                  <span className="font-medium text-primary">
                    {adminDepartment?.name ?? "department"}
                  </span>{" "}
                  students to select during and after hackathon registration.
                </p>
              </div>
              <Badge variant="default">
                {projectGuides.length} {projectGuides.length === 1 ? "guide" : "guides"}
              </Badge>
            </div>

            <form
              onSubmit={handleAddGuide}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <Input
                label="Guide Full Name"
                placeholder="e.g. Dr. K. Anitha"
                value={guideFullName}
                onChange={(e) => setGuideFullName(e.target.value)}
                required
                minLength={2}
              />
              <Input
                label="Designation (Optional)"
                placeholder="e.g. Assistant Professor"
                value={guideDesignation}
                onChange={(e) => setGuideDesignation(e.target.value)}
              />
              <Input
                label="Email (Optional)"
                type="email"
                placeholder="e.g. anitha@college.edu"
                value={guideEmail}
                onChange={(e) => setGuideEmail(e.target.value)}
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={createGuideMutation.isPending}
                disabled={guideFullName.trim().length < 2}
                className="w-full"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add Project Guide
              </Button>
            </form>
          </Card>

          {isGuidesLoading ? (
            <Card padding="lg" className="text-center text-sm text-secondary-text">
              Loading project guides...
            </Card>
          ) : isGuidesError ? (
            <Card padding="none" className="border-rose-200 bg-rose-50/50">
              <EmptyState
                className="py-10"
                icon={AlertCircle}
                tone="rose"
                title="Unable to load project guides."
                description={
                  guidesError instanceof Error
                    ? guidesError.message
                    : "Please refresh the page or try again."
                }
                action={
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => refetchGuides()}
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Retry
                  </Button>
                }
              />
            </Card>
          ) : filteredProjectGuides.length === 0 ? (
            <Card padding="none">
              <EmptyState
                className="py-10"
                icon={GraduationCap}
                tone="emerald"
                title={
                  projectGuides.length === 0
                    ? "No project guides added yet."
                    : "No project guides match your search."
                }
                description={
                  projectGuides.length === 0
                    ? "Add faculty mentors or project guides above so students can select them from the Student Portal."
                    : "Try adjusting your search query."
                }
              />
            </Card>
          ) : (
            <Card padding="none" className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-background/70 text-secondary-text">
                      <th className="py-3 px-4 font-semibold">Project Guide</th>
                      <th className="py-3 px-3 font-semibold">Designation</th>
                      <th className="py-3 px-3 font-semibold">Email</th>
                      <th className="py-3 px-3 font-semibold">Assigned Registrations</th>
                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredProjectGuides.map((guide) => {
                      const assignedCount = guideAssignmentCounts.get(guide.id) ?? 0;
                      const isConfirming = confirmRemoveGuideId === guide.id;
                      return (
                        <tr
                          key={guide.id}
                          className="hover:bg-background/50 transition-colors"
                        >
                          <td className="py-3 px-4 font-medium text-primary">
                            {guide.fullName}
                          </td>
                          <td className="py-3 px-3 text-secondary-text">
                            {guide.designation ?? "—"}
                          </td>
                          <td className="py-3 px-3 text-secondary-text">
                            {guide.email ?? "—"}
                          </td>
                          <td className="py-3 px-3 font-mono text-primary tabular-nums">
                            {assignedCount}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {isConfirming ? (
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={deleteGuideMutation.isPending}
                                  onClick={() => setConfirmRemoveGuideId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  isLoading={deleteGuideMutation.isPending}
                                  onClick={async () => {
                                    try {
                                      await deleteGuideMutation.mutateAsync({
                                        id: guide.id,
                                        fullName: guide.fullName,
                                      });
                                      setConfirmRemoveGuideId(null);
                                    } catch {
                                      // Error toast handled by mutation.
                                    }
                                  }}
                                >
                                  Confirm Remove
                                </Button>
                              </div>
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-danger hover:text-danger"
                                onClick={() => setConfirmRemoveGuideId(guide.id)}
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Remove
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      <ParticipationExportModal
        open={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        departmentName={adminDepartment?.name ?? "Department"}
        departmentCode={adminDepartment?.code ?? "dept"}
        registrations={registrations}
        teams={teams}
        dailyCheckins={dailyCheckins}
        hackathonOptions={hackathonOptions}
        initialHackathonId={hackathonFilter}
        initialStatusFilter={statusFilter}
        initialYearFilter={yearFilter}
        initialSemesterFilter={semesterFilter}
        onExported={({ registrationCount, teamRowCount, filename }) => {
          toast({
            variant: "success",
            title: `Downloaded ${filename}`,
            description: `${registrationCount} registrations and ${teamRowCount} team rows exported.`,
          });
        }}
      />
    </section>
  );
}
