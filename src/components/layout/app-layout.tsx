import { Outlet } from "react-router-dom";
import { Navbar } from "../navigation/navbar";

/**
 * Reusable application layout.
 * Provides a consistent centered container aligned with the top navbar.
 */
export function AppLayout() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>
    </div>
  );
}
