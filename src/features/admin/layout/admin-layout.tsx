import * as React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import { useAdminDepartmentHackathons } from "@/features/hackathons/use-admin-hackathons";
import { useAdminDepartmentTeams } from "@/features/teams/use-admin-teams";
import { AdminHeader } from "./admin-header";
import {
  getHackathonsClosingSoon,
  getTeamsWithPendingInvites,
} from "./admin-nav";
import { AdminSidebar } from "./admin-sidebar";

/**
 * Dedicated Department Admin Control Panel Layout.
 * Protected by `<RequireAdminAuth />` and backed by `public.admin_profiles`.
 */
export function AdminLayout() {
  const { isAdminAuthenticated, adminProfile, adminDepartment } = useAdminAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = React.useState(false);
  const [snapshotNow] = React.useState(() => Date.now());
  const { data: hackathons = [] } = useAdminDepartmentHackathons();
  const { data: teams = [] } = useAdminDepartmentTeams(isAdminAuthenticated);

  if (!isAdminAuthenticated || !adminProfile || !adminDepartment) {
    return <Navigate to="/admin/login" replace />;
  }

  const alertCount =
    getHackathonsClosingSoon(hackathons, snapshotNow).length +
    getTeamsWithPendingInvites(teams).length;

  const adminName = adminProfile.fullName || "Department Admin";
  const adminEmail = adminProfile.email;
  const departmentName = adminDepartment.name;

  return (
    <div className="min-h-screen bg-background flex overflow-x-hidden">
      <AdminSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        adminName={adminName}
        adminEmail={adminEmail}
        departmentName={departmentName}
      />

      <div className="flex flex-1 flex-col min-w-0">
        <AdminHeader
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
          adminName={adminName}
          adminEmail={adminEmail}
          departmentName={departmentName}
          unreadNotificationsCount={alertCount}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
