import type { ElementType } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface AdminMetricItem {
  id: string;
  label: string;
  value: number | null;
  caption: string;
  icon: ElementType;
  tone?: "indigo" | "emerald" | "violet" | "amber";
}

const METRIC_ICON_CLASSES: Record<NonNullable<AdminMetricItem["tone"]>, string> = {
  indigo: "bg-indigo-50 text-indigo-600",
  emerald: "bg-emerald-50 text-emerald-600",
  violet: "bg-violet-50 text-violet-600",
  amber: "bg-amber-50 text-amber-600",
};

export interface AdminMetricGridProps {
  metrics: readonly AdminMetricItem[];
}

/**
 * Standardized 4-column administrative summary metric strip with equal-height cards.
 */
export function AdminMetricGrid({ metrics }: AdminMetricGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        const iconClass = METRIC_ICON_CLASSES[metric.tone ?? "indigo"];
        return (
          <Card
            key={metric.id}
            padding="sm"
            className="h-full flex flex-col justify-between gap-3 hover:border-primary/20 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-secondary-text">
                {metric.label}
              </span>
              <span
                className={cn(
                  "inline-flex h-8 w-8 items-center justify-center rounded-lg",
                  iconClass,
                )}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-2xl font-semibold text-primary tabular-nums leading-none">
                {metric.value !== null ? metric.value : "—"}
              </p>
              <p className="mt-1.5 text-[11px] text-secondary-text">
                {metric.caption}
              </p>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
