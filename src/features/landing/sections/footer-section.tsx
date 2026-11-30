import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

export function FooterSection() {
  return (
    <footer className="border-t border-[#1E293B] bg-[#0B0F19] text-[#E2E8F0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14 pb-10 sm:pt-16 sm:pb-12">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:gap-12 mb-12">
          <div className="col-span-2 sm:col-span-1 space-y-3.5">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#DB2777] to-[#7C3AED] text-xs font-bold text-white">
                H
              </span>
              <span className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#F8FAFC] tracking-tight">
                  HackHub
                </span>
                <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F472B6]">
                  Campus
                </span>
              </span>
            </Link>
            <p className="text-sm text-[#A1A19A] leading-relaxed">
              Where campus builders discover hackathons, form teams, and ship real ideas.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#F472B6] mb-4 uppercase tracking-wider">
              Platform
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  to="/hackathons"
                  className="inline-flex items-center gap-1 text-sm text-[#CBD5E1] hover:text-[#F472B6] transition-colors"
                >
                  Explore Hackathons
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </li>
              <li>
                <Link
                  to="/dashboard"
                  className="text-sm text-[#CBD5E1] hover:text-[#F472B6] transition-colors"
                >
                  Student Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#F472B6] mb-4 uppercase tracking-wider">
              Account
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  to="/login"
                  className="text-sm text-[#CBD5E1] hover:text-[#F472B6] transition-colors"
                >
                  Student Login
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  className="text-sm text-[#CBD5E1] hover:text-[#F472B6] transition-colors"
                >
                  Create Account
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#F472B6] mb-4 uppercase tracking-wider">
              Administration
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  to="/admin/login"
                  className="text-sm text-[#CBD5E1] hover:text-[#F472B6] transition-colors"
                >
                  Admin Access
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 pt-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="inline-flex items-center gap-2 text-xs text-[#A1A19A]">
            <span className="h-2 w-2 rounded-full bg-[#EC4899]" aria-hidden="true" />
            <span>HackHub Campus · University Innovation Platform</span>
          </div>
          <p className="text-xs text-[#A1A19A]">© 2026 HackHub Campus</p>
        </div>
      </div>
    </footer>
  );
}
