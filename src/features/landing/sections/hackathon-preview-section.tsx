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
              Sign in with your student credentials to view competitions open to your department and semester.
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
          {/* Left: Stacked Editorial Highlights */}
          <div className="lg:col-span-5 grid grid-cols-1 gap-4">
            <div className="rounded-lg border border-border bg-background/70 p-6 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#D6B4AA] bg-accent-tint text-accent">
                <Calendar className="w-4 h-4" aria-hidden="true" />
              </div>
              <h3 className="font-serif text-lg font-medium text-primary">
                Schedule &amp; Cutoff Clarity
              </h3>
              <p className="text-sm text-secondary-text leading-relaxed">
                Closing-soon indicators highlight events within 72 hours of registration close so teams never miss a deadline.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-background/70 p-6 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded border border-border bg-surface text-primary">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <h3 className="font-serif text-lg font-medium text-primary">
                Database-Verified Eligibility
              </h3>
              <p className="text-sm text-secondary-text leading-relaxed">
                Department, academic year, and semester limits are verified directly by Supabase row-level policies before entry.
              </p>
            </div>
          </div>

          {/* Right: Dark Espresso Press Highlight Card */}
          <div className="lg:col-span-7 rounded-lg border-2 border-[#231F20] bg-[#231F20] p-7 sm:p-9 text-[#F6F1E7] shadow-[4px_4px_0px_0px_#C6B9A3] flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[#E9E0CE]">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Live Department Feed
              </span>
              <h3 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-white leading-snug">
                Filter by category, event mode, team format, and deadline.
              </h3>
              <p className="text-sm text-[#CFC5B2] leading-relaxed max-w-lg">
                Approved department competitions appear immediately for eligible students with registration status, bookmarking, and personal Excel export.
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
                  className="border-white/30 text-[#FBF8F1] hover:bg-white/10 hover:text-white"
                >
                  Create Account
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
