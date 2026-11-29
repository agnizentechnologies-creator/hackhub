import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useAdminAuth } from "@/features/auth/admin-auth-context";

/**
 * Department-scoped Admin Analytics page shell.
 */
export function AdminAnalyticsPage() {
  const { adminDepartment } = useAdminAuth();

  return (
    <section className="space-y-5">
      <PageHeader
        title="Campus Analytics"
        description={`Explore hackathon participation and student engagement for ${adminDepartment?.name ?? "your department"}.`}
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
          icon={BarChart3}
          tone="violet"
          title="No analytics data available."
          description={`Department engagement metrics and participation breakdowns for ${adminDepartment?.name ?? "this department"} will appear once registration data is connected.`}
        />
      </Card>
    </section>
  );
}
