import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CTASection() {
  return (
    <section className="py-16 sm:py-22 bg-surface">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-lg border-2 border-primary/80 bg-background px-6 py-10 sm:px-10 sm:py-12 shadow-[4px_4px_0px_0px_#CFC5B2] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
              Get Started
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-primary">
              Ready to check upcoming department competitions?
            </h2>
            <p className="text-sm sm:text-base text-secondary-text leading-relaxed">
              Create your student account with your register number or browse published listings right away.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <Link to="/hackathons">
              <Button size="lg" className="w-full sm:w-auto px-6">
                Explore Hackathons
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/signup">
              <Button
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto px-6"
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
