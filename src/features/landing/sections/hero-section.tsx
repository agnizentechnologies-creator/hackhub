import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle2, FileSpreadsheet, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

const SAMPLE_NOTICEBOARD = [
  {
    code: "BME-2026",
    title: "Biomedical Device Design Sprint",
    scope: "Biomedical Engineering · Year 2–4",
    format: "Team (2–4)",
    status: "Open",
  },
  {
    code: "BT-2026",
    title: "Applied Bioprocess Ideathon",
    scope: "Biotechnology · All Semesters",
    format: "Team (2–3)",
    status: "Open",
  },
] as const;

export function HeroSection() {
  const isReducedMotion = useReducedMotion();

  return (
    <section className="relative border-b border-border bg-background pt-12 pb-16 sm:pt-16 sm:pb-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Editorial Heading & Primary Actions */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1 text-xs font-medium text-secondary-text">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              Department Hackathon &amp; Team Registry
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl xl:text-[54px] font-medium text-primary tracking-[-0.02em] leading-[1.06] text-balance">
              Department hackathons, teams, and registrations in one place.
            </h1>

            <p className="max-w-lg text-base text-secondary-text leading-relaxed">
              Students see competitions matching their department, year, and semester,
              form squads by register number, and track deadlines without chasing
              scattered forms.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link to="/hackathons">
                <Button size="lg" className="w-full sm:w-auto px-6">
                  Browse Competitions
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/signup">
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full sm:w-auto px-6"
                >
                  Student Registration
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-secondary-text border-t border-border/80">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                Verified Student IDs (<code className="font-mono text-primary">HH-BME-0001</code>)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                Register-number squad invites
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                Department coordinator exports
              </span>
            </div>
          </motion.div>

          {/* Right: Realistic Campus Competition Ledger Preview */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.06 }}
            className="lg:col-span-6"
          >
            <div className="rounded-xl border border-border bg-surface shadow-sm overflow-hidden">
              <div className="flex items-center justify-between border-b border-border bg-muted/45 px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                    Campus Noticeboard
                  </span>
                </div>
                <span className="font-mono text-[11px] text-secondary-text">
                  Academic Term 2026
                </span>
              </div>

              <div className="divide-y divide-border">
                {SAMPLE_NOTICEBOARD.map((item) => (
                  <div key={item.code} className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-medium text-accent bg-accent-tint border border-[#C6D8EA] rounded px-2 py-0.5">
                        {item.code}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded border border-emerald-300/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                        {item.status}
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-primary">
                      {item.title}
                    </h2>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-secondary-text">
                      <span>{item.scope}</span>
                      <span className="font-mono text-[11px] text-primary">
                        {item.format}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-border bg-background/70 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-secondary-text">
                  Scoped to <strong className="font-medium text-primary">Biomedical Engineering</strong> &amp;{" "}
                  <strong className="font-medium text-primary">Biotechnology</strong>
                </span>
                <Link
                  to="/login"
                  className="font-medium text-accent hover:underline"
                >
                  Student Sign In →
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
