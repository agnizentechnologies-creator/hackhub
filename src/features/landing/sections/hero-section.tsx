import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Code2, Cpu, GitBranch, Layers, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

const WORKFLOW_NODES = [
  { code: "01", label: "DISCOVER", detail: "Department-scoped challenges", icon: Layers },
  { code: "02", label: "CONNECT", detail: "Form verified campus teams", icon: Users },
  { code: "03", label: "BUILD", detail: "Prototype & iterate fast", icon: Code2 },
  { code: "04", label: "SHIP", detail: "Register & demo on stage", icon: GitBranch },
] as const;

export function HeroSection() {
  const isReducedMotion = useReducedMotion();

  return (
    <section className="relative overflow-hidden border-b border-border bg-[#F8FAFC] pt-12 pb-16 sm:pt-16 sm:pb-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Brand Label, Headline, Description, CTAs */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              <span className="h-2 w-2 rounded-full bg-[#EC4899]" aria-hidden="true" />
              HackHub Campus · Innovation Ecosystem
            </div>

            <h1 className="text-4xl sm:text-5xl xl:text-[58px] font-bold text-primary tracking-[-0.035em] leading-[1.02] text-balance">
              WHERE IDEAS
              <br />
              BECOME{" "}
              <span className="inline-block rounded-lg bg-[#DB2777] px-3 py-0.5 text-white">
                REALITY.
              </span>
            </h1>

            <p className="max-w-lg text-base sm:text-lg text-secondary-text leading-relaxed">
              The campus hackathon workspace built for student builders. Discover
              department competitions, form verified teams, and track every milestone in one place.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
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

          {/* Right: Abstract Innovation & Collaboration Graphic */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-2xl border border-[#1E293B] bg-[#0B0F19] p-6 sm:p-8 text-[#F8FAFC]">
              {/* Subtle geometric grid backdrop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 1px 1px, rgba(148,163,184,0.35) 1px, transparent 0)",
                  backgroundSize: "24px 24px",
                }}
              />

              <div className="relative space-y-6">
                {/* Top studio bar */}
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#F472B6]">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Build · Break · Innovate
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-[#CBD5E1]">
                    <Cpu className="w-3 h-3 text-[#A78BFA]" aria-hidden="true" />
                    Campus Studio
                  </span>
                </div>

                {/* Connected workflow nodes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {WORKFLOW_NODES.map((node) => {
                    const Icon = node.icon;
                    return (
                      <div
                        key={node.code}
                        className="group flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-[#EC4899]/50"
                      >
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#111827] text-[#F472B6]">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold tracking-widest text-[#A78BFA]">
                              {node.code}
                            </span>
                            <span className="text-xs font-bold tracking-wide text-white">
                              {node.label}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
                            {node.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom architectural bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-[#94A3B8]">
                  <span>Department-scoped eligibility</span>
                  <span className="font-semibold text-[#F472B6]">Student &amp; Admin Portals</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
