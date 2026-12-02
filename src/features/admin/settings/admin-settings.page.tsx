import { Bell, Globe, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useAdminAuth } from "@/features/auth/admin-auth-context";

/**
 * Admin Settings page structure.
 * Displays locked department ownership and administrative configuration sections.
 */
export function AdminSettingsPage() {
  const { adminProfile, adminDepartment, adminRole } = useAdminAuth();
  const adminName = adminProfile?.fullName || "Department Admin";
  const adminEmail = adminProfile?.email || "";
  const roleLabel =
    adminRole === "super_admin"
      ? "Super Admin"
      : adminRole === "moderator"
      ? "Moderator"
      : "Department Admin";
  const departmentLabel = adminDepartment
    ? `${adminDepartment.name} (${adminDepartment.code})`
    : "Unassigned";

  return (
    <section className="space-y-5">
      <PageHeader
        title="Admin Settings"
        description="Configure administrative preferences and portal settings."
        badge={
          adminDepartment ? (
            <Badge variant="default">{adminDepartment.name}</Badge>
          ) : undefined
        }
        className="mb-0"
      />

      <div className="space-y-4 max-w-3xl">
        <Card id="profile" padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-accent" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-primary">
                Administrator Profile
              </h2>
            </div>
            <Badge variant="primary">{roleLabel}</Badge>
          </div>

          <dl className="divide-y divide-border px-5 text-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-3">
              <dt className="text-xs text-secondary-text">Full Name</dt>
              <dd className="text-xs font-medium text-primary">{adminName}</dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-3">
              <dt className="text-xs text-secondary-text">Administrator Email</dt>
              <dd className="text-xs font-medium text-primary">{adminEmail}</dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-3">
              <dt className="text-xs text-secondary-text">Assigned Department</dt>
              <dd className="text-xs font-medium text-primary">
                {departmentLabel} · Locked
              </dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-3">
              <dt className="text-xs text-secondary-text">Department Scope</dt>
              <dd className="text-xs text-secondary-text">
                Cannot be switched through profile settings
              </dd>
            </div>
          </dl>
        </Card>

        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-accent" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-primary">
                Department Governance &amp; Isolation
              </h2>
            </div>
            <Badge variant="success">Enforced via RLS</Badge>
          </div>
          <div className="px-5 py-4 text-xs text-secondary-text leading-relaxed">
            Hackathons, student directories, team rosters, and Excel participation exports are isolated to{" "}
            <span className="font-medium text-primary">
              {adminDepartment?.name ?? "your department"}
            </span>{" "}
            using row-level database security. Department assignment is locked at the account level.
          </div>
        </Card>

        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-accent" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-primary">
                Portal Session Isolation
              </h2>
            </div>
            <Badge variant="primary">Active</Badge>
          </div>
          <div className="px-5 py-4 text-xs text-secondary-text leading-relaxed">
            The Admin Console (<code className="font-mono text-primary">/admin</code>) maintains its own authenticated session separate from the Student Portal, preventing cross-tab session interference while managing competitions.
          </div>
        </Card>
      </div>
    </section>
  );
}
