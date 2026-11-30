import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bell,
  ChevronDown,
  ClipboardList,
  GraduationCap,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { Button } from "../ui/button";
import { Dropdown, type DropdownItem } from "../ui/dropdown";
import { useStudentAuth } from "@/features/auth/student-auth-context";
import { useAdminAuth } from "@/features/auth/admin-auth-context";
import { useStudentActivity } from "@/features/dashboard/use-student-activity";

const PUBLIC_NAV_LINKS = [
  { href: "/hackathons", label: "Explore" },
  { href: "/#how-it-works", label: "How It Works" },
];

const STUDENT_NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/hackathons", label: "Explore Hackathons" },
  { href: "/dashboard#participation", label: "My Tracking" },
];

export function Navbar() {
  const [isOpen, setIsOpen] = React.useState(false);
  const isReducedMotion = useReducedMotion();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, profile, signOut } = useStudentAuth();
  const { isAdminAuthenticated } = useAdminAuth();
  const isStudentSignedIn = isAuthenticated && !isAdminAuthenticated;
  const { unreadCount } = useStudentActivity(isStudentSignedIn);

  const navLinks = isStudentSignedIn ? STUDENT_NAV_LINKS : PUBLIC_NAV_LINKS;

  const isActive = (href: string) => {
    const [pathPart, hashPart] = href.split("#");
    if (hashPart) {
      return location.pathname === pathPart && location.hash === `#${hashPart}`;
    }
    return location.pathname === pathPart && !location.hash;
  };

  const toggle = () => setIsOpen((prev) => !prev);
  const close = () => setIsOpen(false);

  const handleLogout = async () => {
    close();
    try {
      await signOut();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const studentName = profile?.fullName || user?.email?.split("@")[0] || "Student";
  const studentEmail = profile?.collegeEmail || user?.email || "";
  const initials = getInitials(profile?.fullName, user?.email);

  const profileMenuItems: DropdownItem[] = [
    {
      id: "my-profile",
      label: "My Profile",
      icon: <User className="w-4 h-4" />,
      onClick: () => navigate("/dashboard#profile"),
    },
    {
      id: "academic-details",
      label: "Academic Details",
      icon: <GraduationCap className="w-4 h-4" />,
      onClick: () => navigate("/dashboard?editProfile=1"),
    },
    {
      id: "my-tracking",
      label: "My Tracking",
      icon: <ClipboardList className="w-4 h-4" />,
      onClick: () => navigate("/dashboard#participation"),
    },
    {
      id: "logout",
      label: "Logout",
      icon: <LogOut className="w-4 h-4" />,
      variant: "danger",
      dividerBefore: true,
      onClick: handleLogout,
    },
  ];

  return (
    <nav className="sticky top-0 z-40 border-b border-border bg-[#F8FAFC]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand */}
        <Link
          to={isStudentSignedIn ? "/dashboard" : "/"}
          className="group flex items-center gap-2.5 text-primary hover:text-primary shrink-0 rounded-lg"
          aria-label="HackHub Campus home"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#DB2777] to-[#7C3AED] text-xs font-bold text-white transition-transform duration-150 group-hover:scale-105">
            H
          </span>
          <span className="flex items-center gap-2">
            <span className="text-sm font-bold text-primary tracking-tight">
              HackHub
            </span>
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
              Campus
            </span>
          </span>
        </Link>

        {/* Center: Primary Navigation */}
        <div className="hidden md:flex items-center gap-1 rounded-full border border-border bg-surface p-1 text-sm">
          {navLinks.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                to={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-4 py-1.5 text-xs font-medium transition-all duration-150",
                  active
                    ? "bg-[#FCE7F3] text-[#9D174D] font-semibold"
                    : "text-secondary-text hover:text-primary hover:bg-muted/70",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* Right: Session Controls */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          {isAdminAuthenticated ? (
            <Link to="/admin">
              <Button variant="secondary" size="sm">
                <ShieldCheck className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                Admin Panel
              </Button>
            </Link>
          ) : isStudentSignedIn ? (
            <>
              <button
                type="button"
                onClick={() => navigate("/dashboard#notifications")}
                className={cn(
                  "relative inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer",
                  location.hash === "#notifications"
                    ? "bg-muted text-primary"
                    : "text-secondary-text hover:bg-muted hover:text-primary",
                )}
                aria-label={
                  unreadCount > 0
                    ? `Notifications (${unreadCount} unread)`
                    : "Notifications"
                }
                title="Notifications"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span
                    className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#EC4899] ring-2 ring-surface"
                    aria-hidden="true"
                  />
                )}
              </button>

              <Dropdown
                items={profileMenuItems}
                align="end"
                header={
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-primary truncate">
                      {studentName}
                    </p>
                    {studentEmail && (
                      <p className="text-[11px] text-secondary-text truncate">
                        {studentEmail}
                      </p>
                    )}
                  </div>
                }
              >
                <button
                  type="button"
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-surface pl-1.5 pr-3 text-xs font-medium text-primary hover:border-primary/35 hover:bg-muted/50 transition-all duration-150 cursor-pointer"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0B0F19] text-[11px] font-semibold text-[#F472B6]">
                    {initials}
                  </span>
                  <span className="max-w-[130px] truncate">{studentName}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-secondary-text" aria-hidden="true" />
                </button>
              </Dropdown>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-full px-3.5 py-1.5 text-xs font-medium text-secondary-text hover:text-primary hover:bg-muted/70 transition-colors"
              >
                Sign in
              </Link>
              <Link to="/signup">
                <Button variant="primary" size="sm" className="rounded-full">
                  Create Account
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Actions & Menu Toggle */}
        <div className="flex md:hidden items-center gap-1">
          {isStudentSignedIn && (
            <button
              type="button"
              onClick={() => {
                close();
                navigate("/dashboard#notifications");
              }}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-secondary-text hover:bg-muted hover:text-primary"
              aria-label={
                unreadCount > 0
                  ? `Notifications (${unreadCount} unread)`
                  : "Notifications"
              }
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  className="absolute top-2 right-2 h-2 w-2 rounded-full bg-accent ring-2 ring-surface"
                  aria-hidden="true"
                />
              )}
            </button>
          )}
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-primary hover:bg-muted"
            onClick={toggle}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
          >
            {isOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="sr-only">{isOpen ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: isReducedMotion ? 0 : 0.16 }}
            className="md:hidden border-t border-border bg-surface overflow-hidden"
          >
            <div className="px-4 py-3 space-y-3">
              <div className="flex flex-col gap-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    to={link.href}
                    onClick={close}
                    className={cn(
                      "block px-3 py-2 text-sm rounded-md transition-colors",
                      isActive(link.href)
                        ? "bg-muted text-primary font-medium"
                        : "text-secondary-text hover:bg-muted hover:text-primary",
                    )}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>

              <div className="border-t border-border pt-3 flex flex-col gap-1">
                {isAdminAuthenticated ? (
                  <Link
                    to="/admin"
                    onClick={close}
                    className="flex items-center justify-center gap-2 w-full px-3 py-2 text-sm font-medium rounded-md border border-border bg-background text-primary hover:bg-muted"
                  >
                    <ShieldCheck className="w-4 h-4 text-accent" aria-hidden="true" />
                    Admin Panel
                  </Link>
                ) : isStudentSignedIn ? (
                  <>
                    <div className="px-3 py-1.5">
                      <p className="text-sm font-medium text-primary truncate">{studentName}</p>
                      {studentEmail && (
                        <p className="text-xs text-secondary-text truncate">{studentEmail}</p>
                      )}
                    </div>
                    <Link
                      to="/dashboard#profile"
                      onClick={close}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm rounded-md text-secondary-text hover:bg-muted hover:text-primary"
                    >
                      <User className="w-4 h-4" aria-hidden="true" />
                      My Profile
                    </Link>
                    <Link
                      to="/dashboard?editProfile=1"
                      onClick={close}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm rounded-md text-secondary-text hover:bg-muted hover:text-primary"
                    >
                      <GraduationCap className="w-4 h-4" aria-hidden="true" />
                      Academic Details
                    </Link>
                    <Link
                      to="/dashboard#notifications"
                      onClick={close}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm rounded-md text-secondary-text hover:bg-muted hover:text-primary"
                    >
                      <Bell className="w-4 h-4" aria-hidden="true" />
                      Notifications
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex w-full items-center gap-2.5 px-3 py-2 text-sm rounded-md text-left text-danger hover:bg-danger/10 transition-colors"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={close}
                      className="block px-3 py-2 text-sm rounded-md text-secondary-text hover:bg-muted hover:text-primary transition-colors"
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/signup"
                      onClick={close}
                      className="block w-full px-3 py-2 text-sm font-medium rounded-md text-center bg-accent text-white hover:bg-accent-hover transition-colors"
                    >
                      Create Account
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
