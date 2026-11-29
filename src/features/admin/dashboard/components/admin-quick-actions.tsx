import { Link } from "react-router-dom";
import { ArrowRight, ClipboardCheck, PlusCircle, Trophy, Users } from "lucide-react";

const QUICK_ACTIONS = [
  {
    id: "create-hackathon",
    label: "Create Hackathon",
    description: "Set up a new campus competition",
    href: "/admin/hackathons/new",
    icon: PlusCircle,
    iconClass: "bg-indigo-50 text-indigo-600",
  },
  {
    id: "manage-hackathons",
    label: "Manage Hackathons",
    description: "Review competition statuses and schedules",
    href: "/admin/hackathons",
    icon: Trophy,
    iconClass: "bg-amber-50 text-amber-600",
  },
  {
    id: "view-students",
    label: "View Students",
    description: "Inspect student academic directory",
    href: "/admin/students",
    icon: Users,
    iconClass: "bg-violet-50 text-violet-600",
  },
  {
    id: "view-participation",
    label: "View Participation",
    description: "Monitor registrations and teams",
    href: "/admin/participation",
    icon: ClipboardCheck,
    iconClass: "bg-emerald-50 text-emerald-600",
  },
] as const;

/**
 * Administrative shortcut bar linking to core management sections.
 */
export function AdminQuickActions() {
  return (
    <section aria-labelledby="admin-quick-actions-heading" className="space-y-3">
      <h2
        id="admin-quick-actions-heading"
        className="text-xs font-semibold uppercase tracking-wider text-secondary-text"
      >
        Quick Actions
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.id}
              to={action.href}
              className="group rounded-xl border border-border bg-surface p-4 shadow-sm hover:border-primary/20 hover:shadow-md transition-all duration-150 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${action.iconClass}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-primary group-hover:text-accent transition-colors">
                    {action.label}
                  </p>
                  <p className="mt-0.5 text-xs text-secondary-text line-clamp-1">
                    {action.description}
                  </p>
                </div>
              </div>
              <ArrowRight
                className="w-4 h-4 shrink-0 text-secondary-text group-hover:text-accent group-hover:translate-x-0.5 transition-all mt-0.5"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
