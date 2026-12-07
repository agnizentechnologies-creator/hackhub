import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/shared/toast";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  createDepartmentHackathon,
  createDepartmentProjectGuide,
  deleteDepartmentDraftHackathon,
  deleteDepartmentProjectGuide,
  getDepartmentHackathonByIdForAdmin,
  listDepartmentHackathonsForAdmin,
  listDepartmentProjectGuidesForAdmin,
  listDepartmentRegistrationsForAdmin,
  listDepartmentStudentsForAdmin,
  transitionDepartmentHackathonStatus,
  updateDepartmentHackathon,
  updateDepartmentRegistrationStatus,
  type AdminAccessContext,
} from "./repository";
import type {
  HackathonStatus,
  HackathonWriteInput,
  ProjectGuideWriteInput,
  RegistrationStatus,
} from "./types";

const HACKATHONS_QUERY_KEY = ["hackathons"] as const;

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

export function useAdminDepartmentRegistrations() {
  const actor = useAdminActor();

  return useQuery({
    queryKey: ["registrations", "admin-department", actor?.departmentId ?? null],
    queryFn: () => {
      if (!actor) return Promise.resolve([]);
      return listDepartmentRegistrationsForAdmin(actor);
    },
    enabled: Boolean(actor),
  });
}

export function useAdminDepartmentProjectGuides() {
  const actor = useAdminActor();

  return useQuery({
    queryKey: ["project-guides", "admin-department", actor?.departmentId ?? null],
    queryFn: () => {
      if (!actor) return Promise.resolve([]);
      return listDepartmentProjectGuidesForAdmin(actor);
    },
    enabled: Boolean(actor),
  });
}

export function useAdminProjectGuideMutations() {
  const actor = useAdminActor();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["project-guides", "admin-department"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["registrations", "admin-department"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["student-project-guides"],
      }),
    ]);
  };

  const createGuideMutation = useMutation({
    mutationFn: (input: ProjectGuideWriteInput) => {
      if (!actor) throw new Error("Admin session required.");
      return createDepartmentProjectGuide(actor, input);
    },
    onSuccess: async (created) => {
      await invalidate();
      toast({
        variant: "success",
        title: "Project guide added",
        description: created.fullName,
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Failed to add project guide",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  const deleteGuideMutation = useMutation({
    mutationFn: ({ id }: { id: string; fullName: string }) => {
      if (!actor) throw new Error("Admin session required.");
      return deleteDepartmentProjectGuide(actor, id);
    },
    onSuccess: async (_data, variables) => {
      await invalidate();
      toast({
        variant: "success",
        title: "Project guide removed",
        description: variables.fullName,
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Failed to remove project guide",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
  });

  return {
    createGuideMutation,
    deleteGuideMutation,
  };
}

export function useAdminRegistrationStatusMutation() {
  const actor = useAdminActor();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({
      registrationId,
      status,
    }: {
      registrationId: string;
      status: RegistrationStatus;
    }) => {
      if (!actor) throw new Error("Admin session required.");
      return updateDepartmentRegistrationStatus(actor, registrationId, status);
    },
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({
        queryKey: ["registrations", "admin-department"],
      });
      toast({
        variant: "success",
        title: `Registration marked ${updated.registrationStatus}`,
        description: updated.student?.fullName ?? undefined,
      });
    },
    onError: (err) => {
      toast({
        variant: "danger",
        title: "Failed to update registration",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    },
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
