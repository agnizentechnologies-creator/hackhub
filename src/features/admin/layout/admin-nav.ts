import type { ElementType } from "react";
import {
  BarChart3,
  Bell,
  ClipboardCheck,
  LayoutDashboard,
  PlusCircle,
  Settings,
  Trophy,
  Users,
} from "lucide-react";

export interface AdminNavItem {
  id: string;
  label: string;
  title: string;
  breadcrumb: string;
  href: string;
  icon: ElementType;
  exact?: boolean;
}

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    id: "overview",
    label: "Overview",
    title: "Admin Overview",
    breadcrumb: "Overview",
    href: "/admin",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    id: "hackathons",
    label: "Hackathons",
    title: "Hackathon Management",
    breadcrumb: "Hackathons",
    href: "/admin/hackathons",
    icon: Trophy,
    exact: true,
  },
  {
    id: "create-hackathon",
    label: "Create Hackathon",
    title: "Create Hackathon",
    breadcrumb: "Create Hackathon",
    href: "/admin/hackathons/new",
    icon: PlusCircle,
  },
  {
    id: "students",
    label: "Students",
    title: "Student Management",
    breadcrumb: "Students",
    href: "/admin/students",
    icon: Users,
  },
  {
    id: "participation",
    label: "Participation",
    title: "Participation Management",
    breadcrumb: "Participation",
    href: "/admin/participation",
    icon: ClipboardCheck,
  },
  {
    id: "analytics",
    label: "Analytics",
    title: "Campus Analytics",
    breadcrumb: "Analytics",
    href: "/admin/analytics",
    icon: BarChart3,
  },
  {
    id: "notifications",
    label: "Notifications",
    title: "Notifications & Announcements",
    breadcrumb: "Notifications",
    href: "/admin/notifications",
    icon: Bell,
  },
  {
    id: "settings",
    label: "Settings",
    title: "Admin Settings",
    breadcrumb: "Settings",
    href: "/admin/settings",
    icon: Settings,
  },
] as const;

export function getAdminRouteMeta(pathname: string): {
  title: string;
  breadcrumb: string;
} {
  if (/^\/admin\/hackathons\/[^/]+\/edit$/.test(pathname)) {
    return { title: "Edit Hackathon", breadcrumb: "Edit Hackathon" };
  }

  const matched = ADMIN_NAV_ITEMS.find((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href),
  );
  return matched ?? ADMIN_NAV_ITEMS[0];
}
