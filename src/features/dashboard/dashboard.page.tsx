import * as React from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Bookmark,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Compass,
  GraduationCap,
  Layers,
  Pencil,
  RefreshCw,
  Search,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, formatShortDate } from "@/lib/utils";
import { useStudentAuth } from "@/features/auth/student-auth-context";
import { HackathonCard } from "@/features/hackathons/components/hackathon-card";
import { HackathonDetailsDialog } from "@/features/hackathons/components/hackathon-details-dialog";
import {
  COMPETITION_CATEGORIES,
  type Hackathon,
} from "@/features/hackathons/types";
import {
  useStudentPublishedHackathons,
  useStudentRegistrationMutations,
  useStudentRegistrations,
  useStudentSavedHackathons,
  useToggleSavedHackathonMutation,
} from "@/features/hackathons/use-hackathons";
import { TeamManagementSection } from "@/features/teams/components/team-management-section";
import { StudentProfileSetup } from "./components/student-profile-setup";
import { useStudentActivity } from "./use-student-activity";

/**
 * Authenticated Student Dashboard.
 * Layout order:
 * 1. Compact welcome section
 * 2. Student academic overview
 * 3. Activity metrics
 * 4. Two-column workspace: Discover Hackathons & My Participation | Recent Notifications & Student Profile
 */
export function StudentDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    profile,
    isAuthenticated,
    isProfileLoading,
    profileError,
    isProfileComplete,
    saveProfile,
  } = useStudentAuth();

  const {
    data: hackathons = [],
    isLoading: isHackathonsLoading,
    isError: isHackathonsError,
    error: hackathonsError,
    refetch: refetchHackathons,
  } = useStudentPublishedHackathons();
  const {
    notifications,
    unreadCount,
  } = useStudentActivity(isAuthenticated && isProfileComplete);

  const {
    savedIds,
    isLoading: isSavedLoading,
    isError: isSavedError,
    refetch: refetchSaved,
  } = useStudentSavedHackathons();
  const { toggleSave, isPendingFor } = useToggleSavedHackathonMutation();
  const {
    data: registrations = [],
    registrationsByHackathonId,
    isLoading: isRegistrationsLoading,
    isError: isRegistrationsError,
    error: registrationsError,
    refetch: refetchRegistrations,
  } = useStudentRegistrations();
  const { registerMutation, cancelMutation } = useStudentRegistrationMutations();

  const [quickSearch, setQuickSearch] = React.useState("");
  const [selectedHackathon, setSelectedHackathon] = React.useState<Hackathon | null>(null);

  const savedHackathonsList = React.useMemo(
    () => hackathons.filter((item) => savedIds.has(item.id)),
    [hackathons, savedIds],
  );
  const hackathonsById = React.useMemo(
    () => new Map(hackathons.map((item) => [item.id, item])),
    [hackathons],
  );

  const isEditingProfile = searchParams.get("editProfile") === "1";

  React.useEffect(() => {
    if (!location.hash || !isProfileComplete || isEditingProfile) return;
    const targetId = location.hash.slice(1);
    const element = document.getElementById(targetId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [location.hash, isProfileComplete, isEditingProfile]);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (isProfileLoading && !profile) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center py-12 text-xs text-secondary-text">
        Loading student profile…
      </div>
    );
  }

  if (profileError && !profile) {
    return (
      <Card padding="lg" className="mx-auto max-w-lg my-8 text-center space-y-2 border-rose-200 bg-rose-50/50">
        <h2 className="text-sm font-semibold text-primary">
          Unable to load your student profile
        </h2>
        <p className="text-xs text-secondary-text">{profileError}</p>
      </Card>
    );
  }

  const openProfileEditor = () => {
    const next = new URLSearchParams(searchParams);
    next.set("editProfile", "1");
    setSearchParams(next);
  };

  const closeProfileEditor = () => {
    if (searchParams.has("editProfile")) {
      const next = new URLSearchParams(searchParams);
      next.delete("editProfile");
      setSearchParams(next, { replace: true });
    }
  };

  if (!isProfileComplete || !profile || isEditingProfile) {
    return (
      <StudentProfileSetup
        initialEmail={user?.email ?? ""}
        initialProfile={profile}
        mode={isProfileComplete ? "edit" : "onboarding"}
        onComplete={async (completedProfile) => {
          await saveProfile(completedProfile);
          closeProfileEditor();
        }}
        onCancel={isProfileComplete ? closeProfileEditor : undefined}
      />
    );
  }

  const handleQuickSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/hackathons?q=${encodeURIComponent(q)}` : "/hackathons");
  };

  const featuredHackathons = hackathons.slice(0, 4);

  const activityMetrics = [
    {
      label: "Registered",
      value: registrations.filter(
        (r) => r.registrationStatus === "registered",
      ).length,
      icon: CalendarCheck,
      iconClass: "bg-accent-tint text-accent border-[#C6D8EA]",
    },
    {
      label: "Pending / Waitlist",
      value: registrations.filter(
        (r) =>
          r.registrationStatus === "pending" ||
          r.registrationStatus === "waitlisted",
      ).length,
      icon: Layers,
      iconClass: "bg-muted text-primary border-border",
    },
    {
      label: "Completed",
      value: registrations.filter(
        (r) => r.registrationStatus === "completed",
      ).length,
      icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    {
      label: "Saved",
      value: savedIds.size,
      icon: Bookmark,
      iconClass: "bg-amber-50 text-amber-700 border-amber-200",
    },
  ];

  return (
    <section className="space-y-7 pb-12">
      {/* 1. Welcome & Academic Overview */}
      <header className="flex flex-col gap-4 pt-1 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-6">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
              Student Workspace
            </span>
            {profile.studentUid && (
              <span className="rounded border border-[#C6D8EA] bg-accent-tint px-2 py-0.5 font-mono text-[11px] font-semibold text-accent">
                {profile.studentUid}
              </span>
            )}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-primary tracking-[-0.02em] leading-tight">
            Welcome back, {profile.fullName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-secondary-text">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <GraduationCap className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              {profile.department}
            </span>
            <span aria-hidden="true">·</span>
            <span>{profile.academicYear}</span>
            <span aria-hidden="true">·</span>
            <span>{profile.semester}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={openProfileEditor}
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            Edit Profile
          </Button>
          <Link to="/hackathons">
            <Button size="sm">
              <Compass className="w-4 h-4" aria-hidden="true" />
              Explore Hackathons
            </Button>
          </Link>
        </div>
      </header>

      {/* Workspace Quick-Jump Bar */}
      <nav
        aria-label="Dashboard sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {[
          { href: "#participation", label: "My Registrations" },
          { href: "#teams", label: "My Teams" },
          { href: "#saved", label: "Saved" },
          { href: "#discover", label: "Discover" },
          { href: "#notifications", label: "Notifications" },
          { href: "#profile", label: "Profile" },
        ].map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="inline-flex items-center rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-secondary-text hover:border-accent/50 hover:text-primary transition-colors whitespace-nowrap shrink-0"
          >
            {item.label}
          </a>
        ))}
      </nav>

      {/* 2. Activity Statistics */}
      <section aria-label="Activity summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {activityMetrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="rounded-lg border border-border bg-surface p-4 flex items-center justify-between gap-3 hover:border-primary/25 transition-colors"
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-secondary-text truncate">
                  {metric.label}
                </p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-primary tabular-nums leading-none tracking-tight">
                  {metric.value}
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border",
                  metric.iconClass,
                )}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
          );
        })}
      </section>

      {/* Main Two-Column Student Workspace */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Primary Column: My Registrations -> My Teams -> Saved Hackathons -> Discover */}
        <div className="space-y-8 lg:col-span-8 min-w-0">
          {/* 3. My Registrations */}
          <Card id="participation" padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-accent" aria-hidden="true" />
                <h2 className="text-base font-semibold text-primary">
                  My Registrations
                </h2>
              </div>
              <span className="text-xs text-secondary-text tabular-nums">
                {registrations.length} {registrations.length === 1 ? "entry" : "entries"}
              </span>
            </div>

            {isRegistrationsLoading ? (
              <div className="p-5 space-y-2.5">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-10 rounded-md bg-background/70 animate-pulse"
                  />
                ))}
              </div>
            ) : isRegistrationsError ? (
              <div className="p-5 flex flex-wrap items-center justify-between gap-3 text-xs text-danger">
                <span>
                  {registrationsError instanceof Error
                    ? registrationsError.message
                    : "Unable to load your registrations."}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => refetchRegistrations()}
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            ) : registrations.length > 0 ? (
              <>
                {/* Mobile Stacked List */}
                <ul className="divide-y divide-border sm:hidden">
                  {registrations.map((entry) => {
                    const matchedHackathon = hackathonsById.get(entry.hackathonId);
                    return (
                      <li key={entry.id} className="p-4 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-primary leading-snug">
                            {entry.hackathon?.title ?? "Competition"}
                          </p>
                          <Badge
                            variant={
                              entry.registrationStatus === "registered"
                                ? "success"
                                : entry.registrationStatus === "cancelled"
                                ? "danger"
                                : entry.registrationStatus === "completed"
                                ? "primary"
                                : "warning"
                            }
                          >
                            {entry.registrationStatus}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-secondary-text">
                          <span>Team: {entry.teamName ?? "Solo"}</span>
                          <span>Registered {formatShortDate(entry.registeredAt)}</span>
                          {entry.hackathon?.registrationDeadline && (
                            <span>Due {formatShortDate(entry.hackathon.registrationDeadline)}</span>
                          )}
                        </div>
                        {matchedHackathon && (
                          <div className="pt-1">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              className="w-full"
                              onClick={() => setSelectedHackathon(matchedHackathon)}
                            >
                              Manage Registration
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-background/60 text-secondary-text">
                        <th className="py-2.5 px-5 font-medium">Competition</th>
                        <th className="py-2.5 px-3 font-medium">Status</th>
                        <th className="py-2.5 px-3 font-medium">Team</th>
                        <th className="py-2.5 px-3 font-medium">Deadline</th>
                        <th className="py-2.5 px-3 font-medium">Registered</th>
                        <th className="py-2.5 px-5 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {registrations.map((entry) => {
                        const matchedHackathon = hackathonsById.get(entry.hackathonId);
                        return (
                          <tr key={entry.id} className="hover:bg-background/60 transition-colors">
                            <td className="py-3 px-5 font-medium text-primary">
                              {entry.hackathon?.title ?? "Competition"}
                            </td>
                            <td className="py-3 px-3">
                              <Badge
                                variant={
                                  entry.registrationStatus === "registered"
                                    ? "success"
                                    : entry.registrationStatus === "cancelled"
                                    ? "danger"
                                    : entry.registrationStatus === "completed"
                                    ? "primary"
                                    : "warning"
                                }
                              >
                                {entry.registrationStatus}
                              </Badge>
                            </td>
                            <td className="py-3 px-3 text-secondary-text">
                              {entry.teamName ?? "Solo"}
                            </td>
                            <td className="py-3 px-3 text-secondary-text tabular-nums">
                              {entry.hackathon?.registrationDeadline
                                ? formatShortDate(entry.hackathon.registrationDeadline)
                                : "—"}
                            </td>
                            <td className="py-3 px-3 text-secondary-text tabular-nums">
                              {formatShortDate(entry.registeredAt)}
                            </td>
                            <td className="py-3 px-5 text-right">
                              {matchedHackathon ? (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setSelectedHackathon(matchedHackathon)}
                                >
                                  Manage
                                </Button>
                              ) : (
                                <span className="text-secondary-text">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-dashed border-border bg-background/60 px-4 py-5">
                  <p className="text-sm text-secondary-text">
                    You have not registered for any hackathons yet.
                  </p>
                  <Link to="/hackathons" className="shrink-0">
                    <Button type="button" variant="secondary" size="sm">
                      Explore Hackathons
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </Card>

          {/* 4. My Teams */}
          <TeamManagementSection
            studentId={profile.id}
            eligibleHackathons={hackathons}
          />

          {/* 5. Saved Hackathons (Compact Grid Layout) */}
          <section id="saved" className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-accent" aria-hidden="true" />
                <h2 className="text-base font-semibold text-primary">
                  Saved Hackathons
                </h2>
              </div>
              <span className="text-xs text-secondary-text tabular-nums">
                {savedHackathonsList.length} saved
              </span>
            </div>

            {isSavedLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-24 rounded-xl border border-border bg-surface animate-pulse"
                  />
                ))}
              </div>
            ) : isSavedError ? (
              <div className="rounded-xl border border-border bg-surface p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-danger">
                <span>Unable to load saved hackathons.</span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => refetchSaved()}
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            ) : savedHackathonsList.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedHackathonsList.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-4 hover:border-primary/30 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-primary truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-secondary-text">
                        Due {formatShortDate(item.registrationDeadline)} · {item.mode}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-border/60">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPendingFor(item.id)}
                        onClick={() => toggleSave(item.id, true)}
                      >
                        Remove
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedHackathon(item)}
                      >
                        View Details
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-surface/60 px-4 py-6 text-xs text-secondary-text text-center">
                Bookmark competitions while browsing to keep track of deadlines here.
              </p>
            )}
          </section>

          {/* 6. Discover Hackathons */}
          <section id="discover" className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-primary tracking-tight">
                  Discover Hackathons
                </h2>
                <p className="text-xs sm:text-sm text-secondary-text">
                  Eligible competitions published for {profile.department}.
                </p>
              </div>
              <Link
                to="/hackathons"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline shrink-0"
              >
                View all hackathons
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {/* Quick Search */}
            <form onSubmit={handleQuickSearchSubmit} className="flex items-center gap-2 rounded-xl border border-border bg-surface p-1.5 shadow-2xs">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={quickSearch}
                  onChange={(event) => setQuickSearch(event.target.value)}
                  placeholder="Search hackathons, organizers, or domains..."
                  aria-label="Quick search hackathons"
                  className="flex h-9 w-full rounded-lg bg-transparent pl-9 pr-3 py-1.5 text-sm text-primary placeholder:text-secondary-text/70 focus-visible:outline-none focus-visible:bg-background/70"
                />
              </div>
              <Button type="submit" variant="primary" size="sm" className="h-9 px-4">
                Search
              </Button>
            </form>

            {/* Category Pill Shortcuts */}
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Browse by category">
              {COMPETITION_CATEGORIES.map((category) => (
                <Link
                  key={category}
                  to={`/hackathons?category=${encodeURIComponent(category)}`}
                  className="inline-flex items-center rounded-md border border-border bg-surface px-3 py-1 text-xs font-medium text-secondary-text hover:border-accent/50 hover:bg-accent-tint hover:text-accent transition-all duration-150"
                >
                  {category}
                </Link>
              ))}
            </div>

            {isHackathonsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-48 rounded-xl border border-border bg-surface animate-pulse"
                  />
                ))}
              </div>
            ) : isHackathonsError ? (
              <Card padding="md" className="border-rose-200 bg-rose-50/50 shadow-none">
                <EmptyState
                  className="py-6"
                  icon={AlertCircle}
                  tone="rose"
                  title="Unable to load eligible hackathons"
                  description={
                    hackathonsError instanceof Error
                      ? hackathonsError.message
                      : "Please refresh the page or try again shortly."
                  }
                  action={
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => refetchHackathons()}
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      Retry
                    </Button>
                  }
                />
              </Card>
            ) : featuredHackathons.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                {featuredHackathons.map((hackathon) => (
                  <HackathonCard
                    key={hackathon.id}
                    hackathon={hackathon}
                    studentEligibility={{
                      departmentId: profile.departmentId,
                      academicYear: profile.academicYear,
                      semester: profile.semester,
                    }}
                    isSaved={savedIds.has(hackathon.id)}
                    isBookmarkPending={isPendingFor(hackathon.id)}
                    onToggleSave={(item) => toggleSave(item.id, savedIds.has(item.id))}
                    registration={registrationsByHackathonId.get(hackathon.id) ?? null}
                    onViewDetails={setSelectedHackathon}
                    onRegister={setSelectedHackathon}
                  />
                ))}
              </div>
            ) : (
              <Card padding="md" className="border-dashed bg-surface/60 shadow-none">
                <EmptyState
                  className="py-6"
                  icon={Compass}
                  title="No hackathons available for your department yet."
                  description={`New competitions published by ${profile.department} will appear here.`}
                />
              </Card>
            )}
          </section>
        </div>

        {/* Secondary Column: 6. Recent Notifications + Student Profile */}
        <aside className="space-y-6 lg:col-span-4 min-w-0">
          {/* 6. Recent Notifications */}
          <Card id="notifications" padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-600" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-primary">
                  Recent Notifications
                </h2>
              </div>
              {unreadCount > 0 && (
                <Badge variant="primary">{unreadCount} unread</Badge>
              )}
            </div>

            {notifications.length > 0 ? (
              <ul className="divide-y divide-border">
                {notifications.map((note) => (
                  <li
                    key={note.id}
                    className={cn(
                      "px-4 py-3 space-y-1 transition-colors",
                      !note.read && "bg-accent/[0.03]",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          "text-xs text-primary",
                          !note.read ? "font-semibold" : "font-medium",
                        )}
                      >
                        {note.title}
                      </p>
                      {!note.read && (
                        <span
                          className="mt-1 h-2 w-2 rounded-full bg-accent shrink-0"
                          aria-label="Unread"
                        />
                      )}
                    </div>
                    <p className="text-xs text-secondary-text leading-relaxed">
                      {note.description}
                    </p>
                    <p className="text-[11px] text-secondary-text">
                      {formatShortDate(note.date)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4">
                <p className="rounded-md border border-dashed border-border bg-background/60 px-3.5 py-5 text-xs text-secondary-text text-center">
                  You're all caught up.
                </p>
              </div>
            )}
          </Card>

          {/* Clean Student Profile Card (Personal / Academic / Account) */}
          <Card id="profile" padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-primary">
                  Student Profile
                </h2>
              </div>
              <button
                type="button"
                onClick={openProfileEditor}
                className="text-xs font-medium text-accent hover:underline rounded"
              >
                Edit
              </button>
            </div>

            <div className="divide-y divide-border text-xs">
              <div className="px-4 py-3 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
                  Personal
                </p>
                <dl className="space-y-1.5">
                  {profile.studentUid && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-secondary-text">Student ID</dt>
                      <dd className="font-mono font-semibold text-accent text-right tabular-nums">
                        {profile.studentUid}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-secondary-text">Full Name</dt>
                    <dd className="font-medium text-primary text-right">{profile.fullName}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-secondary-text">Register No.</dt>
                    <dd className="font-mono font-medium text-primary text-right tabular-nums">
                      {profile.registerNumber}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="px-4 py-3 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
                  Academic
                </p>
                <dl className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-secondary-text">Department</dt>
                    <dd className="font-medium text-primary text-right">{profile.department}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-secondary-text">Year &amp; Semester</dt>
                    <dd className="font-medium text-primary text-right">
                      {profile.academicYear} · {profile.semester}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="px-4 py-3 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
                  Account
                </p>
                <dl className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-secondary-text">College Email</dt>
                    <dd className="text-primary text-right truncate max-w-[180px]">
                      {profile.collegeEmail}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </Card>
        </aside>
      </div>

      <HackathonDetailsDialog
        hackathon={selectedHackathon}
        studentEligibility={{
          departmentId: profile.departmentId,
          academicYear: profile.academicYear,
          semester: profile.semester,
        }}
        isSaved={selectedHackathon ? savedIds.has(selectedHackathon.id) : false}
        isBookmarkPending={selectedHackathon ? isPendingFor(selectedHackathon.id) : false}
        onToggleSave={(item) => toggleSave(item.id, savedIds.has(item.id))}
        registration={
          selectedHackathon
            ? registrationsByHackathonId.get(selectedHackathon.id) ?? null
            : null
        }
        isRegistrationPending={registerMutation.isPending || cancelMutation.isPending}
        onRegisterInternal={(input) => registerMutation.mutateAsync(input)}
        onCancelRegistration={(registrationId) =>
          cancelMutation.mutateAsync(registrationId)
        }
        onClose={() => setSelectedHackathon(null)}
      />
    </section>
  );
}
