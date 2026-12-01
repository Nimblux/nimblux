"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Bookmark,
  PlusCircle,
  Sparkles,
  ChevronRight,
  Send,
  Ticket,
  Award,
  Clock,
  Share2,
  Bot,
  Eye,
  Bell,
  Check,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import OpportunityCard from "@/components/cards/OpportunityCard";

export default function DashboardOverviewPage() {
  const [profile, setProfile] = useState<any>(null);
  const [counts, setCounts] = useState({ total: 0, approved: 0, pending: 0, rejected: 0 });
  const [savedCount, setSavedCount] = useState(0);
  const [applicationsCount, setApplicationsCount] = useState(0);
  const [registrationsCount, setRegistrationsCount] = useState(0);
  const [certificatesCount, setCertificatesCount] = useState(0);
  const [recentSubmissions, setRecentSubmissions] = useState<any[]>([]);
  const [recommended, setRecommended] = useState<any[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<any[]>([]);
  const [reminders, setReminders] = useState<any[]>([]);
  const [copilotGoal, setCopilotGoal] = useState("");
  const [copilotResult, setCopilotResult] = useState<any>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copiedPassport, setCopiedPassport] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/users/profile").then((r) => r.json()).catch(() => ({})),
      fetch("/api/users/submissions").then((r) => r.json()).catch(() => ({})),
      fetch("/api/bookmarks").then((r) => r.json()).catch(() => ({})),
      fetch("/api/users/applications").then((r) => r.json()).catch(() => ({})),
      fetch("/api/users/registrations").then((r) => r.json()).catch(() => ({})),
      fetch("/api/users/certificates").then((r) => r.json()).catch(() => ({})),
      fetch("/api/opportunities/recommended?limit=4").then((r) => r.json()).catch(() => ({})),
      fetch("/api/users/views").then((r) => r.json()).catch(() => ({})),
      fetch("/api/users/reminders").then((r) => r.json()).catch(() => ({})),
    ])
      .then(([profData, subData, bookData, appData, regData, certData, recData, viewData, remData]) => {
        if (profData.user) setProfile(profData.user);
        if (subData.counts) setCounts(subData.counts);
        if (subData.submissions) setRecentSubmissions(subData.submissions.slice(0, 5));
        if (bookData.opportunities) setSavedCount(bookData.opportunities.length);
        if (appData.applications) setApplicationsCount(appData.applications.length);
        if (regData.registrations) setRegistrationsCount(regData.registrations.length);
        if (certData.certificates) setCertificatesCount(certData.certificates.length);
        if (recData.opportunities) setRecommended(recData.opportunities);
        if (viewData.recentlyViewed) setRecentlyViewed(viewData.recentlyViewed.slice(0, 4));
        if (remData.reminders) setReminders(remData.reminders.slice(0, 5));
      })
      .finally(() => setLoading(false));
  }, []);

  const profileFields = [
    profile?.name,
    profile?.college,
    profile?.degree,
    profile?.skills,
    profile?.location,
    profile?.githubUrl || profile?.linkedinUrl,
    profile?.resumeUrl,
    profile?.interests,
  ];
  const completedCount = profileFields.filter(Boolean).length;
  const completionPct = Math.round((completedCount / profileFields.length) * 100);

  const handleTogglePassport = async () => {
    if (!profile) return;
    const nextPublic = !profile.passportPublic;
    const res = await fetch("/api/users/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        passportPublic: nextPublic,
        passportSlug: profile.passportSlug || profile.id,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setProfile(data.user);
    }
  };

  const handleCopyPassport = async () => {
    const slug = profile?.passportSlug || profile?.id;
    const url = `${window.location.origin}/passport/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedPassport(true);
    setTimeout(() => setCopiedPassport(false), 2000);
  };

  const runCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    setCopilotLoading(true);
    try {
      const res = await fetch("/api/copilot/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: copilotGoal }),
      });
      if (res.ok) {
        setCopilotResult(await res.json());
      }
    } finally {
      setCopilotLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-[#111615] border border-white/[0.08]" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Profile Completion + Achievement Passport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#F5F1E8]">Profile Completion</h2>
              <p className="text-xs text-[#A9AAA5]">
                Complete your skills, college, interests, and resume to improve Opportunity Radar matches.
              </p>
            </div>
            <span className="font-mono text-lg font-bold text-[#D8B77A]">{completionPct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#090B0B] overflow-hidden">
            <div
              className="h-full bg-[#D8B77A] transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#7E807B]">
              {completedCount} of {profileFields.length} career fields filled
            </span>
            <Link href="/dashboard/profile" className="text-[#D8B77A] font-semibold hover:underline">
              Update Profile & Preferences →
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#111615] border border-white/[0.08] p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#8FA58E]">
              NIMBLUX Achievement Passport
            </div>
            <h2 className="text-base font-bold text-[#F5F1E8]">Shareable Portfolio</h2>
            <p className="text-xs text-[#A9AAA5]">
              Showcase your verified certificates, hackathon wins, and skills via one public URL.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePassport}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                profile?.passportPublic
                  ? "bg-[#8FA58E]/15 border-[#8FA58E]/35 text-[#8FA58E]"
                  : "bg-[#090B0B] border-white/[0.08] text-[#A9AAA5]"
              }`}
            >
              {profile?.passportPublic ? "Publicly Shared" : "Enable Public Passport"}
            </button>
            {profile?.passportPublic && (
              <>
                <Link
                  href={`/passport/${profile.passportSlug || profile.id}`}
                  className="px-3 py-1.5 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold"
                >
                  Open Passport
                </Link>
                <button
                  type="button"
                  onClick={handleCopyPassport}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                >
                  {copiedPassport ? <Check className="w-3.5 h-3.5 text-[#8FA58E]" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{copiedPassport ? "Copied" : "Copy Link"}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/dashboard/applications"
          className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 space-y-2 transition-all"
        >
          <div className="flex items-center justify-between text-xs text-[#A9AAA5] font-mono">
            <span>Applications</span>
            <Send className="w-4 h-4 text-[#D8B77A]" />
          </div>
          <div className="font-bold text-2xl sm:text-3xl text-[#F5F1E8]">{applicationsCount}</div>
          <p className="text-[11px] text-[#7E807B]">Track statuses & external roles</p>
        </Link>

        <Link
          href="/dashboard/registrations"
          className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#8FA58E]/40 space-y-2 transition-all"
        >
          <div className="flex items-center justify-between text-xs text-[#A9AAA5] font-mono">
            <span>Registrations</span>
            <Ticket className="w-4 h-4 text-[#8FA58E]" />
          </div>
          <div className="font-bold text-2xl sm:text-3xl text-[#F5F1E8]">{registrationsCount}</div>
          <p className="text-[11px] text-[#7E807B]">Workshops, hackathons & events</p>
        </Link>

        <Link
          href="/dashboard/certificates"
          className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 space-y-2 transition-all"
        >
          <div className="flex items-center justify-between text-xs text-[#A9AAA5] font-mono">
            <span>Certificates</span>
            <Award className="w-4 h-4 text-[#D8B77A]" />
          </div>
          <div className="font-bold text-2xl sm:text-3xl text-[#F5F1E8]">{certificatesCount}</div>
          <p className="text-[11px] text-[#7E807B]">Verified credentials</p>
        </Link>

        <Link
          href="/dashboard/saved"
          className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-white/[0.2] space-y-2 transition-all"
        >
          <div className="flex items-center justify-between text-xs text-[#A9AAA5] font-mono">
            <span>Saved Items</span>
            <Bookmark className="w-4 h-4 text-[#D8B77A]" />
          </div>
          <div className="font-bold text-2xl sm:text-3xl text-[#F5F1E8]">{savedCount}</div>
          <p className="text-[11px] text-[#7E807B]">Synced across devices</p>
        </Link>
      </div>

      {/* Opportunity Radar Recommendations */}
      {recommended.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-[#D8B77A]" />
              <h2 className="text-lg font-bold text-[#F5F1E8]">Opportunity Radar Matches</h2>
            </div>
            <Link href="/opportunities" className="text-xs text-[#D8B77A] hover:underline">
              Explore all →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommended.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp} compact />
            ))}
          </div>
        </section>
      )}

      {/* Deadline Intelligence & AI Career Copilot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center space-x-2">
            <Bell className="w-4 h-4 text-[#D8B77A]" />
            <h2 className="text-base font-bold text-[#F5F1E8]">Deadline Intelligence</h2>
          </div>
          {reminders.length === 0 ? (
            <p className="text-xs text-[#A9AAA5]">
              No deadline reminders scheduled yet. Click &ldquo;Set Deadline Reminder&rdquo; on any opportunity page.
            </p>
          ) : (
            <div className="space-y-2.5">
              {reminders.map((r) => (
                <Link
                  key={r.id}
                  href={`/opportunity/${r.opportunity.slug}`}
                  className="block p-3 rounded-xl bg-[#090B0B] border border-white/[0.06] hover:border-[#D8B77A]/35"
                >
                  <div className="text-xs font-semibold text-[#F5F1E8] line-clamp-1">
                    {r.opportunity.title}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#A9AAA5] mt-1">
                    <span>{r.opportunity.organization}</span>
                    <span className="text-[#D8B77A]">Due {formatDate(r.opportunity.deadline)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center space-x-2">
            <Bot className="w-4 h-4 text-[#8FA58E]" />
            <h2 className="text-base font-bold text-[#F5F1E8]">NIMBLUX Career Copilot</h2>
          </div>
          <form onSubmit={runCopilot} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={copilotGoal}
              onChange={(e) => setCopilotGoal(e.target.value)}
              placeholder="Enter target role or skill (e.g. React, AI/ML, Scholarship)..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
            />
            <button
              type="submit"
              disabled={copilotLoading}
              className="px-4 py-2 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold"
            >
              {copilotLoading ? "Analyzing..." : "Get Guidance"}
            </button>
          </form>
          {copilotResult && (
            <div className="space-y-3 text-xs pt-2 border-t border-white/[0.06]">
              <ul className="space-y-1.5 text-[#A9AAA5] list-disc list-inside">
                {(copilotResult.checklist || []).map((item: string, i: number) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
              {copilotResult.recommendations?.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {copilotResult.recommendations.slice(0, 4).map((rec: any) => (
                    <Link
                      key={rec.id}
                      href={`/opportunity/${rec.slug}`}
                      className="p-2.5 rounded-lg bg-[#090B0B] border border-white/[0.06] hover:border-[#D8B77A]/40"
                    >
                      <div className="font-semibold text-[#F5F1E8] line-clamp-1">{rec.title}</div>
                      <div className="text-[11px] text-[#7E807B]">{rec.organization}</div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center space-x-2">
            <Eye className="w-4 h-4 text-[#A9AAA5]" />
            <h2 className="text-base font-bold text-[#F5F1E8]">Recently Viewed</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recentlyViewed.map((opp) => (
              <Link
                key={opp.id}
                href={`/opportunity/${opp.slug}`}
                className="p-3.5 rounded-xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 text-xs space-y-1"
              >
                <div className="font-semibold text-[#F5F1E8] line-clamp-1">{opp.title}</div>
                <div className="text-[#A9AAA5]">{opp.organization}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Submissions */}
      <div className="rounded-2xl bg-[#111615] p-6 border border-white/[0.08] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base text-[#F5F1E8]">My Opportunity Postings</h2>
            <p className="text-xs text-[#A9AAA5]">Track moderation status of opportunities you posted.</p>
          </div>
          <Link
            href="/dashboard/submissions"
            className="text-xs font-semibold text-[#D8B77A] flex items-center space-x-1"
          >
            <span>View all ({counts.total})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentSubmissions.length === 0 ? (
          <div className="text-center py-6 space-y-2 text-xs text-[#A9AAA5]">
            <Briefcase className="w-6 h-6 mx-auto text-[#7E807B]" />
            <p>You haven&apos;t posted any opportunities yet.</p>
            <Link
              href="/submit-opportunity"
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-[#090B0B] bg-[#D8B77A]"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Post an Opportunity</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {recentSubmissions.map((sub) => (
              <div
                key={sub.id}
                className="p-3 rounded-xl bg-[#090B0B] border border-white/[0.06] flex items-center justify-between text-xs"
              >
                <span className="font-medium text-[#F5F1E8]">{sub.title}</span>
                <span className="font-mono text-[#D8B77A]">{sub.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
