import * as React from "react";
import { getDepartmentById, type Department } from "@/features/departments";
import { useStudentAuth } from "./student-auth-context";
import {
  fetchAdminProfile,
  signOutAdmin as signOutAdminSession,
  type AdminProfile,
  type AdminRole,
} from "./admin-auth.service";

export interface AdminAuthContextValue {
  adminProfile: AdminProfile | null;
  adminDepartment: Department | null;
  adminRole: AdminRole | null;
  isAdminLoading: boolean;
  isAdminAuthenticated: boolean;
  adminError: string | null;
  refreshAdminProfile: () => Promise<AdminProfile | null>;
  signOutAdmin: () => Promise<void>;
}

const AdminAuthContext = React.createContext<AdminAuthContextValue | null>(null);

/**
 * Database-backed Admin Authorization Provider.
 * Reuses the single Supabase Auth session from `StudentAuthProvider` (no duplicate
 * `onAuthStateChange` listeners) and verifies admin privileges from `public.admin_profiles`.
 */
export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const { user, session, isLoading: isAuthLoading } = useStudentAuth();
  const [adminProfile, setAdminProfile] = React.useState<AdminProfile | null>(null);
  const [loadedUserId, setLoadedUserId] = React.useState<string | null>(null);
  const [isFetchingAdmin, setIsFetchingAdmin] = React.useState(false);
  const [adminError, setAdminError] = React.useState<string | null>(null);

  const loadAdminForUser = React.useCallback(async (userId: string) => {
    setIsFetchingAdmin(true);
    setAdminError(null);
    try {
      const loaded = await fetchAdminProfile(userId);
      setAdminProfile(loaded);
      setLoadedUserId(userId);
      return loaded;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to verify administrator authorization.";
      setAdminError(message);
      setAdminProfile(null);
      setLoadedUserId(userId);
      return null;
    } finally {
      setIsFetchingAdmin(false);
    }
  }, []);

  React.useEffect(() => {
    if (isAuthLoading) return;

    if (!session || !user) {
      setAdminProfile(null);
      setLoadedUserId(null);
      setAdminError(null);
      setIsFetchingAdmin(false);
      return;
    }

    let cancelled = false;
    setIsFetchingAdmin(true);
    setAdminError(null);

    fetchAdminProfile(user.id)
      .then((loaded) => {
        if (cancelled) return;
        setAdminProfile(loaded);
        setLoadedUserId(user.id);
      })
      .catch((err) => {
        if (cancelled) return;
        setAdminError(
          err instanceof Error
            ? err.message
            : "Unable to verify administrator authorization.",
        );
        setAdminProfile(null);
        setLoadedUserId(user.id);
      })
      .finally(() => {
        if (!cancelled) setIsFetchingAdmin(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthLoading, session, user]);

  const refreshAdminProfile = React.useCallback(async () => {
    if (!user) return null;
    return loadAdminForUser(user.id);
  }, [user, loadAdminForUser]);

  const signOutAdmin = React.useCallback(async () => {
    await signOutAdminSession();
    setAdminProfile(null);
    setLoadedUserId(null);
    setAdminError(null);
  }, []);

  const userId = user?.id ?? null;
  const pendingVerification =
    Boolean(session && userId) && (isFetchingAdmin || loadedUserId !== userId);
  const isAdminLoading = isAuthLoading || pendingVerification;
  const isAdminAuthenticated = Boolean(
    session && user && adminProfile && adminProfile.isActive,
  );
  const adminDepartment = adminProfile
    ? getDepartmentById(adminProfile.departmentId)
    : null;
  const adminRole = adminProfile?.role ?? null;

  const value: AdminAuthContextValue = React.useMemo(
    () => ({
      adminProfile,
      adminDepartment,
      adminRole,
      isAdminLoading,
      isAdminAuthenticated,
      adminError,
      refreshAdminProfile,
      signOutAdmin,
    }),
    [
      adminProfile,
      adminDepartment,
      adminRole,
      isAdminLoading,
      isAdminAuthenticated,
      adminError,
      refreshAdminProfile,
      signOutAdmin,
    ],
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = React.useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used inside AdminAuthProvider.");
  }
  return ctx;
}
