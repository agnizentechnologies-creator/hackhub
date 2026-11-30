import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CTASection() {
  return (
    <section className="py-20 sm:py-28 bg-surface">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* High-Contrast Editorial CTA */}
        <div className="rounded-3xl border border-[#1E293B] bg-[#0B0F19] px-6 py-12 sm:px-12 sm:py-16 text-center text-[#F8FAFC]">
          <p className="text-xs font-bold uppercase tracking-widest text-[#F472B6] mb-3">
            Start Building
          </p>
          <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-white max-w-2xl mx-auto text-balance">
            READY TO SHIP YOUR NEXT IDEA?
          </h2>
          <p className="mt-4 text-base text-[#A1A19A] max-w-lg mx-auto leading-relaxed">
            Discover upcoming campus hackathons, build with your team, and track your progress.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link to="/hackathons">
              <Button size="lg" className="w-full sm:w-auto rounded-full px-7">
                Explore Hackathons
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/signup">
              <Button
                variant="outline"
                size="lg"
                className="w-full sm:w-auto rounded-full px-7 border-white/25 text-white hover:bg-white/10 hover:text-white"
              >
                Create Account
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
