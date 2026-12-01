"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  Bell,
  ChevronDown,
  Menu,
  X,
  Compass,
  Briefcase,
  Code,
  Building2,
  Sparkles,
  Trophy,
  BookOpen,
  Bookmark,
  LogOut,
  Shield,
  Award,
  Send,
  Ticket,
  ArrowRight,
  Check,
  GraduationCap,
  Images,
  ShieldCheck,
  Users,
  Info,
  Home,
  Flame,
  User as UserIcon,
} from "lucide-react";
import NimbluxLogo from "@/components/common/NimbluxLogo";
import UserAvatar from "@/components/common/UserAvatar";

interface UserSession {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  profileImage?: string | null;
  isOrganizer?: boolean;
  isVerifiedOrganizer?: boolean;
  organizationName?: string | null;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

const POPULAR_SEARCHES = [
  "Remote React Internship",
  "AI ML Internship",
  "Beginner Hackathon",
  "Engineering Scholarship",
  "Campus Ambassador",
  "Software Engineer Fresher",
];

export default function TalentNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exploreDropdownOpen, setExploreDropdownOpen] = useState(false);
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const exploreRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setExploreDropdownOpen(false);
        setMoreDropdownOpen(false);
        setUserMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const checkAuth = async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        if (data.user) {
          fetchNotifications();
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {}
  };

  useEffect(() => {
    checkAuth();
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exploreRef.current && !exploreRef.current.contains(e.target as Node)) {
        setExploreDropdownOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreDropdownOpen(false);
      }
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

  useEffect(() => {
    setMobileMenuOpen(false);
    setExploreDropdownOpen(false);
    setMoreDropdownOpen(false);
    setUserMenuOpen(false);
    setNotificationsOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      router.push("/");
      router.refresh();
    } catch {}
  };

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    setSearchOpen(false);
    router.push(q ? `/opportunities?q=${encodeURIComponent(q)}` : "/opportunities");
  };

  const exploreDropdownItems = [
    { label: "All Opportunities", href: "/opportunities", icon: Compass, desc: "Browse entire verified directory" },
    { label: "Internships", href: "/internships", icon: Briefcase, desc: "Paid, remote & summer internships" },
    { label: "Jobs", href: "/jobs", icon: Building2, desc: "Fresher & early-career tech roles" },
    { label: "Scholarships", href: "/scholarships", icon: GraduationCap, desc: "Grants, tuition & merit aid" },
    { label: "Competitions", href: "/competitions", icon: Trophy, desc: "Coding & case challenges" },
    { label: "Workshops", href: "/workshops", icon: Sparkles, desc: "Hands-on technical masterclasses" },
    { label: "Courses", href: "/courses", icon: BookOpen, desc: "Certified learning programs" },
    { label: "Fellowships", href: "/fellowships", icon: Award, desc: "Cohort & open-source fellowships" },
    { label: "Campus Ambassador Programs", href: "/student-ambassador-programs", icon: Users, desc: "Student lead & campus roles" },
  ];

  const primaryLinks = [
    { label: "Home", href: "/" },
    { label: "Hackathons", href: "/hackathons" },
    { label: "NIMBLUX Daily", href: "/daily" },
    { label: "Resources", href: "/blog" },
    { label: "Certificates", href: "/certificates" },
    { label: "Gallery", href: "/gallery" },
  ];

  const moreLinks = [
    { label: "Student Guides", href: "/guides", icon: BookOpen, desc: "In-depth career & prep playbooks" },
    { label: "Community", href: "/community", icon: Users, desc: "Campus Connect & achievements" },
    { label: "Verify Credential", href: "/certificates/verify", icon: ShieldCheck, desc: "Verify any NIMBLUX certificate" },
    { label: "About Us", href: "/about", icon: Info, desc: "Our mission & verification policy" },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-200 ${
          scrolled
            ? "bg-[#090B0B]/95 backdrop-blur-md border-b border-white/[0.08] shadow-soft"
            : "bg-[#090B0B]/85 backdrop-blur-sm border-b border-white/[0.06]"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-3">
          {/* Left: NIMBLUX Logo */}
          <div className="flex items-center space-x-2.5 flex-shrink-0">
            <NimbluxLogo size="md" href="/" showTagline={false} />
          </div>

          {/* Center: Main Navigation */}
          <nav className="hidden lg:flex items-center space-x-0.5" aria-label="Main navigation">
            <Link
              href="/"
              className={`px-2.5 py-1.5 rounded-[8px] text-[13.5px] font-medium transition-colors ${
                pathname === "/"
                  ? "text-[#F5F1E8] bg-white/[0.06]"
                  : "text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04]"
              }`}
            >
              Home
            </Link>

            {/* Explore Dropdown */}
            <div className="relative" ref={exploreRef}>
              <button
                type="button"
                onClick={() => {
                  setExploreDropdownOpen(!exploreDropdownOpen);
                  setMoreDropdownOpen(false);
                }}
                aria-expanded={exploreDropdownOpen}
                className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-[8px] text-[13.5px] font-medium transition-colors ${
                  exploreDropdownOpen || pathname.startsWith("/opportunities") || pathname.startsWith("/internships")
                    ? "text-[#F5F1E8] bg-white/[0.06]"
                    : "text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                }`}
              >
                <span>Explore</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    exploreDropdownOpen ? "rotate-180 text-[#D8B77A]" : ""
                  }`}
                />
              </button>

              {exploreDropdownOpen && (
                <div className="absolute top-full left-0 mt-2 w-[440px] rounded-[16px] bg-[#111615] border border-white/[0.1] shadow-2xl p-3 z-50 grid grid-cols-2 gap-1.5">
                  {exploreDropdownItems.map((sub) => (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      onClick={() => setExploreDropdownOpen(false)}
                      className="flex items-start space-x-2.5 p-2.5 rounded-[10px] hover:bg-white/[0.05] transition-colors group"
                    >
                      <sub.icon className="w-4 h-4 text-[#D8B77A] mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="text-[12.5px] font-medium text-[#F5F1E8] group-hover:text-[#D8B77A] transition-colors leading-tight">
                          {sub.label}
                        </div>
                        <div className="text-[11px] text-[#7E807B] leading-tight mt-0.5">
                          {sub.desc}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {primaryLinks
              .filter((item) => item.href !== "/")
              .map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-2.5 py-1.5 rounded-[8px] text-[13.5px] font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? "text-[#F5F1E8] bg-white/[0.06]"
                        : "text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

            {/* More Dropdown (Community, Guides, About Us) */}
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => {
                  setMoreDropdownOpen(!moreDropdownOpen);
                  setExploreDropdownOpen(false);
                }}
                aria-expanded={moreDropdownOpen}
                className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-[8px] text-[13.5px] font-medium transition-colors ${
                  moreDropdownOpen || pathname === "/community" || pathname === "/about"
                    ? "text-[#F5F1E8] bg-white/[0.06]"
                    : "text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                }`}
              >
                <span>Community</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    moreDropdownOpen ? "rotate-180 text-[#D8B77A]" : ""
                  }`}
                />
              </button>

              {moreDropdownOpen && (
                <div className="absolute top-full right-0 mt-2 w-64 rounded-[14px] bg-[#111615] border border-white/[0.1] shadow-2xl p-2 z-50 space-y-1">
                  {moreLinks.map((sub) => (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      onClick={() => setMoreDropdownOpen(false)}
                      className="flex items-start space-x-2.5 p-2 rounded-[9px] hover:bg-white/[0.05] transition-colors group"
                    >
                      <sub.icon className="w-4 h-4 text-[#D8B77A] mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="text-[12.5px] font-medium text-[#F5F1E8] group-hover:text-[#D8B77A] transition-colors">
                          {sub.label}
                        </div>
                        <div className="text-[11px] text-[#7E807B] leading-tight">
                          {sub.desc}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* Right Side: Global Search, Saved, Notifications, Role Actions, Profile */}
          <div className="flex items-center space-x-1.5 sm:space-x-2">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center space-x-2 px-2.5 py-1.5 rounded-[9px] text-[#A9AAA5] hover:text-[#F5F1E8] bg-[#111615] border border-white/[0.06] hover:border-white/[0.14] transition-colors text-xs"
              aria-label="Open global search"
              title="Search (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span className="hidden xl:inline text-[#7E807B]">Search...</span>
              <kbd className="hidden xl:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-[#090B0B] text-[#7E807B] rounded border border-white/[0.06]">
                ⌘K
              </kbd>
            </button>

            {/* Saved Opportunities Quick Link */}
            <Link
              href={user ? "/dashboard/saved" : "/saved"}
              className="hidden sm:inline-flex p-2 rounded-[9px] text-[#A9AAA5] hover:text-[#D8B77A] hover:bg-white/[0.04] transition-colors"
              title="Saved opportunities"
              aria-label="Saved opportunities"
            >
              <Bookmark className="w-4 h-4" />
            </Link>

            {/* Notifications Trigger */}
            {user && (
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                  className="relative p-2 rounded-[9px] text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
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
                      <div className="py-6 text-center text-xs text-[#A9AAA5]">
                        No new notifications
                      </div>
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

            {/* Organizer / Post CTA */}
            {user?.isOrganizer ? (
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
                <Sparkles className="w-3.5 h-3.5" />
                <span>Host</span>
              </Link>
            )}

            {/* User Session Dropdown */}
            {!loading && user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center space-x-1.5 p-1 pl-1.5 rounded-[9px] hover:bg-white/[0.04] border border-transparent hover:border-white/[0.08] transition-colors"
                  aria-label="Open account menu"
                >
                  <UserAvatar name={user.name} image={user.profileImage} size="sm" />
                  <ChevronDown className="w-3.5 h-3.5 text-[#A9AAA5]" />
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
                          <Check className="w-3 h-3" />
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
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      ) : (
                        <Link
                          href="/organizer/onboarding"
                          onClick={() => setUserMenuOpen(false)}
                          className="w-full mt-1 flex items-center justify-between px-2.5 py-1.5 rounded-[8px] bg-white/[0.04] hover:bg-white/[0.08] text-[#D8B77A] transition-colors"
                        >
                          <span className="flex items-center space-x-1.5">
                            <Sparkles className="w-3 h-3 text-[#D8B77A]" />
                            <span>Become an Organizer</span>
                          </span>
                          <ArrowRight className="w-3 h-3 text-[#A9AAA5]" />
                        </Link>
                      )}
                    </div>

                    <div className="py-1 space-y-0.5">
                      <Link
                        href="/dashboard"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#D8B77A]" />
                        <span>Student Dashboard</span>
                      </Link>
                      <Link
                        href="/dashboard/applications"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                      >
                        <Send className="w-3.5 h-3.5 text-[#D8B77A]" />
                        <span>Application Tracker</span>
                      </Link>
                      <Link
                        href="/dashboard/registrations"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                      >
                        <Ticket className="w-3.5 h-3.5 text-[#8FA58E]" />
                        <span>My Registrations</span>
                      </Link>
                      <Link
                        href="/dashboard/certificates"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                      >
                        <Award className="w-3.5 h-3.5 text-[#D8B77A]" />
                        <span>My Certificates</span>
                      </Link>
                      <Link
                        href="/dashboard/saved"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                      >
                        <Bookmark className="w-3.5 h-3.5 text-[#A9AAA5]" />
                        <span>Saved Opportunities</span>
                      </Link>
                      <Link
                        href="/dashboard/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04] transition-colors"
                      >
                        <span>Profile & Resume</span>
                      </Link>
                    </div>

                    {user.role === "ADMIN" && (
                      <div className="pt-1 border-t border-white/[0.06]">
                        <Link
                          href="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-[8px] text-[#D8B77A] hover:bg-white/[0.04] transition-colors font-semibold"
                        >
                          <Shield className="w-3.5 h-3.5" />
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
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Log Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : !loading ? (
              <div className="flex items-center space-x-1.5">
                <Link
                  href="/login"
                  className="px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium text-[#A9AAA5] hover:text-[#F5F1E8] transition-colors"
                >
                  Log In
                </Link>
                <Link
                  href="/register"
                  className="hidden sm:inline-flex px-3 py-1.5 rounded-[8px] text-[12.5px] font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
                >
                  Sign Up
                </Link>
              </div>
            ) : null}

            {/* Mobile Menu Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-[9px] text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04] lg:hidden transition-colors"
              aria-label="Toggle mobile menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-white/[0.08] bg-[#0E1110] px-4 pt-3 pb-6 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-2">
              {primaryLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-3 py-2 rounded-[8px] text-xs font-medium transition-colors ${
                    pathname === item.href
                      ? "text-[#F5F1E8] bg-white/[0.08]"
                      : "text-[#A9AAA5] bg-[#111615] border border-white/[0.06]"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="space-y-1 pt-2 border-t border-white/[0.06]">
              <div className="text-[11px] font-mono text-[#7E807B] uppercase tracking-wider px-2 py-1">
                Explore Categories
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {exploreDropdownItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center space-x-2 px-2.5 py-2 rounded-[8px] text-xs text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-white/[0.04]"
                  >
                    <item.icon className="w-3.5 h-3.5 text-[#D8B77A] flex-shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="space-y-1 pt-2 border-t border-white/[0.06]">
              <div className="text-[11px] font-mono text-[#7E807B] uppercase tracking-wider px-2 py-1">
                Platform & Community
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {moreLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center space-x-2 px-2.5 py-2 rounded-[8px] text-xs text-[#A9AAA5] hover:text-[#F5F1E8]"
                  >
                    <item.icon className="w-3.5 h-3.5 text-[#D8B77A] flex-shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.06] flex flex-col gap-2">
              {user?.isOrganizer ? (
                <Link
                  href="/organizer"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-[10px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] font-semibold text-xs"
                >
                  <span>Organizer Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <Link
                  href="/organizer/onboarding"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between p-3 rounded-[10px] bg-white/[0.04] border border-white/[0.08] text-[#D8B77A] text-xs font-medium"
                >
                  <span>Become an Organizer</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
          onClick={() => setSearchOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Global Search"
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-[#111615] border border-white/[0.12] shadow-2xl p-4 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleQuickSearch} className="flex items-center space-x-2">
              <Search className="w-4 h-4 text-[#D8B77A] flex-shrink-0 ml-2" />
              <input
                ref={searchInputRef}
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search internships, hackathons, scholarships, skills..."
                className="flex-1 bg-transparent py-2 text-sm text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2]"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1.5 text-[#7E807B] hover:text-[#F5F1E8]"
                aria-label="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            <div className="border-t border-white/[0.06] pt-3">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#7E807B] mb-2">
                Popular Searches
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_SEARCHES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      router.push(`/opportunities?q=${encodeURIComponent(term)}`);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#A9AAA5] hover:text-[#F5F1E8] hover:border-[#D8B77A]/40 transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#090B0B]/95 backdrop-blur-md border-t border-white/[0.08] px-2 py-1.5 flex items-center justify-around"
        aria-label="Mobile quick navigation"
      >
        {[
          { label: "Home", href: "/", icon: Home },
          { label: "Explore", href: "/opportunities", icon: Compass },
          { label: "Hackathons", href: "/hackathons", icon: Code },
          { label: "Daily", href: "/daily", icon: Flame },
          {
            label: user ? "Workspace" : "Sign In",
            href: user ? "/dashboard" : "/login",
            icon: UserIcon,
          },
        ].map((item) => {
          const isActive =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center px-3 py-1 rounded-lg text-[10.5px] font-medium transition-colors min-w-[56px] ${
                isActive ? "text-[#D8B77A]" : "text-[#A9AAA5] hover:text-[#F5F1E8]"
              }`}
            >
              <item.icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
