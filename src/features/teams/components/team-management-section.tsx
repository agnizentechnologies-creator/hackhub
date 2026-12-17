import * as React from "react";
import {
  AlertCircle,
  Check,
  Crown,
  Eye,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { ModalShell } from "@/components/ui/modal-shell";
import { Select } from "@/components/ui/select";
import { formatShortDate } from "@/lib/utils";
import type { Hackathon } from "@/features/hackathons/types";
import type { HackathonTeam, TeamMember } from "../types";
import { useMyTeams, useTeamMutations } from "../use-teams";

export interface TeamManagementSectionProps {
  studentId: string;
  eligibleHackathons: Hackathon[];
  autoOpenCreate?: boolean;
  defaultHackathonId?: string;
  onConsumeAutoOpenCreate?: () => void;
}

/**
 * Student Dashboard Team Management section backed by Supabase RPCs and RLS.
 */
export function TeamManagementSection({
  studentId,
  eligibleHackathons,
  autoOpenCreate = false,
  defaultHackathonId,
  onConsumeAutoOpenCreate,
}: TeamManagementSectionProps) {
  const {
    data: teams = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useMyTeams(Boolean(studentId));

  const {
    createTeamMutation,
    inviteMemberMutation,
    respondInvitationMutation,
    updateStatusMutation,
    renameTeamMutation,
    removeMemberMutation,
    disbandTeamMutation,
  } = useTeamMutations();

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [selectedHackathonId, setSelectedHackathonId] = React.useState("");
  const [teamName, setTeamName] = React.useState("");
  const [createError, setCreateError] = React.useState<string | null>(null);

  const [inviteInputs, setInviteInputs] = React.useState<Record<string, string>>({});
  const [viewingTeamId, setViewingTeamId] = React.useState<string | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [memberToRemove, setMemberToRemove] = React.useState<{
    teamName: string;
    member: TeamMember;
  } | null>(null);
  const [teamToLeave, setTeamToLeave] = React.useState<{
    team: HackathonTeam;
    membershipId: string;
  } | null>(null);
  const [teamToDisband, setTeamToDisband] = React.useState<HackathonTeam | null>(null);

  const viewingTeam = React.useMemo(
    () => teams.find((t) => t.id === viewingTeamId) ?? null,
    [teams, viewingTeamId],
  );

  const pendingInvitations = React.useMemo(
    () => teams.filter((team) => team.myStatus === "pending"),
    [teams],
  );

  const activeTeams = React.useMemo(
    () => teams.filter((team) => team.myStatus === "accepted"),
    [teams],
  );

  const acceptedHackathonIds = React.useMemo(
    () => new Set(activeTeams.map((team) => team.hackathonId)),
    [activeTeams],
  );

  const teamHackathons = React.useMemo(
    () =>
      eligibleHackathons.filter(
        (h) =>
          (h.status === "Published" || h.status === "Registration Closed") &&
          h.maxTeamSize >= 2 &&
          !acceptedHackathonIds.has(h.id),
      ),
    [eligibleHackathons, acceptedHackathonIds],
  );

  const openCreateModal = React.useCallback(() => {
    setCreateError(null);
    setTeamName("");
    const preferred =
      defaultHackathonId &&
      teamHackathons.some((h) => h.id === defaultHackathonId)
        ? defaultHackathonId
        : teamHackathons[0]?.id ?? "";
    setSelectedHackathonId(preferred);
    setIsCreateOpen(true);
  }, [defaultHackathonId, teamHackathons]);

  React.useEffect(() => {
    if (!autoOpenCreate || isLoading) return;
    if (teamHackathons.length > 0) {
      openCreateModal();
    }
    onConsumeAutoOpenCreate?.();
  }, [
    autoOpenCreate,
    isLoading,
    teamHackathons.length,
    openCreateModal,
    onConsumeAutoOpenCreate,
  ]);

  const handleCreateTeam = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreateError(null);

    if (!selectedHackathonId) {
      setCreateError("Select an eligible team hackathon.");
      return;
    }
    if (teamName.trim().length < 2) {
      setCreateError("Team name must be at least 2 characters.");
      return;
    }

    try {
      await createTeamMutation.mutateAsync({
        hackathonId: selectedHackathonId,
        teamName: teamName.trim(),
      });
      setIsCreateOpen(false);
      setTeamName("");
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Unable to create team.",
      );
    }
  };

  const handleInviteMember = async (
    event: React.FormEvent,
    teamId: string,
  ) => {
    event.preventDefault();
    const reg = (inviteInputs[teamId] ?? "").trim();
    if (!reg) return;

    try {
      await inviteMemberMutation.mutateAsync({
        teamId,
        registerNumber: reg,
      });
      setInviteInputs((prev) => ({ ...prev, [teamId]: "" }));
    } catch {
      // Error toast is handled by useTeamMutations.
    }
  };

  const handleConfirmDisband = async () => {
    if (!teamToDisband) return;
    try {
      await disbandTeamMutation.mutateAsync(teamToDisband.id);
      setTeamToDisband(null);
    } catch {
      // Error toast is handled by useTeamMutations.
    }
  };

  return (
    <Card id="teams" padding="none" className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-primary">
              Team Management
            </h2>
          </div>
          {activeTeams.length > 0 && (
            <Badge variant="primary">{activeTeams.length}</Badge>
          )}
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={openCreateModal}
          disabled={teamHackathons.length === 0}
          title={
            teamHackathons.length === 0
              ? "No available published team hackathons to create a new team"
              : "Create a new hackathon team"
          }
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Create Team
        </Button>
      </div>

      <div className="p-5 space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-28 rounded-lg border border-border bg-background/60 animate-pulse"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {error instanceof Error
                  ? error.message
                  : "Unable to load your hackathon teams."}
              </span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => refetch()}
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : (
          <>
            {/* Pending Invitations */}
            {pendingInvitations.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-secondary-text">
                  Pending Team Invitations ({pendingInvitations.length})
                </p>
                <div className="space-y-2">
                  {pendingInvitations.map((invite) => {
                    const acceptedCount = invite.members.filter(
                      (m) => m.status === "accepted",
                    ).length;
                    return (
                      <div
                        key={invite.id}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-accent/25 bg-accent/[0.04] p-3.5"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-primary break-words">
                              {invite.name}
                            </span>
                            <Badge variant="violet">
                              {acceptedCount}/{invite.maxTeamSize} members
                            </Badge>
                          </div>
                          <p className="text-xs text-secondary-text break-words">
                            {invite.hackathonTitle}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={respondInvitationMutation.isPending}
                            onClick={() =>
                              respondInvitationMutation.mutate({
                                teamId: invite.id,
                                accept: false,
                              })
                            }
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            Decline
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={
                              respondInvitationMutation.isPending ||
                              invite.status === "locked" ||
                              acceptedCount >= invite.maxTeamSize
                            }
                            onClick={() =>
                              respondInvitationMutation.mutate({
                                teamId: invite.id,
                                accept: true,
                              })
                            }
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Accept
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Teams */}
            {activeTeams.length === 0 ? (
              <EmptyState
                className="py-8"
                icon={Users}
                tone="indigo"
                title="No teams yet"
                description={
                  teamHackathons.length > 0
                    ? "Create a team for an eligible competition and invite teammates using their register number."
                    : "Published team competitions in your department will appear here when open for team formation."
                }
                action={
                  teamHackathons.length > 0 ? (
                    <Button type="button" size="sm" onClick={openCreateModal}>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Create Team
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="space-y-4">
                {activeTeams.map((team) => {
                  const isLeader = team.leaderId === studentId;
                  const acceptedMembers = team.members.filter(
                    (m) => m.status === "accepted",
                  );
                  const isFull = acceptedMembers.length >= team.maxTeamSize;
                  const myMembership = team.members.find(
                    (m) => m.studentId === studentId,
                  );

                  return (
                    <div
                      key={team.id}
                      className="rounded-xl border border-border bg-background/50 p-4 space-y-3.5"
                    >
                      {/* Team Header */}
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-primary break-words">
                              {team.name}
                            </h3>
                            <Badge
                              variant={team.status === "locked" ? "warning" : "success"}
                            >
                              {team.status === "locked" ? "Locked" : "Forming"}
                            </Badge>
                            <Badge variant="default">
                              {acceptedMembers.length} / {team.maxTeamSize} members
                            </Badge>
                          </div>
                          <p className="text-xs text-secondary-text break-words">
                            {team.hackathonTitle}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setViewingTeamId(team.id);
                              setRenameValue(team.name);
                            }}
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            Details
                          </Button>
                          {isLeader ? (
                            <>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={updateStatusMutation.isPending}
                                onClick={() =>
                                  updateStatusMutation.mutate({
                                    teamId: team.id,
                                    status:
                                      team.status === "locked" ? "forming" : "locked",
                                  })
                                }
                              >
                                {team.status === "locked" ? (
                                  <>
                                    <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                                    Unlock
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                    Lock
                                  </>
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-danger hover:text-danger hover:bg-danger/10"
                                onClick={() => setTeamToDisband(team)}
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Disband
                              </Button>
                            </>
                          ) : (
                            myMembership && (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={removeMemberMutation.isPending}
                                onClick={() =>
                                  setTeamToLeave({
                                    team,
                                    membershipId: myMembership.id,
                                  })
                                }
                              >
                                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                                Leave Team
                              </Button>
                            )
                          )}
                        </div>
                      </div>

                      {/* Member List */}
                      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
                        {team.members.map((member) => (
                          <li
                            key={member.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-medium text-primary truncate">
                                {member.fullName}
                              </span>
                              <span className="text-secondary-text tabular-nums">
                                ({member.registerNumber})
                              </span>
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

                            {isLeader && member.role !== "leader" && (
                              <button
                                type="button"
                                onClick={() =>
                                  setMemberToRemove({
                                    teamName: team.name,
                                    member,
                                  })
                                }
                                disabled={removeMemberMutation.isPending}
                                className="text-xs font-medium text-danger hover:underline cursor-pointer disabled:opacity-50"
                              >
                                {member.status === "pending" ? "Cancel invite" : "Remove"}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>

                      {/* Invite Member Form (Leader only, when forming & not full) */}
                      {isLeader && team.status === "forming" && !isFull && (
                        <form
                          onSubmit={(e) => handleInviteMember(e, team.id)}
                          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
                        >
                          <div className="flex-1">
                            <Input
                              type="text"
                              value={inviteInputs[team.id] ?? ""}
                              onChange={(e) =>
                                setInviteInputs((prev) => ({
                                  ...prev,
                                  [team.id]: e.target.value,
                                }))
                              }
                              placeholder="Invite teammate by register number (e.g. 22BME1042)"
                              aria-label={`Invite teammate to ${team.name}`}
                            />
                          </div>
                          <Button
                            type="submit"
                            variant="secondary"
                            size="md"
                            isLoading={inviteMemberMutation.isPending}
                            disabled={!(inviteInputs[team.id] ?? "").trim()}
                          >
                            <UserPlus className="w-4 h-4" aria-hidden="true" />
                            Invite
                          </Button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Create Team Modal */}
      <ModalShell
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        ariaLabel="Create Hackathon Team"
        maxWidthClassName="max-w-md"
      >
        <form onSubmit={handleCreateTeam} className="p-5 sm:p-6 space-y-4">
          <div className="pr-8 border-b border-border pb-3">
            <h3 className="text-base font-semibold text-primary">
              Create a Hackathon Team
            </h3>
            <p className="text-xs text-secondary-text mt-0.5">
              Choose an eligible team competition and name your squad.
            </p>
          </div>

          {createError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{createError}</span>
            </div>
          )}

          <Select
            label="Hackathon"
            required
            placeholder="Select a competition"
            value={selectedHackathonId}
            onChange={(e) => setSelectedHackathonId(e.target.value)}
            options={teamHackathons.map((h) => ({
              value: h.id,
              label: `${h.title} (${h.teamSizeLabel})`,
            }))}
          />

          <Input
            label="Team Name"
            required
            placeholder="e.g. BioPulse Innovators"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
          />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={createTeamMutation.isPending}
            >
              Create Team
            </Button>
          </div>
        </form>
      </ModalShell>

      {/* Disband Team Confirmation Modal */}
      <ModalShell
        open={Boolean(teamToDisband)}
        onClose={() => setTeamToDisband(null)}
        ariaLabel="Confirm Disband Team"
        maxWidthClassName="max-w-sm"
      >
        {teamToDisband && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="pr-8">
              <h3 className="text-base font-semibold text-primary">
                Disband Team?
              </h3>
              <p className="text-xs text-secondary-text mt-1 leading-relaxed">
                Are you sure you want to disband{" "}
                <span className="font-semibold text-primary">
                  {teamToDisband.name}
                </span>
                ? All pending invites and memberships for this team will be removed.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setTeamToDisband(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={disbandTeamMutation.isPending}
                onClick={handleConfirmDisband}
              >
                Disband Team
              </Button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Team Details Modal */}
      <ModalShell
        open={Boolean(viewingTeam)}
        onClose={() => setViewingTeamId(null)}
        ariaLabel="Team Details"
        maxWidthClassName="max-w-lg"
      >
        {viewingTeam && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="pr-8 border-b border-border pb-3 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-primary break-words">
                  {viewingTeam.name}
                </h3>
                <Badge
                  variant={viewingTeam.status === "locked" ? "warning" : "success"}
                >
                  {viewingTeam.status === "locked" ? "Locked" : "Forming"}
                </Badge>
              </div>
              <p className="text-xs text-secondary-text break-words">
                {viewingTeam.hackathonTitle} · {viewingTeam.department}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs rounded-lg border border-border bg-background/60 p-3.5">
              <div>
                <dt className="text-secondary-text">Team Size</dt>
                <dd className="font-medium text-primary mt-0.5">
                  {viewingTeam.members.filter((m) => m.status === "accepted").length} /{" "}
                  {viewingTeam.minTeamSize}–{viewingTeam.maxTeamSize} members
                </dd>
              </div>
              <div>
                <dt className="text-secondary-text">Created</dt>
                <dd className="font-medium text-primary mt-0.5">
                  {formatShortDate(viewingTeam.createdAt)}
                </dd>
              </div>
            </dl>

            {viewingTeam.leaderId === studentId && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (renameValue.trim().length < 2) return;
                  try {
                    await renameTeamMutation.mutateAsync({
                      teamId: viewingTeam.id,
                      name: renameValue.trim(),
                    });
                  } catch {
                    // Error toast is handled by useTeamMutations.
                  }
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2"
              >
                <div className="flex-1">
                  <Input
                    label="Rename Team"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  isLoading={renameTeamMutation.isPending}
                  disabled={
                    renameValue.trim().length < 2 ||
                    renameValue.trim() === viewingTeam.name
                  }
                >
                  Save Name
                </Button>
              </form>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-secondary-text">
                Members ({viewingTeam.members.length})
              </p>
              <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
                {viewingTeam.members.map((member) => (
                  <li
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium text-primary truncate">
                        {member.fullName}{" "}
                        <span className="text-secondary-text font-normal tabular-nums">
                          ({member.registerNumber})
                        </span>
                      </p>
                      <p className="text-[11px] text-secondary-text">
                        Year {member.academicYear} · Semester {member.semester}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={member.role === "leader" ? "primary" : "default"}>
                        {member.role === "leader" ? "Leader" : "Member"}
                      </Badge>
                      <Badge variant={member.status === "accepted" ? "success" : "warning"}>
                        {member.status === "accepted" ? "Accepted" : "Pending"}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end pt-2 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setViewingTeamId(null)}
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Remove Member / Cancel Invite Confirmation Modal */}
      <ModalShell
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        ariaLabel="Confirm Remove Member"
        maxWidthClassName="max-w-sm"
      >
        {memberToRemove && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="pr-8">
              <h3 className="text-base font-semibold text-primary">
                {memberToRemove.member.status === "pending"
                  ? "Cancel Team Invitation?"
                  : "Remove Team Member?"}
              </h3>
              <p className="text-xs text-secondary-text mt-1 leading-relaxed">
                {memberToRemove.member.status === "pending"
                  ? `Cancel the pending invitation for ${memberToRemove.member.fullName} (${memberToRemove.member.registerNumber})?`
                  : `Remove ${memberToRemove.member.fullName} (${memberToRemove.member.registerNumber}) from ${memberToRemove.teamName}?`}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setMemberToRemove(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={removeMemberMutation.isPending}
                onClick={async () => {
                  try {
                    await removeMemberMutation.mutateAsync(memberToRemove.member.id);
                    setMemberToRemove(null);
                  } catch {
                    // Error toast is handled by useTeamMutations.
                  }
                }}
              >
                {memberToRemove.member.status === "pending" ? "Cancel Invite" : "Remove"}
              </Button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Leave Team Confirmation Modal */}
      <ModalShell
        open={Boolean(teamToLeave)}
        onClose={() => setTeamToLeave(null)}
        ariaLabel="Confirm Leave Team"
        maxWidthClassName="max-w-sm"
      >
        {teamToLeave && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="pr-8">
              <h3 className="text-base font-semibold text-primary">
                Leave Team?
              </h3>
              <p className="text-xs text-secondary-text mt-1 leading-relaxed">
                Are you sure you want to leave{" "}
                <span className="font-semibold text-primary">
                  {teamToLeave.team.name}
                </span>
                ? You will need a new invitation from the team leader to rejoin.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setTeamToLeave(null)}
              >
                Stay
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={removeMemberMutation.isPending}
                onClick={async () => {
                  try {
                    await removeMemberMutation.mutateAsync(teamToLeave.membershipId);
                    setTeamToLeave(null);
                  } catch {
                    // Error toast is handled by useTeamMutations.
                  }
                }}
              >
                Leave Team
              </Button>
            </div>
          </div>
        )}
      </ModalShell>
    </Card>
  );
}
