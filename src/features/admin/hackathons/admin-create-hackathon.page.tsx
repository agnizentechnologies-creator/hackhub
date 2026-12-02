import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loading } from "@/components/ui/loading";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import {
  useAdminDepartmentHackathon,
  useAdminHackathonMutations,
} from "@/features/hackathons/use-admin-hackathons";
import type { HackathonWriteInput } from "@/features/hackathons/types";
import { HackathonForm } from "./components/hackathon-form";

/**
 * Create & Edit Department Hackathon page (`/admin/hackathons/new` and `/admin/hackathons/:id/edit`).
 */
export function AdminCreateHackathonPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { adminDepartment } = useAdminAuth();
  const isEditMode = Boolean(id);

  const { data: existingHackathon, isLoading, error } = useAdminDepartmentHackathon(id);
  const { createMutation, updateMutation } = useAdminHackathonMutations();

  if (!adminDepartment) {
    return null;
  }

  if (isEditMode && isLoading) {
    return <Loading text="Loading department hackathon..." />;
  }

  if (isEditMode && (error || !existingHackathon)) {
    return (
      <Card padding="lg" className="space-y-3 max-w-xl">
        <h1 className="text-lg font-semibold text-primary">
          Hackathon unavailable
        </h1>
        <p className="text-sm text-secondary-text">
          {error instanceof Error
            ? error.message
            : "This hackathon was not found or belongs to another department."}
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => navigate("/admin/hackathons")}
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Hackathon Management
        </Button>
      </Card>
    );
  }

  const handleSave = async (input: HackathonWriteInput) => {
    if (isEditMode && id) {
      await updateMutation.mutateAsync({ id, input });
    } else {
      await createMutation.mutateAsync(input);
    }
    navigate("/admin/hackathons");
  };

  return (
    <section className="space-y-6">
      <PageHeader
        title={isEditMode ? "Edit Hackathon" : "Create Hackathon"}
        description={
          isEditMode
            ? `Update competition details for ${adminDepartment.name}.`
            : `Create and publish a competition for ${adminDepartment.name}.`
        }
        badge={<Badge variant="default">{adminDepartment.name}</Badge>}
        action={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate("/admin/hackathons")}
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Hackathons
          </Button>
        }
        className="mb-0"
      />

      <HackathonForm
        key={existingHackathon?.id ?? "new"}
        department={adminDepartment}
        initialHackathon={existingHackathon ?? null}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onSave={handleSave}
        onCancel={() => navigate("/admin/hackathons")}
      />
    </section>
  );
}
