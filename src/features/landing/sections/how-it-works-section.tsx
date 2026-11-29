import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

const STEPS = [
  {
    number: "01",
    title: "Discover hackathons",
    description: "Browse upcoming events and find the right one for you.",
  },
  {
    number: "02",
    title: "Register and participate",
    description: "Sign up and join a hackathon with a few clicks.",
  },
  {
    number: "03",
    title: "Track your journey",
    description: "See your participation history and achievements.",
  },
] as const;

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="pt-24 pb-28 sm:pt-32 sm:pb-36 bg-accent/3">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-semibold text-primary tracking-tight">
            How it works
          </h2>
          <p className="mt-4 text-lg text-secondary-text">
            Get from discovery to participation in three steps.
          </p>
        </div>

        <div className="grid gap-8 sm:grid-cols-3 lg:gap-12">
          {STEPS.map((step) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="relative flex flex-col items-center text-center"
            >
              <span className="mb-6 inline-flex items-center justify-center w-10 h-10 rounded-full border border-accent bg-accent text-white font-medium text-sm">
                {step.number}
              </span>
              <h3 className="text-lg font-semibold text-primary mb-3">
                {step.title}
              </h3>
              <p className="text-sm text-secondary-text leading-relaxed max-w-xs">
                {step.description}
              </p>
              {step.number !== "03" && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-5 h-5 text-accent">
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
