import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
}

/**
 * Standardized page heading used consistently across Student and Admin pages.
 */
export function PageHeader({
  title,
  description,
  badge,
  action,
  meta,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-2 mb-6",
        className,
      )}
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-serif text-2xl sm:text-[28px] font-medium text-primary tracking-[-0.02em] leading-tight">
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="text-sm text-secondary-text max-w-2xl leading-relaxed">{description}</p>
        )}
      </div>
      {(action || meta) && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {meta}
          {action}
        </div>
      )}
    </header>
  );
}
