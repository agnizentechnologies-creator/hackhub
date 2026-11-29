import * as React from "react";
import { cn } from "@/lib/utils";
import type { ColorVariant } from "@/types";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: ColorVariant;
}

/**
 * Compact status/label indicator with restrained borders and typography.
 */
export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", children, ...props }, ref) => {
    const variants: Record<ColorVariant, string> = {
      default: "border-border bg-muted/80 text-secondary-text",
      primary: "border-indigo-200/80 bg-indigo-50 text-indigo-700",
      violet: "border-violet-200/80 bg-violet-50 text-violet-700",
      success: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
      warning: "border-amber-200/80 bg-amber-50 text-amber-700",
      danger: "border-rose-200/80 bg-rose-50 text-rose-700",
    };

    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap",
          variants[variant],
          className,
        )}
        {...props}
      >
        {children}
      </span>
    );
  },
);

Badge.displayName = "Badge";
