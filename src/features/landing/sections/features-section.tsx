import { motion, useReducedMotion } from "framer-motion";
import { Calendar, Users, Trophy } from "lucide-react";

const FEATURES = [
  {
    number: "01",
    icon: Calendar,
    tag: "DISCOVERY",
    title: "Curated campus challenges",
    description:
      "Browse published hackathons filtered by your department, academic year, semester, and registration window.",
  },
  {
    number: "02",
    icon: Users,
    tag: "COLLABORATION",
    title: "Verified team formation",
    description:
      "Create squads, invite classmates by register number, manage pending invites, and lock rosters cleanly.",
  },
  {
    number: "03",
    icon: Trophy,
    tag: "EXECUTION",
    title: "Registration & deadline tracking",
    description:
      "Bookmark upcoming events, track registration status, and access official event websites from one workspace.",
  },
] as const;

export function FeaturesSection() {
  const isReducedMotion = useReducedMotion();

  return (
    <section className="py-20 sm:py-28 border-b border-border bg-surface">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-14">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-[#BE185D]">
              About HackHub Campus
            </p>
            <h2 className="text-3xl sm:text-5xl font-bold text-primary tracking-[-0.03em] leading-[1.05]">
              BUILT FOR STUDENT BUILDERS WHO SHIP.
            </h2>
          </div>
          <p className="lg:col-span-5 text-base text-secondary-text leading-relaxed">
            No scattered spreadsheets or missed deadlines. HackHub brings discovery,
            eligibility, team formation, and registration together for university innovators.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: index * 0.06 }}
              className="group rounded-2xl border border-border bg-[#F8FAFC] p-7 transition-all duration-150 hover:border-[#7C3AED]/60 hover:bg-surface"
            >
              <div className="flex items-center justify-between mb-6">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-primary group-hover:border-[#DB2777] group-hover:bg-[#DB2777] group-hover:text-white transition-colors">
                  <feature.icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-bold tracking-widest text-secondary-text">
                  {feature.number} · {feature.tag}
                </span>
              </div>
              <h3 className="text-xl font-bold text-primary tracking-tight mb-2.5">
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
