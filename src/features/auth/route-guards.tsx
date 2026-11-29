import * as React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useStudentAuth } from "./student-auth-context";
import { useAdminAuth } from "./admin-auth-context";

function AuthLoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[calc(100svh-8rem)] items-center justify-center py-12"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-accent" aria-hidden="true" />
        <p className="text-xs font-medium text-secondary-text">
          Checking session…
        </p>
      </div>
    </div>
  );
}

/**
 * Protects student-only routes.
 * Redirects unauthenticated visitors to `/login` while preserving their intended destination.
 */
export function RequireStudentAuth({
  children,
}: {
  children?: React.ReactNode;
}) {
  const location = useLocation();
  const { isLoading, isAuthenticated } = useStudentAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

export interface RedirectLocationState {
  from?: {
    pathname?: string;
    search?: string;
    hash?: string;
  };
}

/**
 * Prevents open-redirect / protocol-relative URL abuse on post-login redirects.
 * Only allows internal paths starting with a single `/`.
 */
export function sanitizeInternalRedirect(
  from: RedirectLocationState["from"] | undefined,
  fallback = "/dashboard",
): string {
  const pathname = from?.pathname;
  if (
    typeof pathname !== "string" ||
    !pathname.startsWith("/") ||
    pathname.startsWith("//") ||
    pathname.includes("\\")
  ) {
    return fallback;
  }
  const search = typeof from?.search === "string" && from.search.startsWith("?") ? from.search : "";
  const hash = typeof from?.hash === "string" && from.hash.startsWith("#") ? from.hash : "";
  return `${pathname}${search}${hash}`;
}

/**
 * Prevents authenticated students from returning to login/signup/forgot-password pages.
 */
export function RedirectIfStudentAuthenticated({
  children,
}: {
  children?: React.ReactNode;
}) {
  const location = useLocation();
  const { isLoading, isAuthenticated } = useStudentAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (isAuthenticated) {
    const state = location.state as RedirectLocationState | null;
    return <Navigate to={sanitizeInternalRedirect(state?.from)} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

/**
 * Protects admin-only routes using database-backed `admin_profiles` verification.
 * - Unauthenticated users are redirected to `/admin/login`.
 * - Authenticated non-admin users (students) are denied access and redirected to `/dashboard`.
 */
export function RequireAdminAuth({
  children,
}: {
  children?: React.ReactNode;
}) {
  const location = useLocation();
  const { isLoading, isAuthenticated } = useStudentAuth();
  const { isAdminLoading, isAdminAuthenticated } = useAdminAuth();

  if (isLoading || isAdminLoading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (!isAdminAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

/**
 * Prevents already-authenticated administrators from returning to `/admin/login`.
 */
export function RedirectIfAdminAuthenticated({
  children,
}: {
  children?: React.ReactNode;
}) {
  const location = useLocation();
  const { isLoading } = useStudentAuth();
  const { isAdminLoading, isAdminAuthenticated } = useAdminAuth();

  if (isLoading || isAdminLoading) {
    return <AuthLoadingScreen />;
  }

  if (isAdminAuthenticated) {
    const state = location.state as RedirectLocationState | null;
    const candidate = sanitizeInternalRedirect(state?.from, "/admin");
    const target = candidate.startsWith("/admin") ? candidate : "/admin";
    return <Navigate to={target} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
