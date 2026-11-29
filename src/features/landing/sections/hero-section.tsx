import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HeroSection() {
  return (
    <section className="relative pt-20 pb-24 sm:pt-28 sm:pb-32 overflow-hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-indigo-200 bg-indigo-50 text-xs font-medium text-indigo-700">
            <Layers className="w-3 h-3" aria-hidden="true" />
            Campus hackathons
          </span>
          <h1
            className="mt-6 mb-6 text-4xl sm:text-5xl lg:text-6xl font-semibold text-primary tracking-tight text-balance"
          >
            Find your next hackathon.
            <br />
            Build something that matters.
          </h1>
          <p className="mb-10 text-lg sm:text-xl text-secondary-text max-w-2xl mx-auto leading-relaxed">
            HackHub Campus helps students discover hackathons, manage
            participation, and track achievements — all in one place.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/hackathons">
              <Button size="lg" className="w-full sm:w-auto">
                Explore Hackathons <ArrowRight className="w-4 h-4 ml-1" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/signup">
              <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                Create Account
              </Button>
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
