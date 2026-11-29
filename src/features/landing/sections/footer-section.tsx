import { Link } from "react-router-dom";

export function FooterSection() {
  return (
    <footer className="border-t border-border bg-surface pt-16 pb-12 sm:pt-20 sm:pb-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:gap-12 mb-12">
          <div className="col-span-2 sm:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <span className="font-semibold text-primary tracking-tight">HackHub</span>
              <span className="text-xs text-secondary-text">Campus</span>
            </div>
            <p className="text-sm text-secondary-text">
              A minimal platform for students to discover hackathons, manage
              participation, and track achievements.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-primary mb-4 uppercase tracking-wider">
              Platform
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  to="/hackathons"
                  className="text-sm text-secondary-text hover:text-primary transition-colors"
                >
                  Explore Hackathons
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-primary mb-4 uppercase tracking-wider">
              Account
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  to="/login"
                  className="text-sm text-secondary-text hover:text-primary transition-colors"
                >
                  Student Login
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  className="text-sm text-secondary-text hover:text-primary transition-colors"
                >
                  Create Account
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-primary mb-4 uppercase tracking-wider">
              Admin
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  to="/admin/login"
                  className="text-sm text-secondary-text hover:text-primary transition-colors"
                >
                  Admin Access
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border pt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-xs text-secondary-text">
            HackHub Campus. Built for student builders.
          </p>
          <div className="flex items-center gap-4 text-xs text-secondary-text">
            <p className="text-xs text-secondary-text">© 2026 HackHub Campus</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
