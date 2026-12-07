import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, Bookmark, Compass, RefreshCw, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AdBannerSlot } from "@/components/shared/ad-banner-slot";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useStudentAuth } from "@/features/auth/student-auth-context";
import { FilterSidebar } from "./components/filter-sidebar";
import { HackathonCard } from "./components/hackathon-card";
import { HackathonDetailsDialog } from "./components/hackathon-details-dialog";
import {
  COMPETITION_SORT_OPTIONS,
  INITIAL_HACKATHON_FILTERS,
  type CompetitionSortOption,
  type Hackathon,
  type HackathonFilters,
} from "./types";
import {
  filterAndSortHackathons,
  getAvailableCategories,
  getAvailableOrganizers,
  useStudentProjectGuides,
  useStudentPublishedHackathons,
  useStudentRegistrationMutations,
  useStudentRegistrations,
  useStudentSavedHackathons,
  useToggleSavedHackathonMutation,
} from "./use-hackathons";

/**
 * HackHub Campus — Department-Aware Student Competition Directory
 * Displays only Published competitions belonging to the signed-in student's
 * department that satisfy their academic year & semester eligibility.
 */
export function HackathonsList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, isProfileComplete, profile } = useStudentAuth();
  const {
    data: hackathons = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useStudentPublishedHackathons();
  const studentEligibility = React.useMemo(
    () =>
      profile
        ? {
            departmentId: profile.departmentId,
            academicYear: profile.academicYear,
            semester: profile.semester,
          }
        : null,
    [profile],
  );

  const [mobileDrawerOpen, setMobileDrawerOpen] = React.useState(false);
  const [savedOnly, setSavedOnly] = React.useState(false);
  const [selectedHackathon, setSelectedHackathon] = React.useState<Hackathon | null>(null);

  const { savedIds } = useStudentSavedHackathons();
  const { toggleSave, isPendingFor } = useToggleSavedHackathonMutation();
  const { registrationsByHackathonId } = useStudentRegistrations();
  const { data: projectGuides = [] } = useStudentProjectGuides();
  const { registerMutation, cancelMutation, updateProjectGuideMutation } =
    useStudentRegistrationMutations();

  const [localFilters, setLocalFilters] = React.useState<
    Omit<HackathonFilters, "search" | "category">
  >({
    city: INITIAL_HACKATHON_FILTERS.city,
    state: INITIAL_HACKATHON_FILTERS.state,
    remoteOnly: INITIAL_HACKATHON_FILTERS.remoteOnly,
    competitionTypes: INITIAL_HACKATHON_FILTERS.competitionTypes,
    modes: INITIAL_HACKATHON_FILTERS.modes,
    teamSizes: INITIAL_HACKATHON_FILTERS.teamSizes,
    organizer: INITIAL_HACKATHON_FILTERS.organizer,
    statuses: INITIAL_HACKATHON_FILTERS.statuses,
    sortBy: INITIAL_HACKATHON_FILTERS.sortBy,
  });

  const urlQuery = searchParams.get("q") ?? "";
  const [searchInput, setSearchInput] = React.useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = React.useState(urlQuery);
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setSearchInput(urlQuery);
  }
  const deferredSearch = React.useDeferredValue(searchInput);

  React.useEffect(() => {
    if (searchInput === urlQuery) return;
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (!searchInput) {
        next.delete("q");
      } else {
        next.set("q", searchInput);
      }
      setPrevUrlQuery(searchInput);
      setSearchParams(next, { replace: true });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput, urlQuery, searchParams, setSearchParams]);

  const filters: HackathonFilters = React.useMemo(
    () => ({
      search: deferredSearch,
      category: searchParams.get("category") ?? "all",
      ...localFilters,
    }),
    [deferredSearch, searchParams, localFilters],
  );

  const categories = React.useMemo(
    () => getAvailableCategories(hackathons),
    [hackathons],
  );

  const availableOrganizers = React.useMemo(
    () => getAvailableOrganizers(hackathons),
    [hackathons],
  );

  const filteredHackathons = React.useMemo(() => {
    const base = filterAndSortHackathons(hackathons, filters);
    if (!savedOnly) return base;
    return base.filter((item) => savedIds.has(item.id));
  }, [hackathons, filters, savedOnly, savedIds]);

  const updateUrlParam = React.useCallback(
    (key: "q" | "category", value: string) => {
      const next = new URLSearchParams(searchParams);
      if (!value || value === "all") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handleFilterUpdate = React.useCallback(
    (updater: (prev: HackathonFilters) => HackathonFilters) => {
      const next = updater(filters);
      setLocalFilters({
        city: next.city,
        state: next.state,
        remoteOnly: next.remoteOnly,
        competitionTypes: next.competitionTypes,
        modes: next.modes,
        teamSizes: next.teamSizes,
        organizer: next.organizer,
        statuses: next.statuses,
        sortBy: next.sortBy,
      });
    },
    [filters],
  );

  const handleClearAll = React.useCallback(() => {
    setLocalFilters({
      city: "",
      state: "",
      remoteOnly: false,
      competitionTypes: [],
      modes: [],
      teamSizes: [],
      organizer: "",
      statuses: [],
      sortBy: INITIAL_HACKATHON_FILTERS.sortBy,
    });
    setSearchInput("");
    setPrevUrlQuery("");
    setSearchParams({}, { replace: true });
    setSavedOnly(false);
  }, [setSearchParams]);

  const activeFilterChips: Array<{ id: string; label: string; onRemove: () => void }> = [];

  if (searchInput.trim()) {
    activeFilterChips.push({
      id: "search",
      label: `Search: "${searchInput.trim()}"`,
      onRemove: () => {
        setSearchInput("");
        setPrevUrlQuery("");
        updateUrlParam("q", "");
      },
    });
  }
  if (filters.category !== "all") {
    activeFilterChips.push({
      id: "category",
      label: `Category: ${filters.category}`,
      onRemove: () => updateUrlParam("category", "all"),
    });
  }
  if (filters.city.trim()) {
    activeFilterChips.push({
      id: "city",
      label: `City: ${filters.city.trim()}`,
      onRemove: () => setLocalFilters((prev) => ({ ...prev, city: "" })),
    });
  }
  if (filters.state.trim()) {
    activeFilterChips.push({
      id: "state",
      label: `State: ${filters.state.trim()}`,
      onRemove: () => setLocalFilters((prev) => ({ ...prev, state: "" })),
    });
  }
  if (filters.remoteOnly) {
    activeFilterChips.push({
      id: "remote",
      label: "Online / remote",
      onRemove: () => setLocalFilters((prev) => ({ ...prev, remoteOnly: false })),
    });
  }
  for (const type of filters.competitionTypes) {
    activeFilterChips.push({
      id: `type-${type}`,
      label: type,
      onRemove: () =>
        setLocalFilters((prev) => ({
          ...prev,
          competitionTypes: prev.competitionTypes.filter((item) => item !== type),
        })),
    });
  }
  for (const mode of filters.modes) {
    activeFilterChips.push({
      id: `mode-${mode}`,
      label: mode,
      onRemove: () =>
        setLocalFilters((prev) => ({
          ...prev,
          modes: prev.modes.filter((item) => item !== mode),
        })),
    });
  }
  for (const team of filters.teamSizes) {
    activeFilterChips.push({
      id: `team-${team}`,
      label: `Team: ${team}`,
      onRemove: () =>
        setLocalFilters((prev) => ({
          ...prev,
          teamSizes: prev.teamSizes.filter((item) => item !== team),
        })),
    });
  }
  if (filters.organizer.trim()) {
    activeFilterChips.push({
      id: "organizer",
      label: `Organizer: ${filters.organizer.trim()}`,
      onRemove: () => setLocalFilters((prev) => ({ ...prev, organizer: "" })),
    });
  }

  const sidebarFilterCount =
    (filters.city.trim() ? 1 : 0) +
    (filters.state.trim() ? 1 : 0) +
    (filters.remoteOnly ? 1 : 0) +
    filters.competitionTypes.length +
    filters.modes.length +
    filters.teamSizes.length +
    (filters.organizer.trim() ? 1 : 0);

  const hasAnyActiveFilter = activeFilterChips.length > 0;
  const studentSignedInWithProfile = isAuthenticated && isProfileComplete && Boolean(profile);

  return (
    <section className="space-y-5 pb-10">
      {/* 1. Compact Page Header */}
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-medium text-primary tracking-[-0.02em] leading-tight">
              Explore Hackathons
            </h1>
            {studentSignedInWithProfile && profile && (
              <Badge variant="primary">{profile.department}</Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-secondary-text max-w-2xl leading-relaxed">
            Discover hackathons, coding challenges, and competitions tailored to your campus eligibility.
          </p>
        </div>

        {studentSignedInWithProfile && profile && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-secondary-text shrink-0 self-start sm:self-auto">
            <span>Eligible:</span>
            <span className="text-primary font-semibold">
              {profile.academicYear} · {profile.semester}
            </span>
          </div>
        )}
      </header>

      {/* 2. Compact Search, Quick Controls & Category Strip */}
      <div className="space-y-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center rounded-xl border border-border bg-surface p-1.5">
          <div className="relative flex-1 min-w-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text"
              aria-hidden="true"
            />
            <input
              id="directory-hackathon-search"
              name="q"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search hackathons, organizers, or keywords..."
              aria-label="Search competitions, organizers, or keywords"
              className="flex h-9 w-full rounded-lg bg-transparent pl-9 pr-8 py-1.5 text-base sm:text-sm text-primary placeholder:text-secondary-text/70 focus-visible:outline-none focus-visible:bg-background/70"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setPrevUrlQuery("");
                  updateUrlParam("q", "");
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-secondary-text hover:bg-muted hover:text-primary transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0 sm:border-l sm:border-border sm:pl-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="lg:hidden h-9"
              onClick={() => setMobileDrawerOpen(true)}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Filters
              {sidebarFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
                  {sidebarFilterCount}
                </span>
              )}
            </Button>

            {studentSignedInWithProfile && (
              <button
                type="button"
                onClick={() => setSavedOnly((prev) => !prev)}
                aria-pressed={savedOnly}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded border px-3 text-xs font-medium transition-colors cursor-pointer",
                  savedOnly
                    ? "border-[#D6B4AA] bg-accent-tint text-accent font-semibold"
                    : "border-border bg-background/70 text-secondary-text hover:text-primary",
                )}
              >
                <Bookmark
                  className={cn("w-3.5 h-3.5", savedOnly && "fill-current")}
                  aria-hidden="true"
                />
                Saved ({savedIds.size})
              </button>
            )}

            <div className="w-full sm:w-44">
              <Select
                aria-label="Sort competitions"
                options={COMPETITION_SORT_OPTIONS}
                value={filters.sortBy}
                onChange={(event) =>
                  setLocalFilters((prev) => ({
                    ...prev,
                    sortBy: event.target.value as CompetitionSortOption,
                  }))
                }
                className="h-9 text-xs border-border bg-background/70 hover:bg-muted/60"
              />
            </div>
          </div>
        </div>

        {/* Compact Horizontal Category Strip */}
        <div
          role="navigation"
          aria-label="Competition category shortcuts"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          <button
            type="button"
            onClick={() => updateUrlParam("category", "all")}
            className={cn(
              "shrink-0 whitespace-nowrap rounded border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
              filters.category === "all"
                ? "border-primary bg-primary text-white"
                : "border-border bg-surface text-secondary-text hover:border-primary/25 hover:text-primary",
            )}
          >
            All
          </button>
          {categories.map((category) => {
            const isSelected = filters.category === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() =>
                  updateUrlParam("category", isSelected ? "all" : category)
                }
                aria-pressed={isSelected}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  isSelected
                    ? "border-accent bg-accent text-white"
                    : "border-border bg-surface text-secondary-text hover:border-accent/40 hover:bg-accent-tint hover:text-accent",
                )}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Main Directory: Left Filter Rail + Right Results Grid */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Desktop Filter Sidebar */}
        <aside
          aria-label="Competition filters"
          className="hidden lg:block w-[256px] shrink-0 rounded-xl border border-border bg-surface p-5"
        >
          <FilterSidebar
            filters={filters}
            availableOrganizers={availableOrganizers}
            activeFilterCount={sidebarFilterCount}
            onUpdate={handleFilterUpdate}
            onClearAll={handleClearAll}
          />
        </aside>

        {/* Right Results Column */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Results Count & Active Filter Chips */}
          <div className="space-y-2.5 px-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-primary tabular-nums">
                  {filteredHackathons.length}{" "}
                  {filteredHackathons.length === 1 ? "competition" : "competitions"}
                </span>
                {studentSignedInWithProfile && profile && (
                  <span className="text-secondary-text">
                    · {profile.department}
                  </span>
                )}
                {hasAnyActiveFilter && (
                  <span className="text-secondary-text">
                    · {activeFilterChips.length}{" "}
                    {activeFilterChips.length === 1 ? "filter active" : "filters active"}
                  </span>
                )}
              </div>

              {hasAnyActiveFilter && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Clear all
                </button>
              )}
            </div>

            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={chip.onRemove}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-primary hover:border-primary/25 hover:bg-muted/60 transition-all duration-150 cursor-pointer"
                  >
                    <span>{chip.label}</span>
                    <X className="w-3 h-3 text-secondary-text" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Competition Cards, Error, or Proportional Empty State */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-48 rounded-xl border border-border bg-surface animate-pulse"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 px-6 py-10 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-100/80 text-rose-600">
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-sm font-semibold text-primary">
                Unable to load competitions
              </h2>
              <p className="mx-auto mt-1 max-w-sm text-xs text-secondary-text leading-relaxed">
                {error instanceof Error
                  ? error.message
                  : "Please refresh the page or try again in a moment."}
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => refetch()}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry
              </Button>
            </div>
          ) : filteredHackathons.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredHackathons.map((hackathon) => (
                <HackathonCard
                  key={hackathon.id}
                  hackathon={hackathon}
                  studentEligibility={studentEligibility}
                  isSaved={savedIds.has(hackathon.id)}
                  isBookmarkPending={isPendingFor(hackathon.id)}
                  onToggleSave={
                    studentSignedInWithProfile
                      ? (item) => toggleSave(item.id, savedIds.has(item.id))
                      : undefined
                  }
                  registration={registrationsByHackathonId.get(hackathon.id) ?? null}
                  onViewDetails={setSelectedHackathon}
                  onRegister={setSelectedHackathon}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-surface/80 px-5 py-7 text-center">
              <div
                className={cn(
                  "mx-auto flex h-10 w-10 items-center justify-center rounded-xl border",
                  hasAnyActiveFilter
                    ? "border-[#DFC295] bg-[#FBF2E3] text-[#7D4E17]"
                    : "border-[#D6B4AA] bg-accent-tint text-accent",
                )}
              >
                <Compass className="w-5 h-5" aria-hidden="true" />
              </div>

              {!studentSignedInWithProfile ? (
                <>
                  <h2 className="mt-3 text-sm font-semibold text-primary">
                    Sign in to view competitions for your department
                  </h2>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-secondary-text leading-relaxed">
                    Competitions are scoped by academic department, year, and semester eligibility.
                  </p>
                  <div className="mt-3.5">
                    <Link to={isAuthenticated ? "/dashboard" : "/login"}>
                      <Button type="button" variant="primary" size="sm">
                        {isAuthenticated ? "Complete Student Profile" : "Student Sign In"}
                      </Button>
                    </Link>
                  </div>
                </>
              ) : hasAnyActiveFilter || savedOnly ? (
                <>
                  <h2 className="mt-3 text-sm font-semibold text-primary">
                    No competitions found
                  </h2>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-secondary-text leading-relaxed">
                    {savedOnly
                      ? "No saved competitions match your current search or filter criteria."
                      : "Try adjusting your search or filters to discover more events."}
                  </p>
                  <div className="mt-3.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleClearAll}
                    >
                      Clear Filters
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="mt-3 text-sm font-semibold text-primary">
                    No hackathons available yet
                  </h2>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-secondary-text leading-relaxed">
                    New competitions published for your department will appear here.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter competitions"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative ml-auto flex h-full w-full max-w-xs flex-col bg-surface border-l border-border shadow-lg">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-semibold text-primary">
                Filter Competitions
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close filters"
                className="rounded-md p-1.5 text-secondary-text hover:bg-muted hover:text-primary"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <FilterSidebar
                filters={filters}
                availableOrganizers={availableOrganizers}
                activeFilterCount={sidebarFilterCount}
                onUpdate={handleFilterUpdate}
                onClearAll={handleClearAll}
              />
            </div>
            <div className="border-t border-border p-4 flex items-center gap-2">
              {hasAnyActiveFilter && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  onClick={handleClearAll}
                >
                  Clear Filters
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="flex-1"
                onClick={() => setMobileDrawerOpen(false)}
              >
                Show Results ({filteredHackathons.length})
              </Button>
            </div>
          </div>
        </div>
      )}

      <HackathonDetailsDialog
        hackathon={selectedHackathon}
        studentEligibility={studentEligibility}
        isSaved={selectedHackathon ? savedIds.has(selectedHackathon.id) : false}
        isBookmarkPending={selectedHackathon ? isPendingFor(selectedHackathon.id) : false}
        onToggleSave={
          studentSignedInWithProfile
            ? (item) => toggleSave(item.id, savedIds.has(item.id))
            : undefined
        }
        registration={
          selectedHackathon
            ? registrationsByHackathonId.get(selectedHackathon.id) ?? null
            : null
        }
        projectGuides={projectGuides}
        isRegistrationPending={registerMutation.isPending || cancelMutation.isPending}
        isUpdatingProjectGuide={updateProjectGuideMutation.isPending}
        onRegisterInternal={
          studentSignedInWithProfile
            ? (input) => registerMutation.mutateAsync(input)
            : undefined
        }
        onUpdateProjectGuide={
          studentSignedInWithProfile
            ? (input) => updateProjectGuideMutation.mutateAsync(input)
            : undefined
        }
        onCancelRegistration={
          studentSignedInWithProfile
            ? (registrationId) => cancelMutation.mutateAsync(registrationId)
            : undefined
        }
        onClose={() => setSelectedHackathon(null)}
      />

      <AdBannerSlot
        slotId={import.meta.env.VITE_ADSENSE_DIRECTORY_SLOT}
        className="pt-2"
      />
    </section>
  );
}
