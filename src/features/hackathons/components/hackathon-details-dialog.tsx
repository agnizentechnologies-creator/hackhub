import * as React from "react";
import { Link } from "react-router-dom";
import {
  Bookmark,
  Calendar,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  MapPin,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClassName } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalShell } from "@/components/ui/modal-shell";
import { Select } from "@/components/ui/select";
import { getDepartmentById } from "@/features/departments";
import { cn, formatShortDate, sanitizeExternalUrl } from "@/lib/utils";
import type { ColorVariant } from "@/types";
import {
  getHackathonDiscoveryState,
  type HackathonRegistrationState,
  type StudentEligibilityContext,
} from "../repository";
import {
  formatProjectGuideOptionLabel,
  type Hackathon,
  type HackathonRegistrationRecord,
  type ProjectGuide,
  type RegistrationStatus,
} from "../types";

const DISCOVERY_BADGE_VARIANT: Record<HackathonRegistrationState, ColorVariant> = {
  open: "success",
  closing_soon: "warning",
  upcoming: "primary",
  registration_closed: "default",
  not_eligible: "danger",
};

const REGISTRATION_STATUS_VARIANT: Record<RegistrationStatus, ColorVariant> = {
  registered: "success",
  pending: "warning",
  waitlisted: "violet",
  cancelled: "danger",
  completed: "primary",
};

export interface HackathonDetailsDialogProps {
  hackathon: Hackathon | null;
  studentEligibility?: StudentEligibilityContext | null;
  isAdminPreview?: boolean;
  isSaved?: boolean;
  isBookmarkPending?: boolean;
  onToggleSave?: (hackathon: Hackathon) => void;
  registration?: HackathonRegistrationRecord | null;
  projectGuides?: readonly ProjectGuide[];
  isRegistrationPending?: boolean;
  isUpdatingProjectGuide?: boolean;
  onRegisterInternal?: (input: {
    hackathonId: string;
    teamName?: string;
    projectGuideId?: string | null;
    createTeamSquad?: boolean;
  }) => Promise<unknown>;
  onUpdateProjectGuide?: (input: {
    registrationId: string;
    projectGuideId: string | null;
  }) => Promise<unknown>;
  onCancelRegistration?: (registrationId: string) => Promise<unknown>;
  onClose: () => void;
}

function formatDateRange(start?: string, end?: string): string {
  const s = start?.trim();
  const e = end?.trim();
  if (!s && !e) return "To be announced";
  if (s && !e) return formatShortDate(s);
  if (!s && e) return formatShortDate(e);
  if (s === e) return formatShortDate(s!);
  return `${formatShortDate(s!)} – ${formatShortDate(e!)}`;
}

/**
 * Structured competition details modal organized into overview, description,
 * schedule, eligibility, team format, prize details, and status-aware actions.
 */
export function HackathonDetailsDialog({
  hackathon,
  studentEligibility = null,
  isAdminPreview = false,
  isSaved = false,
  isBookmarkPending = false,
  onToggleSave,
  registration = null,
  projectGuides = [],
  isRegistrationPending = false,
  isUpdatingProjectGuide = false,
  onRegisterInternal,
  onUpdateProjectGuide,
  onCancelRegistration,
  onClose,
}: HackathonDetailsDialogProps) {
  const [registrationMode, setRegistrationMode] = React.useState<"solo" | "team">("team");
  const [teamName, setTeamName] = React.useState("");
  const [createTeamSquad, setCreateTeamSquad] = React.useState(true);
  const [teamNameError, setTeamNameError] = React.useState<string | null>(null);
  const [selectedGuideId, setSelectedGuideId] = React.useState("");
  const [guideValidationError, setGuideValidationError] = React.useState<string | null>(
    null,
  );
  const [confirmCancel, setConfirmCancel] = React.useState(false);
  const [trackedHackathonId, setTrackedHackathonId] = React.useState<string | null>(
    hackathon?.id ?? null,
  );

  const currentHackathonId = hackathon?.id ?? null;
  if (currentHackathonId !== trackedHackathonId) {
    setTrackedHackathonId(currentHackathonId);
    setRegistrationMode(hackathon?.teamParticipation === "Solo" ? "solo" : "team");
    setTeamName("");
    setCreateTeamSquad(true);
    setTeamNameError(null);
    setSelectedGuideId("");
    setGuideValidationError(null);
    setConfirmCancel(false);
  }

  const guideOptions = React.useMemo(
    () =>
      projectGuides.map((guide) => ({
        value: guide.id,
        label: formatProjectGuideOptionLabel(guide),
      })),
    [projectGuides],
  );

  if (!hackathon) return null;

  const handleClose = () => {
    setTeamName("");
    setTeamNameError(null);
    setSelectedGuideId("");
    setGuideValidationError(null);
    setConfirmCancel(false);
    onClose();
  };

  const discovery = getHackathonDiscoveryState(hackathon, studentEligibility);

  const department = getDepartmentById(hackathon.departmentId);
  const title = hackathon.title.trim() || "Untitled Competition";
  const organizer = hackathon.organizer.trim() || "Department Organizer";
  const shortDesc = hackathon.shortDescription?.trim();
  const fullDesc = hackathon.description?.trim();

  const category = hackathon.category?.trim();
  const competitionType = hackathon.competitionType?.trim();
  const showCompetitionType =
    Boolean(competitionType) &&
    competitionType.toLowerCase() !== (category ?? "").toLowerCase();

  const locationParts = [
    hackathon.locationName?.trim(),
    hackathon.city?.trim(),
    hackathon.state?.trim(),
  ].filter(Boolean);
  const locationSummary =
    locationParts.length > 0
      ? locationParts.join(", ")
      : hackathon.mode === "Online" || hackathon.isRemote
      ? "Online / Remote"
      : hackathon.mode || "Campus Venue";

  const eligibilityParts = [
    hackathon.eligibleYears.length > 0
      ? hackathon.eligibleYears.join(", ")
      : null,
    hackathon.eligibleSemesters.length > 0
      ? hackathon.eligibleSemesters.join(", ")
      : null,
  ].filter(Boolean);

  const eligibilityLabel = hackathon.openToAllDepartmentStudents
    ? `All eligible ${department?.name ?? "department"} students`
    : eligibilityParts.length > 0
    ? eligibilityParts.join(" · ")
    : `Eligible ${department?.name ?? "department"} students`;

  const teamSummary =
    hackathon.teamParticipation === "Solo"
      ? hackathon.teamSizeLabel || "Solo (1 member)"
      : hackathon.teamSizeLabel
      ? `Team · ${hackathon.teamSizeLabel}`
      : "Team";

  const prizePool = hackathon.prizePool?.trim();
  const prizeDetails = hackathon.prizeDetails?.trim();
  const safeOfficialUrl = sanitizeExternalUrl(
    hackathon.eventUrl ?? hackathon.registrationUrl,
  );

  return (
    <ModalShell
      open={Boolean(hackathon)}
      onClose={handleClose}
      labelledBy="hackathon-detail-title"
      maxWidthClassName="max-w-3xl"
    >
      <div className="divide-y divide-border">
        {/* 1. Event Header */}
        <div className="bg-[#231F20] text-[#FBF8F1] p-5 sm:px-7 sm:py-6 pr-14 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {department && (
              <span className="inline-flex items-center rounded bg-accent px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                {department.name}
              </span>
            )}
            {category && (
              <span className="inline-flex items-center rounded border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
                {category}
              </span>
            )}
            {showCompetitionType && (
              <span className="inline-flex items-center rounded border border-white/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#D4C8B4]">
                {competitionType}
              </span>
            )}
          </div>

          <div className="min-w-0 space-y-1.5">
            <h2
              id="hackathon-detail-title"
              className="font-serif text-2xl sm:text-[26px] font-medium text-white leading-snug tracking-tight break-words"
            >
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-[#CFC5B2] break-words">
              Organized by <span className="font-semibold text-[#FBF8F1]">{organizer}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={DISCOVERY_BADGE_VARIANT[discovery.state]}>
                {hackathon.status === "Draft" ? "Draft" : discovery.label}
              </Badge>
              {studentEligibility && (
                <Badge variant={discovery.isEligible ? "success" : "danger"}>
                  {discovery.isEligible ? "Eligible" : "Not eligible"}
                </Badge>
              )}
              {registration && (
                <Badge variant={REGISTRATION_STATUS_VARIANT[registration.registrationStatus]}>
                  {registration.registrationStatus}
                </Badge>
              )}
            </div>

            {onToggleSave && (
              <button
                type="button"
                disabled={isBookmarkPending}
                onClick={() => onToggleSave(hackathon)}
                aria-label={isSaved ? "Remove bookmark" : "Save hackathon for later"}
                aria-pressed={isSaved}
                className={cn(
                  "inline-flex min-h-[34px] items-center gap-1.5 rounded border px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none",
                  isSaved
                    ? "border-accent bg-accent text-white"
                    : "border-white/20 bg-white/10 text-white hover:bg-white/20",
                )}
              >
                <Bookmark
                  className={cn("w-3.5 h-3.5", isSaved && "fill-current")}
                  aria-hidden="true"
                />
                {isSaved ? "Saved" : "Save for Later"}
              </button>
            )}
          </div>
        </div>

        {/* 2. Quick Apply / Registration Control (Top Priority) */}
        <section className="p-5 sm:px-7 sm:py-5 space-y-3 bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
              {registration
                ? registration.registrationStatus === "cancelled"
                  ? "Restore Cancelled Application"
                  : "Your Application"
                : "Apply on HackHub"}
            </h3>
            {registration && (
              <span className="text-xs text-secondary-text tabular-nums">
                Recorded {formatShortDate(registration.registeredAt)}
              </span>
            )}
          </div>

          {registration ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-primary">
                      Application Status
                    </span>
                    <Badge variant={REGISTRATION_STATUS_VARIANT[registration.registrationStatus]}>
                      {registration.registrationStatus}
                    </Badge>
                  </div>
                  <p className="text-xs text-secondary-text">
                    Mode:{" "}
                    <span className="font-medium text-primary">
                      {registration.teamName ? `Team (${registration.teamName})` : "Solo"}
                    </span>
                    {" · "}
                    Guide:{" "}
                    <span className="font-medium text-primary">
                      {registration.projectGuide
                        ? formatProjectGuideOptionLabel(registration.projectGuide)
                        : "Not selected yet"}
                    </span>
                  </p>
                  {registration.registrationStatus === "waitlisted" && (
                    <p className="text-xs text-secondary-text">
                      You are currently on the waitlist for this competition.
                    </p>
                  )}
                </div>

                {registration.registrationStatus !== "cancelled" &&
                  (registration.registrationStatus === "registered" ||
                    registration.registrationStatus === "pending" ||
                    registration.registrationStatus === "waitlisted") &&
                  onCancelRegistration &&
                  !confirmCancel && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isRegistrationPending}
                      onClick={() => setConfirmCancel(true)}
                    >
                      Cancel Registration
                    </Button>
                  )}
              </div>

              {registration.registrationStatus !== "cancelled" && (
                <div className="rounded-xl border border-accent/25 bg-accent-tint/50 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-primary">
                      Weekly PPT &amp; Project Follow-Up Active
                    </p>
                    <p className="text-[11px] text-secondary-text">
                      Confirm your PPT submission and weekly project status in My Tracking.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {hackathon.teamParticipation === "Team" && (
                      <Link
                        to={`/tracking?tab=team&createTeam=1&hackathonId=${encodeURIComponent(hackathon.id)}`}
                        onClick={handleClose}
                        className={getButtonClassName({ variant: "secondary", size: "sm" })}
                      >
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        Create / Manage Team
                      </Link>
                    )}
                    <Link
                      to="/tracking"
                      onClick={handleClose}
                      className={getButtonClassName({ variant: "primary", size: "sm" })}
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Open My Tracking
                    </Link>
                  </div>
                </div>
              )}

              {registration.registrationStatus !== "cancelled" &&
                onUpdateProjectGuide && (
                  <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2">
                    <Select
                      label="Project Guide"
                      value={registration.projectGuideId ?? ""}
                      disabled={projectGuides.length === 0 || isUpdatingProjectGuide}
                      options={
                        projectGuides.length > 0
                          ? [
                              { value: "", label: "Select a project guide..." },
                              ...guideOptions,
                            ]
                          : [{ value: "", label: "No project guides added by admin yet" }]
                      }
                      helperText={
                        projectGuides.length > 0
                          ? "You can select or update your project guide anytime, even after applying."
                          : "Ask your department admin to add project guides in the Admin Panel."
                      }
                      onChange={async (e) => {
                        const nextGuideId = e.target.value || null;
                        try {
                          await onUpdateProjectGuide({
                            registrationId: registration.id,
                            projectGuideId: nextGuideId,
                          });
                        } catch {
                          // Error toast is handled by mutation.
                        }
                      }}
                    />
                  </div>
                )}

              {registration.registrationStatus === "cancelled" && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-amber-950">
                      Cancelled by mistake?
                    </p>
                    <p className="text-xs text-amber-900">
                      {discovery.isRegistrationOpen
                        ? "You can restore your registration anytime while applications are open."
                        : "Applications are closed, so ask your department admin to restore your registration."}
                    </p>
                  </div>
                  {discovery.isRegistrationOpen && onRegisterInternal && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      isLoading={isRegistrationPending}
                      onClick={async () => {
                        try {
                          await onRegisterInternal({
                            hackathonId: hackathon.id,
                            teamName: registration.teamName ?? undefined,
                            projectGuideId: registration.projectGuideId ?? null,
                          });
                        } catch {
                          // Error toast handled by mutation.
                        }
                      }}
                    >
                      Restore Application
                    </Button>
                  )}
                </div>
              )}

              {confirmCancel && onCancelRegistration && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3">
                  <span className="text-xs text-danger font-medium mr-auto">
                    Cancel this application? You can restore it anytime while registration is open.
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isRegistrationPending}
                    onClick={() => setConfirmCancel(false)}
                  >
                    Keep
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    isLoading={isRegistrationPending}
                    onClick={async () => {
                      try {
                        await onCancelRegistration(registration.id);
                        setConfirmCancel(false);
                      } catch {
                        // Error toast is handled by mutation.
                      }
                    }}
                  >
                    Confirm Cancel
                  </Button>
                </div>
              )}
            </div>
          ) : !isAdminPreview && onRegisterInternal ? (
            discovery.isRegistrationOpen ? (
              <div className="space-y-3.5">
                {hackathon.teamParticipation === "Solo" ? (
                  <div className="rounded-lg border border-border bg-background/60 px-3.5 py-2.5 text-xs text-primary flex items-center gap-2">
                    <User className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                    <span>
                      <strong>Solo Participation</strong> — Individual entry only (1 member).
                    </span>
                  </div>
                ) : (
                  <fieldset className="space-y-2">
                    <legend className="block text-xs font-medium text-primary">
                      How are you applying?
                    </legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors",
                          registrationMode === "team"
                            ? "border-accent bg-accent-tint/60 font-semibold text-primary"
                            : "border-border bg-surface text-secondary-text hover:border-primary/30",
                        )}
                      >
                        <input
                          type="radio"
                          name="registrationMode"
                          value="team"
                          checked={registrationMode === "team"}
                          onChange={() => {
                            setRegistrationMode("team");
                            setTeamNameError(null);
                          }}
                          className="h-3.5 w-3.5 accent-accent"
                        />
                        <span>Apply with a Team Name</span>
                      </label>
                      <label
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors",
                          registrationMode === "solo"
                            ? "border-accent bg-accent-tint/60 font-semibold text-primary"
                            : "border-border bg-surface text-secondary-text hover:border-primary/30",
                        )}
                      >
                        <input
                          type="radio"
                          name="registrationMode"
                          value="solo"
                          checked={registrationMode === "solo"}
                          onChange={() => {
                            setRegistrationMode("solo");
                            setTeamName("");
                            setTeamNameError(null);
                          }}
                          className="h-3.5 w-3.5 accent-accent"
                        />
                        <span>Solo / Join Team Later</span>
                      </label>
                    </div>
                  </fieldset>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  {hackathon.teamParticipation === "Team" && registrationMode === "team" && (
                    <div className="min-w-0">
                      <Input
                        label="Team Name *"
                        placeholder="e.g. BioPulse Innovators"
                        value={teamName}
                        error={teamNameError ?? undefined}
                        onChange={(e) => {
                          setTeamName(e.target.value);
                          if (teamNameError) setTeamNameError(null);
                        }}
                      />
                    </div>
                  )}
                  <div
                    className={
                      hackathon.teamParticipation === "Team" && registrationMode === "team"
                        ? "min-w-0"
                        : "sm:col-span-2"
                    }
                  >
                    <Select
                      label={
                        projectGuides.length > 0
                          ? "Project Guide *"
                          : "Project Guide (Optional)"
                      }
                      value={selectedGuideId}
                      disabled={projectGuides.length === 0 || isRegistrationPending}
                      options={
                        projectGuides.length > 0
                          ? [
                              { value: "", label: "Select a project guide..." },
                              ...guideOptions,
                            ]
                          : [{ value: "", label: "No project guides added yet" }]
                      }
                      error={guideValidationError ?? undefined}
                      onChange={(e) => {
                        setSelectedGuideId(e.target.value);
                        if (guideValidationError) setGuideValidationError(null);
                      }}
                    />
                  </div>
                </div>
                {hackathon.teamParticipation === "Team" && registrationMode === "team" && (
                  <label className="flex items-center gap-2 text-xs text-primary cursor-pointer select-none">
                    <input
                      id="apply-create-team-squad"
                      name="createTeamSquad"
                      type="checkbox"
                      checked={createTeamSquad}
                      onChange={(e) => setCreateTeamSquad(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-border accent-accent cursor-pointer"
                    />
                    <span>
                      Also create Team Squad now so I can invite teammates by register number
                    </span>
                  </label>
                )}

                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    className="w-full sm:w-auto shrink-0"
                    isLoading={isRegistrationPending}
                    onClick={async () => {
                      if (
                        hackathon.teamParticipation === "Team" &&
                        registrationMode === "team" &&
                        teamName.trim().length < 2
                      ) {
                        setTeamNameError("Enter a team name or choose Solo / Join Team Later.");
                        return;
                      }
                      if (projectGuides.length > 0 && !selectedGuideId) {
                        setGuideValidationError("Please select a project guide before registering.");
                        return;
                      }
                      try {
                        await onRegisterInternal({
                          hackathonId: hackathon.id,
                          teamName:
                            hackathon.teamParticipation === "Team" &&
                            registrationMode === "team"
                              ? teamName.trim()
                              : undefined,
                          projectGuideId: selectedGuideId || null,
                          createTeamSquad:
                            hackathon.teamParticipation === "Team" &&
                            registrationMode === "team" &&
                            createTeamSquad,
                        });
                      } catch {
                        // Error toast is handled by mutation.
                      }
                    }}
                  >
                    Apply Now
                  </Button>
                </div>
              </div>
            ) : !discovery.isEligible && studentEligibility ? (
              <p className="text-xs text-danger leading-relaxed rounded-lg border border-danger/20 bg-danger/5 px-3.5 py-2.5">
                You are not eligible to apply for this competition based on your department or academic year/semester.
              </p>
            ) : discovery.isUpcoming ? (
              <p className="text-xs text-secondary-text leading-relaxed">
                Applications open on{" "}
                <span className="font-medium text-primary">
                  {formatShortDate(hackathon.registrationStart)}
                </span>
                . Bookmark this competition to keep it on your dashboard.
              </p>
            ) : (
              <p className="text-xs text-secondary-text leading-relaxed">
                Applications are closed for this competition.
              </p>
            )
          ) : (
            <p className="text-xs text-secondary-text">
              {isAdminPreview
                ? "Admin preview mode — student application controls are disabled."
                : "Sign in as an eligible student to apply."}
            </p>
          )}
        </section>

        {/* 3. Hackathon Overview */}
        <section className="p-5 sm:px-7 sm:py-6 space-y-2.5 bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] font-medium uppercase tracking-widest text-secondary-text">
              Overview
            </h3>
            <span className="text-xs text-secondary-text">
              Organizer: <span className="font-medium text-primary">{organizer}</span>
            </span>
          </div>
          {(fullDesc || shortDesc) ? (
            <p className="text-sm text-secondary-text leading-relaxed whitespace-pre-line break-words">
              {fullDesc || shortDesc}
            </p>
          ) : (
            <p className="text-sm text-secondary-text italic">
              No detailed description provided.
            </p>
          )}
        </section>

        {/* 4. Event Information Grid */}
        <section className="p-5 sm:px-7 sm:py-6 bg-background/60 space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-secondary-text">
            Event Information
          </h3>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-xs border-t border-border pt-4">
            <div className="space-y-1 min-w-0 pb-3 border-b border-border/60">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                Registration Deadline
              </dt>
              <dd className="text-sm text-primary font-semibold break-words">
                {formatDateRange(
                  hackathon.registrationStart,
                  hackathon.registrationDeadline,
                )}
              </dd>
            </div>

            <div className="space-y-1 min-w-0 pb-3 border-b border-border/60">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <Calendar className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                Event Dates
              </dt>
              <dd className="text-sm text-primary font-semibold break-words">
                {formatDateRange(
                  hackathon.eventStartDate,
                  hackathon.eventEndDate,
                )}
              </dd>
            </div>

            <div className="space-y-1 min-w-0 pb-3 border-b border-border/60">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <GraduationCap className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                Eligibility
              </dt>
              <dd className="text-sm text-primary font-semibold break-words">
                {eligibilityLabel}
              </dd>
            </div>

            <div className="space-y-1 min-w-0 pb-3 border-b border-border/60">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <Users className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                Team Size
              </dt>
              <dd className="text-sm text-primary font-semibold break-words">
                {teamSummary}
              </dd>
            </div>

            <div className="space-y-1 min-w-0 pb-3 sm:pb-0 border-b sm:border-b-0 border-border/60">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                Event Mode
              </dt>
              <dd className="text-sm text-primary font-semibold">
                {hackathon.mode || "Offline"}
              </dd>
            </div>

            <div className="space-y-1 min-w-0">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                Location
              </dt>
              <dd className="text-sm text-primary font-semibold break-words">
                {locationSummary}
              </dd>
            </div>
          </dl>

          {(prizePool || prizeDetails) && (
            <div className="pt-3 border-t border-border space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-secondary-text flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                Prize Pool &amp; Rewards
              </h4>
              {prizePool && (
                <p className="text-sm font-semibold text-primary break-words">
                  {prizePool}
                </p>
              )}
              {prizeDetails && (
                <p className="text-xs text-secondary-text leading-relaxed whitespace-pre-line break-words">
                  {prizeDetails}
                </p>
              )}
            </div>
          )}
        </section>

        {/* 5. Official Link Section */}
        {safeOfficialUrl && (
          <section className="p-5 sm:px-7 sm:py-5 space-y-3 bg-surface">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-secondary-text">
              Official Link
            </h3>
            <a
              href={safeOfficialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                getButtonClassName({ variant: "secondary", size: "md" }),
                "justify-between w-full sm:w-auto sm:min-w-[240px]",
              )}
            >
              <span className="inline-flex items-center gap-2">
                <Globe className="w-4 h-4 shrink-0 text-accent" aria-hidden="true" />
                Official Link
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-secondary-text" aria-hidden="true" />
            </a>
          </section>
        )}

        {/* Footer Actions */}
        <div className="p-4 sm:px-7 bg-background/60 flex items-center justify-end gap-2.5">
          <Button type="button" variant="secondary" size="sm" onClick={handleClose} className="min-h-[38px] px-5">
            Close
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
