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
    <section className="relative border-b border-border bg-background pt-10 pb-16 sm:pt-14 sm:pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Vintage Campus Noticeboard Ledger Card */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-5 order-2 lg:order-1"
          >
            <div className="rounded-lg border-2 border-primary/80 bg-surface shadow-[4px_4px_0px_0px_#CFC5B2] overflow-hidden">
              <div className="flex items-center justify-between border-b-2 border-primary/80 bg-muted/60 px-5 py-3">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-primary">
                  Department Noticeboard
                </span>
                <span className="font-mono text-[11px] text-secondary-text">
                  Term 2026
                </span>
              </div>

              <div className="divide-y divide-dashed divide-border">
                {SAMPLE_NOTICEBOARD.map((item) => (
                  <div key={item.code} className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-medium text-accent bg-accent-tint border border-[#D6B4AA] rounded px-2 py-0.5">
                        {item.code}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded border border-[#A9CBB2] bg-[#EAF3EC] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#224B2D]">
                        {item.status}
                      </span>
                    </div>
                    <h2 className="font-serif text-lg font-medium text-primary leading-snug">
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

              <div className="border-t border-border bg-muted/40 px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-secondary-text">
                  <strong className="font-medium text-primary">BME</strong> &amp;{" "}
                  <strong className="font-medium text-primary">Biotechnology</strong>
                </span>
                <Link to="/login" className="font-medium text-accent hover:underline">
                  Student Sign In →
                </Link>
              </div>
            </div>
          </motion.div>

          {/* Right: Editorial Broadsheet Masthead & Primary CTAs */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="lg:col-span-7 order-1 lg:order-2 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded border border-border bg-surface px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-secondary-text">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              Collegiate Hackathon &amp; Team Registry
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl xl:text-[54px] font-medium text-primary tracking-[-0.02em] leading-[1.06] text-balance">
              Department hackathons, squads, and registrations kept in good order.
            </h1>

            <p className="max-w-xl text-base text-secondary-text leading-relaxed">
              Students view competitions open to their department, year, and semester,
              form verified squads by register number, and keep a clean personal record of
              every registration.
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

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-secondary-text border-t border-border">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                Issued Student IDs (<code className="font-mono text-primary">HH-BME-0001</code>)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                Register-number team invites
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                Excel roster downloads
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
