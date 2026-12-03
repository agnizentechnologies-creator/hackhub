import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

export function FooterSection() {
  return (
    <footer className="border-t-2 border-primary bg-[#231F20] text-[#E9E0CE]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-9 sm:pt-14 sm:pb-10">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:gap-12 mb-10">
          <div className="col-span-2 sm:col-span-1 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded border border-white/20 bg-accent font-mono text-xs font-semibold text-white">
                HH
              </span>
              <span className="flex items-center gap-2">
                <span className="font-serif text-base font-medium text-[#FBF8F1] tracking-tight">
                  HackHub
                </span>
                <span className="rounded border border-white/20 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#D4C8B4]">
                  Campus
                </span>
              </span>
            </Link>
            <p className="text-sm text-[#BFB5A2] leading-relaxed">
              Department hackathon discovery, squad formation, and registration ledgers.
            </p>
          </div>

          <div>
            <h4 className="font-mono text-xs font-medium text-[#BFB5A2] mb-3.5 uppercase tracking-wider">
              Platform
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link
                  to="/hackathons"
                  className="inline-flex items-center gap-1 text-sm text-[#FBF8F1] hover:text-[#D6B4AA] transition-colors"
                >
                  Explore Hackathons
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </li>
              <li>
                <Link
                  to="/dashboard"
                  className="text-sm text-[#FBF8F1] hover:text-[#D6B4AA] transition-colors"
                >
                  Student Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono text-xs font-medium text-[#BFB5A2] mb-3.5 uppercase tracking-wider">
              Account
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link
                  to="/login"
                  className="text-sm text-[#FBF8F1] hover:text-[#D6B4AA] transition-colors"
                >
                  Student Login
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  className="text-sm text-[#FBF8F1] hover:text-[#D6B4AA] transition-colors"
                >
                  Create Account
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono text-xs font-medium text-[#BFB5A2] mb-3.5 uppercase tracking-wider">
              Policies
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link
                  to="/about"
                  className="text-sm text-[#FBF8F1] hover:text-[#D6B4AA] transition-colors"
                >
                  About &amp; Contact
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="text-sm text-[#FBF8F1] hover:text-[#D6B4AA] transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="text-sm text-[#FBF8F1] hover:text-[#D6B4AA] transition-colors"
                >
                  Terms of Use
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/15 pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="inline-flex items-center gap-2 text-xs text-[#BFB5A2]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4F9A65]" aria-hidden="true" />
            <span>HackHub Campus · Collegiate Competition Archive</span>
          </div>
          <p className="font-mono text-xs text-[#BFB5A2]">© 2026 HackHub Campus</p>
        </div>
      </div>
    </footer>
  );
}
