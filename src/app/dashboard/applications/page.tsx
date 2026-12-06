"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Send, ArrowRight, Bookmark } from "lucide-react";
import { formatDate, getApplicationStageBadge } from "@/lib/utils";
import { APPLICATION_STAGES } from "@/lib/constants";

const EXTERNAL_STATUS_OPTIONS = [
  { value: "SAVED", label: "Saved" },
  { value: "APPLIED", label: "Applied" },
  { value: "UNDER_REVIEW", label: "Under Review" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "INTERVIEW", label: "Interview" },
  { value: "SELECTED", label: "Selected" },
  { value: "REJECTED", label: "Rejected" },
  { value: "WITHDRAWN", label: "Withdrawn" },
];

export default function MyApplicationsPage() {
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<any[]>([]);
  const [trackedExternal, setTrackedExternal] = useState<any[]>([]);
  const [statusMessage, setStatusMessage] = useState("");

  const loadData = () => {
    Promise.all([
      fetch("/api/users/applications").then((r) => r.json()).catch(() => ({})),
      fetch("/api/bookmarks").then((r) => r.json()).catch(() => ({})),
    ])
      .then(([appData, bookData]) => {
        setApplications(appData.applications || []);
        setTrackedExternal(bookData.opportunities || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpdateExternalStatus = async (opportunityId: string, status: string) => {
    const res = await fetch("/api/bookmarks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ opportunityId, status }),
    });
    if (res.ok) {
      setTrackedExternal((prev) =>
        prev.map((item) =>
          item.id === opportunityId ? { ...item, applicationStatus: status } : item
        )
      );
      setStatusMessage("Application tracking status updated.");
      setTimeout(() => setStatusMessage(""), 2500);
    }
  };

  const handleUpdateTrackedAppStatus = async (opportunityId: string, status: string) => {
    const res = await fetch(`/api/opportunities/${opportunityId}/apply`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setStatusMessage("Self-tracked application milestone updated.");
      loadData();
      setTimeout(() => setStatusMessage(""), 2500);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#D8B77A] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div>
          <h2 className="font-bold text-2xl text-[#F5F1E8]">Application Tracker</h2>
          <p className="text-xs text-[#A9AAA5] mt-0.5">
            Track native NIMBLUX applications and manually manage statuses for external opportunities.
          </p>
        </div>
        <div className="text-xs font-mono text-[#D8B77A]">
          {applications.length} native • {trackedExternal.length} tracked
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-xl bg-[#8FA58E]/15 border border-[#8FA58E]/30 text-xs text-[#F5F1E8]">
          {statusMessage}
        </div>
      )}

      {/* Native Applications */}
      <section className="space-y-4">
        <h3 className="text-sm font-mono uppercase tracking-wider text-[#A9AAA5]">
          In-Platform Applications
        </h3>
        {applications.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-[#111615] border border-white/[0.08] space-y-3">
            <Send className="w-7 h-7 text-[#D8B77A] mx-auto" />
            <p className="text-xs text-[#A9AAA5]">
              No native in-platform applications yet.
            </p>
            <Link
              href="/internships"
              className="inline-flex items-center space-x-2 px-5 py-2 rounded-xl font-semibold text-xs text-[#090B0B] bg-[#D8B77A]"
            >
              <span>Explore Internships</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {applications.map((app) => {
              const opp = app.opportunity;
              const badge = getApplicationStageBadge(app.status);
              const currentStageIndex = APPLICATION_STAGES.findIndex((s) => s.key === app.status);
              const isExternalSelfReported = app.statusSource === "EXTERNAL_SELF_REPORTED";
              const decisionDue = app.decisionExpectedAt || opp?.decisionDate;
              const isDecisionDelayed =
                Boolean(decisionDue) &&
                new Date(decisionDue).getTime() < Date.now() &&
                ["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED"].includes(app.status);

              return (
                <div
                  key={app.id}
                  className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-xs text-[#A9AAA5]">{opp?.organization}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                            isExternalSelfReported
                              ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                          }`}
                        >
                          {isExternalSelfReported ? "External (Self-Tracked)" : "NIMBLUX Verified Native"}
                        </span>
                      </div>
                      <Link
                        href={`/opportunity/${opp?.slug}`}
                        className="font-bold text-base text-[#F5F1E8] hover:text-[#D8B77A]"
                      >
                        {opp?.title}
                      </Link>
                      <div className="text-[11px] text-[#7E807B] font-mono mt-0.5">
                        Submitted {formatDate(app.createdAt)}
                        {decisionDue ? ` • Expected decision: ${formatDate(decisionDue)}` : ""}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <span className={`px-3 py-1 rounded-lg text-xs font-mono ${badge.className}`}>
                        {badge.label}
                      </span>
                      {isExternalSelfReported && (
                        <select
                          value={app.status}
                          onChange={(e) => handleUpdateTrackedAppStatus(opp?.id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg bg-[#090B0B] border border-white/[0.1] text-[11px] text-[#F5F1E8]"
                          aria-label={`Update self-tracked status for ${opp?.title}`}
                        >
                          <option value="SUBMITTED">Submitted Externally</option>
                          <option value="UNDER_REVIEW">Under Review</option>
                          <option value="SHORTLISTED">Shortlisted</option>
                          <option value="INTERVIEW">Interview Stage</option>
                          <option value="SELECTED">Selected</option>
                          <option value="REJECTED">Rejected</option>
                          <option value="WITHDRAWN">Withdrawn</option>
                        </select>
                      )}
                    </div>
                  </div>

                  {isDecisionDelayed && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11.5px] text-amber-200 leading-relaxed">
                      The organizer&apos;s expected decision window has passed without a final response. NIMBLUX never auto-rejects applications — your submission remains open while pending organizer review.
                    </div>
                  )}

                  {currentStageIndex >= 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10px] font-mono">
                      {APPLICATION_STAGES.map((st, idx) => (
                        <div
                          key={st.key}
                          className={`px-2 py-1 rounded text-center border ${
                            idx <= currentStageIndex
                              ? "bg-[#D8B77A]/15 border-[#D8B77A]/35 text-[#D8B77A]"
                              : "bg-[#090B0B] border-white/[0.06] text-[#7E807B]"
                          }`}
                        >
                          {st.label}
                        </div>
                      ))}
                    </div>
                  )}

                  {Array.isArray(app.statusHistory) && app.statusHistory.length > 0 && (
                    <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                      <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#7E807B]">
                        Milestone Timeline
                      </div>
                      <div className="space-y-1">
                        {app.statusHistory.map((h: any) => (
                          <div key={h.id} className="flex items-start justify-between gap-2 text-[11px]">
                            <span className="text-[#F5F1E8]">
                              <strong className="text-[#D8B77A] font-mono">{h.status}</strong>
                              {h.note ? ` — ${h.note}` : ""}
                            </span>
                            <span className="text-[#7E807B] font-mono flex-shrink-0">
                              {formatDate(h.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* External & Saved Pipeline */}
      <section className="space-y-4 pt-4 border-t border-white/[0.08]">
        <div className="flex items-center space-x-2">
          <Bookmark className="w-4 h-4 text-[#D8B77A]" />
          <h3 className="text-sm font-mono uppercase tracking-wider text-[#A9AAA5]">
            External & Saved Opportunity Tracker
          </h3>
        </div>
        {trackedExternal.length === 0 ? (
          <p className="text-xs text-[#7E807B]">
            Bookmark any opportunity to track its application status (Saved → Applied → Shortlisted → Interview → Selected).
          </p>
        ) : (
          <div className="space-y-3">
            {trackedExternal.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-[#111615] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-[#A9AAA5]">{item.organization}</div>
                  <Link
                    href={`/opportunity/${item.slug}`}
                    className="font-semibold text-sm text-[#F5F1E8] hover:text-[#D8B77A]"
                  >
                    {item.title}
                  </Link>
                  <div className="text-[11px] text-[#7E807B] font-mono">
                    Deadline: {formatDate(item.deadline)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={item.applicationStatus || "SAVED"}
                    onChange={(e) => handleUpdateExternalStatus(item.id, e.target.value)}
                    aria-label={`Status for ${item.title}`}
                    className="px-3 py-1.5 rounded-xl bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
                  >
                    {EXTERNAL_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
