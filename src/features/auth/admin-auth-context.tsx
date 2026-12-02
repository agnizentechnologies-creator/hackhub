import * as React from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { getDepartmentById, type Department } from "@/features/departments";
import {
  fetchAdminProfile,
  signOutAdmin as signOutAdminSession,
  type AdminProfile,
  type AdminRole,
} from "./admin-auth.service";

export interface AdminAuthContextValue {
  user: User | null;
  session: Session | null;
  adminProfile: AdminProfile | null;
  adminDepartment: Department | null;
  adminRole: AdminRole | null;
  isSessionAuthenticated: boolean;
  isAdminLoading: boolean;
  isAdminAuthenticated: boolean;
  adminError: string | null;
  refreshAdminProfile: () => Promise<AdminProfile | null>;
  signOutAdmin: () => Promise<void>;
}

const AdminAuthContext = React.createContext<AdminAuthContextValue | null>(null);

/**
 * Standalone Database-backed Admin Authorization Provider.
 * Used exclusively by the separated Admin Panel entry (`admin.html`).
 */
export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [user, setUser] = React.useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = React.useState(true);
  const [adminProfile, setAdminProfile] = React.useState<AdminProfile | null>(null);
  const [loadedUserId, setLoadedUserId] = React.useState<string | null>(null);
  const [isFetchingAdmin, setIsFetchingAdmin] = React.useState(false);
  const [adminError, setAdminError] = React.useState<string | null>(null);
  const verifiedUserIdRef = React.useRef<string | null>(null);

  const loadAdminForUser = React.useCallback(async (userId: string) => {
    setIsFetchingAdmin(true);
    setAdminError(null);
    try {
      const loaded = await fetchAdminProfile(userId);
      setAdminProfile(loaded);
      setLoadedUserId(userId);
      verifiedUserIdRef.current = loaded ? userId : null;
      return loaded;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to verify administrator authorization.";
      setAdminError(message);
      setAdminProfile(null);
      setLoadedUserId(userId);
      verifiedUserIdRef.current = null;
      return null;
    } finally {
      setIsFetchingAdmin(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const currentSession = data.session ?? null;
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await loadAdminForUser(currentSession.user.id);
        } else {
          setAdminProfile(null);
          setLoadedUserId(null);
          setAdminError(null);
          verifiedUserIdRef.current = null;
        }
      })
      .finally(() => {
        if (active) setIsAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);

      if (event === "SIGNED_OUT" || !nextSession?.user) {
        setAdminProfile(null);
        setLoadedUserId(null);
        setAdminError(null);
        verifiedUserIdRef.current = null;
        setIsFetchingAdmin(false);
        setIsAuthLoading(false);
        return;
      }

      // Avoid unmounting active admin forms during background token refreshes or tab-focus checks
      if (
        (event === "TOKEN_REFRESHED" || event === "SIGNED_IN" || event === "INITIAL_SESSION") &&
        verifiedUserIdRef.current === nextSession.user.id
      ) {
        setIsAuthLoading(false);
        return;
      }

      void loadAdminForUser(nextSession.user.id);
      setIsAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAdminForUser]);

  const refreshAdminProfile = React.useCallback(async () => {
    if (!user) return null;
    return loadAdminForUser(user.id);
  }, [user, loadAdminForUser]);

  const signOutAdmin = React.useCallback(async () => {
    await signOutAdminSession();
    setSession(null);
    setUser(null);
    setAdminProfile(null);
    setLoadedUserId(null);
    setAdminError(null);
    verifiedUserIdRef.current = null;
  }, []);

  const userId = user?.id ?? null;
  const isSessionAuthenticated = Boolean(session && user);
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
      user,
      session,
      adminProfile,
      adminDepartment,
      adminRole,
      isSessionAuthenticated,
      isAdminLoading,
      isAdminAuthenticated,
      adminError,
      refreshAdminProfile,
      signOutAdmin,
    }),
    [
      user,
      session,
      adminProfile,
      adminDepartment,
      adminRole,
      isSessionAuthenticated,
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
