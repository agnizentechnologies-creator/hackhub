import { RouterProvider } from "react-router-dom";
import { Providers } from "@/app/providers";
import { appRouter } from "@/app/router";
import { ErrorBoundary } from "@/components/shared/error-boundary";

/**
 * Application root.
 * Wires together error boundary, design-system providers, and React Router.
 */
export default function App() {
  return (
    <ErrorBoundary portalLabel="HackHub Campus · Student Portal">
      <Providers>
        <RouterProvider router={appRouter} />
      </Providers>
    </ErrorBoundary>
  );
}

