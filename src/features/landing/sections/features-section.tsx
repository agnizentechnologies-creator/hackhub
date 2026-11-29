import { motion } from "framer-motion";
import { Calendar, Users, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const FEATURES = [
  {
    icon: Calendar,
    title: "Discover",
    description:
      "Explore upcoming hackathons, competitions, and innovation events across campus.",
  },
  {
    icon: Users,
    title: "Participate",
    description:
      "Keep registration and participation organized in one place.",
  },
  {
    icon: Trophy,
    title: "Track",
    description:
      "Monitor your participation history and achievements over time.",
  },
] as const;

export function FeaturesSection() {
  return (
    <section className="pt-24 pb-28 sm:pt-32 sm:pb-36">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-semibold text-primary tracking-tight">
            Everything you need to build
          </h2>
          <p className="mt-4 text-lg text-secondary-text">
            A lightweight platform made for students who want to ship.
          </p>
        </div>

        <div className="grid gap-8 sm:grid-cols-3 lg:gap-12">
          {FEATURES.map((feature) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="rounded-lg border border-border bg-surface p-8 text-center hover:bg-accent/3 hover:border-accent/20 transition-colors"
            >
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-accent/5 text-accent mb-6">
                <feature.icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <Badge variant="default" className="mb-4">
                {feature.title}
              </Badge>
              <h3 className="text-lg font-semibold text-primary mb-3">
                {feature.title}
              </h3>
              <p className="text-sm text-secondary-text leading-relaxed">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
