import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import OpportunityCard from "@/components/cards/OpportunityCard";
import HackathonCard from "@/components/cards/HackathonCard";
import RecommendedOpportunitiesStrip from "@/components/home/RecommendedOpportunitiesStrip";
import {
  Compass,
  Bell,
  ArrowRight,
  Flame,
  Bookmark,
  Trophy,
  GraduationCap,
  BookOpen,
  Calendar,
  Code,
} from "lucide-react";
import { generateBreadcrumbSchema } from "@/lib/structured-data";
import { formatDate } from "@/lib/utils";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "NIMBLUX Daily Radar — Opportunities, Hackathon & Scholarship of the Day",
  description:
    "Discover today's verified internships and jobs, Hackathon of the Day, Scholarship of the Day, closing-soon alerts, and #100DaysOfHackathons.",
  alternates: { canonical: "https://www.nimblux.xyz/daily" },
};

export default async function NimbluxDailyPage({
  searchParams,
}: {
  searchParams: { date?: string };
}) {
  const now = new Date();
  const archiveDate = searchParams.date ? new Date(searchParams.date) : null;
  const isValidArchive = archiveDate && !Number.isNaN(archiveDate.getTime());

  const dayStart = isValidArchive
    ? new Date(archiveDate.getFullYear(), archiveDate.getMonth(), archiveDate.getDate(), 0, 0, 0)
    : null;
  const dayEnd = isValidArchive
    ? new Date(archiveDate.getFullYear(), archiveDate.getMonth(), archiveDate.getDate(), 23, 59, 59)
    : null;

  const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const [
    closingSoonOpps,
    trendingToday,
    todaysInternshipsAndJobs,
    scholarshipOfDay,
    hackathonOfDay,
    learningResources,
  ] = await Promise.all([
    prisma.opportunity.findMany({
      where: { status: "APPROVED", deadline: { gte: now, lte: threeDaysFromNow } },
      orderBy: { deadline: "asc" },
      take: 4,
    }),
    prisma.opportunity.findMany({
      where: {
        status: "APPROVED",
        deadline: { gte: now },
        ...(dayStart && dayEnd ? { createdAt: { gte: dayStart, lte: dayEnd } } : {}),
      },
      orderBy: [{ clicksCount: "desc" }, { viewsCount: "desc" }, { createdAt: "desc" }],
      take: 4,
    }),
    prisma.opportunity.findMany({
      where: {
        status: "APPROVED",
        category: { in: ["internships", "jobs"] },
        deadline: { gte: now },
      },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.opportunity.findFirst({
      where: {
        status: "APPROVED",
        category: "scholarships",
        deadline: { gte: now },
      },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    }),
    prisma.hackathon.findFirst({
      where: {
        status: { in: ["PUBLISHED", "APPROVED"] },
        endDate: { gte: now },
      },
      orderBy: [{ featured: "desc" }, { startDate: "asc" }],
      include: {
        _count: { select: { registrations: true, teams: true, submissions: true } },
      },
    }),
    prisma.blogPost.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      take: 3,
      select: { id: true, title: true, slug: true, excerpt: true, category: true, readingTimeMin: true },
    }),
  ]);

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "NIMBLUX Daily", url: "https://www.nimblux.xyz/daily" },
  ]);

  // Last 5 days archive links
  const archiveDays = Array.from({ length: 5 }).map((_, i) => {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    return {
      label: i === 0 ? "Today" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      iso: d.toISOString().slice(0, 10),
    };
  });

  return (
    <div className="min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />

      {/* Hero Header */}
      <section className="pt-16 pb-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.06] space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] text-[11px] font-mono tracking-wider uppercase font-semibold">
              <Compass className="w-3.5 h-3.5" />
              <span>NIMBLUX DAILY RADAR</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold text-[#F5F1E8] tracking-tight">
              Your daily opportunity <span className="text-[#D8B77A]">radar.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#A9AAA5] leading-relaxed">
              Curated daily: Hackathon of the Day, Scholarship of the Day, today&apos;s internships, urgent deadlines, and #100DaysOfHackathons.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard/applications"
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-[9px] text-xs font-semibold text-[#F5F1E8] bg-[#151A18] border border-white/[0.08]"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span>Application Tracker</span>
            </Link>
            <Link
              href="/dashboard/profile"
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A]"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Digest Preferences</span>
            </Link>
          </div>
        </div>

        {/* Date-wise Archive Pills */}
        <div className="flex items-center flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center space-x-1 text-[#7E807B] font-mono mr-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>Date Archive:</span>
          </span>
          {archiveDays.map((d, idx) => {
            const active = (!searchParams.date && idx === 0) || searchParams.date === d.iso;
            return (
              <Link
                key={d.iso}
                href={idx === 0 ? "/daily" : `/daily?date=${d.iso}`}
                className={`px-3 py-1 rounded-lg font-mono border transition-colors ${
                  active
                    ? "bg-[#D8B77A]/15 border-[#D8B77A]/40 text-[#D8B77A]"
                    : "bg-[#111615] border-white/[0.08] text-[#A9AAA5] hover:text-[#F5F1E8]"
                }`}
              >
                {d.label}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Personalized Recommendations */}
      <RecommendedOpportunitiesStrip />

      {/* Spotlights: Hackathon of the Day + Scholarship of the Day */}
      {(hackathonOfDay || scholarshipOfDay) && (
        <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
          {hackathonOfDay && (
            <div className="space-y-3">
              <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#D8B77A]">
                <Trophy className="w-4 h-4" />
                <span>Hackathon of the Day</span>
              </div>
              <HackathonCard
                hackathon={{
                  ...hackathonOfDay,
                  startDate: hackathonOfDay.startDate.toISOString(),
                  endDate: hackathonOfDay.endDate.toISOString(),
                  regEndDate: hackathonOfDay.regEndDate.toISOString(),
                  submissionDeadline: hackathonOfDay.submissionDeadline.toISOString(),
                  registrationCount: hackathonOfDay._count.registrations,
                  teamCount: hackathonOfDay._count.teams,
                  submissionCount: hackathonOfDay._count.submissions,
                } as any}
              />
            </div>
          )}

          {scholarshipOfDay && (
            <div className="space-y-3">
              <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#8FA58E]">
                <GraduationCap className="w-4 h-4" />
                <span>Scholarship of the Day</span>
              </div>
              <OpportunityCard opportunity={scholarshipOfDay as any} />
            </div>
          )}
        </section>
      )}

      {/* Closing Soon (72h) */}
      {closingSoonOpps.length > 0 && (
        <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-2">
              <Flame className="w-4 h-4 text-rose-400" />
              <h2 className="text-xl font-bold text-[#F5F1E8]">Closing Within 72 Hours</h2>
            </div>
            <Link href="/opportunities?deadline=7d&sort=deadline" className="text-xs text-[#D8B77A]">
              View all →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {closingSoonOpps.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp as any} />
            ))}
          </div>
        </section>
      )}

      {/* Today's Internships & Jobs */}
      {todaysInternshipsAndJobs.length > 0 && (
        <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-[#F5F1E8]">Today&apos;s Internships & Jobs</h2>
              <p className="text-xs text-[#A9AAA5]">Verified openings with direct official portals</p>
            </div>
            <Link href="/internships" className="text-xs text-[#D8B77A]">
              All internships →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {todaysInternshipsAndJobs.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp as any} />
            ))}
          </div>
        </section>
      )}

      {/* Trending Today */}
      {trendingToday.length > 0 && (
        <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-[#F5F1E8]">
                {isValidArchive ? `Archive: ${formatDate(archiveDate!)}` : "Trending Opportunities Today"}
              </h2>
            </div>
            <Link href="/opportunities?sort=popular" className="text-xs text-[#D8B77A]">
              Browse all →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {trendingToday.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp as any} />
            ))}
          </div>
        </section>
      )}

      {/* #100DaysOfHackathons + Learning Resources */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06] grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-[#111615] border border-[#D8B77A]/30 p-6 space-y-3">
          <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono text-[#D8B77A] uppercase">
            <Code className="w-3.5 h-3.5" />
            <span>#100DaysOfHackathons</span>
          </div>
          <h2 className="text-xl font-bold text-[#F5F1E8]">Build Consistently, Ship Publicly</h2>
          <p className="text-xs text-[#A9AAA5] leading-relaxed">
            Join student builders discovering new hackathons, forming teams, and building portfolio-grade projects every week on NIMBLUX.
          </p>
          <div className="pt-2 flex gap-2">
            <Link
              href="/hackathons"
              className="px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold"
            >
              Join a Hackathon
            </Link>
            <Link
              href="/community"
              className="px-4 py-2 rounded-lg bg-[#151A18] border border-white/[0.08] text-xs text-[#F5F1E8]"
            >
              Community Hub
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <BookOpen className="w-4 h-4 text-[#D8B77A]" />
              <h2 className="text-base font-bold text-[#F5F1E8]">Daily Learning Resources</h2>
            </div>
            <Link href="/guides" className="text-xs text-[#D8B77A]">
              All Guides →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {learningResources.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="p-3.5 rounded-xl bg-[#090B0B] border border-white/[0.06] hover:border-[#D8B77A]/40 space-y-1.5"
              >
                <div className="text-[10px] font-mono text-[#D8B77A] uppercase">{post.category}</div>
                <div className="font-semibold text-xs text-[#F5F1E8] line-clamp-2">{post.title}</div>
                <div className="text-[10.5px] text-[#7E807B]">{post.readingTimeMin} min read</div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
