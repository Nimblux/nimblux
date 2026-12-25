"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Sparkles,
  Inbox,
  ArrowRight,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Filter,
  Layers,
  ExternalLink,
} from "lucide-react";
import { useClientSession } from "@/components/common/SessionAndBookmarkProvider";
import OpportunityCard from "@/components/cards/OpportunityCard";
import { formatDate, getDaysRemaining } from "@/lib/utils";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Items" },
  { value: "SAVED", label: "Saved" },
  { value: "INTERESTED", label: "Interested" },
  { value: "APPLIED", label: "Applied" },
  { value: "UNDER_REVIEW", label: "Under Review" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "SELECTED", label: "Selected" },
  { value: "REJECTED", label: "Archived / Rejected" },
];

export default function SavedOpportunitiesPage() {
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isGuest, setIsGuest] = useState(false);

  const {user, sessionLoaded} = useClientSession();
  useEffect(() => {
    if (!sessionLoaded) return;
    let cancelled = false;
    setLoading(true);
    setIsGuest(!user);
    const load = async () => {
      try {
        if (user) {
          const res = await fetch("/api/bookmarks", {cache:"no-store"});
          if (!res.ok) throw new Error("Saved opportunities unavailable");
          const data = await res.json();
          if (!cancelled) setOpportunities(data.opportunities || []);
          return;
        }
        const parsed = JSON.parse(localStorage.getItem("nimblux_guest_bookmarks") || "[]");
        const ids = Array.isArray(parsed) ? Array.from(new Set<string>(parsed.filter((id:unknown) => typeof id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(id)))) : [];
        let opportunities: any[] = [];
        // Batch sequentially so a large saved list never creates a request burst.
        for (let i = 0; i < ids.length && !cancelled; i += 50) {
          const query = new URLSearchParams({ids:ids.slice(i,i+50).join(","),limit:"50",includeExpired:"true"});
          const res = await fetch("/api/opportunities?" + query);
          if (!res.ok) throw new Error("Saved opportunities unavailable");
          const data = await res.json();
          opportunities = opportunities.concat((data.opportunities || []).map((o:any) => ({...o,isBookmarked:true,applicationStatus:"SAVED"})));
        }
        if (!cancelled) setOpportunities(opportunities);
      } catch {
        if (!cancelled) setOpportunities([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [user, sessionLoaded]);

  const handleStatusChange = async (opportunityId: string, newStatus: string) => {
    setOpportunities((prev) =>
      prev.map((o) => (o.id === opportunityId ? { ...o, applicationStatus: newStatus } : o))
    );

    if (!isGuest) {
      try {
        await fetch("/api/bookmarks", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ opportunityId, status: newStatus }),
        });
      } catch (e) {
        console.error("Failed to update status on server:", e);
      }
    }
  };

  const handleBookmarkToggle = (id: string, isSaved: boolean) => {
    if (!isSaved) {
      setOpportunities((prev) => prev.filter((o) => o.id !== id));
      if (isGuest) {
        try {
          const raw = localStorage.getItem("nimblux_guest_bookmarks");
          if (raw) {
            const ids = JSON.parse(raw).filter((item: string) => item !== id);
            localStorage.setItem("nimblux_guest_bookmarks", JSON.stringify(ids));
          }
        } catch {}
      }
    }
  };

  const filtered = opportunities.filter((o) => {
    if (statusFilter === "ALL") return true;
    return (o.applicationStatus || "SAVED") === statusFilter;
  });

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center space-x-2 text-[#D8B77A] text-xs font-mono uppercase tracking-wider mb-1 font-semibold">
            <Bookmark className="w-3.5 h-3.5" />
            <span>STUDENT APPLICATION TRACKER</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-[700] text-[#F5F1E8]">
            Saved Opportunities & Application Pipeline
          </h1>
          <p className="text-xs text-[#A9AAA5] mt-1">
            Track deadlines, monitor your application stages, and never miss an opportunity closing date.
          </p>
        </div>

        {isGuest && (
          <div className="p-3 rounded-[12px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-xs text-[#D8B77A] flex items-center space-x-2">
            <Sparkles className="w-4 h-4 flex-shrink-0" />
            <span>
              Guest mode active. <Link href="/login?redirect=/saved" className="underline font-semibold">Log in</Link> to sync across all your devices.
            </span>
          </div>
        )}
      </div>

      {/* Status Pipeline Tabs */}
      <div className="flex items-center overflow-x-auto gap-2 pb-2 scrollbar-none">
        {STATUS_OPTIONS.map((opt) => {
          const count =
            opt.value === "ALL"
              ? opportunities.length
              : opportunities.filter((o) => (o.applicationStatus || "SAVED") === opt.value).length;

          return (
            <button
              key={opt.value}
              onClick={() => setStatusFilter(opt.value)}
              className={`px-3.5 py-1.5 rounded-[8px] text-xs font-mono whitespace-nowrap transition-colors flex items-center space-x-1.5 ${
                statusFilter === opt.value
                  ? "bg-[#D8B77A] text-[#090B0B] font-semibold"
                  : "bg-[#111615] text-[#A9AAA5] border border-white/[0.08] hover:text-[#F5F1E8]"
              }`}
            >
              <span>{opt.label}</span>
              <span className="opacity-70 text-[10px]">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="text-center py-24 text-xs font-mono text-[#A9AAA5]">
          Loading your opportunity pipeline...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-16 rounded-[20px] bg-[#111615] border border-white/[0.08] text-center space-y-4">
          <Bookmark className="w-10 h-10 text-[#D8B77A] mx-auto" />
          <h3 className="text-base font-semibold text-[#F5F1E8]">
            {statusFilter === "ALL"
              ? "No saved opportunities yet"
              : `No opportunities in '${statusFilter}' status`}
          </h3>
          <p className="text-xs text-[#A9AAA5] max-w-sm mx-auto leading-relaxed">
            Click the bookmark icon on any opportunity card while browsing to save it to your personal application tracker.
          </p>
          <div className="pt-2">
            <Link
              href="/opportunities"
              className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
            >
              <span>Explore Opportunities</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((opp) => {
            const daysInfo = getDaysRemaining(opp.deadline);

            return (
              <div
                key={opp.id}
                className="rounded-[18px] bg-[#111615] border border-white/[0.08] hover:border-white/[0.18] transition-all flex flex-col justify-between overflow-hidden shadow-card p-5 space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-[5px] bg-white/[0.05] border border-white/[0.08] text-[#D8B77A] uppercase">
                      {opp.category}
                    </span>
                    <button
                      onClick={() => handleBookmarkToggle(opp.id, false)}
                      className="text-xs text-rose-400/80 hover:text-rose-300 font-mono"
                    >
                      Remove
                    </button>
                  </div>

                  <Link href={`/opportunity/${opp.slug}`}>
                    <h3 className="text-base font-semibold text-[#F5F1E8] hover:text-[#D8B77A] transition-colors line-clamp-2">
                      {opp.title}
                    </h3>
                  </Link>

                  <p className="text-xs text-[#A9AAA5] font-mono mt-1">
                    {opp.organization} • {opp.location}
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-white/[0.06]">
                  {/* Deadline Indicator */}
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#7E807B] flex items-center space-x-1">
                      <Clock className="w-3 h-3" />
                      <span>Deadline:</span>
                    </span>
                    <span className={daysInfo.isUrgent ? "text-rose-400 font-bold" : "text-[#D8B77A]"}>
                      {formatDate(opp.deadline)} ({daysInfo.text})
                    </span>
                  </div>

                  {/* Tracking Status Dropdown */}
                  <div>
                    <label className="block text-[10.5px] font-mono text-[#7E807B] mb-1">
                      Application Stage:
                    </label>
                    <select
                      value={opp.applicationStatus || "SAVED"}
                      onChange={(e) => handleStatusChange(opp.id, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-[7px] bg-[#0E1110] border border-white/[0.1] text-xs text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50 font-mono"
                    >
                      <option value="SAVED">Saved for Later</option>
                      <option value="INTERESTED">Interested (Preparing)</option>
                      <option value="APPLIED">Applied</option>
                      <option value="UNDER_REVIEW">Under Review</option>
                      <option value="SHORTLISTED">Shortlisted for Interview</option>
                      <option value="SELECTED">Selected / Offer Received</option>
                      <option value="REJECTED">Archived / Rejected</option>
                    </select>
                  </div>

                  {/* Action Link */}
                  <div className="pt-2">
                    <Link
                      href={`/opportunity/${opp.slug}`}
                      className="w-full inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-[8px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
                    >
                      <span>View & Apply</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
