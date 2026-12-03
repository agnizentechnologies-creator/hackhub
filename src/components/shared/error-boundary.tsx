import * as React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  portalLabel?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Portal-level React Error Boundary preventing unhandled UI exceptions from
 * rendering a blank screen or leaking internal stack details in production.
 */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error("[HackHub:ErrorBoundary]", error, info.componentStack);
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
          <div
            role="alert"
            className="w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-[3px_3px_0px_0px_rgba(35,31,32,0.09)] space-y-4"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#E0B1B1] bg-[#FAEDED] text-danger">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="font-mono text-[11px] uppercase tracking-wider text-accent">
                  {this.props.portalLabel ?? "HackHub Campus"}
                </p>
                <h1 className="font-serif text-xl font-medium text-primary">
                  Something interrupted this view
                </h1>
                <p className="text-xs text-secondary-text leading-relaxed">
                  An unexpected interface error occurred. Reloading the page restores a clean session without affecting saved records.
                </p>
              </div>
            </div>
            <div className="flex justify-end border-t border-border pt-3">
              <Button type="button" size="sm" onClick={this.handleReload}>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Reload Portal
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
