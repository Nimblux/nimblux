import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import OpportunityCard from "@/components/cards/OpportunityCard";
import HackathonCard from "@/components/cards/HackathonCard";
import {
  Compass,
  Clock,
  Sparkles,
  Trophy,
  Calendar,
  Bell,
  ArrowRight,
  Flame,
  CheckCircle2,
  ShieldCheck,
  Bookmark,
} from "lucide-react";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "NIMBLUX Daily — Your Daily Student Opportunity Feed & Closing Deadlines",
  description:
    "Discover today's newly verified internships, urgent closing-soon opportunities, upcoming hackathons, and scholarship deadlines curated daily for students.",
  alternates: {
    canonical: "https://www.nimblux.xyz/daily",
  },
  openGraph: {
    title: "NIMBLUX Daily — The Daily Student Opportunity Feed",
    description:
      "Freshly vetted student openings, closing-soon alerts, and upcoming hackathon deadlines updated daily.",
    url: "https://www.nimblux.xyz/daily",
    images: ["/nimblux-logo.png"],
  },
};

export default async function NimbluxDailyPage() {
  const currentUser = await getCurrentUser();
  const now = new Date();
  const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  // Parallel DB queries
  const [closingSoonOpps, freshOpps, upcomingHackathons] = await Promise.all([
    // Closing soon: within 3 days
    prisma.opportunity.findMany({
      where: {
        status: "APPROVED",
        deadline: { gte: now, lte: threeDaysFromNow },
      },
      orderBy: { deadline: "asc" },
      take: 4,
    }),
    // Freshly published
    prisma.opportunity.findMany({
      where: {
        status: "APPROVED",
        deadline: { gte: now },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    // Upcoming hackathons
    prisma.hackathon.findMany({
      where: {
        status: { in: ["PUBLISHED", "APPROVED"] },
        endDate: { gte: now },
      },
      orderBy: { startDate: "asc" },
      take: 3,
      include: {
        _count: {
          select: { registrations: true, teams: true, submissions: true },
        },
      },
    }),
  ]);

  let bookmarkedIds = new Set<string>();
  if (currentUser) {
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: currentUser.id },
      select: { opportunityId: true },
    });
    bookmarkedIds = new Set(bookmarks.map((b) => b.opportunityId));
  }

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "NIMBLUX Daily", url: "https://www.nimblux.xyz/daily" },
  ]);

  return (
    <div className="min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />

      {/* Hero Header */}
      <section className="pt-20 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.06]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] text-[11px] font-mono tracking-wider uppercase font-semibold">
              <Compass className="w-3.5 h-3.5" />
              <span>NIMBLUX DAILY OPPORTUNITY RADAR</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-[700] text-[#F5F1E8] tracking-tight">
              Your daily student <br />
              <span className="text-[#D8B77A]">opportunity feed.</span>
            </h1>

            <p className="text-sm sm:text-base text-[#A9AAA5] leading-relaxed font-normal">
              Freshly vetted openings, urgent closing-soon alerts, and upcoming hackathon deadlines updated every 24 hours. Never miss a high-priority deadline.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              href="/saved"
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-[9px] text-xs font-semibold text-[#F5F1E8] bg-[#151A18] hover:bg-[#181F1C] border border-white/[0.08] transition-colors"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span>My Application Pipeline</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 1. URGENT: CLOSING SOON (NEXT 72 HOURS) */}
      {closingSoonOpps.length > 0 && (
        <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.06]">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-[8px] bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#F5F1E8]">Closing Within 72 Hours</h2>
                <p className="text-xs text-[#A9AAA5]">Last call for active student applications</p>
              </div>
            </div>
            <span className="text-xs font-mono text-rose-400 font-semibold px-2.5 py-1 rounded-[6px] bg-rose-500/10 border border-rose-500/20">
              {closingSoonOpps.length} Urgent Roles
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {closingSoonOpps.map((opp) => (
              <OpportunityCard
                key={opp.id}
                opportunity={{
                  ...opp,
                  isBookmarked: bookmarkedIds.has(opp.id),
                } as any}
              />
            ))}
          </div>
        </section>
      )}

      {/* 2. FRESHLY PUBLISHED OPPORTUNITIES */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8 pb-3 border-b border-white/[0.06]">
          <div>
            <h2 className="text-xl font-bold text-[#F5F1E8]">Freshly Verified Today</h2>
            <p className="text-xs text-[#A9AAA5]">Recently added internships, jobs, and student programs</p>
          </div>
          <Link
            href="/opportunities"
            className="text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2] transition-colors flex items-center space-x-1"
          >
            <span>Browse All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {freshOpps.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opportunity={{
                ...opp,
                isBookmarked: bookmarkedIds.has(opp.id),
              } as any}
            />
          ))}
        </div>
      </section>

      {/* 3. UPCOMING HACKATHONS RADAR */}
      {upcomingHackathons.length > 0 && (
        <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
          <div className="flex items-center justify-between mb-8 pb-3 border-b border-white/[0.06]">
            <div>
              <h2 className="text-xl font-bold text-[#F5F1E8]">Upcoming Hackathons Arena</h2>
              <p className="text-xs text-[#A9AAA5]">Registrations currently open for teams and individuals</p>
            </div>
            <Link
              href="/hackathons"
              className="text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2] transition-colors flex items-center space-x-1"
            >
              <span>Explore All Hackathons</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {upcomingHackathons.map((hack) => (
              <HackathonCard
                key={hack.id}
                hackathon={{
                  ...hack,
                  startDate: hack.startDate.toISOString(),
                  endDate: hack.endDate.toISOString(),
                  regEndDate: hack.regEndDate.toISOString(),
                  submissionDeadline: hack.submissionDeadline.toISOString(),
                  registrationCount: hack._count.registrations,
                  teamCount: hack._count.teams,
                  submissionCount: hack._count.submissions,
                } as any}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. DAILY DIGEST SUBSCRIPTION BOX */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto border-t border-white/[0.06]">
        <div className="rounded-[20px] p-8 sm:p-12 border border-white/[0.08] bg-gradient-to-b from-[#151A18] to-[#111615] text-center space-y-4">
          <div className="w-10 h-10 rounded-full bg-[#D8B77A]/10 border border-[#D8B77A]/20 text-[#D8B77A] flex items-center justify-center mx-auto">
            <Bell className="w-5 h-5" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-[700] text-[#F5F1E8] tracking-tight">
            Never miss an urgent deadline again
          </h2>
          <p className="text-xs sm:text-sm text-[#A9AAA5] max-w-lg mx-auto leading-relaxed">
            Get NIMBLUX Daily alerts delivered straight to your inbox every morning with verified opportunities matching your preferred technical track.
          </p>
          <div className="pt-2">
            <Link
              href="#footer-newsletter"
              className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
            >
              <span>Subscribe to NIMBLUX Daily</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
