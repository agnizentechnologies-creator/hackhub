import type { ElementType } from "react";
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

const METRIC_BORDER_ACCENTS: Record<NonNullable<AdminMetricItem["tone"]>, string> = {
  indigo: "border-l-indigo-500",
  emerald: "border-l-emerald-500",
  violet: "border-l-violet-500",
  amber: "border-l-amber-500",
};

export interface AdminMetricGridProps {
  metrics: readonly AdminMetricItem[];
}

/**
 * Standardized 4-column administrative summary metric strip with equal-height cards.
 */
export function AdminMetricGrid({ metrics }: AdminMetricGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        const tone = metric.tone ?? "indigo";
        const iconClass = METRIC_ICON_CLASSES[tone];
        const borderAccent = METRIC_BORDER_ACCENTS[tone];
        return (
          <div
            key={metric.id}
            className={cn(
              "rounded-lg border border-border border-l-[3px] bg-surface px-4 py-3 flex flex-col justify-between gap-2 hover:border-primary/25 transition-colors",
              borderAccent,
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary-text truncate">
                {metric.label}
              </span>
              <span
                className={cn(
                  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                  iconClass,
                )}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-2xl font-bold text-primary tabular-nums leading-none tracking-tight">
                {metric.value !== null ? metric.value : "—"}
              </p>
              <p className="mt-1 text-[11px] text-secondary-text truncate">
                {metric.caption}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
