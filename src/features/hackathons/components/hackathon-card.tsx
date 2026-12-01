import { Bookmark, Calendar, Clock, ExternalLink, Globe, GraduationCap, MapPin, Trophy, Users } from "lucide-react";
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
 * Standardized competition card following a Top / Middle / Bottom visual hierarchy.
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
  const safeEventUrl = sanitizeExternalUrl(hackathon.eventUrl);
  const safeRegistrationUrl = sanitizeExternalUrl(hackathon.registrationUrl);
  const eligibilitySummary = hackathon.openToAllDepartmentStudents
    ? "All Years"
    : hackathon.eligibleYears.length > 0
    ? hackathon.eligibleYears.join(", ")
    : "Eligible Students";

  return (
    <article className="group h-full flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 transition-all duration-150 hover:border-[#7C3AED]/60 hover:shadow-md">
      <div className="space-y-3.5">
        {/* Top: Organizer identity + Title + Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {hackathon.organizerLogoUrl ? (
              <img
                src={hackathon.organizerLogoUrl}
                alt={`${hackathon.organizer} logo`}
                className="h-10 w-10 shrink-0 rounded-xl border border-border object-contain bg-surface p-1"
              />
            ) : (
              <span
                aria-hidden="true"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#7C3AED]/30 bg-gradient-to-br from-[#DB2777] to-[#7C3AED] text-xs font-bold text-white"
              >
                {organizerInitials}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary-text truncate">
                {hackathon.organizer}
              </p>
              <h3 className="mt-0.5 text-base font-bold text-primary group-hover:text-[#BE185D] transition-colors leading-snug line-clamp-2 tracking-tight">
                {hackathon.title}
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge variant={statusVariant}>
              {statusLabel}
            </Badge>
            {onToggleSave && (
              <button
                type="button"
                disabled={isBookmarkPending}
                onClick={() => onToggleSave(hackathon)}
                aria-label={isSaved ? `Remove ${hackathon.title} from saved` : `Save ${hackathon.title}`}
                aria-pressed={isSaved}
                title={isSaved ? "Remove bookmark" : "Save hackathon"}
                className={cn(
                  "inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none",
                  isSaved
                    ? "border-[#DB2777] bg-[#FCE7F3] text-[#9D174D]"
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

        {/* Middle: Concise Description + Structured Key Facts */}
        {(hackathon.shortDescription || hackathon.description) && (
          <p className="text-[13px] text-secondary-text leading-relaxed line-clamp-2">
            {hackathon.shortDescription || hackathon.description}
          </p>
        )}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-0.5">
          <div className="flex items-center gap-1.5 min-w-0 text-secondary-text">
            <Users className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" aria-hidden="true" />
            <span className="truncate">{hackathon.teamSizeLabel}</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0 text-secondary-text">
            <GraduationCap className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" aria-hidden="true" />
            <span className="truncate">{eligibilitySummary}</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0 text-secondary-text">
            <MapPin className="w-3.5 h-3.5 text-secondary-text/80 shrink-0" aria-hidden="true" />
            <span className="truncate">{locationText}</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0 font-medium text-primary">
            <span
              className={
                hackathon.mode === "Online"
                  ? "h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0"
                  : hackathon.mode === "Hybrid"
                  ? "h-1.5 w-1.5 rounded-full bg-violet-500 shrink-0"
                  : "h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0"
              }
              aria-hidden="true"
            />
            <span className="truncate">{hackathon.mode}</span>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-1.5">
          {department && (
            <Badge variant="primary">{department.name}</Badge>
          )}
          {category && <Badge variant="violet">{category}</Badge>}
          {registration && (
            <Badge variant={REGISTRATION_STATUS_VARIANT[registration.registrationStatus]}>
              {registration.registrationStatus}
            </Badge>
          )}
          {!registration && studentEligibility && !discovery.isEligible && (
            <Badge variant="danger">Not eligible</Badge>
          )}
          {showCompetitionType && (
            <Badge variant="default">{competitionType}</Badge>
          )}
        </div>
      </div>

      {/* Bottom: Schedule, Prize, Actions */}
      <div className="mt-4 pt-3.5 border-t border-border/80 space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-secondary-text">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0 text-secondary-text/80" aria-hidden="true" />
            Due {formatShortDate(hackathon.registrationDeadline)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 shrink-0 text-secondary-text/80" aria-hidden="true" />
            {eventWindow}
          </span>
          {hackathon.prizePool && (
            <span className="inline-flex items-center gap-1.5 font-medium text-primary">
              <Trophy className="w-3.5 h-3.5 shrink-0 text-amber-600" aria-hidden="true" />
              {hackathon.prizePool}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant={safeRegistrationUrl && discovery.isRegistrationOpen ? "secondary" : "primary"}
            size="sm"
            onClick={() => (onViewDetails ?? onRegister)?.(hackathon)}
          >
            View Details
          </Button>
          {safeEventUrl && (
            <a
              href={safeEventUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={getButtonClassName({ variant: "outline", size: "sm" })}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Event Website
            </a>
          )}
          {safeRegistrationUrl && discovery.isRegistrationOpen && (
            <a
              href={safeRegistrationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={getButtonClassName({ variant: "primary", size: "sm" })}
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Register
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
