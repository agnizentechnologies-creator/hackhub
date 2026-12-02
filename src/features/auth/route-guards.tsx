import * as React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useStudentAuth } from "./student-auth-context";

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
function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function sanitizeInternalRedirect(
  from: RedirectLocationState["from"] | undefined,
  fallback = "/dashboard",
): string {
  const pathname = from?.pathname;
  if (
    typeof pathname !== "string" ||
    !pathname.startsWith("/") ||
    pathname.startsWith("//") ||
    pathname.includes("\\") ||
    hasControlCharacter(pathname)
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
