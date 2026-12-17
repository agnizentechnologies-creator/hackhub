import * as React from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Compass,
  Download,
  FileText,
  RefreshCw,
  User,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/shared/toast";
import { cn, formatShortDate } from "@/lib/utils";
import { useStudentAuth } from "@/features/auth/student-auth-context";
import { StudentRegistrationExportModal } from "@/features/dashboard/components/student-registration-export-modal";
import { HackathonDetailsDialog } from "@/features/hackathons/components/hackathon-details-dialog";
import { getRegisteredHackathonByIdForStudent } from "@/features/hackathons/repository";
import {
  formatProjectGuideOptionLabel,
  type Hackathon,
  type HackathonRegistrationRecord,
  type RegistrationStatus,
} from "@/features/hackathons/types";
import {
  useStudentProjectGuides,
  useStudentPublishedHackathons,
  useStudentRegistrationMutations,
  useStudentRegistrations,
  useStudentSavedHackathons,
  useToggleSavedHackathonMutation,
} from "@/features/hackathons/use-hackathons";
import { TeamManagementSection } from "@/features/teams/components/team-management-section";
import { useMyTeams } from "@/features/teams/use-teams";
import type { ColorVariant } from "@/types";
import { DailyCheckinModal } from "./components/daily-checkin-modal";
import {
  PPT_STATUS_BADGE_VARIANT,
  PROJECT_STAGE_BADGE_VARIANT,
  type DailyCheckinRecord,
} from "./types";
import { useMyDailyCheckins, useUpsertDailyCheckinMutation } from "./use-tracking";
import {
  classifyStudentRegistration,
  findCheckinForRegistration,
  formatPptStatusLabel,
  formatProjectStageLabel,
  getFollowUpDateBounds,
  getLocalTodayIsoDate,
  listCheckinsForRegistration,
} from "./utils";

type TrackingTab = "daily" | "solo" | "team" | "teams";

const REGISTRATION_STATUS_VARIANT: Record<RegistrationStatus, ColorVariant> = {
  registered: "success",
  pending: "warning",
  waitlisted: "violet",
  cancelled: "danger",
  completed: "primary",
};

const TABS: ReadonlyArray<{ id: TrackingTab; label: string }> = [
  { id: "daily", label: "Daily Follow-Up" },
  { id: "solo", label: "Solo Registrations" },
  { id: "team", label: "Team Registrations" },
  { id: "teams", label: "Team Formation & Invites" },
];

export function StudentTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const { isAuthenticated, isProfileComplete, isProfileLoading, profile } =
    useStudentAuth();

  const rawTab = searchParams.get("tab");
  const activeTab: TrackingTab =
    rawTab === "solo" || rawTab === "team" || rawTab === "teams"
      ? rawTab
      : "daily";

  const setActiveTab = (tab: TrackingTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === "daily") {
      next.delete("tab");
    } else {
      next.set("tab", tab);
    }
    setSearchParams(next, { replace: true });
  };

  const tabButtonRefs = React.useRef<Record<TrackingTab, HTMLButtonElement | null>>({
    daily: null,
    solo: null,
    team: null,
    teams: null,
  });

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    let nextIndex = -1;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === "ArrowLeft")
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;

    if (nextIndex !== -1) {
      event.preventDefault();
      const targetTab = TABS[nextIndex].id;
      setActiveTab(targetTab);
      const btn = tabButtonRefs.current[targetTab];
      btn?.focus();
      btn?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };

  const enabled = Boolean(isAuthenticated && isProfileComplete && profile?.id);

  const { data: hackathons = [] } = useStudentPublishedHackathons();
  const {
    data: registrations = [],
    registrationsByHackathonId,
    isLoading: isRegsLoading,
    isError: isRegsError,
    error: regsError,
    refetch: refetchRegs,
  } = useStudentRegistrations();
  const { data: myTeams = [] } = useMyTeams(enabled);
  const {
    data: dailyCheckins = [],
    isLoading: isCheckinsLoading,
    refetch: refetchCheckins,
  } = useMyDailyCheckins(enabled);
  const upsertCheckinMutation = useUpsertDailyCheckinMutation();

  const { savedIds } = useStudentSavedHackathons();
  const { toggleSave, isPendingFor } = useToggleSavedHackathonMutation();
  const { data: projectGuides = [] } = useStudentProjectGuides();
  const { registerMutation, cancelMutation, updateProjectGuideMutation } =
    useStudentRegistrationMutations();

  const [dailyFilter, setDailyFilter] = React.useState<"active" | "all">("active");
  const [selectedHackathon, setSelectedHackathon] = React.useState<Hackathon | null>(
    null,
  );
  const [isExportModalOpen, setIsExportModalOpen] = React.useState(false);
  const [updatingGuideRegId, setUpdatingGuideRegId] = React.useState<string | null>(
    null,
  );
  const [checkinModalTarget, setCheckinModalTarget] = React.useState<{
    registration: HackathonRegistrationRecord;
    teamId: string | null;
    teamDisplayName: string | null;
    initialDate?: string;
  } | null>(null);

  const todayIso = getLocalTodayIsoDate();

  const hackathonsById = React.useMemo(
    () => new Map(hackathons.map((item) => [item.id, item])),
    [hackathons],
  );

  const projectGuideOptions = React.useMemo(
    () =>
      projectGuides.map((guide) => ({
        value: guide.id,
        label: formatProjectGuideOptionLabel(guide),
      })),
    [projectGuides],
  );

  const classifiedRegistrations = React.useMemo(() => {
    const studentId = profile?.id;
    return registrations.map((reg) => {
      const classification = classifyStudentRegistration(reg, myTeams, studentId);
      const bounds = getFollowUpDateBounds(
        reg.registeredAt,
        reg.hackathon?.eventStartDate,
        reg.hackathon?.eventEndDate,
        todayIso,
      );
      const logs = studentId
        ? listCheckinsForRegistration(
            dailyCheckins,
            reg.hackathonId,
            studentId,
            classification.team?.id ?? null,
          )
        : [];
      const todayLog = studentId
        ? findCheckinForRegistration(
            dailyCheckins,
            reg,
            classification.team?.id ?? null,
            todayIso,
          )
        : undefined;
      const latestLog = logs[0] ?? null;

      return {
        reg,
        ...classification,
        bounds,
        logs,
        todayLog,
        latestLog,
      };
    });
  }, [registrations, myTeams, profile?.id, dailyCheckins, todayIso]);

  const soloEntries = React.useMemo(
    () => classifiedRegistrations.filter((item) => item.participationKind === "solo"),
    [classifiedRegistrations],
  );

  const teamEntries = React.useMemo(
    () => classifiedRegistrations.filter((item) => item.participationKind === "team"),
    [classifiedRegistrations],
  );

  const followUpEntries = React.useMemo(() => {
    const nonCancelled = classifiedRegistrations.filter(
      (item) => item.reg.registrationStatus !== "cancelled",
    );
    if (dailyFilter === "active") {
      return nonCancelled.filter(
        (item) =>
          !item.bounds.hasEnded && item.reg.registrationStatus !== "completed",
      );
    }
    return nonCancelled;
  }, [classifiedRegistrations, dailyFilter]);

  const activeWindowPendingToday = React.useMemo(
    () =>
      classifiedRegistrations.filter(
        (item) =>
          item.reg.registrationStatus === "registered" &&
          item.bounds.canLogToday &&
          !item.todayLog,
      ),
    [classifiedRegistrations],
  );

  const activeWindowTotal = React.useMemo(
    () =>
      classifiedRegistrations.filter(
        (item) =>
          item.reg.registrationStatus === "registered" && item.bounds.canLogToday,
      ).length,
    [classifiedRegistrations],
  );

  const handleSelectProjectGuide = async (
    registrationId: string,
    projectGuideId: string | null,
  ) => {
    setUpdatingGuideRegId(registrationId);
    try {
      await updateProjectGuideMutation.mutateAsync({
        registrationId,
        projectGuideId,
      });
    } finally {
      setUpdatingGuideRegId((prev) => (prev === registrationId ? null : prev));
    }
  };

  const handleManageRegisteredHackathon = async (hackathonId: string) => {
    const existing = hackathonsById.get(hackathonId);
    if (existing) {
      setSelectedHackathon(existing);
      return;
    }
    const fetched = await getRegisteredHackathonByIdForStudent(hackathonId);
    if (fetched) {
      setSelectedHackathon(fetched);
      return;
    }
    toast({
      variant: "danger",
      title: "Unable to open competition details",
      description: "Please refresh and try again.",
    });
  };

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (isProfileLoading && !profile) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center py-12 text-xs text-secondary-text">
        Loading student tracking…
      </div>
    );
  }

  if (!isProfileComplete || !profile) {
    return <Navigate to="/dashboard" replace />;
  }

  const activeModalLogs: DailyCheckinRecord[] = checkinModalTarget
    ? listCheckinsForRegistration(
        dailyCheckins,
        checkinModalTarget.registration.hackathonId,
        profile.id,
        checkinModalTarget.teamId,
      )
    : [];

  const activeModalBounds = checkinModalTarget
    ? getFollowUpDateBounds(
        checkinModalTarget.registration.registeredAt,
        checkinModalTarget.registration.hackathon?.eventStartDate,
        checkinModalTarget.registration.hackathon?.eventEndDate,
        todayIso,
      )
    : null;

  return (
    <section className="space-y-6 pb-12">
      {/* Header */}
      <header className="flex flex-col gap-4 pt-1 sm:flex-row sm:items-end sm:justify-between border-b-2 border-primary/80 pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-accent">
              Participation &amp; Daily Follow-Up
            </span>
            {profile.studentUid && (
              <span className="rounded border border-[#D6B4AA] bg-accent-tint px-2 py-0.5 font-mono text-[11px] font-semibold text-accent">
                {profile.studentUid}
              </span>
            )}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-primary tracking-[-0.02em] leading-tight">
            My Tracking &amp; Registrations
          </h1>
          <p className="text-xs sm:text-sm text-secondary-text max-w-2xl">
            Manage Solo and Team entries separately, submit daily PPT &amp; project status check-ins from registration through event completion, and download filtered participation reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={registrations.length === 0}
            onClick={() => setIsExportModalOpen(true)}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Participation Report
          </Button>
          <Link to="/hackathons">
            <Button type="button" variant="secondary" size="sm">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              Explore
            </Button>
          </Link>
        </div>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-lg border border-border bg-surface p-4 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-secondary-text">
              Active Follow-Ups
            </p>
            <p className="mt-1 font-serif text-2xl font-medium text-primary tabular-nums">
              {activeWindowTotal}
            </p>
          </div>
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#D6B4AA] bg-accent-tint text-accent">
            <CalendarCheck className="w-4 h-4" aria-hidden="true" />
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-secondary-text">
              Today&apos;s Check-In
            </p>
            <p className="mt-1 font-serif text-2xl font-medium text-primary tabular-nums">
              {activeWindowTotal === 0
                ? "—"
                : activeWindowPendingToday.length === 0
                  ? "All Done"
                  : `${activeWindowPendingToday.length} Pending`}
            </p>
          </div>
          <span
            className={cn(
              "inline-flex h-10 w-10 items-center justify-center rounded-md border",
              activeWindowPendingToday.length > 0
                ? "border-amber-300 bg-amber-50 text-amber-700"
                : "border-[#A9CBB2] bg-[#EAF3EC] text-[#224B2D]",
            )}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-secondary-text">
              Solo Entries
            </p>
            <p className="mt-1 font-serif text-2xl font-medium text-primary tabular-nums">
              {soloEntries.length}
            </p>
          </div>
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted text-primary">
            <User className="w-4 h-4" aria-hidden="true" />
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-secondary-text">
              Team Entries
            </p>
            <p className="mt-1 font-serif text-2xl font-medium text-primary tabular-nums">
              {teamEntries.length}
            </p>
          </div>
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted text-primary">
            <Users className="w-4 h-4" aria-hidden="true" />
          </span>
        </div>
      </div>

      {/* Pending Today Attention Prompt */}
      {activeWindowPendingToday.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-amber-950 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              Daily PPT &amp; Project Check-In Needed ({formatShortDate(todayIso)})
            </p>
            <p className="text-xs text-amber-900">
              {activeWindowPendingToday.length === 1
                ? `Please confirm today's PPT and project status for ${activeWindowPendingToday[0].reg.hackathon?.title ?? "your hackathon"}.`
                : `You have ${activeWindowPendingToday.length} active hackathons awaiting today's PPT confirmation and project status update.`}
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="shrink-0"
            onClick={() => {
              const first = activeWindowPendingToday[0];
              setCheckinModalTarget({
                registration: first.reg,
                teamId: first.team?.id ?? null,
                teamDisplayName: first.teamDisplayName,
                initialDate: todayIso,
              });
            }}
          >
            Update Today&apos;s Status
          </Button>
        </div>
      )}

      {/* Separated Navigation Tabs */}
      <div className="border-b border-border">
        <div
          role="tablist"
          aria-label="Tracking sections"
          className="flex items-center gap-1 overflow-x-auto pb-px"
        >
          {TABS.map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            const count =
              tab.id === "daily"
                ? followUpEntries.length
                : tab.id === "solo"
                  ? soloEntries.length
                  : tab.id === "team"
                    ? teamEntries.length
                    : myTeams.length;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabButtonRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                id={`tracking-tab-${tab.id}`}
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={cn(
                  "relative shrink-0 whitespace-nowrap px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 rounded-t-md",
                  isSelected
                    ? "text-accent after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:border-accent"
                    : "text-secondary-text hover:text-primary",
                )}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Panels */}
      {isRegsLoading || isCheckinsLoading ? (
        <Card padding="lg" className="text-center text-xs text-secondary-text">
          Loading registrations and daily check-ins…
        </Card>
      ) : isRegsError ? (
        <Card padding="md" className="border-danger/30 bg-[#FAEDED]">
          <EmptyState
            className="py-6"
            icon={AlertCircle}
            tone="rose"
            title="Unable to load tracking records"
            description={
              regsError instanceof Error
                ? regsError.message
                : "Please refresh and try again."
            }
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  refetchRegs().catch(() => undefined);
                  refetchCheckins().catch(() => undefined);
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {/* TAB 1: DAILY FOLLOW-UP */}
          <div
            role="tabpanel"
            id="tracking-panel-daily"
            aria-labelledby="tracking-tab-daily"
            hidden={activeTab !== "daily"}
            tabIndex={activeTab === "daily" ? 0 : undefined}
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-secondary-text">
                  Track daily PPT submission confirmations and project updates from registration date until the hackathon end date.
                </p>
                <div className="w-44">
                  <Select
                    aria-label="Filter follow-up competitions"
                    value={dailyFilter}
                    options={[
                      { value: "active", label: "Active competitions" },
                      { value: "all", label: "All (including ended)" },
                    ]}
                    onChange={(e) =>
                      setDailyFilter(e.target.value as "active" | "all")
                    }
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              {followUpEntries.length === 0 ? (
                <Card padding="none">
                  <EmptyState
                    className="py-10"
                    icon={CalendarCheck}
                    title={
                      registrations.length === 0
                        ? "No registered hackathons to follow yet."
                        : "No active hackathons in the follow-up window."
                    }
                    description="Once you register for a hackathon on HackHub, daily PPT and project progress check-ins will appear here until the event ends."
                    action={
                      registrations.length === 0 ? (
                        <Link to="/hackathons">
                          <Button type="button" variant="primary" size="sm">
                            Explore Hackathons
                          </Button>
                        </Link>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setDailyFilter("all")}
                        >
                          Show Ended Competitions
                        </Button>
                      )
                    }
                  />
                </Card>
              ) : (
                <div className="space-y-4">
                  {followUpEntries.map(
                    ({
                      reg,
                      participationKind,
                      team,
                      teamDisplayName,
                      bounds,
                      logs,
                      todayLog,
                      latestLog,
                    }) => {
                      const logsByDate = new Map(logs.map((l) => [l.checkinDate, l]));
                      const recentDays = [...bounds.loggableDates].slice(-10);

                      return (
                        <Card key={reg.id} padding="md" className="space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-border pb-3.5">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h2 className="font-serif text-lg font-medium text-primary">
                                  {reg.hackathon?.title ?? "Competition"}
                                </h2>
                                <Badge
                                  variant={
                                    participationKind === "team" ? "violet" : "primary"
                                  }
                                >
                                  {participationKind === "team"
                                    ? `Team: ${teamDisplayName}`
                                    : "Solo"}
                                </Badge>
                                <Badge variant={REGISTRATION_STATUS_VARIANT[reg.registrationStatus]}>
                                  {reg.registrationStatus}
                                </Badge>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary-text">
                                <span>
                                  Window: {formatShortDate(bounds.startDate)} –{" "}
                                  {formatShortDate(bounds.endDate)}
                                </span>
                                <span>·</span>
                                <span>
                                  Guide: {reg.projectGuide?.fullName ?? "Not selected"}
                                </span>
                                <span>·</span>
                                <span className="font-mono text-[11px]">
                                  {logs.length}/{Math.max(1, bounds.loggableDates.length)} days logged
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <Button
                                type="button"
                                variant={todayLog ? "secondary" : "primary"}
                                size="sm"
                                disabled={bounds.loggableDates.length === 0}
                                onClick={() =>
                                  setCheckinModalTarget({
                                    registration: reg,
                                    teamId: team?.id ?? null,
                                    teamDisplayName,
                                    initialDate: bounds.maxLoggableDate,
                                  })
                                }
                              >
                                {todayLog
                                  ? "Edit Today's Update"
                                  : bounds.canLogToday
                                    ? "Log Today's Status"
                                    : "View / Log Day"}
                              </Button>
                            </div>
                          </div>

                          {/* Latest / Today Summary */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="rounded-lg border border-border bg-background/60 p-3 space-y-1">
                              <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
                                PPT Submission Status
                              </p>
                              <div className="flex items-center gap-2">
                                {latestLog ? (
                                  <Badge variant={PPT_STATUS_BADGE_VARIANT[latestLog.pptStatus]}>
                                    {formatPptStatusLabel(latestLog.pptStatus)}
                                  </Badge>
                                ) : (
                                  <Badge variant="warning">Pending Confirmation</Badge>
                                )}
                              </div>
                              {todayLog ? (
                                <p className="text-[11px] text-emerald-700 font-medium">
                                  Confirmed today ({formatShortDate(todayIso)})
                                </p>
                              ) : bounds.canLogToday ? (
                                <p className="text-[11px] text-amber-700 font-medium">
                                  Not updated today yet
                                </p>
                              ) : null}
                            </div>

                            <div className="rounded-lg border border-border bg-background/60 p-3 space-y-1 md:col-span-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
                                  Latest Project Progress
                                </p>
                                {latestLog && (
                                  <span className="font-mono text-[11px] text-secondary-text">
                                    {formatShortDate(latestLog.checkinDate)} · By{" "}
                                    {latestLog.updatedByName || latestLog.submittedByName}
                                  </span>
                                )}
                              </div>
                              {latestLog ? (
                                <div className="space-y-1.5">
                                  {latestLog.projectStage && (
                                    <Badge
                                      variant={
                                        PROJECT_STAGE_BADGE_VARIANT[
                                          latestLog.projectStage
                                        ]
                                      }
                                    >
                                      {formatProjectStageLabel(latestLog.projectStage)}
                                    </Badge>
                                  )}
                                  {latestLog.writtenStatement && (
                                    <p className="text-xs text-primary leading-relaxed">
                                      &ldquo;{latestLog.writtenStatement}&rdquo;
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <p className="text-xs text-secondary-text">
                                  No daily update recorded yet. Submit your first PPT confirmation &amp; project status.
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Daily Timeline Strip */}
                          {recentDays.length > 0 && (
                            <div className="space-y-2">
                              <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
                                Daily Check-In Timeline (Click any date to log or edit)
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {recentDays.map((dayIso) => {
                                  const dayEntry = logsByDate.get(dayIso);
                                  return (
                                    <button
                                      key={dayIso}
                                      type="button"
                                      onClick={() =>
                                        setCheckinModalTarget({
                                          registration: reg,
                                          teamId: team?.id ?? null,
                                          teamDisplayName,
                                          initialDate: dayIso,
                                        })
                                      }
                                      className={cn(
                                        "inline-flex items-center gap-1 rounded border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer",
                                        dayEntry
                                          ? dayEntry.pptStatus === "submitted"
                                            ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                            : "border-primary/25 bg-muted/60 text-primary hover:bg-muted"
                                          : dayIso === todayIso
                                            ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                            : "border-dashed border-border bg-background text-secondary-text hover:border-primary/40",
                                      )}
                                    >
                                      <span>{formatShortDate(dayIso)}</span>
                                      <span>
                                        {dayEntry
                                          ? dayEntry.pptStatus === "submitted"
                                            ? "· PPT ✓"
                                            : "· Logged"
                                          : "· Pending"}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </Card>
                      );
                    },
                  )}
                </div>
              )}
            </div>
          </div>

          {/* TAB 2: SOLO REGISTRATIONS */}
          <div
            role="tabpanel"
            id="tracking-panel-solo"
            aria-labelledby="tracking-tab-solo"
            hidden={activeTab !== "solo"}
            tabIndex={activeTab === "solo" ? 0 : undefined}
          >
            {soloEntries.length === 0 ? (
              <Card padding="none">
                <EmptyState
                  className="py-10"
                  icon={User}
                  title="No solo registrations"
                  description="Individual hackathon registrations (without a team) will appear here cleanly, separate from team entries."
                  action={
                    <Link to="/hackathons">
                      <Button type="button" variant="secondary" size="sm">
                        Browse Hackathons
                      </Button>
                    </Link>
                  }
                />
              </Card>
            ) : (
              <Card padding="none" className="overflow-hidden">
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Solo registrations table"
                  className="overflow-x-auto"
                >
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-background/70 font-mono text-[11px] uppercase tracking-wider text-secondary-text">
                        <th className="py-3 px-5 font-medium">Competition</th>
                        <th className="py-3 px-3 font-medium">Status</th>
                        <th className="py-3 px-3 font-medium">PPT &amp; Progress</th>
                        <th className="py-3 px-3 font-medium">Project Guide</th>
                        <th className="py-3 px-3 font-medium">Event Dates</th>
                        <th className="py-3 px-5 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dashed divide-border">
                      {soloEntries.map(({ reg, bounds, latestLog }) => (
                        <tr key={reg.id} className="hover:bg-background/60 transition-colors">
                          <td className="py-3 px-5 font-medium text-primary">
                            <p>{reg.hackathon?.title ?? "Competition"}</p>
                            <p className="text-[11px] text-secondary-text">
                              {reg.hackathon?.mode ?? "Offline"} · Registered{" "}
                              {formatShortDate(reg.registeredAt)}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant={REGISTRATION_STATUS_VARIANT[reg.registrationStatus]}>
                              {reg.registrationStatus}
                            </Badge>
                          </td>
                          <td className="py-3 px-3">
                            {latestLog ? (
                              <div className="space-y-1">
                                <Badge variant={PPT_STATUS_BADGE_VARIANT[latestLog.pptStatus]}>
                                  {formatPptStatusLabel(latestLog.pptStatus, true)}
                                </Badge>
                                <p className="text-[11px] text-secondary-text">
                                  {latestLog.projectStage
                                    ? formatProjectStageLabel(latestLog.projectStage)
                                    : latestLog.writtenStatement}
                                </p>
                              </div>
                            ) : (
                              <span className="text-secondary-text">No update yet</span>
                            )}
                          </td>
                          <td className="py-3 px-3 min-w-[180px]">
                            {reg.registrationStatus !== "cancelled" ? (
                              <Select
                                aria-label={`Project guide for ${reg.hackathon?.title ?? "solo registration"}`}
                                value={reg.projectGuideId ?? ""}
                                disabled={
                                  projectGuides.length === 0 ||
                                  updatingGuideRegId === reg.id
                                }
                                options={
                                  projectGuides.length > 0
                                    ? [
                                        { value: "", label: "Select guide..." },
                                        ...projectGuideOptions,
                                      ]
                                    : [{ value: "", label: "No guides yet" }]
                                }
                                className="h-8 text-xs"
                                onChange={(e) => {
                                  handleSelectProjectGuide(
                                    reg.id,
                                    e.target.value || null,
                                  ).catch(() => undefined);
                                }}
                              />
                            ) : (
                              <span>{reg.projectGuide?.fullName ?? "—"}</span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-secondary-text whitespace-nowrap">
                            {reg.hackathon?.eventStartDate
                              ? `${formatShortDate(reg.hackathon.eventStartDate)} – ${formatShortDate(reg.hackathon.eventEndDate)}`
                              : "—"}
                          </td>
                          <td className="py-3 px-5 text-right whitespace-nowrap space-x-1.5">
                            {reg.registrationStatus !== "cancelled" &&
                              bounds.loggableDates.length > 0 && (
                                <Button
                                  type="button"
                                  variant="primary"
                                  size="sm"
                                  onClick={() =>
                                    setCheckinModalTarget({
                                      registration: reg,
                                      teamId: null,
                                      teamDisplayName: null,
                                      initialDate: bounds.maxLoggableDate,
                                    })
                                  }
                                >
                                  Daily Status
                                </Button>
                              )}
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                handleManageRegisteredHackathon(reg.hackathonId).catch(
                                  () => undefined,
                                );
                              }}
                            >
                              Manage
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>

          {/* TAB 3: TEAM REGISTRATIONS */}
          <div
            role="tabpanel"
            id="tracking-panel-team"
            aria-labelledby="tracking-tab-team"
            hidden={activeTab !== "team"}
            tabIndex={activeTab === "team" ? 0 : undefined}
          >
            {teamEntries.length === 0 ? (
              <Card padding="none">
                <EmptyState
                  className="py-10"
                  icon={Users}
                  title="No team registrations yet"
                  description="Registrations linked to a team appear here with your teammates and shared daily progress."
                  action={
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setActiveTab("teams")}
                    >
                      Open Team Formation
                    </Button>
                  }
                />
              </Card>
            ) : (
              <div className="space-y-4">
                {teamEntries.map(
                  ({ reg, team, teamDisplayName, bounds, latestLog }) => (
                    <Card key={reg.id} padding="md" className="space-y-3.5">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-border pb-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-serif text-lg font-medium text-primary">
                              {teamDisplayName}
                            </h2>
                            {team?.myRole && (
                              <Badge variant="primary">
                                {team.myRole === "leader" ? "Team Leader" : "Member"}
                              </Badge>
                            )}
                            <Badge variant={REGISTRATION_STATUS_VARIANT[reg.registrationStatus]}>
                              {reg.registrationStatus}
                            </Badge>
                          </div>
                          <p className="text-xs text-secondary-text">
                            {reg.hackathon?.title ?? "Competition"} · Event:{" "}
                            {reg.hackathon?.eventStartDate
                              ? `${formatShortDate(reg.hackathon.eventStartDate)} – ${formatShortDate(reg.hackathon.eventEndDate)}`
                              : "TBD"}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {reg.registrationStatus !== "cancelled" &&
                            bounds.loggableDates.length > 0 && (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() =>
                                  setCheckinModalTarget({
                                    registration: reg,
                                    teamId: team?.id ?? null,
                                    teamDisplayName,
                                    initialDate: bounds.maxLoggableDate,
                                  })
                                }
                              >
                                Team Daily Status
                              </Button>
                            )}
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              handleManageRegisteredHackathon(reg.hackathonId).catch(
                                () => undefined,
                              );
                            }}
                          >
                            Manage
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                        <div>
                          {reg.registrationStatus !== "cancelled" ? (
                            <Select
                              label="Project Guide (Synced for Team)"
                              value={reg.projectGuideId ?? ""}
                              disabled={
                                projectGuides.length === 0 ||
                                updatingGuideRegId === reg.id
                              }
                              options={
                                projectGuides.length > 0
                                  ? [
                                      { value: "", label: "Select project guide..." },
                                      ...projectGuideOptions,
                                    ]
                                  : [{ value: "", label: "No guides added yet" }]
                              }
                              className="h-9 text-xs"
                              onChange={(e) => {
                                handleSelectProjectGuide(
                                  reg.id,
                                  e.target.value || null,
                                ).catch(() => undefined);
                              }}
                            />
                          ) : (
                            <p className="text-secondary-text">
                              Project Guide: {reg.projectGuide?.fullName ?? "—"}
                            </p>
                          )}
                        </div>

                        <div className="rounded-lg border border-border bg-background/60 p-3 space-y-1">
                          <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
                            Shared PPT &amp; Status
                          </p>
                          {latestLog ? (
                            <>
                              <Badge variant={PPT_STATUS_BADGE_VARIANT[latestLog.pptStatus]}>
                                {formatPptStatusLabel(latestLog.pptStatus)}
                              </Badge>
                              <p className="text-[11px] text-secondary-text">
                                {latestLog.projectStage
                                  ? formatProjectStageLabel(latestLog.projectStage)
                                  : latestLog.writtenStatement}
                              </p>
                            </>
                          ) : (
                            <p className="text-secondary-text">
                              No daily check-ins submitted yet.
                            </p>
                          )}
                        </div>

                        <div className="rounded-lg border border-border bg-background/60 p-3 space-y-1.5">
                          <p className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
                            Teammates
                          </p>
                          {team && team.members.length > 0 ? (
                            <ul className="space-y-1">
                              {team.members.map((member) => (
                                <li
                                  key={member.id}
                                  className="flex items-center justify-between gap-2 text-[11px]"
                                >
                                  <span className="font-medium text-primary truncate">
                                    {member.fullName} ({member.registerNumber})
                                  </span>
                                  <span className="text-secondary-text shrink-0">
                                    {member.role === "leader"
                                      ? "Leader"
                                      : member.status === "pending"
                                        ? "Pending"
                                        : "Member"}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-[11px] text-secondary-text">
                              Team name recorded as &ldquo;{teamDisplayName}&rdquo;. Create or manage roster in the Team Formation tab.
                            </p>
                          )}
                        </div>
                      </div>
                    </Card>
                  ),
                )}
              </div>
            )}
          </div>

          {/* TAB 4: TEAM FORMATION & INVITES */}
          <div
            role="tabpanel"
            id="tracking-panel-teams"
            aria-labelledby="tracking-tab-teams"
            hidden={activeTab !== "teams"}
            tabIndex={activeTab === "teams" ? 0 : undefined}
          >
            <TeamManagementSection
              studentId={profile.id}
              eligibleHackathons={hackathons}
            />
          </div>
        </>
      )}

      {/* Modals */}
      {checkinModalTarget && activeModalBounds && (
        <DailyCheckinModal
          open={Boolean(checkinModalTarget)}
          onClose={() => setCheckinModalTarget(null)}
          hackathonId={checkinModalTarget.registration.hackathonId}
          hackathonTitle={
            checkinModalTarget.registration.hackathon?.title ?? "Competition"
          }
          teamName={checkinModalTarget.teamDisplayName}
          bounds={activeModalBounds}
          existingCheckins={activeModalLogs}
          initialDate={checkinModalTarget.initialDate}
          isSubmitting={upsertCheckinMutation.isPending}
          onSubmit={(input) => upsertCheckinMutation.mutateAsync(input)}
        />
      )}

      <HackathonDetailsDialog
        hackathon={selectedHackathon}
        studentEligibility={{
          departmentId: profile.departmentId,
          academicYear: profile.academicYear,
          semester: profile.semester,
        }}
        isSaved={selectedHackathon ? savedIds.has(selectedHackathon.id) : false}
        isBookmarkPending={
          selectedHackathon ? isPendingFor(selectedHackathon.id) : false
        }
        onToggleSave={(item) => toggleSave(item.id, savedIds.has(item.id))}
        registration={
          selectedHackathon
            ? registrationsByHackathonId.get(selectedHackathon.id) ?? null
            : null
        }
        projectGuides={projectGuides}
        isRegistrationPending={
          registerMutation.isPending || cancelMutation.isPending
        }
        isUpdatingProjectGuide={updateProjectGuideMutation.isPending}
        onRegisterInternal={(input) => registerMutation.mutateAsync(input)}
        onUpdateProjectGuide={(input) =>
          updateProjectGuideMutation.mutateAsync(input)
        }
        onCancelRegistration={(registrationId) =>
          cancelMutation.mutateAsync(registrationId)
        }
        onClose={() => setSelectedHackathon(null)}
      />

      <StudentRegistrationExportModal
        open={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        student={profile}
        registrations={registrations}
        teams={myTeams}
        dailyCheckins={dailyCheckins}
        onExported={({ registrationCount, filename }) => {
          toast({
            variant: "success",
            title: `Downloaded ${filename}`,
            description: `${registrationCount} registration entries exported.`,
          });
        }}
      />
    </section>
  );
}
