"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import CategoryArt from "@/components/cards/CategoryArt";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  MapPin,
  Calendar,
  Clock,
  ExternalLink,
  Bookmark,
  Share2,
  Flag,
  CheckCircle2,
  DollarSign,
  Briefcase,
  GraduationCap,
  Sparkles,
  ArrowLeft,
  Mail,
  ShieldCheck,
  Trophy,
  Award,
  Ticket,
  UserCheck,
  Send,
  Video,
  Lock,
  Bell,
  AlertCircle,
} from "lucide-react";
import { deriveTimelineDisplay, formatDate, formatDateTimeIst, getWorkModeBadge, slugify } from "@/lib/utils";
import { formatCurrency } from "@/lib/hackathon";
import { CATEGORIES, OPPORTUNITY_TYPES } from "@/lib/constants";
import { isSafeUrl } from "@/lib/url-safety";
import { deriveFinancialDisplay } from "@/lib/compensation";
import { AI_QUIZ_SLUG, AI_QUIZ_URL, REGISTRATION_CLOSE, QUIZ_END } from "@/lib/ai-quiz";
import { buildDeadlineCalendarEvent, buildGoogleCalendarUrl, buildIcsContent } from "@/lib/ics";
import { trackEvent } from "@/lib/analytics";
import { useClientSession } from "@/components/common/SessionAndBookmarkProvider";
import ShareModal from "@/components/modals/ShareModal";
import ReportModal from "@/components/modals/ReportModal";
import OpportunityApplyModal from "@/components/modals/OpportunityApplyModal";
import OpportunityRegisterModal from "@/components/modals/OpportunityRegisterModal";
import AuthRequiredModal from "@/components/modals/AuthRequiredModal";
import OpportunityCard, { OpportunityCardData } from "@/components/cards/OpportunityCard";

interface OpportunityDetailProps {
  opportunity: OpportunityCardData & {
    opportunityType?: string;
    isExternal?: boolean;
    externalUrl?: string | null;
    eligibility?: string | null;
    endDate?: string | Date | null;
    contactInfo?: string | null;
    additionalInfo?: string | null;
    department?: string | null;
    duration?: string | null;
    experienceLevel?: string | null;
    responsibilities?: string | null;
    requirements?: string | null;
    benefits?: string | null;
    instructor?: string | null;
    curriculum?: string | null;
    capacity?: number | null;
    price?: string | null;
    currency?: string | null;
    venue?: string | null;
    meetingUrl?: string | null;
    agenda?: string | null;
    customQuestions?: string | null;
    customFormSchema?: string | null;
    decisionDate?: string | Date | null;
    hasPrizePool?: boolean;
    totalPrizePool?: string | null;
    prizeCurrency?: string | null;
    prize1st?: string | null;
    prize2nd?: string | null;
    prize3rd?: string | null;
    prizeSpecial?: string | null;
    prizeDetails?: string | null;
    createdBy?: {
      id: string;
      name: string;
      profileImage?: string | null;
      college?: string | null;
    } | null;
  };
  related: OpportunityCardData[];
  initialSaved: boolean;
  initialUser?: any;
}

export default function OpportunityDetailClient({
  opportunity,
  related,
  initialSaved,
  initialUser,
}: OpportunityDetailProps) {
  const { user: sessionUser, bookmarkedIds, setLocalBookmark } = useClientSession();
  const searchParams = useSearchParams();
  const actionParam = searchParams.get("action");

  const [currentUser, setCurrentUser] = useState<any>(initialUser || sessionUser || null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [intendedAction, setIntendedAction] = useState<"apply" | "register" | null>(null);

  const [saved, setSaved] = useState(initialSaved || bookmarkedIds.has(opportunity.id));
  const [saving, setSaving] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  // In-Platform Participation States
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [userApplication, setUserApplication] = useState<any>(null);
  const [userRegistration, setUserRegistration] = useState<any>(null);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [reminderSaved, setReminderSaved] = useState(false);
  const [reminderLoading, setReminderLoading] = useState(false);

  const oppType = (opportunity.opportunityType || opportunity.category || "OTHER").toUpperCase();
  const typeMeta = OPPORTUNITY_TYPES.find((t) => t.type === oppType) || OPPORTUNITY_TYPES[0];
  const isApplicationFlow = typeMeta.modeLabel === "application";
  const isExternal = Boolean(opportunity.isExternal);
  const isEmployment = ["jobs", "internships"].includes(opportunity.category);
  const isNativeQuiz = opportunity.slug === AI_QUIZ_SLUG && !isExternal;
  const timeline = deriveTimelineDisplay(opportunity);
  const isExpired = isNativeQuiz
    ? Date.now() >= REGISTRATION_CLOSE
    : timeline.isClosed && !timeline.isRolling;
  const financial = deriveFinancialDisplay(opportunity);
  const isCourseUnverified =
    opportunity.category?.toLowerCase() === "courses" && !financial.isCourseCompleteForFeature;
  const isUnverifiedListing = !opportunity.verified || isCourseUnverified;
  const lastCheckedDate = opportunity.lastVerifiedAt || opportunity.updatedAt;
  const calendarEvent =
    !isNativeQuiz && timeline.hasKnownDeadlineForCalendar
      ? buildDeadlineCalendarEvent({
          id: opportunity.id,
          slug: opportunity.slug,
          title: opportunity.title,
          organization: opportunity.organization,
          location: opportunity.location,
          deadline: opportunity.deadline,
          hasExplicitCutoffTime: timeline.hasExplicitCutoffTime,
        })
      : isNativeQuiz && Date.now() < QUIZ_END
      ? buildDeadlineCalendarEvent({
          id: opportunity.id,
          slug: opportunity.slug,
          title: opportunity.title,
          organization: opportunity.organization,
          location: "Online on NIMBLUX",
          deadline: new Date(REGISTRATION_CLOSE),
          hasExplicitCutoffTime: true,
        })
      : null;

  const quizLink = (
    <Link
      href={AI_QUIZ_URL}
      className="w-full inline-flex items-center justify-center rounded-xl bg-[#D8B77A] hover:bg-[#E7D5B2] px-5 py-3 text-sm font-bold text-[#111411] transition-colors"
    >
      {Date.now() < REGISTRATION_CLOSE ? "Register on NIMBLUX (/ai-quiz)" : "Open AI Quiz on NIMBLUX"}
    </Link>
  );

  const isHackathon = opportunity.category.toLowerCase() === "hackathons";
  const awards = [opportunity.prize1st, opportunity.prize2nd, opportunity.prize3rd];
  const hasAwards = awards.some((award) => award?.trim());
  const hasPrizeDetails = Boolean(opportunity.totalPrizePool?.trim() || hasAwards || opportunity.prizeSpecial?.trim() || opportunity.prizeDetails?.trim());
  const categoryMeta = CATEGORIES.find(
    (c) => c.slug.toLowerCase() === opportunity.category.toLowerCase()
  ) || {
    name: opportunity.category,
    color: "from-bronze-400 to-bronze-600",
    bgGradient: "bg-white/[0.05] text-[#F5F1E8] border-white/[0.08]",
    dotColor: "bg-[#D8B77A]",
  };

  const modeBadge = getWorkModeBadge(opportunity.mode);

  // Refresh on a successful submission without recording a second page view.
  const [participationVersion, checkParticipationStatus] = React.useReducer((v: number) => v + 1, 0);
  useEffect(() => {
    setUserApplication(null);
    setUserRegistration(null);
    if (!currentUser?.id) {
      setCheckingStatus(false);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    setCheckingStatus(true);
    const action = isApplicationFlow ? "apply" : "register";
    fetch(`/api/opportunities/${opportunity.id}/${action}`, { signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (signal.aborted) return;
        if (isApplicationFlow) setUserApplication(data?.application || null);
        else setUserRegistration(data?.registration || null);
      })
      .catch(() => {})
      .finally(() => { if (!signal.aborted) setCheckingStatus(false); });

    return () => controller.abort();
  }, [opportunity.id, isApplicationFlow, currentUser?.id, participationVersion]);

  useEffect(() => {
    setReminderSaved(false);
    if (!currentUser?.id) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch("/api/users/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ opportunityId: opportunity.id }),
    }).catch(() => {});
    fetch("/api/users/reminders", { signal })
      .then((r) => (r.ok ? r.json() : { reminders: [] }))
      .then((d) => {
        if (!signal.aborted && Array.isArray(d.reminders)) {
          setReminderSaved(d.reminders.some((rem: any) => rem.opportunityId === opportunity.id));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [opportunity.id, currentUser?.id]);

  const handleToggleReminder = async () => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    setReminderLoading(true);
    try {
      const res = await fetch("/api/users/reminders", {
        method: reminderSaved ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: opportunity.id, hoursBefore: 48 }),
      });
      if (res.ok) setReminderSaved(!reminderSaved);
    } catch {}
    finally {
      setReminderLoading(false);
    }
  };

  // Sync client session and bookmark state from shared provider (no duplicate /api/auth/me calls)
  useEffect(() => {
    if (!initialUser) {
      setCurrentUser(sessionUser || null);
    }
  }, [initialUser, sessionUser]);

  useEffect(() => {
    if (!initialSaved) {
      setSaved(bookmarkedIds.has(opportunity.id));
    }
  }, [initialSaved, bookmarkedIds, opportunity.id]);

  // Automatically handle ?action=apply or ?action=register
  useEffect(() => {
    if (!actionParam) return;

    if (actionParam === "apply" && isApplicationFlow) {
      if (currentUser) {
        setApplyModalOpen(true);
      } else {
        setIntendedAction("apply");
        setAuthModalOpen(true);
      }
    } else if (actionParam === "register" && !isApplicationFlow) {
      if (currentUser) {
        setRegisterModalOpen(true);
      } else {
        setIntendedAction("register");
        setAuthModalOpen(true);
      }
    }
  }, [actionParam, currentUser, isApplicationFlow]);

  const handleBookmark = async () => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    setSaving(true);
    const nextSaved = !saved;
    setSaved(nextSaved);
    setLocalBookmark(opportunity.id, nextSaved);

    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: opportunity.id }),
      });
      if (!res.ok) {
        setSaved(saved);
        setLocalBookmark(opportunity.id, saved);
      }
    } catch {
      setSaved(saved);
      setLocalBookmark(opportunity.id, saved);
    } finally {
      setSaving(false);
    }
  };

  const handleExternalClick = () => {
    trackEvent("apply_click", {
      opportunity_id: opportunity.id,
      title: opportunity.title,
      organization: opportunity.organization,
      category: opportunity.category,
      is_external: true,
    });
    fetch(`/api/opportunities/${opportunity.id}/click`, { method: "POST" }).catch(() => {});
  };

  const handleDownloadIcs = () => {
    if (!calendarEvent) return;
    const ics = buildIcsContent([calendarEvent]);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${opportunity.slug}-deadline.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    trackEvent("calendar_save", {
      opportunity_id: opportunity.id,
      category: opportunity.category,
      format: "ics",
    });
  };

  // Primary Action Trigger for Apply
  const handleApplyClick = () => {
    if (!currentUser) {
      setIntendedAction("apply");
      setAuthModalOpen(true);
      return;
    }
    setApplyModalOpen(true);
  };

  // Primary Action Trigger for Register
  const handleRegisterClick = () => {
    if (!currentUser) {
      setIntendedAction("register");
      setAuthModalOpen(true);
      return;
    }
    setRegisterModalOpen(true);
  };

  // When user signs in or registers via the AuthRequiredModal
  const handleAuthenticated = (user: any) => {
    setCurrentUser(user);
    if (intendedAction === "apply") {
      setApplyModalOpen(true);
    } else if (intendedAction === "register") {
      setRegisterModalOpen(true);
    }
    setIntendedAction(null);
  };

  const currentUrl = typeof window !== "undefined" ? window.location.href : `https://www.nimblux.in/opportunity/${opportunity.slug}`;

  const skillsList = opportunity.skills
    ? opportunity.skills.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  return (
    <div data-category={opportunity.category} className="opportunity-detail min-h-screen py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center space-x-2 text-xs font-mono text-[#A9AAA5] mb-6">
        <Link href="/opportunities" className="hover:text-[#F5F1E8] transition-colors">
          Opportunities
        </Link>
        <span>/</span>
        <Link
          href={`/${opportunity.category.toLowerCase()}`}
          className="hover:text-[#F5F1E8] capitalize transition-colors"
        >
          {categoryMeta.name}
        </Link>
        <span>/</span>
        <span className="text-[#F5F1E8] truncate max-w-xs">{opportunity.title}</span>
      </nav>

      {/* Main Grid: Left Details + Right Sticky Action Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Column */}
        <div className="min-w-0 lg:col-span-2 space-y-6">
          <div className="event-body rounded-[18px] bg-[#111615] p-6 sm:p-8 border border-white/[0.08] shadow-card">
            {/* Header: Org Logo, Verified, Category, Title */}
            <div className="event-intro flex flex-col sm:flex-row sm:items-start gap-4 mb-6">
              <div className="event-mark w-16 h-16 sm:w-18 sm:h-18 rounded-[12px] bg-[#0E1110] border border-white/[0.08] p-2 flex items-center justify-center overflow-hidden flex-shrink-0 shadow-sm">
                {opportunity.logo && !logoError ? (
                  <img
                    src={opportunity.logo}
                    alt={opportunity.organization}
                    className="w-full h-full object-contain rounded-[8px]"
                    onError={() => setLogoError(true)}
                  />
                ) : isHackathon ? (
                  <CategoryArt category="hackathons" />
                ) : (
                  <div className="w-full h-full rounded-[8px] bg-[#151A18] flex items-center justify-center font-bold text-[#D8B77A] text-lg font-mono">
                    {opportunity.organization.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="event-heading min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/organizer/${slugify(opportunity.organization)}`}
                    className="text-xs font-mono font-bold text-[#F5F1E8] hover:text-[#D8B77A] transition-colors underline-offset-2 hover:underline"
                  >
                    {opportunity.organization}
                  </Link>
                  {!isUnverifiedListing ? (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[#8FA58E]/10 text-[#8FA58E] border border-[#8FA58E]/20">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Source Checked</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      <AlertCircle className="w-3 h-3" />
                      <span>Unverified</span>
                    </span>
                  )}
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-medium border font-mono bg-white/[0.05] text-[#F5F1E8] border-white/[0.08]">
                    <span>{categoryMeta.name}</span>
                  </span>
                  <span
                    className={`event-mode inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium ${modeBadge.className}`}
                  >
                    {modeBadge.label}
                  </span>
                </div>

                <h1 className="font-semibold text-2xl sm:text-3xl text-[#F5F1E8] leading-snug tracking-tight">
                  {opportunity.title}
                </h1>
                {isHackathon && opportunity.location?.trim() && opportunity.location.trim().toLowerCase() !== modeBadge.label.toLowerCase() && (
                  <p className="event-location"><MapPin size={16} aria-hidden="true" />{opportunity.location}</p>
                )}
              </div>
            </div>

            {/* Quick Metadata Stats Grid */}
            <div className="event-stats grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-[12px] bg-[#0E1110] border border-white/[0.06] mb-6">
              <div>
                <div className="text-[10.5px] font-mono text-[#7E807B] uppercase tracking-wider">
                  {opportunity.stipend
                    ? "Stipend"
                    : opportunity.salary
                    ? "Salary"
                    : financial.compensationType === "PAID" || financial.compensationType === "UNPAID"
                    ? "Compensation"
                    : "Registration Fee"}
                </div>
                <div
                  className={`text-xs sm:text-sm font-bold mt-0.5 font-mono break-words leading-snug ${
                    financial.compensationType === "PAID" ||
                    (financial.compensationType === "NOT_DISCLOSED" && financial.feeType === "FREE")
                      ? "text-[#8FA58E]"
                      : financial.compensationType === "NOT_DISCLOSED" && financial.feeType === "PAID"
                      ? "text-[#D8B77A]"
                      : "text-[#A9AAA5]"
                  }`}
                >
                  {financial.compensationType !== "NOT_DISCLOSED"
                    ? financial.compensationLabel
                    : financial.feeLabel}
                </div>
                <div className="text-[10px] font-mono text-[#7E807B] mt-0.5 break-words">
                  {financial.compensationType !== "NOT_DISCLOSED"
                    ? financial.feeLabel
                    : ["INTERNSHIP", "INTERNSHIPS", "JOB", "JOBS", "APPRENTICESHIP", "FELLOWSHIP", "FELLOWSHIPS"].includes(oppType)
                    ? "Comp. not disclosed"
                    : null}
                </div>
              </div>

              <div>
                <div className="text-[10.5px] font-mono text-[#7E807B] uppercase tracking-wider">
                  {isNativeQuiz ? "Registration Cutoff" : timeline.primaryLabel}
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#F5F1E8] mt-0.5 font-mono">
                  {isNativeQuiz ? formatDateTimeIst(new Date(REGISTRATION_CLOSE - 1000)) : timeline.primaryValue}
                </div>
              </div>

              <div>
                <div className="text-[10.5px] font-mono text-[#7E807B] uppercase tracking-wider">
                  Last Checked
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#F5F1E8] mt-0.5 font-mono">
                  {lastCheckedDate ? formatDate(lastCheckedDate) : "Not recorded"}
                </div>
              </div>

              <div>
                <div className="text-[10.5px] font-mono text-[#7E807B] uppercase tracking-wider">
                  Status
                </div>
                <div
                  className={`text-xs sm:text-sm font-bold mt-0.5 font-mono ${
                    timeline.isUrgent ? "text-rose-400" : "text-[#D8B77A]"
                  }`}
                >
                  {isNativeQuiz
                    ? Date.now() < REGISTRATION_CLOSE
                      ? "Registration Open"
                      : Date.now() < QUIZ_END
                      ? "Quiz Window / Live"
                      : "Quiz Closed"
                    : timeline.statusBadgeText}
                </div>
              </div>
            </div>

            {isCourseUnverified && (
              <div className="p-4 rounded-[12px] bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start space-x-2.5 mb-6">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-300" />
                <div className="space-y-1">
                  <div className="font-semibold">Unverified Paid Course Notice</div>
                  <p className="text-amber-100/80 leading-relaxed">
                    This course is flagged as unverified pending complete host verification, syllabus breakdown, learning outcomes, currency clarity, and enrollment/refund terms. Review details carefully before enrolling.
                  </p>
                </div>
              </div>
            )}

            {/* DUPLICATE APPLICATION PROTECTION ALERT */}
            {userApplication && (
              <div className="p-4 rounded-[14px] bg-[#D8B77A]/10 border border-[#D8B77A]/30 my-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-full bg-[#D8B77A]/20 text-[#D8B77A] flex items-center justify-center font-bold flex-shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#F5F1E8]">
                      You've already applied to this opportunity.
                    </div>
                    <div className="text-[11px] text-[#A9AAA5] font-mono mt-0.5">
                      Current Stage: <span className="text-[#D8B77A] font-bold">{userApplication.status}</span> • Submitted on {formatDate(userApplication.createdAt)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2 self-end sm:self-center">
                  <button
                    onClick={() => setApplyModalOpen(true)}
                    className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold bg-[#151A18] text-[#F5F1E8] border border-white/[0.08] hover:border-white/[0.15] transition-colors"
                  >
                    View Details
                  </button>
                  <Link
                    href="/dashboard/applications"
                    className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold bg-[#090B0B] text-[#D8B77A] border border-[#D8B77A]/30 hover:bg-[#D8B77A]/10 transition-colors"
                  >
                    Track Pipeline →
                  </Link>
                </div>
              </div>
            )}

            {/* DUPLICATE REGISTRATION PROTECTION ALERT */}
            {userRegistration && userRegistration.status !== "CANCELLED" && (
              <div className="p-4 rounded-[14px] bg-[#8FA58E]/10 border border-[#8FA58E]/30 my-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-full bg-[#8FA58E]/20 text-[#8FA58E] flex items-center justify-center font-bold flex-shrink-0">
                    <Ticket className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#F5F1E8]">
                      You are already registered. 🎟️
                    </div>
                    <div className="text-[11px] text-[#A9AAA5] font-mono mt-0.5">
                      Status: <span className="text-[#8FA58E] font-bold">{userRegistration.status}</span> • {userRegistration.attendanceMarked ? "Checked In ✓" : "Pass Confirmed"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2 self-end sm:self-center">
                  <button
                    onClick={() => setRegisterModalOpen(true)}
                    className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold bg-[#151A18] text-[#F5F1E8] border border-white/[0.08] hover:border-white/[0.15] transition-colors"
                  >
                    View Pass
                  </button>
                  <Link
                    href="/dashboard/registrations"
                    className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold bg-[#090B0B] text-[#8FA58E] border border-[#8FA58E]/30 hover:bg-[#8FA58E]/10 transition-colors"
                  >
                    My Registrations →
                  </Link>
                </div>
              </div>
            )}

            {/* Reusable Prize Pool Section */}
            {hasPrizeDetails && (
              <div className="event-prizes p-5 rounded-[14px] bg-[#0E1110] border border-white/[0.08] my-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
                  <div className="flex items-center space-x-2">
                    <Trophy className="w-5 h-5 text-[#D8B77A]" />
                    <h2 className="font-semibold text-lg sm:text-xl text-[#F5F1E8]">
                      Prize Pool & Rewards
                    </h2>
                  </div>
                  {opportunity.totalPrizePool && (
                    <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-[8px] bg-[#D8B77A]/15 border border-[#D8B77A]/30 text-[#D8B77A] font-mono font-bold text-xs sm:text-sm">
                      <span>Total Pool: {formatCurrency(opportunity.totalPrizePool, opportunity.prizeCurrency || "INR")}</span>
                    </div>
                  )}
                </div>

                {opportunity.prizeDetails?.trim() && (
                  <p className="whitespace-pre-line leading-relaxed">{opportunity.prizeDetails}</p>
                )}
                {hasAwards && <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {opportunity.prize1st && (
                    <div className="p-4 rounded-[10px] bg-[#090B0B] border border-[#D8B77A]/30 text-center space-y-1">
                      <div className="text-xl">🥇</div>
                      <div className="text-[11px] font-mono uppercase text-[#A9AAA5]">1st Place Award</div>
                      <div className="text-sm sm:text-base font-bold text-[#F5F1E8] font-mono">
                        {opportunity.prize1st}
                      </div>
                    </div>
                  )}
                  {opportunity.prize2nd && (
                    <div className="p-4 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-center space-y-1">
                      <div className="text-xl">🥈</div>
                      <div className="text-[11px] font-mono uppercase text-[#A9AAA5]">2nd Place Award</div>
                      <div className="text-sm sm:text-base font-bold text-[#F5F1E8] font-mono">
                        {opportunity.prize2nd}
                      </div>
                    </div>
                  )}
                  {opportunity.prize3rd && (
                    <div className="p-4 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-center space-y-1">
                      <div className="text-xl">🥉</div>
                      <div className="text-[11px] font-mono uppercase text-[#A9AAA5]">3rd Place Award</div>
                      <div className="text-sm sm:text-base font-bold text-[#F5F1E8] font-mono">
                        {opportunity.prize3rd}
                      </div>
                    </div>
                  )}
                </div>}

                {opportunity.prizeSpecial && (
                  <div className="p-3 rounded-[10px] bg-[#090B0B] border border-white/[0.06] text-xs text-[#A9AAA5] flex items-center space-x-2">
                    <Award className="w-4 h-4 text-[#D8B77A] flex-shrink-0" />
                    <span><strong className="text-[#F5F1E8]">Special Category Track:</strong> {opportunity.prizeSpecial}</span>
                  </div>
                )}
              </div>
            )}

            {/* Banner Image */}
            {opportunity.banner && (
              <div className="rounded-[12px] overflow-hidden my-6 max-h-80 border border-white/[0.08]">
                <img
                  src={opportunity.banner}
                  alt={opportunity.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Section: Instructor / Speaker */}
            {opportunity.instructor && (
              <div className="p-4 rounded-[12px] bg-[#0E1110] border border-white/[0.06] my-6 flex items-center space-x-3">
                <div className="w-10 h-10 rounded-full bg-[#D8B77A]/15 text-[#D8B77A] flex items-center justify-center font-bold font-mono">
                  👨‍🏫
                </div>
                <div>
                  <div className="text-[11px] font-mono text-[#7E807B] uppercase tracking-wider">
                    Instructor / Speaker
                  </div>
                  <div className="text-sm font-bold text-[#F5F1E8]">
                    {opportunity.instructor}
                  </div>
                </div>
              </div>
            )}

            {/* Section: Full Description */}
            <div className="space-y-3 pt-4 border-t border-white/[0.06]">
              <h2 className="font-bold text-base text-[#F5F1E8]">
                {isHackathon ? "About the hackathon" : "About the Opportunity"}
              </h2>
              <div className="event-description text-xs sm:text-sm text-[#A9AAA5] leading-relaxed whitespace-pre-line">
                {opportunity.description}
              </div>
            </div>

            {/* Section: Eligibility */}
            <div className="space-y-3 pt-6 border-t border-white/[0.06] mt-6">
              <h2 className="font-bold text-base text-[#F5F1E8] flex items-center space-x-2">
                <GraduationCap className="w-4.5 h-4.5 text-[#D8B77A]" />
                <span>Eligibility &amp; Criteria</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#A9AAA5] leading-relaxed">
                {isNativeQuiz
                  ? "Beginner-friendly and open to students and builders from all academic backgrounds. No coding or prior AI experience required."
                  : opportunity.eligibility?.trim() || "Refer to the official organizer notice for exact academic year, degree, and prerequisite criteria."}
              </p>
            </div>

            {/* Section: Skills */}
            {skillsList.length > 0 && (
              <div className="space-y-3 pt-6 border-t border-white/[0.06] mt-6">
                <h2 className="font-bold text-base text-[#F5F1E8]">
                  Skills & Technologies Required
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {skillsList.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-[6px] text-xs font-medium bg-[#0E1110] text-[#D6D5CD] border border-white/[0.06]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Section: Important Dates */}
            <div className="space-y-3 pt-6 border-t border-white/[0.06] mt-6">
              <h2 className="font-bold text-base text-[#F5F1E8] flex items-center space-x-2">
                <Calendar className="w-4.5 h-4.5 text-[#8FA58E]" />
                <span>Important Timeline (IST)</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-[10px] bg-[#0E1110] border border-white/[0.06]">
                  <span className="text-[#7E807B] block font-mono text-[11px]">
                    {isNativeQuiz ? "Registration Closes (IST):" : `${timeline.primaryLabel}:`}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-[#F5F1E8] mt-0.5 block font-mono">
                    {isNativeQuiz ? "1 January 2027, 11:59 PM IST" : timeline.primaryValue}
                  </span>
                </div>
                {(isNativeQuiz || opportunity.startDate) && (
                  <div className="p-3 rounded-[10px] bg-[#0E1110] border border-white/[0.06]">
                    <span className="text-[#7E807B] block font-mono text-[11px]">
                      {isNativeQuiz ? "Quiz Attempt Window (IST):" : "Event / Program Start:"}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[#F5F1E8] mt-0.5 block font-mono">
                      {isNativeQuiz
                        ? "3 January 2027, 6:00 PM – 9:00 PM IST"
                        : opportunity.startDate
                        ? formatDate(opportunity.startDate)
                        : ""}
                    </span>
                  </div>
                )}
              </div>
              {timeline.secondaryEventText && !isNativeQuiz && (
                <p className="text-[11.5px] text-[#A9AAA5] font-mono">
                  {timeline.secondaryEventText}
                </p>
              )}
            </div>

            {/* Section: Additional & Contact */}
            {(opportunity.additionalInfo || opportunity.contactInfo) && (
              <div className="space-y-3 pt-6 border-t border-white/[0.06] mt-6">
                <h2 className="font-bold text-base text-[#F5F1E8]">
                  Additional Information
                </h2>
                {opportunity.additionalInfo && (
                  <p className="text-xs sm:text-sm text-[#A9AAA5] leading-relaxed">
                    {opportunity.additionalInfo}
                  </p>
                )}
                {opportunity.contactInfo && (
                  <div className="flex items-center space-x-2 text-xs text-[#D8B77A] pt-1 font-mono">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Contact: {opportunity.contactInfo}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Sidebar */}
        <div className="event-actions min-w-0 lg:col-span-1 space-y-5 lg:sticky lg:top-24">
          <div className="rounded-[18px] bg-[#111615] p-6 border border-white/[0.08] space-y-4 shadow-card">
            {isExpired && !isNativeQuiz && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">
                    {timeline.kind === "EVENT_DATE_NO_CUTOFF" ? "Event Completed" : "Applications Closed"}
                  </div>
                  <div className="text-[11px] text-rose-300/80">
                    {timeline.kind === "EVENT_DATE_NO_CUTOFF"
                      ? `The event date (${formatDate(opportunity.deadline)}) has passed. This listing is archived for reference.`
                      : `The deadline (${timeline.primaryValue}) has passed. This listing is archived for reference.`}
                  </div>
                </div>
              </div>
            )}

            {/* Primary Action Button: Auth Protected & Closed-aware */}
            {isNativeQuiz ? quizLink : isExpired ? (
              <button
                type="button"
                disabled
                className="w-full flex items-center justify-center space-x-2 py-3 px-6 rounded-[9px] font-semibold text-xs sm:text-sm text-[#7E807B] bg-[#151A18] border border-white/[0.08] cursor-not-allowed text-center"
              >
                <Lock className="w-4 h-4" />
                <span>Closed</span>
              </button>
            ) : isExternal ? (
              isSafeUrl(opportunity.externalUrl || opportunity.applicationUrl) ? (
                <div className="space-y-2.5">
                  <a
                    href={opportunity.externalUrl || opportunity.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleExternalClick}
                    className="w-full flex items-center justify-center space-x-2 py-3 px-6 rounded-[9px] font-semibold text-xs sm:text-sm text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] shadow-sm transition-all text-center"
                  >
                    <span>Apply on official site</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  {userApplication ? (
                    <Link
                      href="/dashboard/applications"
                      className="w-full flex items-center justify-center space-x-2 py-2 px-4 rounded-[9px] text-xs font-medium text-[#8FA58E] bg-[#8FA58E]/10 border border-[#8FA58E]/30 hover:bg-[#8FA58E]/20 transition-all text-center"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Tracked as Submitted Externally • View Status</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!currentUser) {
                          setAuthModalOpen(true);
                          return;
                        }
                        const res = await fetch(`/api/opportunities/${opportunity.id}/apply`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            name: currentUser.name,
                            email: currentUser.email,
                            statusSource: "EXTERNAL_SELF_REPORTED",
                          }),
                        });
                        const d = await res.json();
                        if (res.ok && d.application) setUserApplication(d.application);
                      }}
                      className="w-full flex items-center justify-center space-x-1.5 py-2 px-4 rounded-[9px] text-[11.5px] font-medium text-[#A9AAA5] hover:text-[#F5F1E8] bg-[#151A18] border border-white/[0.08] transition-colors"
                    >
                      <Send className="w-3 h-3" />
                      <span>I Applied Externally — Track Status on NIMBLUX</span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full flex items-center justify-center space-x-2 py-3 px-6 rounded-[9px] font-semibold text-xs sm:text-sm text-[#7E807B] bg-[#151A18] border border-white/[0.08] cursor-not-allowed text-center"
                >
                  <AlertCircle className="w-4 h-4" />
                  <span>External Link Unavailable</span>
                </button>
              )
            ) : ["COURSE", "BOOTCAMP"].includes(oppType) ? (
              <button
                type="button"
                onClick={handleRegisterClick}
                className="w-full flex items-center justify-center space-x-2 py-3 px-6 rounded-[9px] font-semibold text-xs sm:text-sm text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] shadow-sm transition-all text-center"
              >
                <Ticket className="w-4 h-4" />
                <span>
                  {userRegistration && userRegistration.status !== "CANCELLED"
                    ? "Enrolled (View Pass)"
                    : "Enroll"}
                </span>
              </button>
            ) : isApplicationFlow ? (
              <button
                type="button"
                onClick={handleApplyClick}
                className="w-full flex items-center justify-center space-x-2 py-3 px-6 rounded-[9px] font-semibold text-xs sm:text-sm text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] shadow-sm transition-all text-center"
              >
                <Send className="w-4 h-4" />
                <span>
                  {userApplication
                    ? "View Submitted Application"
                    : "Apply on NIMBLUX"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRegisterClick}
                className="w-full flex items-center justify-center space-x-2 py-3 px-6 rounded-[9px] font-semibold text-xs sm:text-sm text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] shadow-sm transition-all text-center"
              >
                <Ticket className="w-4 h-4" />
                <span>
                  {userRegistration && userRegistration.status !== "CANCELLED"
                    ? "Registered (Manage Pass)"
                    : "Register on NIMBLUX"}
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleBookmark}
                disabled={saving}
                className={`flex items-center justify-center space-x-2 py-2 px-4 rounded-[8px] text-xs font-semibold border transition-all ${
                  saved
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/30"
                    : "bg-[#0E1110] text-[#A9AAA5] border-white/[0.06] hover:text-[#F5F1E8] hover:border-white/[0.12]"
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-[#D8B77A]" : ""}`} />
                <span>{saved ? "Saved" : "Save"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="flex items-center justify-center space-x-2 py-2 px-4 rounded-[8px] text-xs font-semibold bg-[#0E1110] text-[#A9AAA5] border border-white/[0.06] hover:text-[#F5F1E8] hover:border-white/[0.12] transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>

            {calendarEvent && (
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={buildGoogleCalendarUrl(calendarEvent)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackEvent("calendar_save", {
                      opportunity_id: opportunity.id,
                      category: opportunity.category,
                      format: "google_calendar",
                    })
                  }
                  className="flex items-center justify-center space-x-1.5 py-2 px-3 rounded-[8px] text-[11px] font-medium bg-[#0E1110] text-[#A9AAA5] border border-white/[0.06] hover:text-[#D8B77A] hover:border-[#D8B77A]/30 transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Add to Calendar</span>
                </a>
                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="flex items-center justify-center space-x-1.5 py-2 px-3 rounded-[8px] text-[11px] font-medium bg-[#0E1110] text-[#A9AAA5] border border-white/[0.06] hover:text-[#F5F1E8] hover:border-white/[0.15] transition-colors"
                >
                  <span>Download .ics</span>
                </button>
              </div>
            )}

            {!isExpired && timeline.hasKnownDeadlineForCalendar && (
              <button
                type="button"
                onClick={handleToggleReminder}
                disabled={reminderLoading}
                className={`w-full flex items-center justify-center space-x-2 py-2 px-4 rounded-[8px] text-xs font-medium border transition-colors ${
                  reminderSaved
                    ? "bg-[#8FA58E]/15 text-[#8FA58E] border-[#8FA58E]/30"
                    : "bg-[#0E1110] text-[#A9AAA5] border-white/[0.06] hover:text-[#F5F1E8]"
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{reminderSaved ? "Deadline Reminder Set (48h before)" : "Set Deadline Reminder"}</span>
              </button>
            )}

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="flex items-center space-x-1.5 text-[#7E807B] hover:text-rose-400 transition-colors text-[11px]"
              >
                <Flag className="w-3 h-3" />
                <span>Report incorrect information</span>
              </button>
            </div>
          </div>

          {/* Verification Box */}
          <div className="rounded-[18px] bg-[#111615] p-5 border border-white/[0.08] space-y-2.5 shadow-card">
            <div className="flex items-center space-x-2 text-xs font-mono font-bold text-[#F5F1E8] uppercase tracking-wider">
              {isUnverifiedListing ? <AlertCircle size={16} /> : <ShieldCheck size={16} />}
              <span>{isUnverifiedListing ? "Check the official source" : "Source checked"}</span>
            </div>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              {isExternal
                ? "Applications are submitted on the external host website."
                : "This listing accepts native in-platform applications directly on NIMBLUX."}
            </p>
            <div className="pt-1">
              <Link
                href={`/organizer/${slugify(opportunity.organization)}`}
                className="inline-flex items-center space-x-1.5 text-xs font-medium text-[#D8B77A] hover:text-[#E7D5B2] transition-colors"
              >
                <span>View listings from {opportunity.organization}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
            {opportunity.createdBy && (
              <div className="pt-3 border-t border-white/[0.06] flex items-center space-x-2.5 text-xs text-[#A9AAA5]">
                <div className="w-6 h-6 rounded-full bg-[#D8B77A]/20 text-[#D8B77A] flex items-center justify-center font-bold text-[10px] font-mono">
                  {opportunity.createdBy.name.charAt(0)}
                </div>
                <div>
                  <div className="text-[#F5F1E8] font-medium">{opportunity.createdBy.name}</div>
                  {opportunity.createdBy.college && (
                    <div className="text-[10px] text-[#7E807B]">{opportunity.createdBy.college}</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Opportunities */}
      {related.length > 0 && (
        <div className="mt-16 pt-12 border-t border-white/[0.06]">
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="flex items-center space-x-2 text-[#D8B77A] text-xs font-mono uppercase tracking-wider mb-1 font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Similar Opportunities</span>
              </div>
              <h2 className="font-semibold text-2xl text-[#F5F1E8] tracking-tight">
                More in {categoryMeta.name}
              </h2>
            </div>
            <Link
              href={`/${opportunity.category.toLowerCase()}`}
              className="text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2] transition-colors"
            >
              View all →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {related.map((rel) => (
              <OpportunityCard key={rel.id} opportunity={rel} compact />
            ))}
          </div>
        </div>
      )}

      {/* Auth Required Modal (Intercepts unauthenticated users) */}
      <AuthRequiredModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="Please sign in to continue."
        actionName={isApplicationFlow ? `apply for "${opportunity.title}"` : `register for "${opportunity.title}"`}
        redirectUrl={`/opportunity/${opportunity.slug}?action=${isApplicationFlow ? "apply" : "register"}`}
        onAuthenticated={handleAuthenticated}
      />

      {/* In-Platform Modals */}
      <OpportunityApplyModal
        isOpen={applyModalOpen}
        onClose={() => setApplyModalOpen(false)}
        opportunity={opportunity}
        onSuccess={checkParticipationStatus}
        onRequestAuth={() => setAuthModalOpen(true)}
      />

      <OpportunityRegisterModal
        isOpen={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        opportunity={opportunity}
        onSuccess={checkParticipationStatus}
        onRequestAuth={() => setAuthModalOpen(true)}
      />

      {/* Share & Report Modals */}
      <ShareModal
        isOpen={shareOpen}
        title={opportunity.title}
        url={currentUrl}
        onClose={() => setShareOpen(false)}
      />

      <ReportModal
        isOpen={reportOpen}
        opportunityId={opportunity.id}
        opportunityTitle={opportunity.title}
        onClose={() => setReportOpen(false)}
      />

      {/* Sticky Mobile Bottom Apply Bar */}
      <div className="event-mobile-action lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#111615]/95 backdrop-blur-md border-t border-white/[0.1] px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#F5F1E8] truncate">{opportunity.title}</div>
          <div className="text-[10.5px] font-mono text-[#A9AAA5]">
            {isNativeQuiz ? "Cutoff: 1 Jan 2027, 11:59 PM IST" : timeline.statusBadgeText}
          </div>
        </div>
        {isNativeQuiz ? (
          <Link href={AI_QUIZ_URL} className="px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold flex-shrink-0">
            Open AI Quiz
          </Link>
        ) : isExpired ? (
          <span className="px-4 py-2 rounded-lg bg-[#151A18] text-[#7E807B] text-xs font-semibold border border-white/[0.08] flex-shrink-0">
            Closed
          </span>
        ) : isExternal && isSafeUrl(opportunity.externalUrl || opportunity.applicationUrl) ? (
          <a
            href={opportunity.externalUrl || opportunity.applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleExternalClick}
            className="px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold flex-shrink-0"
          >
            Apply on official site
          </a>
        ) : (
          <button
            type="button"
            onClick={["COURSE", "BOOTCAMP"].includes(oppType) || !isApplicationFlow ? handleRegisterClick : handleApplyClick}
            className="px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold flex-shrink-0"
          >
            {["COURSE", "BOOTCAMP"].includes(oppType)
              ? "Enroll"
              : isApplicationFlow
              ? "Apply on NIMBLUX"
              : "Register on NIMBLUX"}
          </button>
        )}
      </div>
    </div>
  );
}
