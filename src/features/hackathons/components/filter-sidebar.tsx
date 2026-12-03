import * as React from "react";
import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import {
  COMPETITION_MODES,
  COMPETITION_TYPES,
  TEAM_PARTICIPATION_OPTIONS,
  type HackathonFilters,
} from "../types";

interface CollapsibleSectionProps {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

function CollapsibleSection({
  title,
  count = 0,
  defaultOpen = true,
  children,
}: CollapsibleSectionProps) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <div className="border-t border-border first:border-t-0 py-3.5 first:pt-0 last:pb-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold uppercase tracking-wider text-primary hover:text-accent transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-1.5">
          {title}
          {count > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent/10 px-1 text-[10px] font-semibold text-accent">
              {count}
            </span>
          )}
        </span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-secondary-text" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-secondary-text" aria-hidden="true" />
        )}
      </button>
      {open && <div className="mt-2.5">{children}</div>}
    </div>
  );
}

interface CheckboxListProps {
  groupPrefix: string;
  options: readonly string[];
  selected: string[];
  onToggle: (value: string) => void;
}

function CheckboxList({
  groupPrefix,
  options,
  selected,
  onToggle,
}: CheckboxListProps) {
  return (
    <div className="space-y-1.5">
      {options.map((option) => {
        const checked = selected.includes(option);
        const slug = option.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        return (
          <label
            key={option}
            className="flex items-center gap-2.5 text-xs text-primary cursor-pointer select-none py-0.5 hover:text-accent transition-colors"
          >
            <input
              id={`filter-${groupPrefix}-${slug}`}
              name={`filter-${groupPrefix}`}
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(option)}
              className="h-3.5 w-3.5 rounded border-border accent-accent shrink-0 cursor-pointer"
            />
            <span className={checked ? "font-medium text-primary" : "text-secondary-text"}>
              {option}
            </span>
          </label>
        );
      })}
    </div>
  );
}

export interface FilterSidebarProps {
  filters: HackathonFilters;
  availableOrganizers: string[];
  activeFilterCount: number;
  onUpdate: (updater: (prev: HackathonFilters) => HackathonFilters) => void;
  onClearAll: () => void;
}

function toggleArrayValue(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

/**
 * Multi-facet competition directory filter sidebar.
 * Shared across the desktop left rail and the mobile filter drawer.
 */
export function FilterSidebar({
  filters,
  availableOrganizers,
  activeFilterCount,
  onUpdate,
  onClearAll,
}: FilterSidebarProps) {
  const locationCount =
    (filters.city.trim() ? 1 : 0) +
    (filters.state.trim() ? 1 : 0) +
    (filters.remoteOnly ? 1 : 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-primary">Filters</h2>
          {activeFilterCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-white">
              {activeFilterCount}
            </span>
          )}
        </div>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Clear all filters
          </button>
        )}
      </div>

      <div>
        <CollapsibleSection title="Location" count={locationCount}>
          <div className="space-y-2.5">
            <div>
              <label htmlFor="filter-city" className="block text-[11px] font-medium text-secondary-text mb-1">
                City
              </label>
              <input
                id="filter-city"
                type="text"
                value={filters.city}
                onChange={(event) =>
                  onUpdate((prev) => ({ ...prev, city: event.target.value }))
                }
                placeholder="e.g. Bengaluru"
                className="h-8 w-full rounded-md border border-border bg-background px-2.5 text-base sm:text-xs text-primary placeholder:text-secondary-text/70 transition-colors duration-150 hover:border-primary/30 focus-visible:outline-none focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:border-accent"
              />
            </div>

            <div>
              <label htmlFor="filter-state" className="block text-[11px] font-medium text-secondary-text mb-1">
                State
              </label>
              <input
                id="filter-state"
                type="text"
                value={filters.state}
                onChange={(event) =>
                  onUpdate((prev) => ({ ...prev, state: event.target.value }))
                }
                placeholder="e.g. Karnataka"
                className="h-8 w-full rounded-md border border-border bg-background px-2.5 text-base sm:text-xs text-primary placeholder:text-secondary-text/70 transition-colors duration-150 hover:border-primary/30 focus-visible:outline-none focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:border-accent"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-secondary-text cursor-pointer select-none pt-0.5">
              <input
                id="filter-remote-only"
                name="remoteOnly"
                type="checkbox"
                checked={filters.remoteOnly}
                onChange={(event) =>
                  onUpdate((prev) => ({ ...prev, remoteOnly: event.target.checked }))
                }
                className="h-3.5 w-3.5 rounded border-border accent-accent shrink-0 cursor-pointer"
              />
              <span className={filters.remoteOnly ? "font-medium text-primary" : ""}>
                Online / remote location
              </span>
            </label>
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Competition Type"
          count={filters.competitionTypes.length}
        >
          <CheckboxList
            groupPrefix="competition-type"
            options={COMPETITION_TYPES}
            selected={filters.competitionTypes}
            onToggle={(value) =>
              onUpdate((prev) => ({
                ...prev,
                competitionTypes: toggleArrayValue(prev.competitionTypes, value),
              }))
            }
          />
        </CollapsibleSection>

        <CollapsibleSection title="Mode" count={filters.modes.length}>
          <CheckboxList
            groupPrefix="mode"
            options={COMPETITION_MODES}
            selected={filters.modes}
            onToggle={(value) =>
              onUpdate((prev) => ({
                ...prev,
                modes: toggleArrayValue(prev.modes, value),
              }))
            }
          />
        </CollapsibleSection>

        <CollapsibleSection title="Team Size" count={filters.teamSizes.length}>
          <CheckboxList
            groupPrefix="team-size"
            options={TEAM_PARTICIPATION_OPTIONS}
            selected={filters.teamSizes}
            onToggle={(value) =>
              onUpdate((prev) => ({
                ...prev,
                teamSizes: toggleArrayValue(prev.teamSizes, value),
              }))
            }
          />
        </CollapsibleSection>

        <CollapsibleSection
          title="Organizer"
          count={filters.organizer.trim() ? 1 : 0}
        >
          <div className="space-y-2">
            <input
              id="filter-organizer"
              name="organizer"
              type="text"
              aria-label="Filter by organizer, company, or college"
              value={filters.organizer}
              onChange={(event) =>
                onUpdate((prev) => ({ ...prev, organizer: event.target.value }))
              }
              placeholder="Company, club, or college"
              className="h-8 w-full rounded-md border border-border bg-background px-2.5 text-base sm:text-xs text-primary placeholder:text-secondary-text/70 transition-colors duration-150 hover:border-primary/30 focus-visible:outline-none focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:border-accent"
            />
            {availableOrganizers.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {availableOrganizers.map((org) => (
                  <button
                    key={org}
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        organizer: prev.organizer === org ? "" : org,
                      }))
                    }
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                      filters.organizer === org
                        ? "border-accent bg-accent/10 text-accent font-medium"
                        : "border-border bg-background text-secondary-text hover:border-primary/25 hover:text-primary"
                    }`}
                  >
                    {org}
                  </button>
                ))}
              </div>
            )}
          </div>
        </CollapsibleSection>
      </div>
    </div>
  );
}
