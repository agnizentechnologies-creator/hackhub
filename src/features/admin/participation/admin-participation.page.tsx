import * as React from "react";
import { AlertCircle, ClipboardCheck, Crown, RefreshCw, Search, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import { useAdminDepartmentTeams } from "@/features/teams/use-teams";

/**
 * Department-scoped Admin Participation & Team Roster page (`/admin/participation`).
 */
export function AdminParticipationPage() {
  const { isAdminAuthenticated, adminDepartment } = useAdminAuth();
  const {
    data: teams = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminDepartmentTeams(isAdminAuthenticated);

  const [search, setSearch] = React.useState("");

  const filteredTeams = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter(
      (team) =>
        team.name.toLowerCase().includes(q) ||
        team.hackathonTitle.toLowerCase().includes(q) ||
        team.members.some(
          (m) =>
            m.fullName.toLowerCase().includes(q) ||
            m.registerNumber.toLowerCase().includes(q),
        ),
    );
  }, [teams, search]);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Participation Management"
        description={`Monitor student teams, rosters, and competition participation for ${adminDepartment?.name ?? "your department"}.`}
        badge={
          adminDepartment ? (
            <Badge variant="default">{adminDepartment.name}</Badge>
          ) : undefined
        }
        className="mb-0"
      />

      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search teams, hackathons, or register numbers..."
          aria-label="Search department teams"
          className="flex h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 py-2 text-sm text-primary placeholder:text-secondary-text/70 transition-all duration-150 hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 focus-visible:border-accent"
        />
      </div>

      {isLoading ? (
        <Card padding="lg" className="text-center text-sm text-secondary-text">
          Loading department teams...
        </Card>
      ) : isError ? (
        <Card padding="none" className="border-rose-200 bg-rose-50/50">
          <EmptyState
            className="py-10"
            icon={AlertCircle}
            tone="rose"
            title="Unable to load department teams."
            description={
              error instanceof Error
                ? error.message
                : "Please refresh the page or try again."
            }
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => refetch()}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry
              </Button>
            }
          />
        </Card>
      ) : filteredTeams.length === 0 ? (
        <Card padding="none">
          <EmptyState
            className="py-10"
            icon={ClipboardCheck}
            tone="emerald"
            title={
              teams.length === 0
                ? "No participation teams yet."
                : "No teams match your search."
            }
            description={
              teams.length === 0
                ? `Student teams created for ${adminDepartment?.name ?? "this department"} competitions will appear here.`
                : "Try adjusting your search query."
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredTeams.map((team) => {
            const acceptedCount = team.members.filter(
              (m) => m.status === "accepted",
            ).length;
            return (
              <Card key={team.id} padding="md" className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-primary break-words">
                        {team.name}
                      </h2>
                      <Badge
                        variant={team.status === "locked" ? "warning" : "success"}
                      >
                        {team.status === "locked" ? "Locked" : "Forming"}
                      </Badge>
                    </div>
                    <p className="text-xs text-secondary-text break-words">
                      {team.hackathonTitle}
                    </p>
                  </div>
                  <Badge variant="default" className="shrink-0 gap-1">
                    <Users className="w-3 h-3" aria-hidden="true" />
                    {acceptedCount} / {team.maxTeamSize}
                  </Badge>
                </div>

                <ul className="space-y-1.5 text-xs">
                  {team.members.map((member) => (
                    <li
                      key={member.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-background/70 px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-primary truncate">
                          {member.fullName}
                        </span>
                        <span className="text-secondary-text tabular-nums">
                          {member.registerNumber}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {member.role === "leader" && (
                          <Badge variant="primary" className="gap-1">
                            <Crown className="w-3 h-3" aria-hidden="true" />
                            Leader
                          </Badge>
                        )}
                        {member.status === "pending" && (
                          <Badge variant="warning">Pending</Badge>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
