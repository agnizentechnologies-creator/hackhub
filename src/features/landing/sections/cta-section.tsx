import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function CTASection() {
  return (
    <section className="pt-24 pb-28 sm:pt-32 sm:pb-36">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-lg border border-border bg-surface p-8 sm:p-12 text-center">
          <h2 className="text-3xl sm:text-4xl font-semibold text-primary tracking-tight mb-4">
            Ready to build your next idea?
          </h2>
          <p className="text-lg text-secondary-text max-w-lg mx-auto mb-10 leading-relaxed">
            Discover opportunities, participate in hackathons, and keep track of
            your progress.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/hackathons">
              <Button size="lg" className="w-full sm:w-auto">
                Explore Hackathons
              </Button>
            </Link>
            <Link to="/signup">
              <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                Create Account
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
