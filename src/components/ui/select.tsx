import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  placeholder?: string;
  options: readonly SelectOption[] | readonly string[];
}

/**
 * Standardized labeled select control matching Input height and validation styling.
 */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      placeholder,
      options,
      id,
      required,
      value,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;

    const normalizedOptions: SelectOption[] = options.map((opt) =>
      typeof opt === "string" ? { value: opt, label: opt } : opt,
    );

    const isPlaceholderSelected = value === "";

    return (
      <div className="space-y-1.5" role="group">
        {label && (
          <label
            htmlFor={selectId}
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
        <div className="relative group/select">
          <select
            ref={ref}
            id={selectId}
            required={required}
            value={value}
            className={cn(
              "flex h-10 w-full appearance-none rounded-lg border border-border bg-surface pl-3.5 pr-9 py-2 text-sm text-primary transition-all duration-150 hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 focus-visible:border-accent focus-visible:shadow-xs disabled:cursor-not-allowed disabled:bg-muted/75 disabled:text-secondary-text/80 disabled:hover:border-border cursor-pointer",
              isPlaceholderSelected && "text-secondary-text/70",
              error && "border-danger hover:border-danger focus-visible:border-danger focus-visible:ring-danger/20",
              className,
            )}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              [error && `${selectId}-error`, helperText && !error && `${selectId}-helper`]
                .filter(Boolean)
                .join(" ") || undefined
            }
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {normalizedOptions.map((option) => (
              <option key={option.value} value={option.value} className="text-primary">
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-text transition-colors group-hover/select:text-primary"
            aria-hidden="true"
          />
        </div>
        {error && (
          <p id={`${selectId}-error`} className="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p id={`${selectId}-helper`} className="text-xs text-secondary-text">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);

Select.displayName = "Select";
