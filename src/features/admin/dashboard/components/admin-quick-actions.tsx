import { Link } from "react-router-dom";
import { ArrowRight, CalendarCheck, ClipboardCheck, PlusCircle, Trophy, Users } from "lucide-react";

const QUICK_ACTIONS = [
  {
    id: "create-hackathon",
    label: "Create Hackathon",
    description: "Publish or draft a new competition",
    href: "/admin/hackathons/new",
    icon: PlusCircle,
    iconClass: "border border-[#D6B4AA] bg-accent-tint text-accent",
  },
  {
    id: "daily-followup",
    label: "Weekly Follow-Up & PPT Status",
    description: "Check this week's student project & PPT logs",
    href: "/admin/participation?tab=followup",
    icon: CalendarCheck,
    iconClass: "border border-[#DFC295] bg-[#FBF2E3] text-[#7D4E17]",
  },
  {
    id: "manage-hackathons",
    label: "Manage Hackathons",
    description: "Update schedules and open status",
    href: "/admin/hackathons",
    icon: Trophy,
    iconClass: "border border-border bg-muted text-primary",
  },
  {
    id: "view-students",
    label: "Student Directory",
    description: "Inspect roster & export Excel / PDF",
    href: "/admin/students",
    icon: Users,
    iconClass: "border border-border bg-muted text-primary",
  },
  {
    id: "view-participation",
    label: "Participation Reports",
    description: "Download registered & daily logs (.xlsx / .pdf)",
    href: "/admin/participation",
    icon: ClipboardCheck,
    iconClass: "border border-[#A9CBB2] bg-[#EAF3EC] text-[#224B2D]",
  },
] as const;

/**
 * Compact vertical stack of administrative shortcuts for the rearranged Admin Overview.
 */
export function AdminQuickActions() {
  return (
    <section
      aria-labelledby="admin-quick-actions-heading"
      className="rounded-lg border border-border bg-surface shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] overflow-hidden h-full flex flex-col"
    >
      <div className="border-b border-border bg-muted/45 px-4 py-2.5">
        <h2
          id="admin-quick-actions-heading"
          className="font-mono text-xs font-medium uppercase tracking-wider text-primary"
        >
          Quick Actions
        </h2>
      </div>
      <div className="divide-y divide-dashed divide-border flex-1">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.id}
              to={action.href}
              className="group px-4 py-3 hover:bg-muted/35 transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded ${action.iconClass}`}>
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
