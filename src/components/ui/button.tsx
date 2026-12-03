import * as React from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none";

const BUTTON_VARIANTS = {
  primary:
    "bg-accent text-white border border-[#6E2C20] font-semibold hover:bg-accent-hover active:bg-[#572117] focus-visible:ring-accent focus-visible:ring-offset-surface shadow-[2px_2px_0px_0px_rgba(35,31,32,0.14)]",
  secondary:
    "bg-surface text-primary border border-border hover:bg-muted/80 hover:border-primary/40 active:bg-muted focus-visible:ring-accent focus-visible:ring-offset-surface shadow-[2px_2px_0px_0px_rgba(35,31,32,0.06)]",
  outline:
    "bg-transparent text-primary border border-border hover:bg-muted/70 hover:border-primary/45 active:bg-muted focus-visible:ring-accent focus-visible:ring-offset-background",
  ghost:
    "text-secondary-text hover:text-primary hover:bg-muted/80 active:bg-muted focus-visible:ring-accent focus-visible:ring-offset-surface",
  danger:
    "bg-danger text-white border border-[#7F1D1D] hover:bg-danger/90 active:bg-danger/85 focus-visible:ring-danger focus-visible:ring-offset-surface shadow-[2px_2px_0px_0px_rgba(35,31,32,0.12)]",
} as const;

const BUTTON_SIZES = {
  sm: "h-8 px-3.5 text-xs rounded-md",
  md: "h-10 px-4 text-sm rounded-md",
  lg: "h-11 px-6 text-sm rounded-md",
} as const;

/**
 * Shared button class builder for `<button>` and external `<a>` actions.
 */
export function getButtonClassName({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: NonNullable<ButtonProps["variant"]>;
  size?: NonNullable<ButtonProps["size"]>;
  className?: string;
} = {}): string {
  return cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className);
}

/**
 * Standardized interactive button across HackHub Campus.
 * Accessible by default: disabled state, aria-busy while loading, crisp focus ring.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      children,
      disabled,
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        className={getButtonClassName({ variant, size, className })}
        disabled={disabled || isLoading}
        aria-busy={isLoading}
        {...props}
      >
        {isLoading && (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        )}
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";
