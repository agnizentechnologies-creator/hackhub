import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/shared/toast";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  deleteDepartmentTeamForAdmin,
  listDepartmentTeamsForAdmin,
} from "./repository";

export const ADMIN_TEAMS_QUERY_KEY = ["teams", "admin-department"] as const;

export function useAdminDepartmentTeams(enabled: boolean) {
  const { adminProfile } = useAdminAuth();
  return useQuery({
    queryKey: [...ADMIN_TEAMS_QUERY_KEY, adminProfile?.departmentId ?? null],
    queryFn: listDepartmentTeamsForAdmin,
    enabled: enabled && Boolean(adminProfile?.id),
  });
}

export function useAdminDeleteTeamMutation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ teamId }: { teamId: string; teamName: string }) =>
      deleteDepartmentTeamForAdmin(teamId),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ADMIN_TEAMS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ["teams"] }),
        queryClient.invalidateQueries({
          queryKey: ["registrations", "admin-department"],
        }),
      ]);
      toast({
        variant: "success",
        title: "Team removed",
        description: variables.teamName,
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Failed to remove team",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });
}
