import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LoadingProps {
  text?: string;
  className?: string;
}

/**
 * Subtle loading indicator. Used while data is being fetched.
 */
export function Loading({ text = "Loading...", className }: LoadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 py-8 text-secondary-text",
        className,
      )}
    >
      <Loader2 className="w-6 h-6 animate-spin text-accent" aria-hidden="true" />
      <span className="text-sm">{text}</span>
    </div>
  );
}
