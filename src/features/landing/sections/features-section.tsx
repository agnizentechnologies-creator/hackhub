import { motion, useReducedMotion } from "framer-motion";
import { Calendar, Users, FileSpreadsheet } from "lucide-react";

const FEATURES = [
  {
    number: "01",
    icon: Calendar,
    tag: "DEPARTMENT SCOPE",
    title: "Eligibility matched before you apply",
    description:
      "Students only see published competitions opened for their academic department, year, and current semester.",
  },
  {
    number: "02",
    icon: Users,
    tag: "TEAM ROSTERS",
    title: "Invite classmates by register number",
    description:
      "Create a team for multi-member events, send invites using verified campus register numbers, and lock rosters before submission.",
  },
  {
    number: "03",
    icon: FileSpreadsheet,
    tag: "REGISTRATIONS & EXCEL",
    title: "Clean registration tracking & Excel export",
    description:
      "Students export personal participation copies while department coordinators download formatted Excel rosters.",
  },
] as const;

export function FeaturesSection() {
  const isReducedMotion = useReducedMotion();

  return (
    <section className="py-16 sm:py-22 border-b border-border bg-background">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end mb-12">
          <div className="lg:col-span-7 space-y-2.5">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
              How it helps
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-primary tracking-[-0.02em] leading-[1.12]">
              Built around how college departments actually run competitions.
            </h2>
          </div>
          <p className="lg:col-span-5 text-sm sm:text-base text-secondary-text leading-relaxed">
            Replace forwarded links and scattered sheets with a single verified academic record per department.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={isReducedMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              className="group rounded-lg border border-border bg-surface p-6 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] transition-colors duration-150 hover:border-primary/40"
            >
              <div className="flex items-center justify-between mb-5 border-b border-dashed border-border pb-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded border border-[#D6B4AA] bg-accent-tint text-accent">
                  <feature.icon className="w-4.5 h-4.5" aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] font-medium tracking-wider text-secondary-text">
                  {feature.number} · {feature.tag}
                </span>
              </div>
              <h3 className="font-serif text-xl font-medium text-primary tracking-tight mb-2">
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
