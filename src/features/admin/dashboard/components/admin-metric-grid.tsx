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
  indigo: "border border-[#D6B4AA] bg-accent-tint text-accent",
  emerald: "border border-[#A9CBB2] bg-[#EAF3EC] text-[#224B2D]",
  violet: "border border-border bg-muted text-primary",
  amber: "border border-[#DFC295] bg-[#FBF2E3] text-[#7D4E17]",
};

export interface AdminMetricGridProps {
  metrics: readonly AdminMetricItem[];
}

/**
 * Vintage 2x2 administrative ledger metric cards.
 */
export function AdminMetricGrid({ metrics }: AdminMetricGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 h-full">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        const tone = metric.tone ?? "indigo";
        const iconClass = METRIC_ICON_CLASSES[tone];
        return (
          <div
            key={metric.id}
            className="rounded-lg border border-border bg-surface px-4 py-4 shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)] flex flex-col justify-between gap-3 hover:border-primary/35 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-secondary-text truncate">
                {metric.label}
              </span>
              <span
                className={cn(
                  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded",
                  iconClass,
                )}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="font-serif text-3xl font-medium text-primary tabular-nums leading-none">
                {metric.value !== null ? metric.value : "—"}
              </p>
              <p className="mt-1.5 text-[11px] text-secondary-text truncate">
                {metric.caption}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
