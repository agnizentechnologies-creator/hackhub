import { Bell } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useAdminAuth } from "@/features/auth/admin-auth-context";

/**
 * Department-scoped Admin Notifications & Announcements page shell.
 */
export function AdminNotificationsPage() {
  const { adminDepartment } = useAdminAuth();

  return (
    <section className="space-y-5">
      <PageHeader
        title="Notifications & Announcements"
        description={`Manage announcements and updates for ${adminDepartment?.name ?? "your department"} students.`}
        badge={
          adminDepartment ? (
            <Badge variant="default">{adminDepartment.name}</Badge>
          ) : undefined
        }
        className="mb-0"
      />

      <Card padding="none">
        <EmptyState
          className="py-10"
          icon={Bell}
          tone="amber"
          title="No notifications available."
          description={`Announcements and competition updates scoped to ${adminDepartment?.name ?? "your department"} will appear here.`}
        />
      </Card>
    </section>
  );
}
