import * as React from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon: React.ElementType;
  title: string;
  description?: string;
  action?: React.ReactNode;
  tone?: "default" | "indigo" | "violet" | "emerald" | "amber" | "rose";
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<EmptyStateProps["tone"]>, string> = {
  default: "border-border bg-surface text-secondary-text",
  indigo: "border-indigo-200/80 bg-indigo-50 text-indigo-600",
  violet: "border-violet-200/80 bg-violet-50 text-violet-600",
  emerald: "border-emerald-200/80 bg-emerald-50 text-emerald-600",
  amber: "border-amber-200/80 bg-amber-50 text-amber-600",
  rose: "border-rose-200/80 bg-rose-50 text-rose-600",
};

/**
 * Compact, proportional empty state used across Student and Admin modules.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = "indigo",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2.5 text-center py-8 px-4",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-center justify-center w-11 h-11 rounded-xl border shadow-2xs",
          TONE_CLASSES[tone],
        )}
      >
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="space-y-1 max-w-sm">
        <h3 className="text-sm font-semibold text-primary">{title}</h3>
        {description && (
          <p className="text-xs text-secondary-text leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="mt-1.5">{action}</div>}
    </div>
  );
}
