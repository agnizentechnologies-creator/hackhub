import { Link } from "react-router-dom";
import { ArrowRight, Calendar, Compass, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HackathonPreviewSection() {
  return (
    <section className="py-16 sm:py-22 border-b border-border bg-surface">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 mb-10">
          <div className="space-y-2 max-w-xl">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
              Competition Directory
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-primary tracking-[-0.02em] leading-[1.12]">
              Explore published campus hackathons.
            </h2>
            <p className="text-sm sm:text-base text-secondary-text leading-relaxed">
              Sign in with your student account to view active competitions tailored to your department and semester.
            </p>
          </div>
          <Link to="/hackathons" className="shrink-0">
            <Button size="lg">
              Open Directory
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-xl border border-[#27272A] bg-[#14181F] p-7 sm:p-9 text-[#F4F4F5] flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[#E4E4E7]">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Live Department Feed
              </span>
              <h3 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-white leading-snug">
                Filter by category, event mode, team format, and deadline.
              </h3>
              <p className="text-sm text-[#A1A1AA] leading-relaxed max-w-lg">
                Approved department competitions appear automatically for eligible students with real-time registration status, bookmarking, and official links.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link to="/login">
                <Button size="md">Student Sign In</Button>
              </Link>
              <Link to="/signup">
                <Button
                  variant="outline"
                  size="md"
                  className="border-white/25 text-white hover:bg-white/10 hover:text-white"
                >
                  Create Account
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-4">
            <div className="rounded-xl border border-border bg-background/60 p-6 space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#C6D8EA] bg-accent-tint text-accent">
                <Calendar className="w-4 h-4" aria-hidden="true" />
              </div>
              <h4 className="text-base font-semibold text-primary">
                Clear Schedule &amp; Deadlines
              </h4>
              <p className="text-sm text-secondary-text leading-relaxed">
                Closing-soon tags highlight competitions within 72 hours of registration cutoff so teams don&apos;t miss submission windows.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-background/60 p-6 space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-primary">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <h4 className="text-base font-semibold text-primary">
                Database-Verified Eligibility
              </h4>
              <p className="text-sm text-secondary-text leading-relaxed">
                Department, academic year, and semester restrictions are checked directly on the database before registration is recorded.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
