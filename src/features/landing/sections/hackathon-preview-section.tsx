import { Link } from "react-router-dom";
import { ArrowRight, Calendar, Compass, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HackathonPreviewSection() {
  return (
    <section className="py-20 sm:py-28 border-b border-border bg-[#F8FAFC]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 mb-12">
          <div className="space-y-2.5 max-w-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#BE185D]">
              Competition Directory
            </p>
            <h2 className="text-3xl sm:text-5xl font-bold text-primary tracking-[-0.03em] leading-[1.05]">
              EXPLORE CAMPUS HACKATHONS.
            </h2>
            <p className="text-base text-secondary-text leading-relaxed">
              Sign in with your student account to unlock competitions tailored to your department and academic semester.
            </p>
          </div>
          <Link to="/hackathons" className="shrink-0">
            <Button size="lg" className="rounded-full px-6">
              Open Directory
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-[#1E293B] bg-[#0B0F19] p-7 sm:p-9 text-[#F8FAFC] flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Live Department Feed
              </span>
              <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Filter by track, mode, team size, and upcoming deadlines.
              </h3>
              <p className="text-sm text-[#A1A19A] leading-relaxed max-w-lg">
                Published competitions appear automatically for eligible students with real-time registration status, bookmarking, and official event links.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link to="/login">
                <Button size="md" className="rounded-full">
                  Student Sign In
                </Button>
              </Link>
              <Link to="/signup">
                <Button
                  variant="outline"
                  size="md"
                  className="rounded-full border-white/25 text-white hover:bg-white/10 hover:text-white"
                >
                  Register Account
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-4">
            <div className="rounded-2xl border border-border bg-surface p-6 space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#FCE7F3] text-[#9D174D]">
                <Calendar className="w-4 h-4" aria-hidden="true" />
              </div>
              <h4 className="text-base font-bold text-primary">
                Deadline &amp; Schedule Clarity
              </h4>
              <p className="text-sm text-secondary-text leading-relaxed">
                Closing-soon indicators highlight competitions within 72 hours of registration cutoff.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-6 space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#FCE7F3] text-[#9D174D]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <h4 className="text-base font-bold text-primary">
                Verified Eligibility
              </h4>
              <p className="text-sm text-secondary-text leading-relaxed">
                Department, academic year, and semester criteria are enforced at the database level.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
