import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Eye,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Trophy,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ModalShell } from "@/components/ui/modal-shell";
import { Select } from "@/components/ui/select";
import { formatShortDate } from "@/lib/utils";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import { HackathonDetailsDialog } from "@/features/hackathons/components/hackathon-details-dialog";
import {
  HACKATHON_STATUSES,
  type Hackathon,
  type HackathonStatus,
} from "@/features/hackathons/types";
import {
  useAdminDepartmentHackathons,
  useAdminHackathonMutations,
} from "@/features/hackathons/use-admin-hackathons";
import type { ColorVariant } from "@/types";

const STATUS_VARIANTS: Record<HackathonStatus, ColorVariant> = {
  Draft: "default",
  Published: "success",
  "Registration Closed": "warning",
  Completed: "primary",
  Archived: "default",
};

function formatEligibilitySummary(hackathon: Hackathon): string {
  if (hackathon.openToAllDepartmentStudents) {
    return "All eligible students";
  }
  const years =
    hackathon.eligibleYears.length > 0
      ? hackathon.eligibleYears.join(", ")
      : "All years";
  const sems =
    hackathon.eligibleSemesters.length > 0
      ? hackathon.eligibleSemesters.map((s) => s.replace("Semester ", "S")).join(", ")
      : "All sem";
  return `${years} · ${sems}`;
}

/**
 * Admin Hackathon Management page (`/admin/hackathons`).
 * Scoped strictly to hackathons owned by the logged-in admin's department.
 */
export function AdminHackathonsPage() {
  const navigate = useNavigate();
  const { adminDepartment } = useAdminAuth();
  const {
    data: hackathons = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminDepartmentHackathons();
  const { transitionStatusMutation, deleteDraftMutation } = useAdminHackathonMutations();
  const isMutating = transitionStatusMutation.isPending || deleteDraftMutation.isPending;

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [viewingHackathon, setViewingHackathon] = React.useState<Hackathon | null>(null);
  const [draftToDelete, setDraftToDelete] = React.useState<Hackathon | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const filteredHackathons = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return hackathons.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.organizer.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [hackathons, search, statusFilter]);

  const handleStatusChange = async (id: string, status: HackathonStatus) => {
    setActionError(null);
    try {
      await transitionStatusMutation.mutateAsync({ id, status });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update hackathon status.",
      );
    }
  };

  const handleDeleteDraft = (hackathon: Hackathon) => {
    if (hackathon.status !== "Draft") return;
    setActionError(null);
    setDraftToDelete(hackathon);
  };

  const confirmDeleteDraft = async () => {
    if (!draftToDelete || draftToDelete.status !== "Draft") return;
    setActionError(null);
    try {
      await deleteDraftMutation.mutateAsync(draftToDelete.id);
      setDraftToDelete(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete draft hackathon.",
      );
    }
  };

  const renderRowActions = (item: Hackathon) => {
    const regDeadlineMs = Date.parse(`${item.registrationDeadline}T23:59:59.999Z`);
    const canPublish =
      item.status === "Draft" ||
      ((item.status === "Registration Closed" || item.status === "Archived") &&
        (Number.isNaN(regDeadlineMs) || regDeadlineMs >= Date.now()));

    return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <button
        type="button"
        onClick={() => setViewingHackathon(item)}
        title="View details"
        aria-label={`View ${item.title}`}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-secondary-text hover:text-primary hover:bg-muted transition-colors cursor-pointer"
      >
        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => navigate(`/admin/hackathons/${item.id}/edit`)}
        title="Edit hackathon"
        aria-label={`Edit ${item.title}`}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-secondary-text hover:text-primary hover:bg-muted transition-colors cursor-pointer"
      >
        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {canPublish && (
        <button
          type="button"
          disabled={isMutating}
          onClick={() => handleStatusChange(item.id, "Published")}
          title="Publish"
          aria-label={`Publish ${item.title}`}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-success/30 bg-success/10 px-2 text-[11px] font-medium text-success hover:bg-success/15 transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
        >
          <Send className="w-3 h-3" aria-hidden="true" />
          Publish
        </button>
      )}

      {item.status === "Published" && (
        <>
          <button
            type="button"
            disabled={isMutating}
            onClick={() => handleStatusChange(item.id, "Draft")}
            title="Unpublish to Draft"
            aria-label={`Unpublish ${item.title}`}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-secondary-text hover:text-primary hover:bg-muted transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
          >
            <XCircle className="w-3 h-3" aria-hidden="true" />
            Unpublish
          </button>

          <button
            type="button"
            disabled={isMutating}
            onClick={() => handleStatusChange(item.id, "Registration Closed")}
            title="Close Registration"
            aria-label={`Close registration for ${item.title}`}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-warning/30 bg-warning/10 px-2 text-[11px] font-medium text-warning hover:bg-warning/15 transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
          >
            <Lock className="w-3 h-3" aria-hidden="true" />
            Close Reg
          </button>

          <button
            type="button"
            disabled={isMutating}
            onClick={() => handleStatusChange(item.id, "Completed")}
            title="Mark Completed"
            aria-label={`Mark ${item.title} completed`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-secondary-text hover:text-primary hover:bg-muted transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </>
      )}

      {item.status === "Registration Closed" && (
        <button
          type="button"
          disabled={isMutating}
          onClick={() => handleStatusChange(item.id, "Completed")}
          title="Mark Completed"
          aria-label={`Mark ${item.title} completed`}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-primary hover:bg-muted transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
        >
          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
          Complete
        </button>
      )}

      {item.status !== "Archived" && (
        <button
          type="button"
          disabled={isMutating}
          onClick={() => handleStatusChange(item.id, "Archived")}
          title="Archive"
          aria-label={`Archive ${item.title}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-secondary-text hover:text-primary hover:bg-muted transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
        >
          <Archive className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}

      {item.status === "Draft" && (
        <button
          type="button"
          disabled={isMutating}
          onClick={() => handleDeleteDraft(item)}
          title="Delete draft"
          aria-label={`Delete draft ${item.title}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-danger/30 bg-danger/5 text-danger hover:bg-danger/10 transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
    );
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title="Hackathon Management"
        description={`Create, publish, and manage campus competitions for ${adminDepartment?.name ?? "your department"}.`}
        badge={
          adminDepartment ? (
            <Badge variant="default">{adminDepartment.name}</Badge>
          ) : undefined
        }
        action={
          <Link to="/admin/hackathons/new">
            <Button size="sm">
              <Plus className="w-4 h-4" aria-hidden="true" />
              Create Hackathon
            </Button>
          </Link>
        }
        className="mb-0"
      />

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text"
            aria-hidden="true"
          />
          <input
            id="admin-hackathon-search"
            name="q"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search department hackathons by title, category, or organizer..."
            aria-label="Search department hackathons"
            className="flex h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 py-2 text-base sm:text-sm text-primary placeholder:text-secondary-text/70 transition-colors duration-150 hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:border-accent"
          />
        </div>

        <div className="w-full sm:w-52 shrink-0">
          <Select
            aria-label="Filter by status"
            options={[
              { value: "all", label: "All statuses" },
              ...HACKATHON_STATUSES.map((s) => ({ value: s, label: s })),
            ]}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          />
        </div>
      </div>

      {/* Table / Responsive Mobile Cards / Error / Empty State */}
      {isLoading ? (
        <Card padding="lg" className="text-center text-sm text-secondary-text">
          Loading department hackathons...
        </Card>
      ) : isError ? (
        <Card padding="none" className="border-rose-200 bg-rose-50/50">
          <EmptyState
            className="py-10"
            icon={AlertCircle}
            tone="rose"
            title="Unable to load department hackathons."
            description={
              error instanceof Error
                ? error.message
                : "Please refresh the page or try again shortly."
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
      ) : filteredHackathons.length === 0 ? (
        <Card padding="none">
          <EmptyState
            className="py-10"
            icon={Trophy}
            tone={hackathons.length === 0 ? "indigo" : "amber"}
            title={
              hackathons.length === 0
                ? "No hackathons available."
                : "No hackathons match your filters."
            }
            description={
              hackathons.length === 0
                ? `Create a competition to publish it to eligible ${adminDepartment?.name ?? "department"} students.`
                : "Try adjusting your search query or status filter."
            }
            action={
              hackathons.length === 0 ? (
                <Link to="/admin/hackathons/new">
                  <Button size="sm">
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Create Hackathon
                  </Button>
                </Link>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filteredHackathons.map((item) => (
              <Card key={item.id} padding="sm" className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-primary">{item.title}</p>
                    <p className="text-xs text-secondary-text">
                      {item.organizer} · {item.category} · {item.mode}
                    </p>
                  </div>
                  <Badge variant={STATUS_VARIANTS[item.status]}>{item.status}</Badge>
                </div>

                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-secondary-text">Deadline</dt>
                    <dd className="font-medium text-primary">
                      {formatShortDate(item.registrationDeadline)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-secondary-text">Event</dt>
                    <dd className="font-medium text-primary">
                      {formatShortDate(item.eventStartDate)}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-secondary-text">Eligibility</dt>
                    <dd className="text-primary">{formatEligibilitySummary(item)}</dd>
                  </div>
                </dl>

                <div className="border-t border-border pt-2.5 flex justify-end">
                  {renderRowActions(item)}
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop Data Table */}
          <Card padding="none" className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-background/70 text-secondary-text">
                    <th className="py-3 px-4 font-semibold">Hackathon</th>
                    <th className="py-3 px-3 font-semibold">Category</th>
                    <th className="py-3 px-3 font-semibold">Registration Deadline</th>
                    <th className="py-3 px-3 font-semibold">Event Date</th>
                    <th className="py-3 px-3 font-semibold">Eligibility</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredHackathons.map((item) => (
                    <tr key={item.id} className="hover:bg-background/50 transition-colors">
                      <td className="py-3 px-4 min-w-[200px]">
                        <p className="font-semibold text-primary text-sm">{item.title}</p>
                        <p className="text-[11px] text-secondary-text">
                          {item.organizer} · {item.mode}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-primary">
                        {item.category}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-secondary-text tabular-nums">
                        {formatShortDate(item.registrationDeadline)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-secondary-text tabular-nums">
                        {formatShortDate(item.eventStartDate)} –{" "}
                        {formatShortDate(item.eventEndDate)}
                      </td>
                      <td className="py-3 px-3 max-w-[200px] text-secondary-text">
                        {formatEligibilitySummary(item)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <Badge variant={STATUS_VARIANTS[item.status]}>{item.status}</Badge>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {renderRowActions(item)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <HackathonDetailsDialog
        hackathon={viewingHackathon}
        isAdminPreview
        onClose={() => setViewingHackathon(null)}
      />

      <ModalShell
        open={Boolean(draftToDelete)}
        onClose={() => setDraftToDelete(null)}
        ariaLabel="Confirm Delete Draft"
        maxWidthClassName="max-w-sm"
      >
        {draftToDelete && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="pr-8">
              <h3 className="text-base font-semibold text-primary">
                Delete Draft Hackathon?
              </h3>
              <p className="text-xs text-secondary-text mt-1 leading-relaxed">
                Are you sure you want to permanently delete{" "}
                <span className="font-semibold text-primary">
                  {draftToDelete.title}
                </span>
                ? This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setDraftToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={deleteDraftMutation.isPending}
                onClick={confirmDeleteDraft}
              >
                Delete Draft
              </Button>
            </div>
          </div>
        )}
      </ModalShell>
    </section>
  );
}
