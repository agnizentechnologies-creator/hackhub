import * as React from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import {
  RedirectIfAdminAuthenticated,
  RequireAdminAuth,
} from "@/features/auth/admin-route-guards";

const AdminLogin = React.lazy(() =>
  import("@/features/auth/admin-login.page").then((m) => ({
    default: m.AdminLogin,
  })),
);
const AdminLayout = React.lazy(() =>
  import("@/features/admin/layout/admin-layout").then((m) => ({
    default: m.AdminLayout,
  })),
);
const AdminDashboardPage = React.lazy(() =>
  import("@/features/admin/dashboard/admin-dashboard.page").then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminHackathonsPage = React.lazy(() =>
  import("@/features/admin/hackathons/admin-hackathons.page").then((m) => ({
    default: m.AdminHackathonsPage,
  })),
);
const AdminCreateHackathonPage = React.lazy(() =>
  import("@/features/admin/hackathons/admin-create-hackathon.page").then((m) => ({
    default: m.AdminCreateHackathonPage,
  })),
);
const AdminStudentsPage = React.lazy(() =>
  import("@/features/admin/students/admin-students.page").then((m) => ({
    default: m.AdminStudentsPage,
  })),
);
const AdminParticipationPage = React.lazy(() =>
  import("@/features/admin/participation/admin-participation.page").then((m) => ({
    default: m.AdminParticipationPage,
  })),
);
const AdminAnalyticsPage = React.lazy(() =>
  import("@/features/admin/analytics/admin-analytics.page").then((m) => ({
    default: m.AdminAnalyticsPage,
  })),
);
const AdminNotificationsPage = React.lazy(() =>
  import("@/features/admin/notifications/admin-notifications.page").then((m) => ({
    default: m.AdminNotificationsPage,
  })),
);
const AdminSettingsPage = React.lazy(() =>
  import("@/features/admin/settings/admin-settings.page").then((m) => ({
    default: m.AdminSettingsPage,
  })),
);

function AdminRouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-background py-12"
    >
      <Loader2 className="w-6 h-6 animate-spin text-accent" aria-hidden="true" />
      <span className="sr-only">Loading admin portal…</span>
    </div>
  );
}

function withSuspense(node: React.ReactNode) {
  return <React.Suspense fallback={<AdminRouteFallback />}>{node}</React.Suspense>;
}

export const adminRouter = createBrowserRouter([
  {
    element: <RedirectIfAdminAuthenticated />,
    children: [{ path: "/admin/login", element: withSuspense(<AdminLogin />) }],
  },
  {
    path: "/admin",
    element: <RequireAdminAuth />,
    children: [
      {
        element: withSuspense(<AdminLayout />),
        children: [
          { index: true, element: withSuspense(<AdminDashboardPage />) },
          { path: "hackathons", element: withSuspense(<AdminHackathonsPage />) },
          { path: "hackathons/new", element: withSuspense(<AdminCreateHackathonPage />) },
          { path: "hackathons/:id/edit", element: withSuspense(<AdminCreateHackathonPage />) },
          { path: "students", element: withSuspense(<AdminStudentsPage />) },
          { path: "participation", element: withSuspense(<AdminParticipationPage />) },
          { path: "analytics", element: withSuspense(<AdminAnalyticsPage />) },
          { path: "notifications", element: withSuspense(<AdminNotificationsPage />) },
          { path: "settings", element: withSuspense(<AdminSettingsPage />) },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/admin" replace />,
  },
]);
