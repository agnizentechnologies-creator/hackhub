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
      primary: "border-[#D6B4AA] bg-accent-tint text-accent",
      violet: "border-[#CBBFA8] bg-[#EDE5D5] text-primary",
      success: "border-[#A9CBB2] bg-[#EAF3EC] text-[#224B2D]",
      warning: "border-[#DFC295] bg-[#FBF2E3] text-[#7D4E17]",
      danger: "border-[#E0B1B1] bg-[#FAEDED] text-[#8F2020]",
    };

    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10.5px] font-medium leading-tight whitespace-nowrap",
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
