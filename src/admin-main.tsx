import "@/lib/zod-csp";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import "./index.css";
import { AdminProviders } from "@/app/admin-providers";
import { adminRouter } from "@/app/admin-router";
import { ErrorBoundary } from "@/components/shared/error-boundary";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary portalLabel="HackHub Campus · Admin Console">
      <AdminProviders>
        <RouterProvider router={adminRouter} />
      </AdminProviders>
    </ErrorBoundary>
  </StrictMode>,
);
