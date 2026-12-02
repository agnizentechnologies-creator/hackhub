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
      default: "border-border bg-muted text-secondary-text",
      primary: "border-[#C6D8EA] bg-accent-tint text-accent",
      violet: "border-[#D4CFC4] bg-[#F2EFE9] text-primary",
      success: "border-emerald-300/80 bg-emerald-50 text-emerald-800",
      warning: "border-amber-300/80 bg-amber-50 text-amber-800",
      danger: "border-rose-300/80 bg-rose-50 text-rose-800",
    };

    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap",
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
