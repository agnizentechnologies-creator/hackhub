import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, Settings, UserCog } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dropdown, type DropdownItem } from "@/components/ui/dropdown";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import { getInitials } from "@/lib/utils";
import { getAdminRouteMeta } from "./admin-nav";

export interface AdminHeaderProps {
  onOpenMobileMenu: () => void;
  adminName: string;
  adminEmail: string;
  departmentName: string;
  unreadNotificationsCount?: number;
}

/**
 * Compact top administrative header with breadcrumbs, current page title,
 * department badge, notifications button, and Admin profile dropdown.
 */
export function AdminHeader({
  onOpenMobileMenu,
  adminName,
  adminEmail,
  departmentName,
  unreadNotificationsCount = 0,
}: AdminHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOutAdmin } = useAdminAuth();

  const routeMeta = getAdminRouteMeta(location.pathname);

  const handleLogout = async () => {
    try {
      await signOutAdmin();
    } finally {
      navigate("/admin/login", { replace: true });
    }
  };

  const adminMenuItems: DropdownItem[] = [
    {
      id: "admin-profile",
      label: "Admin Profile",
      icon: <UserCog className="w-4 h-4" />,
      onClick: () => navigate("/admin/settings#profile"),
    },
    {
      id: "admin-settings",
      label: "Settings",
      icon: <Settings className="w-4 h-4" />,
      onClick: () => navigate("/admin/settings"),
    },
    {
      id: "admin-logout",
      label: "Logout",
      icon: <LogOut className="w-4 h-4" />,
      variant: "danger",
      dividerBefore: true,
      onClick: handleLogout,
    },
  ];

  const initials = getInitials(adminName, adminEmail);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface/90 backdrop-blur-md px-4 sm:px-6">
      {/* Left: Mobile drawer trigger + Breadcrumbs & Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open admin navigation"
          className="lg:hidden inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border text-primary hover:bg-muted"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="hidden sm:flex items-center gap-1 text-[11px] text-secondary-text"
          >
            <Link to="/admin" className="hover:text-primary transition-colors">
              Admin
            </Link>
            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="text-primary font-medium truncate">
              {routeMeta.breadcrumb}
            </span>
          </nav>
          <p className="text-sm font-semibold text-primary truncate leading-tight">
            {routeMeta.title}
          </p>
        </div>
      </div>

      {/* Right: Department badge + Notifications + Admin profile dropdown */}
      <div className="flex items-center gap-2 shrink-0">
        <Badge
          variant="primary"
          className="hidden md:inline-flex"
          title={`Scoped to ${departmentName}`}
        >
          {departmentName}
        </Badge>

        <button
          type="button"
          onClick={() => navigate("/admin/notifications")}
          aria-label={
            unreadNotificationsCount > 0
              ? `Admin notifications (${unreadNotificationsCount} unread)`
              : "Admin notifications"
          }
          title="Notifications"
          className="relative inline-flex h-8 w-8 items-center justify-center rounded-md text-secondary-text hover:bg-muted hover:text-primary transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" aria-hidden="true" />
          {unreadNotificationsCount > 0 && (
            <span
              className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent ring-2 ring-surface"
              aria-hidden="true"
            />
          )}
        </button>

        <Dropdown
          items={adminMenuItems}
          align="end"
          header={
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-primary truncate">
                {adminName}
              </p>
              <p className="text-[11px] text-secondary-text truncate">
                {adminEmail}
              </p>
              <p className="text-[11px] font-medium text-accent truncate">
                {departmentName}
              </p>
            </div>
          }
        >
          <button
            type="button"
            className="inline-flex h-8 items-center gap-2 rounded-full border border-border bg-surface pl-1.5 pr-2.5 text-xs font-medium text-primary hover:border-primary/25 hover:bg-muted/50 transition-all duration-150 cursor-pointer"
          >
            <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-[#C6D8EA] bg-accent-tint font-mono text-[10px] font-semibold text-accent">
              {initials}
            </span>
            <span className="hidden sm:inline max-w-[120px] truncate">
              {adminName}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-secondary-text" aria-hidden="true" />
          </button>
        </Dropdown>
      </div>
    </header>
  );
}
