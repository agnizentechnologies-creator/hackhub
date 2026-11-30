import { Outlet } from "react-router-dom";
import { Navbar } from "../navigation/navbar";
import { FooterSection } from "@/features/landing/sections/footer-section";

/**
 * Reusable application layout.
 * Provides a consistent centered container aligned with the top navbar and footer.
 */
export function AppLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>
      <FooterSection />
    </div>
  );
}
