import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/shared/toast";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import { useStudentAuth } from "@/features/auth/student-auth-context";
import {
  createHackathonTeam,
  disbandTeam,
  inviteTeamMemberByRegister,
  listDepartmentTeamsForAdmin,
  listMyTeams,
  removeTeamMember,
  renameTeam,
  respondToTeamInvitation,
  updateTeamStatus,
} from "./repository";
import type { TeamStatus } from "./types";

export const MY_TEAMS_QUERY_KEY = ["teams", "mine"] as const;
export const ADMIN_TEAMS_QUERY_KEY = ["teams", "admin-department"] as const;

export function useMyTeams(enabled: boolean) {
  const { profile } = useStudentAuth();
  return useQuery({
    queryKey: [...MY_TEAMS_QUERY_KEY, profile?.id ?? null],
    queryFn: listMyTeams,
    enabled: enabled && Boolean(profile?.id),
  });
}

export function useAdminDepartmentTeams(enabled: boolean) {
  const { adminProfile } = useAdminAuth();
  return useQuery({
    queryKey: [...ADMIN_TEAMS_QUERY_KEY, adminProfile?.departmentId ?? null],
    queryFn: listDepartmentTeamsForAdmin,
    enabled: enabled && Boolean(adminProfile?.id),
  });
}

export function useTeamMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["teams"] });

  const createTeamMutation = useMutation({
    mutationFn: createHackathonTeam,
    onSuccess: async () => {
      await invalidate();
      toast({
        variant: "success",
        title: "Team created",
        description: "You can now invite teammates by their register number.",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Could not create team",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const inviteMemberMutation = useMutation({
    mutationFn: inviteTeamMemberByRegister,
    onSuccess: async () => {
      await invalidate();
      toast({
        variant: "success",
        title: "Invitation sent",
        description: "Your teammate can accept the invite from their dashboard.",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Invitation failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const respondInvitationMutation = useMutation({
    mutationFn: respondToTeamInvitation,
    onSuccess: async (_, variables) => {
      await invalidate();
      toast({
        variant: "success",
        title: variables.accept ? "Joined team" : "Invitation declined",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Could not update invitation",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: (input: { teamId: string; status: TeamStatus }) =>
      updateTeamStatus(input),
    onSuccess: async (_, variables) => {
      await invalidate();
      toast({
        variant: "success",
        title: variables.status === "locked" ? "Team locked" : "Team reopened",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Could not update team status",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const renameTeamMutation = useMutation({
    mutationFn: renameTeam,
    onSuccess: async () => {
      await invalidate();
      toast({
        variant: "success",
        title: "Team renamed",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Could not rename team",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: removeTeamMember,
    onSuccess: async () => {
      await invalidate();
      toast({
        variant: "success",
        title: "Team membership updated",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Could not remove member",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const disbandTeamMutation = useMutation({
    mutationFn: disbandTeam,
    onSuccess: async () => {
      await invalidate();
      toast({
        variant: "success",
        title: "Team disbanded",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Could not disband team",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  return {
    createTeamMutation,
    inviteMemberMutation,
    respondInvitationMutation,
    updateStatusMutation,
    renameTeamMutation,
    removeMemberMutation,
    disbandTeamMutation,
  };
}
