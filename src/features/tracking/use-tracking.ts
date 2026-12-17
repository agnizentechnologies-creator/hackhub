import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/shared/toast";
import { useStudentAuth } from "@/features/auth/student-auth-context";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  deleteDailyCheckin,
  listDepartmentDailyCheckinsForAdmin,
  listMyDailyCheckins,
  upsertDailyCheckin,
} from "./repository";

export const DAILY_CHECKINS_QUERY_KEY = ["daily-checkins"] as const;

export function useMyDailyCheckins(enabled: boolean) {
  const { profile } = useStudentAuth();
  return useQuery({
    queryKey: [...DAILY_CHECKINS_QUERY_KEY, "mine", profile?.id ?? null],
    queryFn: listMyDailyCheckins,
    enabled: enabled && Boolean(profile?.id),
  });
}

export function useUpsertDailyCheckinMutation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: upsertDailyCheckin,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DAILY_CHECKINS_QUERY_KEY });
      toast({
        variant: "success",
        title: "Daily progress saved",
        description: "Your PPT confirmation and project status have been recorded.",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Could not save check-in",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });
}

export function useDeleteDailyCheckinMutation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: deleteDailyCheckin,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DAILY_CHECKINS_QUERY_KEY });
      toast({
        variant: "success",
        title: "Check-in removed",
        description: "You can log a fresh update anytime.",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Could not remove check-in",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });
}

export function useAdminDepartmentDailyCheckins(enabled: boolean) {
  const { isAdminAuthenticated, adminProfile } = useAdminAuth();
  return useQuery({
    queryKey: [
      ...DAILY_CHECKINS_QUERY_KEY,
      "admin-department",
      adminProfile?.departmentId ?? null,
    ],
    queryFn: listDepartmentDailyCheckinsForAdmin,
    enabled: enabled && isAdminAuthenticated && Boolean(adminProfile),
  });
}
