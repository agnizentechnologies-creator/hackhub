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
              className="group rounded-lg border border-border bg-surface px-3.5 py-3 hover:border-[#DB2777]/50 hover:bg-muted/30 transition-all duration-150 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${action.iconClass}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-primary group-hover:text-accent transition-colors">
                    {action.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-secondary-text line-clamp-1">
                    {action.description}
                  </p>
                </div>
              </div>
              <ArrowRight
                className="w-3.5 h-3.5 shrink-0 text-secondary-text group-hover:text-accent group-hover:translate-x-0.5 transition-all"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
