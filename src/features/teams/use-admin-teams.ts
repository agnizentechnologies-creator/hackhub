import { useQuery } from "@tanstack/react-query";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import { listDepartmentTeamsForAdmin } from "./repository";

export const ADMIN_TEAMS_QUERY_KEY = ["teams", "admin-department"] as const;

export function useAdminDepartmentTeams(enabled: boolean) {
  const { adminProfile } = useAdminAuth();
  return useQuery({
    queryKey: [...ADMIN_TEAMS_QUERY_KEY, adminProfile?.departmentId ?? null],
    queryFn: listDepartmentTeamsForAdmin,
    enabled: enabled && Boolean(adminProfile?.id),
  });
}
