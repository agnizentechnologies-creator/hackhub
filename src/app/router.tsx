import * as React from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AppLayout } from "@/components/layout/app-layout";
import {
  RedirectIfStudentAuthenticated,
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
const StudentTrackingPage = React.lazy(() =>
  import("@/features/tracking/student-tracking.page").then((m) => ({
    default: m.StudentTrackingPage,
  })),
);
const PrivacyPolicyPage = React.lazy(() =>
  import("@/features/legal/legal-pages").then((m) => ({
    default: m.PrivacyPolicyPage,
  })),
);
const TermsOfUsePage = React.lazy(() =>
  import("@/features/legal/legal-pages").then((m) => ({
    default: m.TermsOfUsePage,
  })),
);
const AboutContactPage = React.lazy(() =>
  import("@/features/legal/legal-pages").then((m) => ({
    default: m.AboutContactPage,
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
      { path: "privacy", element: withSuspense(<PrivacyPolicyPage />) },
      { path: "terms", element: withSuspense(<TermsOfUsePage />) },
      { path: "about", element: withSuspense(<AboutContactPage />) },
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
        children: [
          { path: "dashboard", element: withSuspense(<StudentDashboard />) },
          { path: "tracking", element: withSuspense(<StudentTrackingPage />) },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
];

export const appRouter = createBrowserRouter(routes);

/**
 * Application route configuration accessor for public and student routes.
 * The Admin Panel is served from a dedicated separate entry (`admin.html`).
 */
export function router() {
  return appRouter;
}
