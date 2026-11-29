import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/shared/toast";
import { useStudentAuth } from "@/features/auth/student-auth-context";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  cancelStudentRegistration,
  createDepartmentHackathon,
  deleteDepartmentDraftHackathon,
  getDepartmentHackathonByIdForAdmin,
  listDepartmentHackathonsForAdmin,
  listDepartmentStudentsForAdmin,
  listEligibleHackathonsForStudent,
  listStudentRegistrations,
  listStudentSavedHackathons,
  registerStudentForHackathon,
  removeStudentSavedHackathon,
  saveStudentHackathon,
  transitionDepartmentHackathonStatus,
  updateDepartmentHackathon,
  type AdminAccessContext,
} from "./repository";
import {
  COMPETITION_CATEGORIES,
  type Hackathon,
  type HackathonFilters,
  type HackathonRegistrationRecord,
  type HackathonStatus,
  type HackathonWriteInput,
  type SavedHackathonRecord,
} from "./types";

export const HACKATHONS_QUERY_KEY = ["hackathons"] as const;
export const SAVED_HACKATHONS_QUERY_KEY = ["saved-hackathons"] as const;
export const STUDENT_REGISTRATIONS_QUERY_KEY = ["student-registrations"] as const;

function useAdminActor(): AdminAccessContext | null {
  const { isAdminAuthenticated, adminProfile } = useAdminAuth();
  if (!isAdminAuthenticated || !adminProfile) {
    return null;
  }
  return {
    userId: adminProfile.id,
    role: "department-admin",
    departmentId: adminProfile.departmentId,
  };
}

/**
 * Student-facing hook returning ONLY Published competitions matching the
 * signed-in student's department, academic year, and current semester.
 */
export function useStudentPublishedHackathons() {
  const { isAuthenticated, isProfileComplete, profile } = useStudentAuth();
  const enabled = isAuthenticated && isProfileComplete && Boolean(profile);

  return useQuery({
    queryKey: [
      ...HACKATHONS_QUERY_KEY,
      "student-eligible",
      profile?.departmentId ?? null,
      profile?.academicYear ?? null,
      profile?.semester ?? null,
    ],
    queryFn: () => listEligibleHackathonsForStudent(profile),
    enabled,
  });
}

export function useStudentSavedHackathons() {
  const { isAuthenticated, isProfileComplete, profile } = useStudentAuth();
  const enabled = isAuthenticated && isProfileComplete && Boolean(profile?.id);

  const query = useQuery({
    queryKey: [...SAVED_HACKATHONS_QUERY_KEY, profile?.id ?? null],
    queryFn: listStudentSavedHackathons,
    enabled,
  });

  const savedIds = React.useMemo(
    () => new Set((query.data ?? []).map((item) => item.hackathonId)),
    [query.data],
  );

  return {
    ...query,
    savedIds,
  };
}

export function useToggleSavedHackathonMutation() {
  const { profile } = useStudentAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pendingIds, setPendingIds] = React.useState<Set<string>>(() => new Set());
  const queryKey = React.useMemo(
    () => [...SAVED_HACKATHONS_QUERY_KEY, profile?.id ?? null] as const,
    [profile?.id],
  );

  const mutation = useMutation({
    mutationFn: async ({
      hackathonId,
      currentlySaved,
    }: {
      hackathonId: string;
      currentlySaved: boolean;
    }) => {
      if (currentlySaved) {
        await removeStudentSavedHackathon(hackathonId);
      } else {
        await saveStudentHackathon(hackathonId);
      }
    },
    onMutate: async ({ hackathonId, currentlySaved }) => {
      setPendingIds((prev) => new Set(prev).add(hackathonId));
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<SavedHackathonRecord[]>(queryKey);

      queryClient.setQueryData<SavedHackathonRecord[]>(queryKey, (old = []) => {
        if (currentlySaved) {
          return old.filter((item) => item.hackathonId !== hackathonId);
        }
        if (old.some((item) => item.hackathonId === hackathonId)) {
          return old;
        }
        return [
          {
            id: `optimistic-${hackathonId}`,
            studentId: profile?.id ?? "",
            hackathonId,
            createdAt: new Date().toISOString(),
          },
          ...old,
        ];
      });

      return { previous };
    },
    onError: (err, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      toast({
        variant: "danger",
        title: "Bookmark update failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
    onSuccess: (_data, variables) => {
      toast({
        variant: "success",
        title: variables.currentlySaved
          ? "Removed from saved hackathons"
          : "Hackathon saved",
      });
    },
    onSettled: async (_data, _err, variables) => {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(variables.hackathonId);
        return next;
      });
      await queryClient.invalidateQueries({ queryKey: SAVED_HACKATHONS_QUERY_KEY });
    },
  });

  const toggleSave = React.useCallback(
    (hackathonId: string, currentlySaved: boolean) => {
      if (pendingIds.has(hackathonId)) return;
      mutation.mutate({ hackathonId, currentlySaved });
    },
    [mutation, pendingIds],
  );

  return {
    toggleSave,
    isPendingFor: (hackathonId: string) => pendingIds.has(hackathonId),
    isPending: mutation.isPending,
  };
}

export function useStudentRegistrations() {
  const { isAuthenticated, isProfileComplete, profile } = useStudentAuth();
  const enabled = isAuthenticated && isProfileComplete && Boolean(profile?.id);

  const query = useQuery({
    queryKey: [...STUDENT_REGISTRATIONS_QUERY_KEY, profile?.id ?? null],
    queryFn: listStudentRegistrations,
    enabled,
  });

  const registrationsByHackathonId = React.useMemo(() => {
    const map = new Map<string, HackathonRegistrationRecord>();
    for (const item of query.data ?? []) {
      map.set(item.hackathonId, item);
    }
    return map;
  }, [query.data]);

  return {
    ...query,
    registrationsByHackathonId,
  };
}

export function useStudentRegistrationMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: STUDENT_REGISTRATIONS_QUERY_KEY });

  const registerMutation = useMutation({
    mutationFn: registerStudentForHackathon,
    onSuccess: async (created) => {
      await invalidate();
      toast({
        variant: "success",
        title: "Registration confirmed",
        description: created.hackathon?.title ?? "You are registered for this hackathon.",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Registration failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: cancelStudentRegistration,
    onSuccess: async (updated) => {
      await invalidate();
      toast({
        variant: "success",
        title: "Registration cancelled",
        description: updated.hackathon?.title ?? "Your registration has been cancelled.",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Cancellation failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  return {
    registerMutation,
    cancelMutation,
  };
}

/**
 * Admin-facing hook returning all hackathons owned by the logged-in admin's department.
 */
export function useAdminDepartmentHackathons() {
  const actor = useAdminActor();

  return useQuery({
    queryKey: [...HACKATHONS_QUERY_KEY, "admin-department", actor?.departmentId ?? null],
    queryFn: () => {
      if (!actor) return Promise.resolve([]);
      return listDepartmentHackathonsForAdmin(actor);
    },
    enabled: Boolean(actor),
  });
}

export function useAdminDepartmentHackathon(hackathonId: string | undefined) {
  const actor = useAdminActor();

  return useQuery({
    queryKey: [
      ...HACKATHONS_QUERY_KEY,
      "admin-detail",
      actor?.departmentId ?? null,
      hackathonId ?? null,
    ],
    queryFn: () => {
      if (!actor || !hackathonId) return Promise.resolve(null);
      return getDepartmentHackathonByIdForAdmin(actor, hackathonId);
    },
    enabled: Boolean(actor && hackathonId),
  });
}

export function useAdminDepartmentStudents() {
  const actor = useAdminActor();

  return useQuery({
    queryKey: ["students", "admin-department", actor?.departmentId ?? null],
    queryFn: () => {
      if (!actor) return Promise.resolve([]);
      return listDepartmentStudentsForAdmin(actor);
    },
    enabled: Boolean(actor),
  });
}

export function useAdminHackathonMutations() {
  const actor = useAdminActor();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: HACKATHONS_QUERY_KEY });

  const createMutation = useMutation({
    mutationFn: (input: HackathonWriteInput) => {
      if (!actor) throw new Error("Admin session required.");
      return createDepartmentHackathon(actor, input);
    },
    onSuccess: async (created) => {
      await invalidate();
      toast({
        variant: "success",
        title: created.status === "Published" ? "Hackathon published" : "Draft saved",
        description: created.title,
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Failed to save hackathon",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: HackathonWriteInput }) => {
      if (!actor) throw new Error("Admin session required.");
      return updateDepartmentHackathon(actor, id, input);
    },
    onSuccess: async (updated) => {
      await invalidate();
      toast({
        variant: "success",
        title: updated.status === "Published" ? "Hackathon published" : "Hackathon updated",
        description: updated.title,
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Failed to update hackathon",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const transitionStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: HackathonStatus }) => {
      if (!actor) throw new Error("Admin session required.");
      return transitionDepartmentHackathonStatus(actor, id, status);
    },
    onSuccess: async (updated) => {
      await invalidate();
      toast({
        variant: "success",
        title: `Status updated to ${updated.status}`,
        description: updated.title,
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Failed to update status",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const deleteDraftMutation = useMutation({
    mutationFn: (id: string) => {
      if (!actor) throw new Error("Admin session required.");
      return deleteDepartmentDraftHackathon(actor, id);
    },
    onSuccess: async () => {
      await invalidate();
      toast({
        variant: "success",
        title: "Draft deleted",
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Failed to delete draft",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  return {
    createMutation,
    updateMutation,
    transitionStatusMutation,
    deleteDraftMutation,
  };
}

/**
 * Derives an extensible category shortcut list combining standard categories
 * with any additional categories present in fetched records.
 */
export function getAvailableCategories(items: Hackathon[]): string[] {
  const seen = new Set<string>(COMPETITION_CATEGORIES);
  for (const item of items) {
    if (item.category && !seen.has(item.category)) {
      seen.add(item.category);
    }
  }
  return Array.from(seen);
}

/**
 * Derives distinct organizer names from fetched competition records.
 */
export function getAvailableOrganizers(items: Hackathon[]): string[] {
  const seen = new Set<string>();
  for (const item of items) {
    if (item.organizer.trim()) {
      seen.add(item.organizer.trim());
    }
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}

/**
 * Applies search, category shortcut, location, type, mode, team size,
 * organizer, status filters, and sort order to competition listings.
 */
export function filterAndSortHackathons(
  items: Hackathon[],
  filters: HackathonFilters,
): Hackathon[] {
  const query = filters.search.trim().toLowerCase();
  const cityQuery = filters.city.trim().toLowerCase();
  const stateQuery = filters.state.trim().toLowerCase();
  const organizerQuery = filters.organizer.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (query) {
      const matchesQuery =
        item.title.toLowerCase().includes(query) ||
        item.organizer.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.competitionType.toLowerCase().includes(query) ||
        item.shortDescription.toLowerCase().includes(query) ||
        (item.city?.toLowerCase().includes(query) ?? false) ||
        (item.state?.toLowerCase().includes(query) ?? false) ||
        (item.description?.toLowerCase().includes(query) ?? false);
      if (!matchesQuery) return false;
    }

    if (filters.category !== "all" && item.category !== filters.category) {
      return false;
    }

    if (cityQuery && !(item.city?.toLowerCase().includes(cityQuery) ?? false)) {
      return false;
    }

    if (stateQuery && !(item.state?.toLowerCase().includes(stateQuery) ?? false)) {
      return false;
    }

    if (filters.remoteOnly && !item.isRemote && item.mode !== "Online") {
      return false;
    }

    if (
      filters.competitionTypes.length > 0 &&
      !filters.competitionTypes.includes(item.competitionType)
    ) {
      return false;
    }

    if (filters.modes.length > 0 && !filters.modes.includes(item.mode)) {
      return false;
    }

    if (
      filters.teamSizes.length > 0 &&
      !filters.teamSizes.includes(item.teamParticipation)
    ) {
      return false;
    }

    if (
      organizerQuery &&
      !item.organizer.toLowerCase().includes(organizerQuery)
    ) {
      return false;
    }

    if (filters.statuses.length > 0 && !filters.statuses.includes(item.status)) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (filters.sortBy === "alphabetical") {
      return a.title.localeCompare(b.title);
    }
    if (filters.sortBy === "deadline") {
      return Date.parse(a.registrationDeadline) - Date.parse(b.registrationDeadline);
    }
    if (filters.sortBy === "eventDate") {
      return Date.parse(a.eventStartDate) - Date.parse(b.eventStartDate);
    }
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });

  return sorted;
}
