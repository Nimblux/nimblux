"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Bookmark,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Code,
  Compass,
  Flame,
  Gift,
  GraduationCap,
  Home,
  Images,
  Info,
  Layers,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  User as UserIcon,
  X,
} from "lucide-react";
import NimbluxLogo, { NimbluxIcon } from "@/components/common/NimbluxLogo";
import UserAvatar from "@/components/common/UserAvatar";
import ThemeSwitcher from "@/components/theme/ThemeSwitcher";
import CommandSearchDialog from "@/components/search/CommandSearchDialog";
import { useClientSession } from "@/components/common/SessionAndBookmarkProvider";
import OrganizerNavbar from "./OrganizerNavbar";
import { captureReferralCodeFromUrl } from "@/lib/referral-code";
import Footer from "./Footer";
import {
  PUBLIC_CATEGORY_NAV,
  PUBLIC_ECOSYSTEM_NAV,
  PUBLIC_PRIMARY_NAV,
  isNavHrefActive,
} from "@/lib/navigation";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

const SIDEBAR_STORAGE_KEY = "nimblux_sidebar_collapsed";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "/": Home,
  "/opportunities": Compass,
  "/ai": Sparkles,
  "/hackathons": Code,
  "/events": Calendar,
  "/learn": BookOpen,
  "/internships": Code,
  "/jobs": Building2,
  "/scholarships": GraduationCap,
  "/competitions": Trophy,
  "/workshops": Sparkles,
  "/courses": BookOpen,
  "/fellowships": Award,
  "/student-ambassador-programs": GraduationCap,
  "/daily": Flame,
  "/leaderboard": Trophy,
  "/showcase": Layers,
  "/ambassador": Award,
  "/certificates": ShieldCheck,
  "/gallery": Images,
  "/blog": BookOpen,
  "/partners": Building2,
  "/about": Info,
};

function getNavIcon(href: string) {
  return ICON_MAP[href] || Compass;
}

export default function PublicShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { user, sessionLoaded, refreshSession } = useClientSession();
  const loading = !sessionLoaded;

  const isAdminRoute = pathname.startsWith("/admin");
  const isPublicOrganizerProfile =
    pathname.startsWith("/organizer/") &&
    !pathname.startsWith("/organizer/opportunities") &&
    !pathname.startsWith("/organizer/applications") &&
    !pathname.startsWith("/organizer/registrations") &&
    !pathname.startsWith("/organizer/participants") &&
    !pathname.startsWith("/organizer/hackathons") &&
    !pathname.startsWith("/organizer/events") &&
    !pathname.startsWith("/organizer/analytics") &&
    !pathname.startsWith("/organizer/organization") &&
    !pathname.startsWith("/organizer/certificates") &&
    pathname !== "/organizer";
  const isOrganizerWorkspace =
    pathname.startsWith("/organizer") &&
    !isPublicOrganizerProfile &&
    !pathname.startsWith("/organizer/onboarding");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [desktopCategoriesOpen, setDesktopCategoriesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const mobileDrawerCloseRef = useRef<HTMLButtonElement>(null);

  // Capture ?ref=CODE on ANY landing URL so referral attribution
  // survives navigation to signup (cookie read server-side at signup).
  useEffect(() => {
    captureReferralCodeFromUrl();
  }, [pathname]);

  // Restore saved desktop sidebar collapse preference on mount without touching URL or page content state
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") {
        setSidebarCollapsed(true);
      }
    } catch {}
  }, []);

  // Auto-open Categories disclosure when currently visiting a category directory route
  useEffect(() => {
    const onCategoryPage = PUBLIC_CATEGORY_NAV.some(
      (item) => item.href !== "/opportunities" && isNavHrefActive(pathname, item.href)
    );
    if (onCategoryPage) {
      setDesktopCategoriesOpen(true);
    }
  }, [pathname]);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  };

  // Global keyboard shortcuts (Cmd/Ctrl+K search, Escape closes menus/drawer)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setUserMenuOpen(false);
        setNotificationsOpen(false);
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          setTimeout(() => mobileMenuTriggerRef.current?.focus(), 0);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  // Mobile drawer focus, body scroll lock, and resize cleanup
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleResize = () => {
      if (window.innerWidth >= 1024 && mobileMenuOpen) {
        setMobileMenuOpen(false);
        document.body.style.overflow = "";
      }
    };

    window.addEventListener("resize", handleResize);

    if (mobileMenuOpen && window.innerWidth < 1024) {
      document.body.style.overflow = "hidden";
      const timer = setTimeout(() => {
        mobileDrawerCloseRef.current?.focus();
      }, 20);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = "";
        window.removeEventListener("resize", handleResize);
      };
    }

    document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("resize", handleResize);
    };
  }, [mobileMenuOpen]);

  // Focus trap inside mobile drawer
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !mobileDrawerRef.current) return;
      const focusable = mobileDrawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleTab);
    return () => document.removeEventListener("keydown", handleTab);
  }, [mobileMenuOpen]);

  // Close menus on route transition
  useEffect(() => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
    setNotificationsOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  // Outside click closes header popovers
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {}
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
    } else {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [user]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await refreshSession();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("nimblux:auth-changed"));
      }
      router.push("/");
      router.refresh();
    } catch {}
  };

  const closeMobileDrawer = (returnFocus = false) => {
    setMobileMenuOpen(false);
    if (returnFocus) {
      setTimeout(() => mobileMenuTriggerRef.current?.focus(), 0);
    }
  };

  if (isAdminRoute) {
    return (
      <>
        <main id="main-content" className="flex-1 min-w-0">
          {children}
        </main>
        <Footer />
      </>
    );
  }

  if (isOrganizerWorkspace) {
    return (
      <>
        <div className="print:hidden">
          <OrganizerNavbar />
        </div>
        <main id="main-content" className="flex-1 min-w-0">
          {children}
        </main>
        <div className="print:hidden">
          <Footer />
        </div>
      </>
    );
  }

  const categoryActive = PUBLIC_CATEGORY_NAV.some(
    (item) => item.href !== "/opportunities" && isNavHrefActive(pathname, item.href)
  );

  return (
    <div className="flex min-h-screen flex-1 flex-col lg:flex-row">
      {/* DESKTOP COLLAPSIBLE LEFT NAVIGATION SIDEBAR */}
      <aside
        aria-label="Primary site navigation"
        data-testid="desktop-nav-sidebar"
        data-collapsed={sidebarCollapsed ? "true" : "false"}
        className={`hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen shrink-0 bg-[#0B0E0D] border-r border-white/[0.08] z-30 transition-[width] duration-200 print:hidden ${
          sidebarCollapsed ? "w-[76px]" : "w-64"
        }`}
      >
        {/* Sidebar Brand + Collapse Toggle */}
        <div
          className={`flex items-center border-b border-white/[0.08] h-[64px] shrink-0 ${
            sidebarCollapsed ? "justify-center px-2 gap-1" : "justify-between px-4"
          }`}
        >
          {sidebarCollapsed ? (
            <Link
              href="/"
              aria-label="NIMBLUX Home"
              className="group relative flex items-center justify-center p-1.5 rounded-lg hover:bg-white/[0.05] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
            >
              <NimbluxIcon size="sm" />
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg bg-[#151A18] border border-white/[0.14] px-2.5 py-1 text-xs font-medium text-[#F5F1E8] shadow-xl"
              >
                NIMBLUX Home
              </span>
            </Link>
          ) : (
            <NimbluxLogo size="sm" href="/" showTagline={false} />
          )}

          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-expanded={!sidebarCollapsed}
            aria-controls="desktop-public-sidebar-nav"
            aria-label={sidebarCollapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
            className="group relative p-1.5 rounded-lg text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
            )}
            {sidebarCollapsed && (
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg bg-[#151A18] border border-white/[0.14] px-2.5 py-1 text-xs font-medium text-[#F5F1E8] shadow-xl"
              >
                Expand sidebar
              </span>
            )}
          </button>
        </div>

        {/* Navigation Links Area (overflow-visible when collapsed so tooltips never clip) */}
        <nav
          id="desktop-public-sidebar-nav"
          aria-label="Site sections"
          className={`flex-1 py-4 space-y-5 ${
            sidebarCollapsed ? "px-2 overflow-visible" : "px-3 overflow-y-auto"
          }`}
        >
          {/* Viewing as: Student / Organizer switcher */}
          {!sidebarCollapsed ? (
            <div className="space-y-2">
              <div className="px-2.5 text-[11px] font-mono uppercase tracking-widest text-[#A9AAA5]">
                You are viewing as
              </div>
              <div className="grid grid-cols-2 rounded-[10px] border border-white/[0.08] bg-white/[0.03] p-1" role="group" aria-label="Switch between student and organizer">
                <Link href="/opportunities" aria-current="page" className="rounded-[8px] bg-[#D8B77A]/15 border border-[#D8B77A]/40 px-2 py-1.5 text-center text-[12.5px] font-semibold text-[#D8B77A]">
                  Student
                </Link>
                <Link href={user?.isOrganizer ? "/organizer" : "/organizer/onboarding"} className="rounded-[8px] border border-transparent px-2 py-1.5 text-center text-[12.5px] font-medium text-[#A9AAA5] hover:text-[#F5F1E8] transition-colors">
                  Organizer
                </Link>
              </div>
            </div>
          ) : (
            <Link href={user?.isOrganizer ? "/organizer" : "/organizer/onboarding"} aria-label="Switch to organizer" title="Switch to organizer" className="flex justify-center rounded-[10px] border border-white/[0.08] p-2.5 text-[#A9AAA5] hover:text-[#D8B77A] transition-colors">
              <Building2 className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}

          {/* Primary Destinations */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <div className="px-2.5 pb-1 text-[11px] font-mono uppercase tracking-widest text-[#A9AAA5]">
                Navigation
              </div>
            )}
            {PUBLIC_PRIMARY_NAV.map((item) => {
              const Icon = getNavIcon(item.href);
              const active = isNavHrefActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex items-center rounded-[10px] text-[13px] font-medium transition-colors border ${
                    sidebarCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2"
                  } ${
                    active
                      ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/40 font-semibold"
                      : "text-[#A9AAA5] border-transparent hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[#D8B77A]" : "text-[#A9AAA5] group-hover:text-[#F5F1E8]"
                    }`}
                    aria-hidden="true"
                  />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  {sidebarCollapsed && (
                    <span
                      role="tooltip"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg bg-[#151A18] border border-white/[0.14] px-2.5 py-1 text-xs font-medium text-[#F5F1E8] shadow-xl"
                    >
                      {item.label}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* Categories Collapsible Control (single keyboard-accessible trigger + 1 arrow) */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  if (sidebarCollapsed) {
                    setSidebarCollapsed(false);
                    try {
                      localStorage.setItem(SIDEBAR_STORAGE_KEY, "false");
                    } catch {}
                    setDesktopCategoriesOpen(true);
                  } else {
                    setDesktopCategoriesOpen((prev) => !prev);
                  }
                }}
                aria-expanded={desktopCategoriesOpen}
                aria-controls="desktop-categories-list"
                aria-label="Categories"
                className={`group relative w-full flex items-center rounded-[10px] text-[13px] font-medium transition-colors border ${
                  sidebarCollapsed ? "justify-center p-2.5" : "justify-between px-3 py-2"
                } ${
                  categoryActive
                    ? "bg-[#D8B77A]/12 text-[#D8B77A] border-[#D8B77A]/30"
                    : "text-[#A9AAA5] border-transparent hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Layers
                    className={`w-4 h-4 shrink-0 ${categoryActive ? "text-[#D8B77A]" : "text-[#A9AAA5]"}`}
                    aria-hidden="true"
                  />
                  {!sidebarCollapsed && <span className="truncate">Categories</span>}
                </span>
                {!sidebarCollapsed && (
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                      desktopCategoriesOpen ? "rotate-180 text-[#D8B77A]" : ""
                    }`}
                    aria-hidden="true"
                  />
                )}
                {sidebarCollapsed && (
                  <span
                    role="tooltip"
                    className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg bg-[#151A18] border border-white/[0.14] px-2.5 py-1 text-xs font-medium text-[#F5F1E8] shadow-xl"
                  >
                    Categories
                  </span>
                )}
              </button>

              {!sidebarCollapsed && desktopCategoriesOpen && (
                <ul
                  id="desktop-categories-list"
                  className="mt-1 ml-3 pl-3 border-l border-white/[0.08] space-y-0.5"
                >
                  {PUBLIC_CATEGORY_NAV.map((cat) => {
                    const active = isNavHrefActive(pathname, cat.href);
                    return (
                      <li key={cat.href}>
                        <Link
                          href={cat.href}
                          aria-current={active ? "page" : undefined}
                          className={`block px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
                            active
                              ? "bg-[#D8B77A]/15 text-[#D8B77A] font-semibold"
                              : "text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                          }`}
                        >
                          {cat.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Resources & Ecosystem Links */}
          <div className="pt-3 border-t border-white/[0.06] space-y-1">
            {!sidebarCollapsed && (
              <div className="px-2.5 pb-1 text-[11px] font-mono uppercase tracking-widest text-[#A9AAA5]">
                Explore &amp; Tools
              </div>
            )}
            {(sidebarCollapsed ? PUBLIC_ECOSYSTEM_NAV.slice(0, 4) : PUBLIC_ECOSYSTEM_NAV).map((item) => {
              const Icon = getNavIcon(item.href);
              const active = isNavHrefActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex items-center rounded-[10px] text-[12.5px] font-medium transition-colors border ${
                    sidebarCollapsed ? "justify-center p-2.5" : "gap-3 px-3 py-1.5"
                  } ${
                    active
                      ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/40 font-semibold"
                      : "text-[#A9AAA5] border-transparent hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[#D8B77A]" : "text-[#7E807B] group-hover:text-[#F5F1E8]"
                    }`}
                    aria-hidden="true"
                  />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  {sidebarCollapsed && (
                    <span
                      role="tooltip"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg bg-[#151A18] border border-white/[0.14] px-2.5 py-1 text-xs font-medium text-[#F5F1E8] shadow-xl"
                    >
                      {item.label}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Bottom Workspace / Auth Shortcut */}
        <div className={`border-t border-white/[0.08] p-3 shrink-0 ${sidebarCollapsed ? "flex justify-center" : ""}`}>
          {loading ? (
            <div aria-hidden="true" className={`rounded-[10px] bg-white/[0.06] animate-pulse ${sidebarCollapsed ? "w-10 h-10" : "h-9 w-full"}`} />
          ) : user ? (
            <Link
              href="/dashboard"
              aria-label="Student Dashboard"
              aria-current={isNavHrefActive(pathname, "/dashboard") ? "page" : undefined}
              className={`group relative flex items-center rounded-[10px] text-xs font-medium transition-colors border ${
                sidebarCollapsed ? "justify-center p-2.5" : "justify-between px-3 py-2 w-full"
              } ${
                isNavHrefActive(pathname, "/dashboard")
                  ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/40 font-semibold"
                  : "bg-[#111615] text-[#F5F1E8] border-white/[0.08] hover:border-[#D8B77A]/35"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <UserIcon className="w-4 h-4 text-[#D8B77A] shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span className="truncate">My Dashboard</span>}
              </span>
              {!sidebarCollapsed && <ArrowRight className="w-3.5 h-3.5 text-[#7E807B]" aria-hidden="true" />}
              {sidebarCollapsed && (
                <span
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg bg-[#151A18] border border-white/[0.14] px-2.5 py-1 text-xs font-medium text-[#F5F1E8] shadow-xl"
                >
                  My Dashboard
                </span>
              )}
            </Link>
          ) : (
            <Link
              href="/login"
              aria-label="Sign In"
              aria-current={pathname === "/login" ? "page" : undefined}
              className={`group relative flex items-center rounded-[10px] text-xs font-semibold transition-colors ${
                sidebarCollapsed
                  ? "justify-center p-2.5 bg-[#D8B77A] text-[#090B0B]"
                  : "justify-center gap-2 px-3 py-2 w-full bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B]"
              }`}
            >
              <UserIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!sidebarCollapsed && <span>Sign In / Join</span>}
              {sidebarCollapsed && (
                <span
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 whitespace-nowrap rounded-lg bg-[#151A18] border border-white/[0.14] px-2.5 py-1 text-xs font-medium text-[#F5F1E8] shadow-xl"
                >
                  Sign In
                </span>
              )}
            </Link>
          )}
        </div>
      </aside>

      {/* RESIZABLE CONTENT COLUMN */}
      <div className="flex flex-1 min-w-0 flex-col">
        {/* TOP UTILITY BAR */}
        <header className="sticky top-0 z-20 w-full h-[64px] bg-[#090B0B]/92 backdrop-blur-md border-b border-white/[0.08] print:hidden">
          <div className="h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            {/* Left: Mobile Drawer Button + Logo (Mobile) OR Quick Search Prompt (Desktop) */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                ref={mobileMenuTriggerRef}
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                aria-label="Toggle navigation menu"
                className="lg:hidden p-2 rounded-[9px] text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.06] border border-white/[0.08] transition-colors"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5" aria-hidden="true" />
                )}
              </button>

              <div className="lg:hidden">
                <NimbluxLogo size="sm" href="/" showTagline={false} />
              </div>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="hidden lg:inline-flex items-center space-x-2.5 px-3 py-1.5 rounded-[9px] text-[#A9AAA5] hover:text-[#F5F1E8] bg-[#111615] border border-white/[0.08] hover:border-white/[0.16] transition-colors text-xs"
                aria-label="Open global search"
                title="Search (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                <span className="text-[#7E807B]">Search opportunities, hackathons...</span>
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-[#090B0B] text-[#7E807B] rounded border border-white/[0.08]">
                  ⌘K
                </kbd>
              </button>
            </div>

            {/* Right: Mobile Search, Theme, Saved, Notifications, Organizer, Account */}
            <div className="flex items-center space-x-1.5 sm:space-x-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="lg:hidden p-2 rounded-[9px] text-[#A9AAA5] hover:text-[#F5F1E8] bg-[#111615] border border-white/[0.08] transition-colors"
                aria-label="Open global search"
              >
                <Search className="w-4 h-4 text-[#D8B77A]" aria-hidden="true" />
              </button>

              <ThemeSwitcher compact />

              <Link
                href={user ? "/dashboard/saved" : "/saved"}
                className="hidden sm:inline-flex p-2 rounded-[9px] text-[#A9AAA5] hover:text-[#D8B77A] hover:bg-white/[0.04] transition-colors"
                title="Saved opportunities"
                aria-label="Saved opportunities"
              >
                <Bookmark className="w-4 h-4" aria-hidden="true" />
              </Link>

              {user && (
                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(!notificationsOpen)}
                    className="relative p-2 rounded-[9px] text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" aria-hidden="true" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D8B77A] ring-2 ring-[#090B0B]" />
                    )}
                  </button>

                  {notificationsOpen && (
                    <div className="absolute right-0 top-full mt-2 w-80 max-h-96 overflow-y-auto rounded-[14px] bg-[#111615] border border-white/[0.1] shadow-2xl p-3 z-50 space-y-2">
                      <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                        <span className="text-[12px] font-semibold text-[#F5F1E8]">Notifications</span>
                        <Link
                          href="/dashboard/notifications"
                          onClick={() => setNotificationsOpen(false)}
                          className="text-[11px] text-[#D8B77A] hover:underline"
                        >
                          View all
                        </Link>
                      </div>
                      {notifications.length === 0 ? (
                        <div className="py-6 text-center text-xs text-[#A9AAA5]">No new notifications</div>
                      ) : (
                        notifications.slice(0, 5).map((n) => (
                          <Link
                            key={n.id}
                            href={n.link || "/dashboard/notifications"}
                            onClick={() => setNotificationsOpen(false)}
                            className="block p-2 rounded-[8px] hover:bg-white/[0.04] transition-colors"
                          >
                            <div className="text-[12px] font-medium text-[#F5F1E8] line-clamp-1">
                              {n.title}
                            </div>
                            <div className="text-[11px] text-[#A9AAA5] line-clamp-2 mt-0.5">
                              {n.message}
                            </div>
                          </Link>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}

              {loading ? (
                <div aria-hidden="true" className="hidden md:block h-8 w-20 rounded-[9px] bg-white/[0.06] animate-pulse" />
              ) : user?.isOrganizer ? (
                <Link
                  href="/organizer"
                  className="hidden md:inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-[9px] text-[12.5px] font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-all"
                >
                  <span>Organizer</span>
                </Link>
              ) : (
                <Link
                  href="/organizer/onboarding"
                  className="hidden md:inline-flex items-center space-x-1 px-3 py-1.5 rounded-[9px] text-[12.5px] font-medium text-[#D8B77A] bg-[#D8B77A]/10 border border-[#D8B77A]/25 hover:bg-[#D8B77A]/20 transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Host</span>
                </Link>
              )}

              {!loading && user ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="flex items-center space-x-1.5 p-1 pl-1.5 rounded-[9px] hover:bg-white/[0.04] border border-transparent hover:border-white/[0.08] transition-colors"
                    aria-label="Open account menu"
                  >
                    <UserAvatar name={user.name} image={user.profileImage} size="sm" />
                    <ChevronDown className="w-3.5 h-3.5 text-[#A9AAA5]" aria-hidden="true" />
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-64 rounded-[14px] bg-[#111615] border border-white/[0.1] shadow-2xl p-2 z-50 space-y-1 text-xs">
                      <div className="px-2.5 py-2 border-b border-white/[0.06]">
                        <div className="font-semibold text-[#F5F1E8] truncate">{user.name}</div>
                        <div className="text-[11px] text-[#A9AAA5] truncate font-mono mt-0.5">{user.email}</div>
                      </div>
                      <div className="p-1.5 bg-[#0E1110] rounded-[10px] border border-white/[0.04] my-1">
                        <div className="flex items-center justify-between px-2 py-1 text-[11px]">
                          <span className="text-[#A9AAA5]">Workspace:</span>
                          <span className="inline-flex items-center space-x-1 text-[#8FA58E] font-medium font-mono">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Student</span>
                          </span>
                        </div>
                        {user.isOrganizer ? (
                          <Link
                            href="/organizer"
                            onClick={() => setUserMenuOpen(false)}
                            className="w-full mt-1 flex items-center justify-between px-2.5 py-1.5 rounded-[8px] bg-[#D8B77A]/10 hover:bg-[#D8B77A]/20 text-[#D8B77A] font-semibold transition-colors"
                          >
                            <span>Organizer Dashboard</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        ) : (
                          <Link
                            href="/organizer/onboarding"
                            onClick={() => setUserMenuOpen(false)}
                            className="w-full mt-1 flex items-center justify-between px-2.5 py-1.5 rounded-[8px] bg-white/[0.04] hover:bg-white/[0.08] text-[#D8B77A] transition-colors"
                          >
                            <span className="flex items-center space-x-1.5">
                              <Sparkles className="w-3 h-3 text-[#D8B77A]" aria-hidden="true" />
                              <span>Become an Organizer</span>
                            </span>
                            <ArrowRight className="w-3 h-3 text-[#A9AAA5]" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                      <div className="py-1 space-y-0.5">
                        <Link
                          href="/dashboard"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                        >
                          <Compass className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                          <span>Student Dashboard</span>
                        </Link>
                        <Link
                          href="/dashboard/applications"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                        >
                          <Send className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                          <span>Application Tracker</span>
                        </Link>
                        <Link
                          href="/dashboard/registrations"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                        >
                          <Ticket className="w-3.5 h-3.5 text-[#8FA58E]" aria-hidden="true" />
                          <span>My Registrations</span>
                        </Link>
                        <Link
                          href="/dashboard/certificates"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                        >
                          <Award className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                          <span>My Certificates</span>
                        </Link>
                        <Link
                          href="/dashboard/saved"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                        >
                          <Bookmark className="w-3.5 h-3.5 text-[#A9AAA5]" aria-hidden="true" />
                          <span>Saved Opportunities</span>
                        </Link>
                        <Link
                          href="/dashboard/calendar"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                        >
                          <Calendar className="w-3.5 h-3.5 text-[#8FA58E]" aria-hidden="true" />
                          <span>My Calendar</span>
                        </Link>
                        <Link
                          href="/dashboard/profile"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                        >
                          <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Profile &amp; Resume</span>
                        </Link>
                        <Link
                          href="/referrals"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                        >
                          <Gift className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                          <span>Referrals &amp; Points</span>
                        </Link>
                        <Link
                          href="/dashboard/settings"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                        >
                          <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Settings &amp; Privacy</span>
                        </Link>
                      </div>
                      {user.role === "ADMIN" && (
                        <div className="pt-1 border-t border-white/[0.06]">
                          <Link
                            href="/admin"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#D8B77A] hover:bg-white/[0.04] transition-colors font-semibold"
                          >
                            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Admin Suite</span>
                          </Link>
                        </div>
                      )}
                      <div className="pt-1 border-t border-white/[0.06]">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-rose-400 hover:bg-rose-500/10 transition-colors text-left"
                        >
                          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Log Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : !loading ? (
                <div className="flex items-center space-x-1.5 flex-shrink-0">
                  <Link
                    href="/login"
                    className="px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium whitespace-nowrap text-[#A9AAA5] hover:text-[#F5F1E8] transition-colors"
                  >
                    Log In
                  </Link>
                  <Link
                    href="/register"
                    className="hidden sm:inline-flex px-3 py-1.5 rounded-[8px] text-[12.5px] font-semibold whitespace-nowrap text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
                  >
                    Sign Up
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {/* MAIN CONTENT */}
        <main id="main-content" className="flex-1 min-w-0 pb-20 lg:pb-0">
          {children}
        </main>

        {/* FOOTER */}
        <div className="print:hidden">
          <Footer />
        </div>
      </div>

      {/* MOBILE SLIDE-OVER NAVIGATION DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex print:hidden">
          <div
            data-testid="mobile-drawer-backdrop"
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => closeMobileDrawer(true)}
            aria-hidden="true"
          />
          <div
            ref={mobileDrawerRef}
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="relative z-10 w-[85%] max-w-xs h-full bg-[#0B0E0D] border-r border-white/[0.1] flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 h-[64px] border-b border-white/[0.08] shrink-0">
              <NimbluxLogo size="sm" href="/" showTagline={false} />
              <button
                ref={mobileDrawerCloseRef}
                type="button"
                onClick={() => closeMobileDrawer(true)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.06] border border-white/[0.08]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile drawer links" className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* Viewing as: Student / Organizer switcher */}
              <div className="space-y-2">
                <div className="px-2 text-[11px] font-mono uppercase tracking-widest text-[#A9AAA5]">
                  You are viewing as
                </div>
                <div className="grid grid-cols-2 rounded-[10px] border border-white/[0.08] bg-white/[0.03] p-1" role="group" aria-label="Switch between student and organizer">
                  <Link href="/opportunities" aria-current="page" onClick={() => closeMobileDrawer(false)} className="rounded-[8px] bg-[#D8B77A]/15 border border-[#D8B77A]/40 px-2 py-2 text-center text-[13px] font-semibold text-[#D8B77A]">
                    Student
                  </Link>
                  <Link href={user?.isOrganizer ? "/organizer" : "/organizer/onboarding"} onClick={() => closeMobileDrawer(false)} className="rounded-[8px] border border-transparent px-2 py-2 text-center text-[13px] font-medium text-[#A9AAA5] hover:text-[#F5F1E8] transition-colors">
                    Organizer
                  </Link>
                </div>
              </div>

              <div className="space-y-1">
                <div className="px-2 pb-1 text-[11px] font-mono uppercase tracking-widest text-[#A9AAA5]">
                  Navigation
                </div>
                {PUBLIC_PRIMARY_NAV.map((item) => {
                  const Icon = getNavIcon(item.href);
                  const active = isNavHrefActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => closeMobileDrawer(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium border ${
                        active
                          ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/40 font-semibold"
                          : "text-[#A9AAA5] border-transparent hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}

                {/* Single Mobile Categories Disclosure Control */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setMobileCategoriesOpen((prev) => !prev)}
                    aria-expanded={mobileCategoriesOpen}
                    aria-controls="mobile-categories-list"
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[10px] text-sm font-medium border ${
                      categoryActive
                        ? "bg-[#D8B77A]/12 text-[#D8B77A] border-[#D8B77A]/30"
                        : "text-[#A9AAA5] border-transparent hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Categories</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                        mobileCategoriesOpen ? "rotate-180 text-[#D8B77A]" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {mobileCategoriesOpen && (
                    <ul
                      id="mobile-categories-list"
                      className="mt-1 ml-3 pl-3 border-l border-white/[0.08] space-y-1"
                    >
                      {PUBLIC_CATEGORY_NAV.map((cat) => {
                        const active = isNavHrefActive(pathname, cat.href);
                        return (
                          <li key={cat.href}>
                            <Link
                              href={cat.href}
                              onClick={() => closeMobileDrawer(false)}
                              aria-current={active ? "page" : undefined}
                              className={`block px-2.5 py-2 rounded-lg text-xs ${
                                active
                                  ? "bg-[#D8B77A]/15 text-[#D8B77A] font-semibold"
                                  : "text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                              }`}
                            >
                              {cat.label}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] space-y-1">
                <div className="px-2 pb-1 text-[11px] font-mono uppercase tracking-widest text-[#A9AAA5]">
                  Explore &amp; Tools
                </div>
                {PUBLIC_ECOSYSTEM_NAV.map((item) => {
                  const Icon = getNavIcon(item.href);
                  const active = isNavHrefActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => closeMobileDrawer(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-[10px] text-xs font-medium border ${
                        active
                          ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/40 font-semibold"
                          : "text-[#A9AAA5] border-transparent hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-white/[0.06] space-y-2">
                {loading ? (
                  <div aria-hidden="true" className="h-11 rounded-[10px] bg-white/[0.06] animate-pulse" />
                ) : user ? (
                  <>
                    <Link
                      href="/dashboard"
                      onClick={() => closeMobileDrawer(false)}
                      className="flex items-center justify-between p-3 rounded-[10px] bg-[#111615] border border-white/[0.08] text-[#F5F1E8] text-xs font-semibold"
                    >
                      <span>Student Dashboard</span>
                      <ArrowRight className="w-4 h-4 text-[#D8B77A]" aria-hidden="true" />
                    </Link>
                    <Link
                      href={user.isOrganizer ? "/organizer" : "/organizer/onboarding"}
                      onClick={() => closeMobileDrawer(false)}
                      className="flex items-center justify-between p-3 rounded-[10px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] text-xs font-semibold"
                    >
                      <span>{user.isOrganizer ? "Organizer Dashboard" : "Become an Organizer"}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/login"
                      onClick={() => closeMobileDrawer(false)}
                      className="text-center py-2.5 rounded-[10px] bg-[#111615] border border-white/[0.1] text-xs font-semibold text-[#F5F1E8]"
                    >
                      Log In
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => closeMobileDrawer(false)}
                      className="text-center py-2.5 rounded-[10px] bg-[#D8B77A] text-xs font-semibold text-[#090B0B]"
                    >
                      Sign Up
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </div>
        </div>
      )}

      {/* Global Command Search Modal */}
      <CommandSearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Mobile Bottom Quick Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#090B0B]/95 backdrop-blur-md border-t border-white/[0.08] px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around print:hidden"
        aria-label="Mobile quick navigation"
      >
        {[
          { label: "Home", href: "/", icon: Home },
          { label: "Opportunities", href: "/opportunities", icon: Compass },
          { label: "NIMBLUX AI", href: "/ai", icon: Sparkles },
          user
            ? { label: "Applications", href: "/dashboard/applications", icon: Send }
            : { label: "Hackathons", href: "/hackathons", icon: Code },
          {
            label: loading ? "Account" : user ? "Profile" : "Sign In",
            href: user ? "/dashboard/profile" : "/login",
            icon: UserIcon,
          },
        ].map((item) => {
          const active = isNavHrefActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors min-w-[60px] min-h-[48px] ${
                active
                  ? "text-[#090B0B] bg-[#D8B77A]"
                  : "text-[#C9CAC4] hover:text-[#F5F1E8]"
              }`}
            >
              <item.icon className="w-5 h-5 mb-0.5" aria-hidden="true" />
              <span className="truncate max-w-[72px]">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
