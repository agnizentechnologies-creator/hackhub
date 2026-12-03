import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen, ShieldCheck, X } from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { ADMIN_NAV_ITEMS } from "./admin-nav";

export interface AdminSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  adminName: string;
  adminEmail: string;
  departmentName: string;
}

/**
 * Stable desktop left sidebar + responsive mobile drawer for the Department Admin Panel.
 */
export function AdminSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  adminName,
  adminEmail,
  departmentName,
}: AdminSidebarProps) {
  const location = useLocation();
  const isReducedMotion = useReducedMotion();
  const initials = getInitials(adminName, adminEmail);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseMobile();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return location.pathname === href;
    if (href === "/admin/hackathons/new") {
      return location.pathname === href;
    }
    return location.pathname.startsWith(href);
  };

  const renderNavLinks = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav aria-label="Admin navigation" className="flex-1 space-y-1 px-2.5 py-3 overflow-y-auto">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href, item.exact);
        return (
          <Link
            key={item.id}
            to={item.href}
            onClick={onNavigate}
            title={isCollapsed ? item.label : undefined}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium transition-colors",
              isCollapsed && "justify-center px-2",
              active
                ? "bg-accent-tint text-accent font-semibold border border-[#D6B4AA]"
                : "text-secondary-text hover:bg-muted hover:text-primary",
            )}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  const renderBottomProfile = (isCollapsed: boolean, onNavigate?: () => void) => (
    <div className="border-t border-border p-2.5">
      <Link
        to="/admin/settings#profile"
        onClick={onNavigate}
        title={isCollapsed ? `${adminName} · ${departmentName}` : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-md p-2 hover:bg-muted transition-colors",
          isCollapsed && "justify-center",
        )}
      >
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#D6B4AA] bg-accent-tint font-mono text-[11px] font-semibold text-accent">
          {initials}
        </span>
        {!isCollapsed && (
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-primary truncate">{adminName}</p>
            <p className="text-[11px] text-secondary-text truncate">{departmentName}</p>
          </div>
        )}
      </Link>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Admin sidebar"
        className={cn(
          "hidden lg:flex lg:flex-col lg:shrink-0 border-r border-border bg-surface sticky top-0 h-screen transition-[width] duration-200",
          collapsed ? "w-16" : "w-60",
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            "flex h-14 items-center border-b border-border px-3",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          {!collapsed && (
            <Link
              to="/admin"
              className="flex items-center gap-2 min-w-0 text-primary hover:text-primary"
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded bg-primary text-white">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 leading-tight">
                <span className="block text-xs font-semibold text-primary truncate">
                  HackHub Campus
                </span>
                <span className="block font-mono text-[10px] font-medium uppercase tracking-wider text-secondary-text">
                  Admin Console
                </span>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-secondary-text hover:bg-muted hover:text-primary transition-colors cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {renderNavLinks(collapsed)}
        {renderBottomProfile(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation drawer"
            className="fixed inset-0 z-50 lg:hidden flex"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: isReducedMotion ? 0 : 0.15 }}
              className="fixed inset-0 bg-black/45"
              onClick={onCloseMobile}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: isReducedMotion ? 0 : 0.2, ease: "easeOut" }}
              className="relative z-10 flex h-full w-64 max-w-[82vw] flex-col border-r border-border bg-surface shadow-lg"
            >
              <div className="flex h-14 items-center justify-between border-b border-border px-3.5">
                <Link
                  to="/admin"
                  onClick={onCloseMobile}
                  className="flex items-center gap-2 text-primary hover:text-primary"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-accent text-white">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <div className="leading-tight">
                    <span className="block text-xs font-semibold text-primary">
                      HackHub Campus
                    </span>
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-secondary-text">
                      Admin Panel
                    </span>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-secondary-text hover:bg-muted hover:text-primary"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {renderNavLinks(false, onCloseMobile)}
              {renderBottomProfile(false, onCloseMobile)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
