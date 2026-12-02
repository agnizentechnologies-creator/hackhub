import * as React from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { StudentProfile } from "@/types/academic";
import {
  fetchStudentProfile,
  isCompleteStudentProfile,
  saveStudentProfileRecord,
  signOutStudent,
  type StudentProfileWriteInput,
} from "./student-auth.service";

export interface StudentAuthContextValue {
  user: User | null;
  session: Session | null;
  profile: StudentProfile | null;
  isLoading: boolean;
  isProfileLoading: boolean;
  profileError: string | null;
  isAuthenticated: boolean;
  isProfileComplete: boolean;
  isRecoverySession: boolean;
  refreshProfile: () => Promise<StudentProfile | null>;
  saveProfile: (input: StudentProfileWriteInput) => Promise<StudentProfile>;
  signOut: () => Promise<void>;
}

const StudentAuthContext = React.createContext<StudentAuthContextValue | null>(
  null,
);

/**
 * Centralized Student Authentication Provider backed by Supabase Auth + `public.profiles`.
 * Registers a single `onAuthStateChange` listener for the entire application.
 */
export function StudentAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<StudentProfile | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isProfileLoading, setIsProfileLoading] = React.useState(false);
  const [profileError, setProfileError] = React.useState<string | null>(null);
  const [isRecoverySession, setIsRecoverySession] = React.useState(false);
  const loadedStudentIdRef = React.useRef<string | null>(null);

  const loadProfileForUser = React.useCallback(async (userId: string) => {
    setIsProfileLoading(true);
    setProfileError(null);
    try {
      const loaded = await fetchStudentProfile(userId);
      setProfile(loaded);
      loadedStudentIdRef.current = loaded ? userId : null;
      return loaded;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load student profile.";
      setProfileError(message);
      setProfile(null);
      loadedStudentIdRef.current = null;
      return null;
    } finally {
      setIsProfileLoading(false);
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
          await loadProfileForUser(currentSession.user.id);
        } else {
          setProfile(null);
          loadedStudentIdRef.current = null;
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);

      if (event === "PASSWORD_RECOVERY") {
        setIsRecoverySession(true);
      } else if (event === "SIGNED_OUT") {
        setIsRecoverySession(false);
        setProfile(null);
        setProfileError(null);
        loadedStudentIdRef.current = null;
        setIsLoading(false);
        return;
      }

      if (nextSession?.user) {
        if (
          (event === "TOKEN_REFRESHED" || event === "SIGNED_IN" || event === "INITIAL_SESSION") &&
          loadedStudentIdRef.current === nextSession.user.id
        ) {
          setIsLoading(false);
          return;
        }
        void loadProfileForUser(nextSession.user.id);
      } else {
        setProfile(null);
        setProfileError(null);
        loadedStudentIdRef.current = null;
      }
      setIsLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  const refreshProfile = React.useCallback(async () => {
    if (!user) return null;
    return loadProfileForUser(user.id);
  }, [user, loadProfileForUser]);

  const saveProfile = React.useCallback(
    async (input: StudentProfileWriteInput): Promise<StudentProfile> => {
      if (!user) {
        throw new Error("You must be signed in to update your profile.");
      }
      const mode = profile ? "edit" : "create";
      const saved = await saveStudentProfileRecord(user.id, input, mode);
      setProfile(saved);
      setProfileError(null);
      loadedStudentIdRef.current = user.id;
      return saved;
    },
    [user, profile],
  );

  const signOut = React.useCallback(async () => {
    await signOutStudent();
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileError(null);
    setIsRecoverySession(false);
    loadedStudentIdRef.current = null;
  }, []);

  const isAuthenticated = Boolean(session && user);
  const isProfileComplete = isAuthenticated && isCompleteStudentProfile(profile);

  const value: StudentAuthContextValue = React.useMemo(
    () => ({
      user,
      session,
      profile,
      isLoading,
      isProfileLoading,
      profileError,
      isAuthenticated,
      isProfileComplete,
      isRecoverySession,
      refreshProfile,
      saveProfile,
      signOut,
    }),
    [
      user,
      session,
      profile,
      isLoading,
      isProfileLoading,
      profileError,
      isAuthenticated,
      isProfileComplete,
      isRecoverySession,
      refreshProfile,
      saveProfile,
      signOut,
    ],
  );

  return (
    <StudentAuthContext.Provider value={value}>
      {children}
    </StudentAuthContext.Provider>
  );
}

export function useStudentAuth(): StudentAuthContextValue {
  const ctx = React.useContext(StudentAuthContext);
  if (!ctx) {
    throw new Error("useStudentAuth must be used inside StudentAuthProvider.");
  }
  return ctx;
}
