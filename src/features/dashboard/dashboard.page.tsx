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
  Download,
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
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/shared/toast";
import { cn, formatShortDate } from "@/lib/utils";
import { useStudentAuth } from "@/features/auth/student-auth-context";
import { HackathonCard } from "@/features/hackathons/components/hackathon-card";
import { HackathonDetailsDialog } from "@/features/hackathons/components/hackathon-details-dialog";
import {
  COMPETITION_CATEGORIES,
  formatProjectGuideOptionLabel,
  type Hackathon,
} from "@/features/hackathons/types";
import { getRegisteredHackathonByIdForStudent } from "@/features/hackathons/repository";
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
import { StudentProfileSetup } from "./components/student-profile-setup";
import { StudentRegistrationExportModal } from "./components/student-registration-export-modal";
import { useStudentActivity } from "./use-student-activity";

/**
 * Authenticated Student Dashboard (Vintage Editorial Dossier & Workspace Layout).
 * Left column: Student Profile dossier -> Saved Hackathons -> Notifications.
 * Right main column: Discover Hackathons -> My Registrations (with Excel export) -> My Teams.
 */
export function StudentDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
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
  const { data: myTeams = [] } = useMyTeams(
    Boolean(isAuthenticated && isProfileComplete && profile?.id),
  );
  const { data: projectGuides = [] } = useStudentProjectGuides();
  const { registerMutation, cancelMutation, updateProjectGuideMutation } =
    useStudentRegistrationMutations();

  const [quickSearch, setQuickSearch] = React.useState("");
  const [selectedHackathon, setSelectedHackathon] = React.useState<Hackathon | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = React.useState(false);
  const [updatingGuideRegId, setUpdatingGuideRegId] = React.useState<string | null>(
    null,
  );

  const projectGuideOptions = React.useMemo(
    () =>
      projectGuides.map((guide) => ({
        value: guide.id,
        label: formatProjectGuideOptionLabel(guide),
      })),
    [projectGuides],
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
      <Card padding="lg" className="mx-auto max-w-lg my-8 text-center space-y-2 border-danger/30 bg-[#FAEDED]">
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
      iconClass: "bg-accent-tint text-accent border-[#D6B4AA]",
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
      iconClass: "bg-[#EAF3EC] text-[#224B2D] border-[#A9CBB2]",
    },
    {
      label: "Saved",
      value: savedIds.size,
      icon: Bookmark,
      iconClass: "bg-[#FBF2E3] text-[#7D4E17] border-[#DFC295]",
    },
  ];

  return (
    <section className="space-y-7 pb-12">
      {/* 1. Vintage Bulletin Masthead */}
      <header className="flex flex-col gap-4 pt-1 sm:flex-row sm:items-end sm:justify-between border-b-2 border-primary/80 pb-5">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-accent">
              Student Registry
            </span>
            {profile.studentUid && (
              <span className="rounded border border-[#D6B4AA] bg-accent-tint px-2 py-0.5 font-mono text-[11px] font-semibold text-accent">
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
          { href: "#profile", label: "Student Dossier" },
          { href: "#discover", label: "Discover" },
          { href: "#participation", label: "My Registrations" },
          { href: "#teams", label: "My Teams" },
          { href: "#saved", label: "Saved" },
          { href: "#notifications", label: "Notifications" },
        ].map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="inline-flex items-center rounded border border-border bg-surface px-3 py-1.5 font-mono text-[11px] font-medium text-secondary-text hover:border-accent/50 hover:text-primary transition-colors whitespace-nowrap shrink-0"
          >
            {item.label}
          </a>
        ))}
      </nav>

      {/* 2. Activity Ledger Strip */}
      <section aria-label="Activity summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {activityMetrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="rounded-lg border border-border bg-surface p-4 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] flex items-center justify-between gap-3 hover:border-primary/35 transition-colors"
            >
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-secondary-text truncate">
                  {metric.label}
                </p>
                <p className="mt-1.5 font-serif text-3xl font-medium text-primary tabular-nums leading-none">
                  {metric.value}
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border",
                  metric.iconClass,
                )}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
          );
        })}
      </section>

      {/* 3. Rearranged Two-Column Workspace: Left Dossier Rail (4) + Right Action Workspace (8) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left Dossier Rail: Student Profile -> Saved Hackathons -> Recent Notifications */}
        <aside className="space-y-6 lg:col-span-4 min-w-0 order-2 lg:order-1">
          {/* Student Dossier Card */}
          <Card id="profile" padding="none" className="overflow-hidden border-primary/40">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-3">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-accent" aria-hidden="true" />
                <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                  Student Dossier
                </h2>
              </div>
              <button
                type="button"
                onClick={openProfileEditor}
                className="text-xs font-medium text-accent hover:underline rounded cursor-pointer"
              >
                Edit
              </button>
            </div>

            <div className="divide-y divide-dashed divide-border text-xs">
              <div className="px-4 py-3 space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
                  Identity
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
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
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
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
                  Contact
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

          {/* Saved Hackathons Compact Stack */}
          <Card id="saved" padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-3">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-accent" aria-hidden="true" />
                <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                  Saved Hackathons
                </h2>
              </div>
              <span className="font-mono text-[11px] text-secondary-text tabular-nums">
                {savedHackathonsList.length} saved
              </span>
            </div>

            {isSavedLoading ? (
              <div className="p-4 space-y-2.5">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-20 rounded-md border border-border bg-background/70 animate-pulse"
                  />
                ))}
              </div>
            ) : isSavedError ? (
              <div className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-danger">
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
              <ul className="divide-y divide-dashed divide-border">
                {savedHackathonsList.map((item) => (
                  <li key={item.id} className="p-4 space-y-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-primary truncate">
                        {item.title}
                      </p>
                      <p className="font-mono text-[11px] text-secondary-text">
                        Due {formatShortDate(item.registrationDeadline)} · {item.mode}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2">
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
                        Details
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4">
                <p className="rounded border border-dashed border-border bg-background/60 px-3.5 py-5 text-xs text-secondary-text text-center">
                  Bookmark competitions while browsing to track deadlines here.
                </p>
              </div>
            )}
          </Card>

          {/* Recent Notifications */}
          <Card id="notifications" padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/45 px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-warning" aria-hidden="true" />
                <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                  Recent Notices
                </h2>
              </div>
              {unreadCount > 0 && (
                <Badge variant="primary">{unreadCount} unread</Badge>
              )}
            </div>

            {notifications.length > 0 ? (
              <ul className="divide-y divide-dashed divide-border">
                {notifications.map((note) => (
                  <li
                    key={note.id}
                    className={cn(
                      "px-4 py-3 space-y-1 transition-colors",
                      !note.read && "bg-accent-tint/50",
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
                    <p className="font-mono text-[11px] text-secondary-text">
                      {formatShortDate(note.date)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4">
                <p className="rounded border border-dashed border-border bg-background/60 px-3.5 py-5 text-xs text-secondary-text text-center">
                  You&apos;re all caught up.
                </p>
              </div>
            )}
          </Card>
        </aside>

        {/* Right Action Workspace: Discover Hackathons -> My Registrations (with Export Form) -> My Teams */}
        <div className="space-y-8 lg:col-span-8 min-w-0 order-1 lg:order-2">
          {/* Discover Hackathons */}
          <section id="discover" className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-serif text-2xl font-medium text-primary tracking-tight">
                  Eligible Competitions
                </h2>
                <p className="text-xs sm:text-sm text-secondary-text">
                  Published hackathons open to {profile.department}.
                </p>
              </div>
              <Link
                to="/hackathons"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline shrink-0"
              >
                View full directory
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {/* Quick Search */}
            <form onSubmit={handleQuickSearchSubmit} className="flex items-center gap-2 rounded-lg border border-border bg-surface p-1.5 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)]">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text"
                  aria-hidden="true"
                />
                <input
                  id="dashboard-quick-search"
                  name="q"
                  type="search"
                  value={quickSearch}
                  onChange={(event) => setQuickSearch(event.target.value)}
                  placeholder="Search hackathons, organizers, or domains..."
                  aria-label="Quick search hackathons"
                  className="flex h-9 w-full rounded bg-transparent pl-9 pr-3 py-1.5 text-base sm:text-sm text-primary placeholder:text-secondary-text/70 focus-visible:outline-none focus-visible:bg-background/70"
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
                  className="inline-flex items-center rounded border border-border bg-surface px-3 py-1 text-xs font-medium text-secondary-text hover:border-accent/50 hover:bg-accent-tint hover:text-accent transition-all duration-150"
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
                    className="h-48 rounded-lg border border-border bg-surface animate-pulse"
                  />
                ))}
              </div>
            ) : isHackathonsError ? (
              <Card padding="md" className="border-danger/30 bg-[#FAEDED]">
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
              <Card padding="md" className="border-dashed bg-surface/60">
                <EmptyState
                  className="py-6"
                  icon={Compass}
                  title="No hackathons available for your department yet."
                  description={`New competitions published by ${profile.department} will appear here.`}
                />
              </Card>
            )}
          </section>

          {/* My Registrations (with Excel Export Modal Form) */}
          <Card id="participation" padding="none" className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/45 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-accent" aria-hidden="true" />
                <h2 className="text-base font-semibold text-primary">
                  My Registrations
                </h2>
                <span className="font-mono text-xs text-secondary-text tabular-nums">
                  ({registrations.length})
                </span>
              </div>
              {registrations.length > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsExportModalOpen(true)}
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export Excel / PDF
                </Button>
              )}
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
                <ul className="divide-y divide-dashed divide-border sm:hidden">
                  {registrations.map((entry) => {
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
                          <span className="font-mono text-[11px]">
                            Registered {formatShortDate(entry.registeredAt)}
                          </span>
                          {entry.hackathon?.registrationDeadline && (
                            <span className="font-mono text-[11px]">
                              Due {formatShortDate(entry.hackathon.registrationDeadline)}
                            </span>
                          )}
                        </div>
                        {entry.registrationStatus !== "cancelled" ? (
                          <div className="pt-1">
                            <Select
                              label="Project Guide"
                              aria-label={`Select project guide for ${entry.hackathon?.title ?? "registration"}`}
                              value={entry.projectGuideId ?? ""}
                              disabled={
                                projectGuides.length === 0 ||
                                updatingGuideRegId === entry.id
                              }
                              options={
                                projectGuides.length > 0
                                  ? [
                                      { value: "", label: "Select project guide..." },
                                      ...projectGuideOptions,
                                    ]
                                  : [{ value: "", label: "No guides added yet" }]
                              }
                              onChange={(e) => {
                                handleSelectProjectGuide(
                                  entry.id,
                                  e.target.value || null,
                                ).catch(() => undefined);
                              }}
                            />
                          </div>
                        ) : (
                          <p className="text-secondary-text">
                            Project Guide: {entry.projectGuide?.fullName ?? "—"}
                          </p>
                        )}
                        <div className="pt-1">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="w-full"
                            onClick={() => {
                              handleManageRegisteredHackathon(entry.hackathonId).catch(
                                () => undefined,
                              );
                            }}
                          >
                            Manage Registration
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-background/60 font-mono text-[11px] uppercase tracking-wider text-secondary-text">
                        <th className="py-2.5 px-5 font-medium">Competition</th>
                        <th className="py-2.5 px-3 font-medium">Status</th>
                        <th className="py-2.5 px-3 font-medium">Team</th>
                        <th className="py-2.5 px-3 font-medium">Project Guide</th>
                        <th className="py-2.5 px-3 font-medium">Deadline</th>
                        <th className="py-2.5 px-3 font-medium">Registered</th>
                        <th className="py-2.5 px-5 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dashed divide-border">
                      {registrations.map((entry) => {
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
                            <td className="py-3 px-3 min-w-[190px]">
                              {entry.registrationStatus !== "cancelled" ? (
                                <Select
                                  aria-label={`Project guide for ${entry.hackathon?.title ?? "registration"}`}
                                  value={entry.projectGuideId ?? ""}
                                  disabled={
                                    projectGuides.length === 0 ||
                                    updatingGuideRegId === entry.id
                                  }
                                  options={
                                    projectGuides.length > 0
                                      ? [
                                          { value: "", label: "Select project guide..." },
                                          ...projectGuideOptions,
                                        ]
                                      : [{ value: "", label: "No guides added yet" }]
                                  }
                                  className="h-8 text-xs"
                                  onChange={(e) => {
                                    handleSelectProjectGuide(
                                      entry.id,
                                      e.target.value || null,
                                    ).catch(() => undefined);
                                  }}
                                />
                              ) : (
                                <span className="text-secondary-text">
                                  {entry.projectGuide?.fullName ?? "—"}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono text-secondary-text tabular-nums">
                              {entry.hackathon?.registrationDeadline
                                ? formatShortDate(entry.hackathon.registrationDeadline)
                                : "—"}
                            </td>
                            <td className="py-3 px-3 font-mono text-secondary-text tabular-nums">
                              {formatShortDate(entry.registeredAt)}
                            </td>
                            <td className="py-3 px-5 text-right">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  handleManageRegisteredHackathon(entry.hackathonId).catch(
                                    () => undefined,
                                  );
                                }}
                              >
                                Manage
                              </Button>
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
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded border border-dashed border-border bg-background/60 px-4 py-5">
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

          {/* My Teams */}
          <TeamManagementSection
            studentId={profile.id}
            eligibleHackathons={hackathons}
          />
        </div>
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
        projectGuides={projectGuides}
        isRegistrationPending={registerMutation.isPending || cancelMutation.isPending}
        isUpdatingProjectGuide={updateProjectGuideMutation.isPending}
        onRegisterInternal={(input) => registerMutation.mutateAsync(input)}
        onUpdateProjectGuide={(input) => updateProjectGuideMutation.mutateAsync(input)}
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
