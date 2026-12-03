import { motion, useReducedMotion } from "framer-motion";

const STEPS = [
  {
    number: "01",
    label: "SIGN UP",
    title: "Create your student profile",
    description:
      "Register with your college email, register number, department, academic year, and current semester to receive your Student ID.",
  },
  {
    number: "02",
    label: "FILTER",
    title: "Check eligible competitions",
    description:
      "Browse hackathons published for your department and filter by mode, category, team format, or closing deadline.",
  },
  {
    number: "03",
    label: "TEAM UP",
    title: "Form or accept a squad",
    description:
      "Invite classmates from your department using their register number or accept pending team invitations from your dashboard.",
  },
  {
    number: "04",
    label: "REGISTER",
    title: "Confirm & export records",
    description:
      "Register directly inside HackHub Campus, bookmark deadlines, and download Excel copies of your participation record.",
  },
] as const;

export function HowItWorksSection() {
  const isReducedMotion = useReducedMotion();

  return (
    <section id="how-it-works" className="py-16 sm:py-22 border-b border-border bg-muted/45">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-10">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
              Participant Ledger
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-primary tracking-[-0.02em] leading-[1.12]">
              From student signup to competition day in four steps.
            </h2>
          </div>
          <p className="text-sm text-secondary-text max-w-sm leading-relaxed">
            Every step verifies your department and semester eligibility automatically.
          </p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t-2 border-primary/80">
          {STEPS.map((step, index) => (
            <motion.li
              key={step.number}
              initial={isReducedMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.3, delay: index * 0.04 }}
              className="relative pt-6 pb-6 sm:px-5 lg:first:pl-0 lg:last:pr-0 border-b sm:border-b-0 lg:border-r lg:last:border-r-0 border-border"
            >
              <div className="flex items-center gap-2.5 mb-3.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D6B4AA] bg-accent-tint font-mono text-xs font-semibold text-accent tabular-nums">
                  {step.number}
                </span>
                <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-secondary-text">
                  {step.label}
                </span>
              </div>
              <h3 className="font-serif text-lg font-medium text-primary tracking-tight mb-1.5">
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
