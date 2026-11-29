import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

/**
 * Standardized labeled textarea matching Input and Select styling.
 */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helperText, id, required, rows = 4, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;

    return (
      <div className="space-y-1.5" role="group">
        {label && (
          <label
            htmlFor={textareaId}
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
        <textarea
          ref={ref}
          id={textareaId}
          required={required}
          rows={rows}
          className={cn(
            "flex w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-primary placeholder:text-secondary-text/70 transition-all duration-150 hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 focus-visible:border-accent focus-visible:shadow-xs disabled:cursor-not-allowed disabled:bg-muted/75 disabled:text-secondary-text/80 disabled:hover:border-border",
            error && "border-danger hover:border-danger focus-visible:border-danger focus-visible:ring-danger/20",
            className,
          )}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [error && `${textareaId}-error`, helperText && !error && `${textareaId}-helper`]
              .filter(Boolean)
              .join(" ") || undefined
          }
          {...props}
        />
        {error && (
          <p id={`${textareaId}-error`} className="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p id={`${textareaId}-helper`} className="text-xs text-secondary-text">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);

Textarea.displayName = "Textarea";
