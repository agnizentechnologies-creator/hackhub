import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  rightElement?: React.ReactNode;
}

/**
 * Standardized labeled input with consistent height, focus ring, and validation states.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helperText, rightElement, id, required, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    return (
      <div className="space-y-1.5" role="group">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-primary leading-none"
          >
            {label}
            {required && (
              <span className="ml-0.5 text-danger" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            required={required}
            className={cn(
              "flex h-10 w-full rounded-lg border border-border bg-surface px-3.5 py-2 text-sm text-primary placeholder:text-secondary-text/70 transition-all duration-150 hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 focus-visible:border-accent focus-visible:shadow-xs disabled:cursor-not-allowed disabled:bg-muted/75 disabled:text-secondary-text/80 disabled:hover:border-border",
              Boolean(rightElement) && "pr-10",
              error && "border-danger hover:border-danger focus-visible:border-danger focus-visible:ring-danger/20",
              className,
            )}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              [error && `${inputId}-error`, helperText && !error && `${inputId}-helper`]
                .filter(Boolean)
                .join(" ") || undefined
            }
            {...props}
          />
          {rightElement && (
            <div className="absolute inset-y-0 right-0 flex items-center pr-2">
              {rightElement}
            </div>
          )}
        </div>
        {error && (
          <p id={`${inputId}-error`} className="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p id={`${inputId}-helper`} className="text-xs text-secondary-text">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);

Input.displayName = "Input";
