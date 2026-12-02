import * as React from "react";
import { motion } from "framer-motion";
import { CheckCircle, AlertCircle, AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ColorVariant, ToastItem } from "@/types";

const TOAST_LIMIT = 5;
const TOAST_DEFAULT_DURATION = 4000;

interface ToastState {
  toasts: ToastItem[];
}

interface ToastAction extends Omit<ToastItem, "id"> {}

const toastListeners: Array<(state: ToastState) => void> = [];

let state: ToastState = { toasts: [] };

function notify() {
  toastListeners.forEach((listener) => listener(state));
}

function generateId() {
  return crypto.randomUUID();
}

export function useToast() {
  const [listenerState, setListenerState] = React.useState<ToastState>(state);

  React.useEffect(() => {
    toastListeners.push(setListenerState);
    return () => {
      const index = toastListeners.indexOf(setListenerState);
      if (index > -1) toastListeners.splice(index, 1);
    };
  }, []);

  const dismiss = React.useCallback((id: string) => {
    state = { toasts: state.toasts.filter((t) => t.id !== id) };
    notify();
  }, []);

  const toast = React.useCallback(
    ({ title, description, variant = "default", duration = TOAST_DEFAULT_DURATION }: ToastAction) => {
      const id = generateId();
      const newToast: ToastItem = { id, title, description, variant, duration };

      state = { toasts: [...state.toasts, newToast].slice(0, TOAST_LIMIT) };
      notify();

      if (duration > 0) {
        setTimeout(() => {
          dismiss(id);
        }, duration);
      }

      return id;
    },
    [dismiss],
  );

  return { toast, dismiss, toasts: listenerState.toasts };
}

const VARIANT_ICONS: Record<ColorVariant, React.ElementType> = {
  default: Info,
  primary: Info,
  violet: Info,
  success: CheckCircle,
  warning: AlertTriangle,
  danger: AlertCircle,
};

const VARIANT_CLASSES: Record<ColorVariant, string> = {
  default: "border-border bg-surface text-primary",
  primary: "border-indigo-200 bg-indigo-50 text-indigo-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  danger: "border-rose-200 bg-rose-50 text-rose-700",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function ToastContainer({ className }: { className?: string }) {
  const { toasts, dismiss } = useToast();

  return (
    <div
      className={cn(
        "fixed top-5 right-5 z-50 flex flex-col gap-2 pointer-events-none",
        className,
      )}
    >
      {toasts.map((toast) => {
        const Icon = VARIANT_ICONS[toast.variant ?? "default"];
        return (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={cn(
              "pointer-events-auto flex w-full max-w-xs items-center gap-3 rounded-lg border bg-surface px-4 py-3 shadow-sm transition-all",
              VARIANT_CLASSES[toast.variant ?? "default"],
            )}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              {toast.title && (
                <h4 className="text-sm font-semibold">{toast.title}</h4>
              )}
              {toast.description && (
                <p className="text-xs text-secondary-text">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="ml-auto rounded-md p-1 text-secondary-text hover:text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
              aria-label="Dismiss notification"
            >
              <span className="sr-only">Dismiss</span>
              <span aria-hidden="true">×</span>
            </button>
          </motion.div>
        );
      })}
    </div>
  );
}
