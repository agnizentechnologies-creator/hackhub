import * as React from "react";
import { useLocation } from "react-router-dom";
import { Navbar } from "@/components/navigation/navbar";
import { AdBannerSlot } from "@/components/shared/ad-banner-slot";
import { HeroSection } from "./sections/hero-section";
import { FeaturesSection } from "./sections/features-section";
import { HowItWorksSection } from "./sections/how-it-works-section";
import { HackathonPreviewSection } from "./sections/hackathon-preview-section";
import { CTASection } from "./sections/cta-section";
import { FooterSection } from "./sections/footer-section";

/**
 * HackHub Campus landing page.
 * Supports smooth hash scrolling (e.g. `/#how-it-works`) from internal routes.
 */
export function LandingPage() {
  const location = useLocation();

  React.useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [location.hash]);

  return (
    <div className="bg-background">
      <Navbar />
      <main>
        <HeroSection />
        <HowItWorksSection />
        <HackathonPreviewSection />
        <FeaturesSection />
        <AdBannerSlot
          slotId={import.meta.env.VITE_ADSENSE_LANDING_SLOT}
          className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6"
        />
        <CTASection />
        <FooterSection />
      </main>
    </div>
  );
}
