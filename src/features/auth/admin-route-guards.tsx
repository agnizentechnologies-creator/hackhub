import * as React from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, Loader2, LogOut, RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAdminAuth } from "./admin-auth-context";
import { sanitizeInternalRedirect, type RedirectLocationState } from "./route-guards";

function AdminAuthLoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-background py-12"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-accent" aria-hidden="true" />
        <p className="text-xs font-medium text-secondary-text">
          Verifying administrator session…
        </p>
      </div>
    </div>
  );
}

/**
 * Protects admin-only routes using database-backed `admin_profiles` verification.
 * - Unauthenticated users are redirected to `/admin/login`.
 * - Verification/RLS/schema errors are shown explicitly with retry & sign-out actions.
 * - Authenticated non-admin accounts see an explicit access-denied screen instead of silent failure.
 */
export function RequireAdminAuth({
  children,
}: {
  children?: React.ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    isSessionAuthenticated,
    isAdminLoading,
    isAdminAuthenticated,
    adminError,
    refreshAdminProfile,
    signOutAdmin,
  } = useAdminAuth();

  if (isAdminLoading) {
    return <AdminAuthLoadingScreen />;
  }

  if (!isSessionAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (adminError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-md w-full space-y-4 border-rose-200 bg-rose-50/40">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="text-base font-semibold text-primary">
                Administrator Verification Error
              </h1>
              <p className="text-xs text-secondary-text leading-relaxed">
                {adminError}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void refreshAdminProfile()}
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={async () => {
                await signOutAdmin();
                navigate("/admin/login", { replace: true });
              }}
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-md w-full space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="text-base font-semibold text-primary">
                Administrator Access Denied
              </h1>
              <p className="text-xs text-secondary-text leading-relaxed">
                This account is not authorized for the Admin Control Panel. Sign out to log in with an administrator account, or return to the Student Portal.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
            <a href="/dashboard">
              <Button type="button" variant="secondary" size="sm">
                Student Portal
              </Button>
            </a>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={async () => {
                await signOutAdmin();
                navigate("/admin/login", { replace: true });
              }}
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Switch Account
            </Button>
          </div>
        </Card>
      </div>
    );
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
  const { isAdminLoading, isAdminAuthenticated } = useAdminAuth();

  if (isAdminLoading) {
    return <AdminAuthLoadingScreen />;
  }

  if (isAdminAuthenticated) {
    const state = location.state as RedirectLocationState | null;
    const candidate = sanitizeInternalRedirect(state?.from, "/admin");
    const target = candidate.startsWith("/admin") ? candidate : "/admin";
    return <Navigate to={target} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
