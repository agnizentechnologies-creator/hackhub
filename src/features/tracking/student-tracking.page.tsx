import * as React from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck,
  Check,
  CheckCircle2,
  Compass,
  FileText,
  Plus,
  RefreshCw,
  RotateCcw,
  User,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/shared/toast";
import { cn, formatShortDate } from "@/lib/utils";
import { useStudentAuth } from "@/features/auth/student-auth-context";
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
  PPT_STATUS_OPTIONS,
  PROJECT_STAGE_BADGE_VARIANT,
  PROJECT_STAGE_OPTIONS,
  type DailyCheckinRecord,
  type PptStatus,
  type ProjectStage,
} from "./types";
import {
  useDeleteDailyCheckinMutation,
  useMyDailyCheckins,
  useUpsertDailyCheckinMutation,
} from "./use-tracking";
import {
  classifyStudentRegistration,
  findCheckinForRegistration,
  formatPptStatusLabel,
  formatProjectStageLabel,
  getFollowUpDateBounds,
  getLocalTodayIsoDate,
  getWeekStartIso,
  listCheckinsForRegistration,
} from "./utils";

type TrackingTab = "weekly" | "solo" | "team";

const REGISTRATION_STATUS_VARIANT: Record<RegistrationStatus, ColorVariant> = {
  registered: "success",
  pending: "warning",
  waitlisted: "violet",
  cancelled: "danger",
  completed: "primary",
};

const TABS: ReadonlyArray<{ id: TrackingTab; label: string }> = [
  { id: "weekly", label: "Weekly Tracker" },
  { id: "solo", label: "Solo Hackathons" },
  { id: "team", label: "Teams & Squads" },
];

interface InlineQuickWeeklyCheckinProps {
  hackathonId: string;
  targetWeekStart: string;
  targetWeekLabel: string;
  existingLog?: DailyCheckinRecord;
  latestLog: DailyCheckinRecord | null;
  isSubmitting: boolean;
  onSubmit: (input: {
    hackathonId: string;
    checkinDate: string;
    pptStatus: PptStatus;
    projectStage: ProjectStage | null;
    writtenStatement: string | null;
  }) => Promise<unknown>;
  onOpenCalendar: () => void;
}

/**
 * Simple 1-tap weekly check-in bar right inside each hackathon card.
 */
function InlineQuickWeeklyCheckinBar({
  hackathonId,
  targetWeekStart,
  targetWeekLabel,
  existingLog,
  latestLog,
  isSubmitting,
  onSubmit,
  onOpenCalendar,
}: InlineQuickWeeklyCheckinProps) {
  const [pptStatus, setPptStatus] = React.useState<PptStatus>(
    existingLog?.pptStatus ?? latestLog?.pptStatus ?? "not_submitted",
  );
  const [projectStage, setProjectStage] = React.useState<ProjectStage | "">(
    existingLog?.projectStage ?? latestLog?.projectStage ?? "development",
  );
  const [note, setNote] = React.useState(existingLog?.writtenStatement ?? "");
  const [localError, setLocalError] = React.useState<string | null>(null);

  const syncKey = `${hackathonId}:${targetWeekStart}:${existingLog?.updatedAt ?? "none"}`;
  const [prevKey, setPrevKey] = React.useState(syncKey);
  if (syncKey !== prevKey) {
    setPrevKey(syncKey);
    setPptStatus(
      existingLog?.pptStatus ?? latestLog?.pptStatus ?? "not_submitted",
    );
    setProjectStage(
      existingLog?.projectStage ?? latestLog?.projectStage ?? "development",
    );
    setNote(existingLog?.writtenStatement ?? "");
    setLocalError(null);
  }

  const handleQuickSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmed = note.trim();
    if (!projectStage && !trimmed) {
      setLocalError("Pick a stage or type a short note.");
      return;
    }
    try {
      await onSubmit({
        hackathonId,
        checkinDate: targetWeekStart,
        pptStatus,
        projectStage: projectStage || null,
        writtenStatement: trimmed || null,
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Could not save weekly update.");
    }
  };

  return (
    <form
      onSubmit={handleQuickSave}
      className="rounded-xl border border-border bg-background/70 p-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
          This Week · {targetWeekLabel}
        </span>
        <div className="flex items-center gap-2">
          {existingLog ? (
            <Badge variant="success">Logged This Week ✓</Badge>
          ) : (
            <Badge variant="warning">Update Needed</Badge>
          )}
          <button
            type="button"
            onClick={onOpenCalendar}
            className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
          >
            Past Weeks / Remove
          </button>
        </div>
      </div>

      {/* 1-tap PPT Confirmation */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-secondary-text mr-1">
          PPT Submitted?
        </span>
        {PPT_STATUS_OPTIONS.map((opt) => {
          const active = pptStatus === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => setPptStatus(opt.value)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "border-accent bg-accent text-white"
                  : "border-border bg-surface text-secondary-text hover:border-primary/40 hover:text-primary",
              )}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Stage + Optional 1-line note + Save */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
        <div className="sm:col-span-4">
          <Select
            aria-label="Weekly project status"
            value={projectStage}
            options={[
              { value: "", label: "Written note only…" },
              ...PROJECT_STAGE_OPTIONS,
            ]}
            onChange={(e) =>
              setProjectStage((e.target.value as ProjectStage) || "")
            }
            className="h-9 text-xs"
          />
        </div>
        <div className="sm:col-span-6">
          <Input
            aria-label="Written weekly update"
            placeholder="Optional 1-line weekly progress update..."
            value={note}
            maxLength={2000}
            onChange={(e) => setNote(e.target.value)}
            className="h-9 text-xs"
          />
        </div>
        <div className="sm:col-span-2">
          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="w-full h-9"
            isLoading={isSubmitting}
          >
            {existingLog ? "Update" : "Save Week"}
          </Button>
        </div>
      </div>

      {localError && (
        <p className="text-xs text-danger" role="alert">
          {localError}
        </p>
      )}
    </form>
  );
}

/**
 * Compact 4-step milestone strip so students can track where they stand at a glance.
 */
function VisualMilestoneStrip({
  hasTeamOrSoloReady,
  hasGuide,
  pptSubmitted,
  thisWeekLogged,
}: {
  hasTeamOrSoloReady: boolean;
  hasGuide: boolean;
  pptSubmitted: boolean;
  thisWeekLogged: boolean;
}) {
  const steps = [
    { label: "Applied", done: true },
    { label: hasGuide ? "Team & Guide" : "Guide Pending", done: hasTeamOrSoloReady && hasGuide },
    { label: pptSubmitted ? "PPT Submitted" : "PPT Status", done: pptSubmitted },
    { label: thisWeekLogged ? "Week Logged" : "Weekly Update", done: thisWeekLogged },
  ];

  return (
    <ol
      aria-label="Participation progress steps"
      className="grid grid-cols-2 sm:grid-cols-4 gap-2"
    >
      {steps.map((step, index) => (
        <li
          key={step.label}
          className={cn(
            "flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium",
            step.done
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
              : "border-border bg-muted/40 text-secondary-text",
          )}
        >
          <span
            className={cn(
              "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-mono",
              step.done
                ? "bg-emerald-600 text-white"
                : "bg-border text-secondary-text",
            )}
          >
            {step.done ? <Check className="w-2.5 h-2.5" aria-hidden="true" /> : index + 1}
          </span>
          <span className="truncate">{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

export function StudentTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const { isAuthenticated, isProfileComplete, isProfileLoading, profile } =
    useStudentAuth();

  const rawTab = searchParams.get("tab");
  const activeTab: TrackingTab =
    rawTab === "solo"
      ? "solo"
      : rawTab === "team" || rawTab === "teams"
        ? "team"
        : "weekly";

  const wantsAutoCreateTeam = searchParams.get("createTeam") === "1";
  const preferredTeamHackathonId = searchParams.get("hackathonId") ?? undefined;

  const setActiveTab = (tab: TrackingTab) => {
    const next = new URLSearchParams(searchParams);
    next.delete("createTeam");
    next.delete("hackathonId");
    if (tab === "weekly") {
      next.delete("tab");
    } else {
      next.set("tab", tab);
    }
    setSearchParams(next, { replace: true });
  };

  const openCreateTeamFlow = (hackathonId?: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", "team");
    next.set("createTeam", "1");
    if (hackathonId) next.set("hackathonId", hackathonId);
    else next.delete("hackathonId");
    setSearchParams(next, { replace: true });
  };

  const consumeAutoOpenCreate = React.useCallback(() => {
    if (!searchParams.has("createTeam")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("createTeam");
    next.delete("hackathonId");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const tabButtonRefs = React.useRef<Record<TrackingTab, HTMLButtonElement | null>>({
    weekly: null,
    solo: null,
    team: null,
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
  const deleteCheckinMutation = useDeleteDailyCheckinMutation();

  const { savedIds } = useStudentSavedHackathons();
  const { toggleSave, isPendingFor } = useToggleSavedHackathonMutation();
  const { data: projectGuides = [] } = useStudentProjectGuides();
  const {
    registerMutation,
    cancelMutation,
    reactivateMutation,
    updateProjectGuideMutation,
  } = useStudentRegistrationMutations();

  const [weeklyFilter, setWeeklyFilter] = React.useState<"active" | "all">("active");
  const [selectedHackathon, setSelectedHackathon] = React.useState<Hackathon | null>(
    null,
  );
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
      const thisWeekLog = studentId
        ? findCheckinForRegistration(
            dailyCheckins,
            reg,
            classification.team?.id ?? null,
            bounds.maxWeekStart,
          )
        : undefined;
      const latestLog = logs[0] ?? null;

      return {
        reg,
        ...classification,
        bounds,
        logs,
        thisWeekLog,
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
    if (weeklyFilter === "active") {
      return nonCancelled.filter(
        (item) =>
          item.bounds.canLogThisWeek && item.reg.registrationStatus !== "completed",
      );
    }
    return nonCancelled;
  }, [classifiedRegistrations, weeklyFilter]);

  const activeWindowPendingThisWeek = React.useMemo(
    () =>
      classifiedRegistrations.filter(
        (item) =>
          item.reg.registrationStatus === "registered" &&
          item.bounds.canLogThisWeek &&
          !item.thisWeekLog,
      ),
    [classifiedRegistrations],
  );

  const activeWindowTotal = React.useMemo(
    () =>
      classifiedRegistrations.filter(
        (item) =>
          item.reg.registrationStatus === "registered" &&
          item.bounds.canLogThisWeek,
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
              Simple Weekly Progress &amp; Squad Tracker
            </span>
            {profile.studentUid && (
              <span className="rounded border border-[#D6B4AA] bg-accent-tint px-2 py-0.5 font-mono text-[11px] font-semibold text-accent">
                {profile.studentUid}
              </span>
            )}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-primary tracking-[-0.02em] leading-tight">
            My Tracking
          </h1>
          <p className="text-xs sm:text-sm text-secondary-text max-w-2xl">
            Update PPT and project progress once a week, manage Solo or Team entries cleanly, and create squads in one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => openCreateTeamFlow()}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Create Team
          </Button>
          <Link to="/hackathons">
            <Button type="button" variant="primary" size="sm">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              Apply to Hackathons
            </Button>
          </Link>
        </div>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-lg border border-border bg-surface p-4 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-secondary-text">
              Active Hackathons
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
              This Week
            </p>
            <p className="mt-1 font-serif text-2xl font-medium text-primary tabular-nums">
              {activeWindowTotal === 0
                ? "—"
                : activeWindowPendingThisWeek.length === 0
                  ? "All Done"
                  : `${activeWindowPendingThisWeek.length} Pending`}
            </p>
          </div>
          <span
            className={cn(
              "inline-flex h-10 w-10 items-center justify-center rounded-md border",
              activeWindowPendingThisWeek.length > 0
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

      {/* Separated 3-Tab Navigation */}
      <div className="border-b border-border">
        <div
          role="tablist"
          aria-label="Tracking sections"
          className="flex items-center gap-1 overflow-x-auto pb-px"
        >
          {TABS.map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            const count =
              tab.id === "weekly"
                ? followUpEntries.length
                : tab.id === "solo"
                  ? soloEntries.length
                  : teamEntries.length;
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
          Loading your tracking workspace…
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
          {/* TAB 1: WEEKLY TRACKER */}
          <div
            role="tabpanel"
            id="tracking-panel-weekly"
            aria-labelledby="tracking-tab-weekly"
            hidden={activeTab !== "weekly"}
            tabIndex={activeTab === "weekly" ? 0 : undefined}
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-secondary-text">
                  One quick weekly check-in per hackathon from registration through completion.
                </p>
                <div className="w-44">
                  <Select
                    aria-label="Filter tracked competitions"
                    value={weeklyFilter}
                    options={[
                      { value: "active", label: "Active hackathons" },
                      { value: "all", label: "All (including ended)" },
                    ]}
                    onChange={(e) =>
                      setWeeklyFilter(e.target.value as "active" | "all")
                    }
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              {followUpEntries.length === 0 ? (
                <Card padding="none">
                  <EmptyState
                    className="py-10"
                    icon={FileText}
                    title={
                      registrations.length === 0
                        ? "No registered hackathons to track yet."
                        : "No active hackathons right now."
                    }
                    description="Apply to a hackathon on HackHub to start weekly PPT & project progress tracking."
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
                          onClick={() => setWeeklyFilter("all")}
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
                      thisWeekLog,
                      latestLog,
                    }) => {
                      const logsByWeek = new Map<string, DailyCheckinRecord>();
                      for (const l of logs) {
                        logsByWeek.set(getWeekStartIso(l.checkinDate), l);
                      }
                      const currentWeekItem =
                        bounds.loggableWeeks[bounds.loggableWeeks.length - 1] ?? {
                          weekNumber: 1,
                          weekStart: bounds.maxWeekStart,
                          weekEnd: bounds.maxWeekStart,
                          label: `Week of ${formatShortDate(bounds.maxWeekStart)}`,
                          shortLabel: formatShortDate(bounds.maxWeekStart),
                        };
                      const canCreateTeamHere =
                        (reg.hackathon?.maxTeamSize ?? 1) >= 2 && !team;

                      return (
                        <Card key={reg.id} padding="md" className="space-y-3.5">
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 border-b border-border pb-3">
                            <div className="space-y-1 min-w-0">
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
                                {latestLog && (
                                  <Badge variant={PPT_STATUS_BADGE_VARIANT[latestLog.pptStatus]}>
                                    {formatPptStatusLabel(latestLog.pptStatus, true)}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-secondary-text">
                                Event: {formatShortDate(bounds.startDate)} –{" "}
                                {formatShortDate(bounds.endDate)} · Guide:{" "}
                                {reg.projectGuide?.fullName ?? "Not selected"}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {canCreateTeamHere && (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => openCreateTeamFlow(reg.hackathonId)}
                                >
                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                  Create Team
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
                                Details
                              </Button>
                            </div>
                          </div>

                          {/* Visual 4-Step Progress Tracker */}
                          <VisualMilestoneStrip
                            hasTeamOrSoloReady={
                              participationKind === "solo" || Boolean(team) || Boolean(teamDisplayName)
                            }
                            hasGuide={Boolean(reg.projectGuideId)}
                            pptSubmitted={latestLog?.pptStatus === "submitted"}
                            thisWeekLogged={Boolean(thisWeekLog)}
                          />

                          {/* 1-Tap Weekly Quick Check-In */}
                          {bounds.loggableWeeks.length > 0 && (
                            <InlineQuickWeeklyCheckinBar
                              hackathonId={reg.hackathonId}
                              targetWeekStart={currentWeekItem.weekStart}
                              targetWeekLabel={currentWeekItem.label}
                              existingLog={thisWeekLog}
                              latestLog={latestLog}
                              isSubmitting={upsertCheckinMutation.isPending}
                              onSubmit={(input) =>
                                upsertCheckinMutation.mutateAsync(input)
                              }
                              onOpenCalendar={() =>
                                setCheckinModalTarget({
                                  registration: reg,
                                  teamId: team?.id ?? null,
                                  teamDisplayName,
                                  initialDate: currentWeekItem.weekStart,
                                })
                              }
                            />
                          )}

                          {/* Weekly Progress Chips */}
                          {bounds.loggableWeeks.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] uppercase tracking-wider text-secondary-text mr-1">
                                Weeks:
                              </span>
                              {bounds.loggableWeeks.map((week) => {
                                const weekEntry = logsByWeek.get(week.weekStart);
                                const isCurrent =
                                  week.weekStart === bounds.currentWeekStart;
                                return (
                                  <button
                                    key={week.weekStart}
                                    type="button"
                                    onClick={() =>
                                      setCheckinModalTarget({
                                        registration: reg,
                                        teamId: team?.id ?? null,
                                        teamDisplayName,
                                        initialDate: week.weekStart,
                                      })
                                    }
                                    className={cn(
                                      "inline-flex items-center gap-1 rounded border px-2.5 py-0.5 font-mono text-[11px] transition-colors cursor-pointer",
                                      weekEntry
                                        ? weekEntry.pptStatus === "submitted"
                                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                          : "border-primary/25 bg-muted/60 text-primary hover:bg-muted"
                                        : isCurrent
                                          ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                          : "border-dashed border-border bg-background text-secondary-text hover:border-primary/40",
                                    )}
                                  >
                                    <span>{week.shortLabel}</span>
                                    <span>{weekEntry ? "✓" : "·"}</span>
                                  </button>
                                );
                              })}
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

          {/* TAB 2: SOLO HACKATHONS */}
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
                  description="Individual hackathon entries appear here cleanly, separated from team events."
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
                        <th className="py-3 px-3 font-medium">Weekly Progress</th>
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
                            {reg.registrationStatus === "cancelled" ? (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                isLoading={reactivateMutation.isPending}
                                onClick={() => {
                                  reactivateMutation
                                    .mutateAsync({ registrationId: reg.id })
                                    .catch(() => undefined);
                                }}
                              >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                Restore
                              </Button>
                            ) : (
                              <>
                                {(reg.hackathon?.maxTeamSize ?? 1) >= 2 && (
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => openCreateTeamFlow(reg.hackathonId)}
                                  >
                                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                    Create Team
                                  </Button>
                                )}
                                {bounds.loggableWeeks.length > 0 && (
                                  <Button
                                    type="button"
                                    variant="primary"
                                    size="sm"
                                    onClick={() =>
                                      setCheckinModalTarget({
                                        registration: reg,
                                        teamId: null,
                                        teamDisplayName: null,
                                        initialDate: bounds.maxWeekStart,
                                      })
                                    }
                                  >
                                    Weekly Status
                                  </Button>
                                )}
                              </>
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

          {/* TAB 3: TEAM HACKATHONS & SQUAD MANAGEMENT */}
          <div
            role="tabpanel"
            id="tracking-panel-team"
            aria-labelledby="tracking-tab-team"
            hidden={activeTab !== "team"}
            tabIndex={activeTab === "team" ? 0 : undefined}
          >
            <div className="space-y-6">
              {teamEntries.length > 0 && (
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
                                  {team.myRole === "leader" ? "Leader" : "Member"}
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
                            {reg.registrationStatus === "cancelled" ? (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                isLoading={reactivateMutation.isPending}
                                onClick={() => {
                                  reactivateMutation
                                    .mutateAsync({ registrationId: reg.id })
                                    .catch(() => undefined);
                                }}
                              >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                Restore
                              </Button>
                            ) : (
                              bounds.loggableWeeks.length > 0 && (
                                <Button
                                  type="button"
                                  variant="primary"
                                  size="sm"
                                  onClick={() =>
                                    setCheckinModalTarget({
                                      registration: reg,
                                      teamId: team?.id ?? null,
                                      teamDisplayName,
                                      initialDate: bounds.maxWeekStart,
                                    })
                                  }
                                >
                                  Team Weekly Status
                                </Button>
                              )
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
                              <div className="space-y-1">
                                <Badge variant={PPT_STATUS_BADGE_VARIANT[latestLog.pptStatus]}>
                                  {formatPptStatusLabel(latestLog.pptStatus)}
                                </Badge>
                                <div className="flex flex-wrap items-center gap-1.5">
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
                                    <span className="text-[11px] text-secondary-text truncate">
                                      {latestLog.writtenStatement}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <p className="text-secondary-text">
                                No weekly check-ins submitted yet.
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
                                Team name: &ldquo;{teamDisplayName}&rdquo;. Create the team squad below to invite teammates.
                              </p>
                            )}
                          </div>
                        </div>
                      </Card>
                    ),
                  )}
                </div>
              )}

              <TeamManagementSection
                studentId={profile.id}
                eligibleHackathons={hackathons}
                autoOpenCreate={wantsAutoCreateTeam}
                defaultHackathonId={preferredTeamHackathonId}
                onConsumeAutoOpenCreate={consumeAutoOpenCreate}
              />
            </div>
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
          isDeleting={deleteCheckinMutation.isPending}
          onSubmit={(input) => upsertCheckinMutation.mutateAsync(input)}
          onDelete={(checkinId) => deleteCheckinMutation.mutateAsync(checkinId)}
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
          registerMutation.isPending ||
          cancelMutation.isPending ||
          reactivateMutation.isPending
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
    </section>
  );
}
