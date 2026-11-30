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
    <section id="how-it-works" className="py-20 sm:py-28 border-b border-border bg-[#F1F5F9]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-14 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-[#7C3AED]">
            Participant Journey
          </p>
          <h2 className="text-3xl sm:text-5xl font-bold text-primary tracking-[-0.03em] leading-[1.05]">
            FROM IDEA TO DEMO DAY IN FOUR STEPS.
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <motion.div
              key={step.number}
              initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: index * 0.05 }}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6"
            >
              <div>
                <div className="flex items-center justify-between border-b border-border pb-4 mb-5">
                  <span className="text-3xl font-bold tracking-tight text-primary tabular-nums">
                    {step.number}
                  </span>
                  <span className="rounded-full bg-[#FCE7F3] border border-[#EC4899]/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9D174D]">
                    {step.label}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-primary tracking-tight mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-secondary-text leading-relaxed">
                  {step.description}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
