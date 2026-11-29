import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export function HackathonPreviewSection() {
  return (
    <section className="pt-24 pb-28 sm:pt-32 sm:pb-36">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 mb-12">
          <div>
            <h2 className="text-3xl sm:text-4xl font-semibold text-primary tracking-tight">
              Explore Opportunities
            </h2>
            <p className="mt-4 text-lg text-secondary-text">
              Browse upcoming hackathons and find your next challenge.
            </p>
          </div>
          <Link to="/hackathons">
            <Button>Explore All Hackathons</Button>
          </Link>
        </div>

        <div className="rounded-lg border border-border bg-surface shadow-sm">
          <div className="p-8 lg:p-12">
            <EmptyState
              icon={Search}
              title="No hackathons to show"
              description="Upcoming campus hackathons will appear here once events are published."
              className="pt-8 pb-4"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
