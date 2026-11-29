import * as React from "react";
import {
  Bookmark,
  Calendar,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  MapPin,
  Trophy,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClassName } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalShell } from "@/components/ui/modal-shell";
import { getDepartmentById } from "@/features/departments";
import { cn, formatShortDate, sanitizeExternalUrl } from "@/lib/utils";
import type { ColorVariant } from "@/types";
import {
  getHackathonDiscoveryState,
  type HackathonRegistrationState,
  type StudentEligibilityContext,
} from "../repository";
import type { Hackathon, HackathonRegistrationRecord, RegistrationStatus } from "../types";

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
  isRegistrationPending?: boolean;
  onRegisterInternal?: (input: { hackathonId: string; teamName?: string }) => Promise<unknown>;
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
  isRegistrationPending = false,
  onRegisterInternal,
  onCancelRegistration,
  onClose,
}: HackathonDetailsDialogProps) {
  const [teamName, setTeamName] = React.useState("");
  const [confirmCancel, setConfirmCancel] = React.useState(false);

  if (!hackathon) return null;

  const handleClose = () => {
    setTeamName("");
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
  const safeEventUrl = sanitizeExternalUrl(hackathon.eventUrl);
  const safeRegistrationUrl = sanitizeExternalUrl(hackathon.registrationUrl);

  return (
    <ModalShell
      open={Boolean(hackathon)}
      onClose={handleClose}
      labelledBy="hackathon-detail-title"
      maxWidthClassName="max-w-xl"
    >
      <div className="divide-y divide-border">
        {/* Header: Badges, Title & Organizer */}
        <div className="p-5 sm:p-6 pr-12 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {department && <Badge variant="primary">{department.name}</Badge>}
            <Badge variant={DISCOVERY_BADGE_VARIANT[discovery.state]}>
              {hackathon.status === "Draft" ? "Draft" : discovery.label}
            </Badge>
            {studentEligibility && (
              <Badge variant={discovery.isEligible ? "success" : "danger"}>
                {discovery.isEligible ? "Eligible" : "Not eligible"}
              </Badge>
            )}
            {category && <Badge variant="violet">{category}</Badge>}
            {showCompetitionType && (
              <Badge variant="default">{competitionType}</Badge>
            )}
            {onToggleSave && (
              <button
                type="button"
                disabled={isBookmarkPending}
                onClick={() => onToggleSave(hackathon)}
                aria-label={isSaved ? "Remove bookmark" : "Save hackathon"}
                aria-pressed={isSaved}
                className={cn(
                  "ml-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none",
                  isSaved
                    ? "border-accent/30 bg-accent/10 text-accent"
                    : "border-border bg-surface text-secondary-text hover:text-primary hover:bg-muted",
                )}
              >
                <Bookmark
                  className={cn("w-3.5 h-3.5", isSaved && "fill-current")}
                  aria-hidden="true"
                />
                {isSaved ? "Saved" : "Save"}
              </button>
            )}
          </div>
          <div className="min-w-0">
            <h2
              id="hackathon-detail-title"
              className="text-lg sm:text-xl font-semibold text-primary leading-snug break-words"
            >
              {title}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-secondary-text break-words">
              Organized by <span className="font-medium text-primary">{organizer}</span>
            </p>
          </div>
        </div>

        {/* Overview & Description */}
        <div className="p-5 sm:p-6 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-secondary-text">
            Overview
          </h3>
          {shortDesc && (
            <p className="text-sm font-medium text-primary leading-relaxed break-words">
              {shortDesc}
            </p>
          )}
          {fullDesc ? (
            <p className="text-sm text-secondary-text leading-relaxed whitespace-pre-line break-words">
              {fullDesc}
            </p>
          ) : !shortDesc ? (
            <p className="text-sm text-secondary-text italic">
              No detailed description provided.
            </p>
          ) : null}
        </div>

        {/* Schedule, Eligibility & Logistics */}
        <div className="p-5 sm:p-6 bg-background/60">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1 min-w-0">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                Registration Window
              </dt>
              <dd className="text-primary font-medium break-words">
                {formatDateRange(
                  hackathon.registrationStart,
                  hackathon.registrationDeadline,
                )}
              </dd>
            </div>

            <div className="space-y-1 min-w-0">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                Event Dates
              </dt>
              <dd className="text-primary font-medium break-words">
                {formatDateRange(
                  hackathon.eventStartDate,
                  hackathon.eventEndDate,
                )}
              </dd>
            </div>

            <div className="space-y-1 min-w-0">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <GraduationCap className="w-3.5 h-3.5 text-violet-600 shrink-0" aria-hidden="true" />
                Eligibility
              </dt>
              <dd className="text-primary font-medium break-words">
                {eligibilityLabel}
              </dd>
            </div>

            <div className="space-y-1 min-w-0">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <Users className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                Team Format
              </dt>
              <dd className="text-primary font-medium break-words">
                {teamSummary}
              </dd>
            </div>

            <div className="space-y-1 min-w-0">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                Mode
              </dt>
              <dd className="text-primary font-medium">
                {hackathon.mode || "Offline"}
              </dd>
            </div>

            <div className="space-y-1 min-w-0">
              <dt className="text-secondary-text flex items-center gap-1.5 font-medium">
                <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                Location
              </dt>
              <dd className="text-primary font-medium break-words">
                {locationSummary}
              </dd>
            </div>
          </dl>
        </div>

        {/* Prize Details (when provided) */}
        {(prizePool || prizeDetails) && (
          <div className="p-5 sm:p-6 space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-secondary-text flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              Prize Details
            </h3>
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

        {/* Registration & External Links */}
        <div className="p-5 sm:p-6 space-y-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-secondary-text">
            Registration &amp; External Links
          </h3>

          {registration ? (
            <div className="rounded-lg border border-border bg-background/60 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-primary">
                    Your Registration:
                  </span>
                  <Badge variant={REGISTRATION_STATUS_VARIANT[registration.registrationStatus]}>
                    {registration.registrationStatus}
                  </Badge>
                </div>
                <span className="text-[11px] text-secondary-text">
                  Recorded {formatShortDate(registration.registeredAt)}
                </span>
              </div>

              {registration.teamName && (
                <p className="text-xs text-secondary-text">
                  Team: <span className="font-medium text-primary">{registration.teamName}</span>
                </p>
              )}

              {registration.registrationStatus === "cancelled" ? (
                <p className="text-xs text-danger">
                  This registration was cancelled. Cancelled registrations cannot be reactivated by students.
                </p>
              ) : (
                (registration.registrationStatus === "registered" ||
                  registration.registrationStatus === "pending" ||
                  registration.registrationStatus === "waitlisted") &&
                onCancelRegistration && (
                  <div className="pt-1">
                    {!confirmCancel ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isRegistrationPending}
                        onClick={() => setConfirmCancel(true)}
                      >
                        Cancel Registration
                      </Button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 rounded-md border border-danger/30 bg-danger/5 p-2.5">
                        <span className="text-xs text-danger font-medium mr-auto">
                          Confirm cancellation? This cannot be undone.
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
                            await onCancelRegistration(registration.id);
                            setConfirmCancel(false);
                          }}
                        >
                          Confirm Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          ) : !isAdminPreview && onRegisterInternal ? (
            discovery.isRegistrationOpen ? (
              <div className="space-y-2.5">
                {hackathon.teamParticipation === "Team" && (
                  <Input
                    label="Team name (optional)"
                    placeholder="e.g. BioPulse Innovators"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                  />
                )}
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    isLoading={isRegistrationPending}
                    onClick={() =>
                      onRegisterInternal({
                        hackathonId: hackathon.id,
                        teamName: teamName.trim() || undefined,
                      })
                    }
                  >
                    Register on HackHub
                  </Button>
                </div>
              </div>
            ) : !discovery.isEligible && studentEligibility ? (
              <p className="text-xs text-danger leading-relaxed">
                You are not eligible to register for this competition based on your department or academic year/semester.
              </p>
            ) : discovery.isUpcoming ? (
              <p className="text-xs text-secondary-text leading-relaxed">
                Registration has not opened yet. Check back on{" "}
                <span className="font-medium text-primary">
                  {formatShortDate(hackathon.registrationStart)}
                </span>
                .
              </p>
            ) : (
              <p className="text-xs text-secondary-text leading-relaxed">
                Registration is closed for this competition.
              </p>
            )
          ) : null}

          {(safeEventUrl || (safeRegistrationUrl && discovery.isRegistrationOpen)) && (
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {safeEventUrl && (
                <a
                  href={safeEventUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={getButtonClassName({ variant: "secondary", size: "sm" })}
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Visit Event Website
                </a>
              )}
              {safeRegistrationUrl && discovery.isRegistrationOpen && (
                <a
                  href={safeRegistrationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={getButtonClassName({
                    variant: onRegisterInternal && !registration ? "outline" : "primary",
                    size: "sm",
                  })}
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  External Registration
                </a>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:px-6 bg-background/60 flex flex-wrap items-center justify-end gap-2.5">
          <Button type="button" variant="secondary" size="sm" onClick={handleClose}>
            Close
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
