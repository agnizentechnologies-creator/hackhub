import * as React from "react";
import { cn } from "@/lib/utils";

export interface DropdownItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "default" | "danger";
  dividerBefore?: boolean;
}

export interface DropdownProps {
  items: DropdownItem[];
  children: React.ReactElement<{
    onClick?: React.MouseEventHandler;
    "aria-expanded"?: boolean;
    "aria-haspopup"?: boolean | "menu";
  }>;
  align?: "start" | "end";
  header?: React.ReactNode;
  menuClassName?: string;
}

/**
 * Accessible anchored dropdown menu with refined spacing and keyboard navigation.
 */
export function Dropdown({
  items,
  children,
  align = "end",
  header,
  menuClassName,
}: DropdownProps) {
  const [open, setOpen] = React.useState(false);
  const [highlighted, setHighlighted] = React.useState(-1);
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const close = React.useCallback(() => {
    setOpen(false);
    setHighlighted(-1);
  }, []);

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        close();
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, close]);

  React.useEffect(() => {
    if (open) {
      menuRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  const handleMenuKeyDown = (event: React.KeyboardEvent) => {
    if (items.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlighted((prev) => (prev + 1) % items.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((prev) => (prev - 1 + items.length) % items.length);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const item = items[highlighted];
      if (item && !item.disabled) {
        item.onClick?.();
        close();
      }
    }
  };

  const handleItemClick = (item: DropdownItem) => {
    if (item.disabled) return;
    item.onClick?.();
    close();
  };

  const trigger = React.cloneElement(children, {
    onClick: (event: React.MouseEvent) => {
      children.props.onClick?.(event);
      setOpen((prev) => !prev);
    },
    "aria-expanded": open,
    "aria-haspopup": "menu",
  });

  return (
    <div ref={wrapperRef} className="relative inline-flex items-center">
      {trigger}
      {open && (
        <div
          ref={menuRef}
          tabIndex={-1}
          role="menu"
          onKeyDown={handleMenuKeyDown}
          className={cn(
            "absolute top-full z-50 mt-2 w-60 rounded-xl border border-border bg-surface shadow-md ring-1 ring-black/5 py-1.5 focus:outline-none",
            align === "end" ? "right-0" : "left-0",
            menuClassName,
          )}
        >
          {header && (
            <div className="border-b border-border px-3.5 py-2.5 mb-1">
              {header}
            </div>
          )}
          <div className="px-1 space-y-0.5">
            {items.map((item, index) => (
              <React.Fragment key={item.id}>
                {item.dividerBefore && (
                  <div className="my-1.5 border-t border-border" role="separator" />
                )}
                <button
                  role="menuitem"
                  type="button"
                  disabled={item.disabled}
                  aria-disabled={item.disabled}
                  onClick={() => handleItemClick(item)}
                  onMouseMove={() => setHighlighted(index)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-left transition-colors cursor-pointer",
                    item.disabled
                      ? "text-secondary-text opacity-50 cursor-not-allowed"
                      : item.variant === "danger"
                      ? highlighted === index
                        ? "bg-danger/10 text-danger"
                        : "text-danger hover:bg-danger/10"
                      : highlighted === index
                      ? "bg-muted text-primary"
                      : "text-primary hover:bg-muted",
                  )}
                >
                  {item.icon && (
                    <span
                      className={cn(
                        "shrink-0",
                        item.variant === "danger"
                          ? "text-danger"
                          : "text-secondary-text",
                      )}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                  )}
                  <span>{item.label}</span>
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
