import * as React from "react";
import { createBrowserRouter } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AppLayout } from "@/components/layout/app-layout";
import {
  RedirectIfAdminAuthenticated,
  RedirectIfStudentAuthenticated,
  RequireAdminAuth,
  RequireStudentAuth,
} from "@/features/auth/route-guards";

const LandingPage = React.lazy(() =>
  import("@/features/landing/landing.page").then((m) => ({
    default: m.LandingPage,
  })),
);
const HackathonsList = React.lazy(() =>
  import("@/features/hackathons/list.page").then((m) => ({
    default: m.HackathonsList,
  })),
);
const Login = React.lazy(() =>
  import("@/features/auth/login.page").then((m) => ({ default: m.Login })),
);
const Signup = React.lazy(() =>
  import("@/features/auth/signup.page").then((m) => ({ default: m.Signup })),
);
const ForgotPassword = React.lazy(() =>
  import("@/features/auth/forgot-password.page").then((m) => ({
    default: m.ForgotPassword,
  })),
);
const ResetPassword = React.lazy(() =>
  import("@/features/auth/reset-password.page").then((m) => ({
    default: m.ResetPassword,
  })),
);
const StudentDashboard = React.lazy(() =>
  import("@/features/dashboard/dashboard.page").then((m) => ({
    default: m.StudentDashboard,
  })),
);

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

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] items-center justify-center py-12"
    >
      <Loader2 className="w-6 h-6 animate-spin text-accent" aria-hidden="true" />
      <span className="sr-only">Loading page…</span>
    </div>
  );
}

function withSuspense(node: React.ReactNode) {
  return <React.Suspense fallback={<RouteFallback />}>{node}</React.Suspense>;
}

const routes = [
  { path: "/", element: withSuspense(<LandingPage />) },
  {
    element: <AppLayout />,
    children: [
      { path: "hackathons", element: withSuspense(<HackathonsList />) },
      {
        element: <RedirectIfStudentAuthenticated />,
        children: [
          { path: "login", element: withSuspense(<Login />) },
          { path: "signup", element: withSuspense(<Signup />) },
          { path: "forgot-password", element: withSuspense(<ForgotPassword />) },
        ],
      },
      { path: "reset-password", element: withSuspense(<ResetPassword />) },
      {
        element: <RequireStudentAuth />,
        children: [{ path: "dashboard", element: withSuspense(<StudentDashboard />) }],
      },
    ],
  },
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
];

export const appRouter = createBrowserRouter(routes);

/**
 * Application route configuration accessor.
 * Separates public/student routes (AppLayout) from dedicated Admin routes (AdminLayout).
 */
export function router() {
  return appRouter;
}
