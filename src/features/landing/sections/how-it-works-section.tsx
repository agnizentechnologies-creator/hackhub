import { motion, useReducedMotion } from "framer-motion";

const STEPS = [
  {
    number: "01",
    label: "DISCOVER",
    title: "Find eligible competitions",
    description:
      "Explore published hackathons matched to your academic department, year, and current semester.",
  },
  {
    number: "02",
    label: "CONNECT",
    title: "Form or join a team",
    description:
      "Create a team for multi-member challenges and invite teammates using their campus register number.",
  },
  {
    number: "03",
    label: "BUILD",
    title: "Stay ahead of deadlines",
    description:
      "Bookmark competitions, monitor closing-soon alerts, and align your team before lock.",
  },
  {
    number: "04",
    label: "SUBMIT",
    title: "Register & compete",
    description:
      "Complete internal or official external registration and track your participation status.",
  },
] as const;

export function HowItWorksSection() {
  const isReducedMotion = useReducedMotion();

  return (
    <section id="how-it-works" className="py-16 sm:py-24 border-b border-border bg-[#F1F5F9]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-12">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-widest text-[#7C3AED]">
              Participant Journey
            </p>
            <h2 className="text-3xl sm:text-5xl font-bold text-primary tracking-[-0.03em] leading-[1.05]">
              FROM IDEA TO DEMO DAY IN FOUR STEPS.
            </h2>
          </div>
          <p className="text-sm text-secondary-text max-w-sm leading-relaxed">
            A structured workflow from discovering eligible challenges to submitting with your campus team.
          </p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-border">
          {STEPS.map((step, index) => (
            <motion.li
              key={step.number}
              initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: index * 0.05 }}
              className="relative pt-7 pb-6 sm:px-5 lg:first:pl-0 lg:last:pr-0 border-b sm:border-b-0 lg:border-r lg:last:border-r-0 border-border"
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7F3] text-xs font-bold text-[#9D174D] tabular-nums">
                  {step.number}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#7C3AED]">
                  {step.label}
                </span>
              </div>
              <h3 className="text-lg font-bold text-primary tracking-tight mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-secondary-text leading-relaxed">
                {step.description}
              </p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
