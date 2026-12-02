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
    tag: "COORDINATOR READY",
    title: "Clean registration tracking & Excel export",
    description:
      "Students monitor registration status and deadlines while department coordinators download clean Excel sheets of participants.",
  },
] as const;

export function FeaturesSection() {
  const isReducedMotion = useReducedMotion();

  return (
    <section className="py-16 sm:py-24 border-b border-border bg-surface">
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
            Replace WhatsApp forwards and disconnected registration links with a single
            verified student record per department.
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
              className="group rounded-lg border border-border bg-background/50 p-6 transition-colors duration-150 hover:border-primary/30 hover:bg-surface"
            >
              <div className="flex items-center justify-between mb-5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-primary group-hover:border-accent group-hover:text-accent transition-colors">
                  <feature.icon className="w-4.5 h-4.5" aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] font-medium tracking-wider text-secondary-text">
                  {feature.number} · {feature.tag}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-primary tracking-tight mb-2">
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
