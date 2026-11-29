import { Providers } from "@/app/providers";
import { appRouter } from "@/app/router";
import { RouterProvider } from "react-router-dom";

/**
 * Application root.
 * Wires together the design-system providers and React Router.
 */
export default function App() {
  return (
    <Providers>
      <RouterProvider router={appRouter} />
    </Providers>
  );
}

