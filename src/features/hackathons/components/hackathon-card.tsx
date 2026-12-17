import { Bookmark, Calendar, Clock, Globe, GraduationCap, MapPin, Trophy, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClassName } from "@/components/ui/button";
import { getDepartmentById } from "@/features/departments";
import { cn, formatShortDate, getInitials, sanitizeExternalUrl } from "@/lib/utils";
import type { ColorVariant } from "@/types";
import {
  getHackathonDiscoveryState,
  type HackathonRegistrationState,
  type StudentEligibilityContext,
} from "../repository";
import type { Hackathon, HackathonRegistrationRecord, RegistrationStatus } from "../types";

const REGISTRATION_STATUS_VARIANT: Record<RegistrationStatus, ColorVariant> = {
  registered: "success",
  pending: "warning",
  waitlisted: "violet",
  cancelled: "danger",
  completed: "primary",
};

const DISCOVERY_BADGE_VARIANT: Record<HackathonRegistrationState, ColorVariant> = {
  open: "success",
  closing_soon: "warning",
  upcoming: "primary",
  registration_closed: "default",
  not_eligible: "danger",
};

function formatLocation(hackathon: Hackathon): string {
  if (hackathon.mode === "Online" || hackathon.isRemote) {
    return hackathon.city ? `${hackathon.city} / Remote` : "Online / Remote";
  }
  if (hackathon.city && hackathon.state) {
    return `${hackathon.city}, ${hackathon.state}`;
  }
  return hackathon.locationName || hackathon.city || hackathon.state || hackathon.mode;
}

export interface HackathonCardProps {
  hackathon: Hackathon;
  studentEligibility?: StudentEligibilityContext | null;
  isSaved?: boolean;
  isBookmarkPending?: boolean;
  onToggleSave?: (hackathon: Hackathon) => void;
  registration?: HackathonRegistrationRecord | null;
  onViewDetails?: (hackathon: Hackathon) => void;
  onRegister?: (hackathon: Hackathon) => void;
}

/**
 * Vintage archival competition card with top status/mode stamp strip,
 * editorial title block, ruled key-facts ledger, and grounded actions.
 */
export function HackathonCard({
  hackathon,
  studentEligibility = null,
  isSaved = false,
  isBookmarkPending = false,
  onToggleSave,
  registration = null,
  onViewDetails,
  onRegister,
}: HackathonCardProps) {
  const discovery = getHackathonDiscoveryState(hackathon, studentEligibility);
  const statusVariant = DISCOVERY_BADGE_VARIANT[discovery.state];
  const statusLabel =
    hackathon.status === "Draft" ? "Draft" : discovery.label;
  const department = getDepartmentById(hackathon.departmentId);
  const locationText = formatLocation(hackathon);
  const eventWindow =
    hackathon.eventStartDate === hackathon.eventEndDate
      ? formatShortDate(hackathon.eventStartDate)
      : `${formatShortDate(hackathon.eventStartDate)} – ${formatShortDate(hackathon.eventEndDate)}`;

  const organizerInitials = getInitials(hackathon.organizer);
  const category = hackathon.category?.trim();
  const competitionType = hackathon.competitionType?.trim();
  const showCompetitionType =
    Boolean(competitionType) &&
    competitionType.toLowerCase() !== (category ?? "").toLowerCase();
  const safeOfficialUrl = sanitizeExternalUrl(
    hackathon.eventUrl ?? hackathon.registrationUrl,
  );
  const eligibilitySummary = hackathon.openToAllDepartmentStudents
    ? "All Years"
    : hackathon.eligibleYears.length > 0
      ? hackathon.eligibleYears.join(", ")
      : "Eligible Students";

  return (
    <article className="group h-full flex flex-col justify-between rounded-lg border border-border bg-surface shadow-[2px_2px_0px_0px_rgba(35,31,32,0.07)] transition-all duration-150 hover:border-primary/45 hover:shadow-[3px_3px_0px_0px_rgba(35,31,32,0.12)] overflow-hidden">
      {/* Top Stamp Strip: Status, Mode & Bookmark */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <Badge variant={statusVariant}>{statusLabel}</Badge>
          {registration && (
            <Badge variant={REGISTRATION_STATUS_VARIANT[registration.registrationStatus]}>
              {registration.registrationStatus}
            </Badge>
          )}
          {!registration && studentEligibility && !discovery.isEligible && (
            <Badge variant="danger">Not eligible</Badge>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-primary">
            <span
              className={
                hackathon.mode === "Online"
                  ? "h-1.5 w-1.5 rounded-full bg-success shrink-0"
                  : hackathon.mode === "Hybrid"
                    ? "h-1.5 w-1.5 rounded-full bg-warning shrink-0"
                    : "h-1.5 w-1.5 rounded-full bg-accent shrink-0"
              }
              aria-hidden="true"
            />
            {hackathon.mode}
          </span>
          {onToggleSave && (
            <button
              type="button"
              disabled={isBookmarkPending}
              onClick={() => onToggleSave(hackathon)}
              aria-label={isSaved ? `Remove ${hackathon.title} from saved` : `Save ${hackathon.title}`}
              aria-pressed={isSaved}
              title={isSaved ? "Remove bookmark" : "Save hackathon"}
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded border transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none",
                isSaved
                  ? "border-[#D6B4AA] bg-accent-tint text-accent"
                  : "border-border bg-surface text-secondary-text hover:text-primary hover:border-primary/40",
              )}
            >
              <Bookmark
                className={cn("w-3.5 h-3.5", isSaved && "fill-current")}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>

      {/* Middle Body */}
      <div className="p-4 sm:p-5 space-y-3.5 flex-1">
        <div className="flex items-start gap-3 min-w-0">
          {hackathon.organizerLogoUrl ? (
            <img
              src={hackathon.organizerLogoUrl}
              alt={`${hackathon.organizer} logo`}
              className="h-9 w-9 shrink-0 rounded border border-border object-contain bg-surface p-1"
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#D6B4AA] bg-accent-tint font-mono text-[11px] font-semibold text-accent"
            >
              {organizerInitials}
            </span>
          )}
          <div className="min-w-0">
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-secondary-text truncate">
              {hackathon.organizer}
            </p>
            <h3 className="mt-0.5 font-serif text-lg font-medium text-primary group-hover:text-accent transition-colors leading-snug line-clamp-2">
              {hackathon.title}
            </h3>
          </div>
        </div>

        {(hackathon.description || hackathon.shortDescription) && (
          <p className="text-[13px] text-secondary-text leading-relaxed line-clamp-2">
            {hackathon.description || hackathon.shortDescription}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {department && <Badge variant="primary">{department.name}</Badge>}
          {category && <Badge variant="violet">{category}</Badge>}
          {showCompetitionType && <Badge variant="default">{competitionType}</Badge>}
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-dashed border-border pt-3 text-xs">
          <div className="flex items-center gap-1.5 min-w-0 text-secondary-text">
            <Users className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
            <span className="truncate">{hackathon.teamSizeLabel}</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0 text-secondary-text">
            <GraduationCap className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
            <span className="truncate">{eligibilitySummary}</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0 text-secondary-text">
            <MapPin className="w-3.5 h-3.5 text-secondary-text/80 shrink-0" aria-hidden="true" />
            <span className="truncate">{locationText}</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0 font-mono text-[11px] text-primary">
            <Clock className="w-3.5 h-3.5 text-warning shrink-0" aria-hidden="true" />
            <span className="truncate">Due {formatShortDate(hackathon.registrationDeadline)}</span>
          </div>
        </dl>
      </div>

      {/* Footer Schedule & Actions */}
      <div className="border-t border-border bg-background/50 px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-secondary-text">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
            <Calendar className="w-3.5 h-3.5 shrink-0 text-secondary-text/80" aria-hidden="true" />
            {eventWindow}
          </span>
          {hackathon.prizePool && (
            <span className="inline-flex items-center gap-1.5 font-medium text-primary">
              <Trophy className="w-3.5 h-3.5 shrink-0 text-warning" aria-hidden="true" />
              {hackathon.prizePool}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {onViewDetails && onRegister && discovery.isRegistrationOpen && (!registration || registration.registrationStatus === "cancelled") ? (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onViewDetails(hackathon)}
              >
                Details
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onRegister(hackathon)}
              >
                {registration?.registrationStatus === "cancelled" ? "Re-apply" : "Apply Now"}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant={registration && registration.registrationStatus !== "cancelled" ? "secondary" : "primary"}
              size="sm"
              onClick={() => (onViewDetails ?? onRegister)?.(hackathon)}
            >
              {registration && registration.registrationStatus !== "cancelled"
                ? "Registered · Manage"
                : discovery.isRegistrationOpen
                  ? "Apply Now"
                  : "View Details"}
            </Button>
          )}
          {safeOfficialUrl && (
            <a
              href={safeOfficialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={getButtonClassName({ variant: "outline", size: "sm" })}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Official Link
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
