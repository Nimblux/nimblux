"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Clock,
  Bookmark,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Share2,
  Check,
  MapPin,
  Globe,
} from "lucide-react";
import { deriveTimelineDisplay, formatDate, getWorkModeBadge } from "@/lib/utils";
import { formatCurrency } from "@/lib/hackathon";
import { trackEvent } from "@/lib/analytics";
import { deriveFinancialDisplay } from "@/lib/compensation";
import { useClientSession } from "@/components/common/SessionAndBookmarkProvider";

export interface OpportunityCardData {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  opportunityType?: string;
  organization: string;
  logo?: string | null;
  banner?: string | null;
  location: string;
  mode: string;
  eligibility?: string | null;
  stipend?: string | null;
  salary?: string | null;
  registrationFee?: string | null;
  isPaid?: boolean;
  price?: string | null;
  currency?: string | null;
  hasPrizePool?: boolean;
  totalPrizePool?: string | null;
  prizeCurrency?: string | null;
  prize1st?: string | null;
  isExternal?: boolean;
  externalUrl?: string | null;
  applicationUrl: string;
  deadline: string | Date;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  deadlineTimezone?: string | null;
  curriculum?: string | null;
  instructor?: string | null;
  benefits?: string | null;
  requirements?: string | null;
  officialSourceUrl?: string | null;
  featured?: boolean;
  verified?: boolean;
  lastVerifiedAt?: string | Date | null;
  updatedAt?: string | Date | null;
  sourceName?: string | null;
  clicksCount?: number;
  viewsCount?: number;
  skills?: string | null;
  compensationType?: string | null;
  feeType?: string | null;
  isBookmarked?: boolean;
}

interface OpportunityCardProps {
  opportunity: OpportunityCardData;
  onBookmarkToggle?: (id: string, isSaved: boolean) => void;
  compact?: boolean;
}

export default function OpportunityCard({
  opportunity,
  onBookmarkToggle,
  compact = false,
}: OpportunityCardProps) {
  const { user, sessionLoaded, bookmarkedIds, setLocalBookmark } = useClientSession();
  const [saved, setSaved] = useState(
    Boolean(opportunity.isBookmarked || bookmarkedIds.has(opportunity.id))
  );
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [logoError, setLogoError] = useState(false);

  React.useEffect(() => {
    if (!sessionLoaded) return;
    if (user) { setSaved(bookmarkedIds.has(opportunity.id)); return; }
    try {
      const ids: unknown = JSON.parse(localStorage.getItem("nimblux_guest_bookmarks") || "[]");
      setSaved(Array.isArray(ids) && ids.includes(opportunity.id));
    } catch { setSaved(false); }
  }, [user, sessionLoaded, bookmarkedIds, opportunity.id]);

  const oppType = (opportunity.opportunityType || opportunity.category || "OTHER").toUpperCase();
  const timeline = deriveTimelineDisplay(opportunity);
  const isExpired = timeline.isClosed && !timeline.isRolling;
  const modeBadge = getWorkModeBadge(opportunity.mode);
  const deadlineMs = opportunity.deadline ? new Date(opportunity.deadline).getTime() : NaN;
  const daysLeft = Number.isNaN(deadlineMs)
    ? null
    : Math.ceil((deadlineMs - Date.now()) / 86_400_000);
  const urgency =
    isExpired || daysLeft === null || timeline.isRolling
      ? null
      : daysLeft <= 0
        ? { label: "Closes today", cls: "bg-rose-500/15 text-rose-300 border-rose-500/40" }
        : daysLeft <= 7
          ? { label: `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`, cls: "bg-rose-500/15 text-rose-300 border-rose-500/40" }
          : daysLeft <= 30
            ? { label: `${daysLeft} days left`, cls: "bg-amber-500/15 text-amber-300 border-amber-500/40" }
            : { label: `${daysLeft} days left`, cls: "bg-white/[0.05] text-[#A9AAA5] border-white/[0.1]" };

  const handleBookmark = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!sessionLoaded || saving) return;
    setSaving(true);
    const nextSaved = !saved;
    try {
      if (!user) {
        const raw = JSON.parse(localStorage.getItem("nimblux_guest_bookmarks") || "[]");
        let ids: string[] = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
        ids = nextSaved ? Array.from(new Set([...ids, opportunity.id])).slice(-500) : ids.filter(id => id !== opportunity.id);
        localStorage.setItem("nimblux_guest_bookmarks", JSON.stringify(ids));
        setSaved(nextSaved);
        onBookmarkToggle?.(opportunity.id, nextSaved);
      } else {
        const res=await fetch("/api/bookmarks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({opportunityId:opportunity.id})});
        if (!res.ok) throw new Error("Could not save bookmark");
        const data=await res.json();
        if (typeof data.saved !== "boolean") throw new Error("Invalid bookmark result");
        setSaved(data.saved);setLocalBookmark(opportunity.id,data.saved);
        onBookmarkToggle?.(opportunity.id,data.saved);
      }
      trackEvent("bookmark",{opportunity_id:opportunity.id,title:opportunity.title,category:opportunity.category,saved:nextSaved});
    } catch { /* Preserve previous state on failure; no guest fallback for signed-in users. */ }
    finally { setSaving(false); }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/opportunity/${opportunity.slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: opportunity.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  };

  const handleApplyClick = () => {
    trackEvent("apply_click", {
      opportunity_id: opportunity.id,
      title: opportunity.title,
      organization: opportunity.organization,
      category: opportunity.category,
    });
    fetch(`/api/opportunities/${opportunity.id}/click`, { method: "POST" }).catch(() => {});
  };

  const skillsList = opportunity.skills
    ? opportunity.skills.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3)
    : [];

  const financial = deriveFinancialDisplay(opportunity);
  const feePillCls =
    financial.feeType === "FREE"
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
      : financial.feeType === "PAID"
        ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/40"
        : "bg-white/[0.05] text-[#A9AAA5] border-white/[0.1]";
  const isUnverifiedState =
    !opportunity.verified ||
    (opportunity.category?.toLowerCase() === "courses" && !financial.isCourseCompleteForFeature);

  const getButtonLabel = () => {
    if (isExpired) return "Closed";
    if (opportunity.isExternal) return "Apply on official site";
    if (["COURSE", "BOOTCAMP"].includes(oppType)) return "Enroll";
    if (["WORKSHOP", "EVENT", "WEBINAR", "CONFERENCE", "WORKSHOPS", "EVENTS"].includes(oppType)) {
      return "Register on NIMBLUX";
    }
    if (opportunity.slug === "nimblux-ai-quiz-from-prompts-to-predictions") return "Register on NIMBLUX";
    return "Apply on NIMBLUX";
  };

  // Separate Compensation vs Registration Fee distinctly; never label undisclosed compensation as Unpaid
  const renderCompensation = () => {
    if (opportunity.hasPrizePool && opportunity.totalPrizePool) {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="text-[#D8B77A] font-medium font-sans text-[12px]">
            Prize: {formatCurrency(opportunity.totalPrizePool, opportunity.prizeCurrency || "INR")}
          </span>
        </div>
      );
    }
    if (financial.compensationType === "PAID") {
      return (
        <div className="flex flex-col items-start gap-0.5 min-w-0">
          <span className="text-[#8FA58E] font-medium font-sans text-[12px] leading-snug break-words">
            {financial.compensationLabel}
          </span>
        </div>
      );
    }
    if (financial.compensationType === "UNPAID") {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="text-[#A9AAA5] font-medium font-sans text-[11.5px]">Unpaid</span>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-start gap-0.5">
        {["INTERNSHIP", "INTERNSHIPS", "JOB", "JOBS", "APPRENTICESHIP", "FELLOWSHIP", "FELLOWSHIPS"].includes(oppType) && (
          <span className="text-xs font-sans text-[#7E807B]">Comp. not disclosed</span>
        )}
      </div>
    );
  };

  const verifiedDate = opportunity.lastVerifiedAt || opportunity.updatedAt;
  const sourceLabel =
    opportunity.sourceName || (opportunity.isExternal ? "Official Portal" : "NIMBLUX Direct");

  return (
    <article
      data-category={opportunity.category}
      className={`nmx-directory-card group relative rounded-xl bg-[#111615] border transition-all duration-200 flex flex-col justify-between overflow-hidden ${
        opportunity.featured
          ? "border-white/[0.12] hover:border-[#D8B77A]/40 shadow-card hover:shadow-card-hover"
          : "border-white/[0.08] hover:border-white/[0.15] shadow-soft"
      } ${isExpired ? "opacity-80" : ""}`}
    >
      {/* Featured Badge */}
      {opportunity.featured && !isExpired && (
        <div className="absolute top-0 right-0 z-10">
          <div className="flex items-center space-x-1 px-2.5 py-0.5 bg-[#D8B77A] text-[#090B0B] text-[9.5px] font-sans font-bold tracking-wider uppercase rounded-bl-[10px]">
            <Sparkles className="w-2.5 h-2.5" />
            <span>Featured</span>
          </div>
        </div>
      )}

      {/* Main Card Body */}
      <div className="nmx-card-body p-5 space-y-3">
        <div className="nmx-card-identity space-y-3">
        {/* Organization Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-[#0E1110] border border-white/[0.08] flex items-center justify-center p-1.5 shadow-sm overflow-hidden flex-shrink-0">
              {opportunity.logo && !logoError ? (
                <img
                  src={opportunity.logo}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className="w-full h-full object-contain rounded-[7px]"
                  onError={() => setLogoError(true)}
                />
              ) : (
                <div className="w-full h-full rounded-[7px] bg-[#151A18] flex items-center justify-center font-bold text-[#D8B77A] text-xs font-sans">
                  {opportunity.organization.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="font-semibold text-sm text-[#F5F1E8] truncate">
                  {opportunity.organization}
                </span>
                {!isUnverifiedState ? (
                  <span title="Source checked by NIMBLUX" className="inline-flex">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#8FA58E] flex-shrink-0" />
                  </span>
                ) : (
                  <span className="inline-flex px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[9px] font-sans uppercase">
                    Unverified
                  </span>
                )}
              </div>
              <div className="nmx-card-meta flex flex-wrap items-center gap-1.5 mt-1">
                <span className="text-xs font-medium text-[#A9AAA5] capitalize">
                  {opportunity.category.replace(/-/g, " ")}
                </span>
                <span className="text-xs text-[#A9AAA5]">
                  {modeBadge.label}
                </span>
                {opportunity.location && opportunity.location.trim().toLowerCase() !== modeBadge.label.trim().toLowerCase() && (
                  <span className="nmx-card-location inline-flex items-center space-x-0.5 text-[11px] text-[#7E807B] truncate max-w-[140px]">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{opportunity.location}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-1 flex-shrink-0 pt-1">
            <button
              type="button"
              onClick={handleShare}
              className="p-1.5 rounded-[8px] bg-[#0E1110] text-[#7E807B] border border-white/[0.06] hover:text-[#F5F1E8] hover:border-white/[0.14] transition-colors"
              title="Share opportunity"
              aria-label="Share opportunity"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#8FA58E]" /> : <Share2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleBookmark}
              disabled={saving || !sessionLoaded}
              className={`p-1.5 rounded-[8px] border transition-colors ${
                saved
                  ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/30"
                  : "bg-[#0E1110] text-[#7E807B] border-white/[0.06] hover:text-[#F5F1E8] hover:border-white/[0.14]"
              }`}
              title={saved ? "Remove from saved" : "Save opportunity"}
              aria-label={saved ? "Remove from saved" : "Save opportunity"}
              aria-pressed={saved}
            >
              <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-[#D8B77A]" : ""}`} />
            </button>
          </div>
        </div>

        {/* Opportunity Title */}
        <Link
          href={`/opportunity/${opportunity.slug}`} prefetch={false}
          className="block group/title focus:outline-none"
        >
          <h3 className="font-bold text-lg text-[#F5F1E8] group-hover/title:underline decoration-1 underline-offset-4 transition-colors line-clamp-2 leading-snug">
            {opportunity.title}
          </h3>
        </Link>
        </div>

        {/* Fee + deadline urgency badges (decision info first) */}
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Fee and deadline">
          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11.5px] font-bold border ${feePillCls}`}>
            {financial.feeLabel}
          </span>
          {urgency && (
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-bold border ${urgency.cls}`}>
              <Clock className="w-3 h-3" aria-hidden="true" />
              {urgency.label}
            </span>
          )}
          {isExpired && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11.5px] font-bold border bg-white/[0.05] text-[#7E807B] border-white/[0.1]">
              Closed
            </span>
          )}
        </div>

        {/* Description */}
        {!compact && opportunity.description && (
          <p className="text-sm text-[#A9AAA5] line-clamp-2 leading-relaxed font-normal">
            {opportunity.description}
          </p>
        )}

        {/* Eligibility Summary */}
        {!compact && (
          <div className="nmx-card-eligibility text-xs text-[#A9AAA5] line-clamp-2">
            <span className="text-[#7E807B]">Eligibility: </span>
            <span>
              {opportunity.eligibility?.trim() || "Check official notice for eligibility"}
            </span>
          </div>
        )}

        {/* Skills Tags */}
        {skillsList.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {skillsList.map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-[5px] text-xs bg-[#0E1110] text-[#A9AAA5] border border-white/[0.06]"
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        {/* Source & Last Checked Metadata */}
        <div className="flex items-center justify-between text-xs text-[#7E807B] font-sans pt-1 gap-2">
          <span className="inline-flex items-center space-x-1 truncate">
            <Globe className="w-3 h-3 text-[#7E807B] flex-shrink-0" />
            <span className="truncate">{sourceLabel}</span>
          </span>
          {verifiedDate && (
            <span className="truncate">Last checked {formatDate(verifiedDate)}</span>
          )}
        </div>
      </div>

      {/* Footer Info & Action Button */}
      <div className="nmx-card-footer px-5 py-3.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-col min-w-0">
          {renderCompensation()}
          <div className="flex items-center space-x-1 font-sans text-xs text-[#7E807B] mt-0.5">
            <Clock className="w-3 h-3 text-[#A9AAA5] flex-shrink-0" />
            <span
              className={
                isExpired
                  ? "text-[#7E807B] line-through"
                  : timeline.isUrgent
                  ? "text-rose-400 font-semibold"
                  : timeline.isRolling
                  ? "text-[#D8B77A]"
                  : ""
              }
            >
              {timeline.kind === "EVENT_DATE_NO_CUTOFF"
                ? `${timeline.statusBadgeText} • ${timeline.primaryValue}`
                : timeline.statusBadgeText}
            </span>
          </div>
        </div>

        {(() => {
          const isRegistrationType = ["WORKSHOP", "EVENT", "WEBINAR", "CONFERENCE"].includes(oppType);
          const actionQuery = isExpired || opportunity.isExternal ? "" : isRegistrationType ? "?action=register" : "?action=apply";
          return (
            <Link
              href={`/opportunity/${opportunity.slug}${actionQuery}`}
              onClick={handleApplyClick}
              className={`inline-flex items-center space-x-1 px-3.5 py-1.5 rounded-[8px] text-sm font-semibold transition-colors flex-shrink-0 ${
                isExpired
                  ? "bg-[#151A18] text-[#A9AAA5] border border-white/[0.08] hover:text-[#F5F1E8]"
                  : "text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] shadow-sm"
              }`}
            >
              <span>{getButtonLabel()}</span>
              <ArrowRight className="w-3 h-3 ml-0.5" />
            </Link>
          );
        })()}
      </div>
    </article>
  );
}
