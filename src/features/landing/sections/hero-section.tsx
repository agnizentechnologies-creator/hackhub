import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const EVENT_PILLARS = [
  { code: "01", label: "DISCOVER", detail: "Department-scoped hackathons" },
  { code: "02", label: "CONNECT", detail: "Form teams by register no." },
  { code: "03", label: "BUILD", detail: "Collaborate across semesters" },
  { code: "04", label: "SUBMIT", detail: "Ship prototypes that matter" },
] as const;

export function HeroSection() {
  const isReducedMotion = useReducedMotion();

  return (
    <section className="relative overflow-hidden border-b border-border bg-[#F8FAFC] pt-14 pb-20 sm:pt-20 sm:pb-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left: Oversized Editorial Typography */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              <span className="h-2 w-2 rounded-full bg-[#EC4899]" aria-hidden="true" />
              HackHub Campus · Innovation Ecosystem
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-[64px] font-bold text-primary tracking-[-0.035em] leading-[0.98] text-balance">
              WHERE IDEAS
              <br />
              BECOME{" "}
              <span className="inline-block rounded-lg bg-gradient-to-r from-[#DB2777] to-[#7C3AED] px-3 py-0.5 text-white">
                REALITY.
              </span>
            </h1>

            <p className="max-w-xl text-base sm:text-lg text-secondary-text leading-relaxed">
              The campus hackathon workspace built for student builders. Discover
              department competitions, form verified teams, and track every milestone in one place.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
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
                  className="w-full sm:w-auto rounded-full px-7"
                >
                  Create Account
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Right: Asymmetric Event Poster Block */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <div className="relative rounded-2xl border border-[#1E293B] bg-[#0B0F19] p-6 sm:p-7 text-[#F8FAFC]">
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#F472B6]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Build · Break · Innovate
                </span>
                <Link
                  to="/hackathons"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#F8FAFC] hover:text-[#F472B6] transition-colors"
                >
                  Directory
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {EVENT_PILLARS.map((pillar) => (
                  <div
                    key={pillar.code}
                    className="rounded-xl border border-white/10 bg-white/[0.04] p-4 transition-colors hover:border-[#EC4899]/50"
                  >
                    <span className="text-xs font-bold tracking-widest text-[#F472B6]">
                      {pillar.code}
                    </span>
                    <p className="mt-1.5 text-sm font-semibold tracking-tight text-white">
                      {pillar.label}
                    </p>
                    <p className="mt-1 text-xs text-[#A1A19A] leading-relaxed">
                      {pillar.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-[#A1A19A]">
                <span>Role &amp; department verified</span>
                <span className="font-semibold text-[#F472B6]">Student &amp; Admin Portals</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
