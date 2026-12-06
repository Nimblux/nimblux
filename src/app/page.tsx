import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Briefcase,
  Code,
  Building2,
  Calendar,
  GraduationCap,
  Trophy,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  BookOpen,
  Compass,
  Lock,
  FileCheck2,
  Flame,
  Clock,
  Images,
  Award,
} from "lucide-react";
import { AI_QUIZ_SLUG, AI_QUIZ_URL, REGISTRATION_CLOSE, QUIZ_END } from "@/lib/ai-quiz";
import { prisma } from "@/lib/prisma";
import SearchBar from "@/components/filters/SearchBar";
import OpportunityCard from "@/components/cards/OpportunityCard";
import CategoryCard from "@/components/cards/CategoryCard";
import HackathonCard from "@/components/cards/HackathonCard";
import QuickVerifyCertificate from "@/components/home/QuickVerifyCertificate";
import RecommendedOpportunitiesStrip from "@/components/home/RecommendedOpportunitiesStrip";
import NewsletterSignupSection from "@/components/home/NewsletterSignupSection";
import HomeFaqSection from "@/components/home/HomeFaqSection";
import { CATEGORIES } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { isSafeUrl } from "@/lib/url-safety";
import { generateOrganizationSchema, generateWebsiteSchema } from "@/lib/structured-data";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "NIMBLUX — Your Future Starts With the Right Opportunity",
  description:
    "Discover internships, jobs, hackathons, scholarships, learning opportunities and communities personalized for your career journey.",
  alternates: {
    canonical: "https://www.nimblux.xyz",
  },
};

const POPULAR_SUGGESTIONS = [
  { label: "Remote Internships", href: "/remote-internships" },
  { label: "AI ML Internships", href: "/ai-ml-internships" },
  { label: "Online Hackathons", href: "/online-hackathons" },
  { label: "Engineering Scholarships", href: "/engineering-scholarships" },
  { label: "Campus Ambassador", href: "/student-ambassador-programs" },
];

export default async function HomePage() {
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    trendingOpportunities,
    recentOpportunities,
    closingSoonOpportunities,
    featuredInternships,
    scholarshipsList,
    freeHackathonOpportunities,
    hackathonsList,
    nimbluxEvents,
    recentWinners,
    galleryAlbums,
    latestArticles,
    sponsorsList,
    categoryCounts,
    totalApprovedCount,
    distinctOrgs,
    hackathonsCount,
    eventsCount,
    legacyCertsCount,
    legacyHackCertsCount,
    issuedCertsCount,
    nativeQuiz,
  ] = await Promise.all([
    prisma.opportunity.findMany({
      where: { status: "APPROVED", deadline: { gte: now } },
      orderBy: [{ clicksCount: "desc" }, { viewsCount: "desc" }, { featured: "desc" }],
      take: 4,
    }),
    prisma.opportunity.findMany({
      where: { status: "APPROVED", deadline: { gte: now } },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.opportunity.findMany({
      where: { status: "APPROVED", deadline: { gte: now, lte: sevenDaysFromNow } },
      orderBy: { deadline: "asc" },
      take: 4,
    }),
    prisma.opportunity.findMany({
      where: {
        status: "APPROVED",
        category: "internships",
        compensationType: "PAID",
        deadline: { gte: now },
      },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 4,
    }),
    prisma.opportunity.findMany({
      where: {
        status: "APPROVED",
        category: "scholarships",
        deadline: { gte: now },
      },
      orderBy: [{ featured: "desc" }, { deadline: "asc" }],
      take: 4,
    }),
    prisma.opportunity.findMany({
      where: {
        status: "APPROVED",
        category: "hackathons",
        feeType: "FREE",
        deadline: { gte: now },
      },
      orderBy: [{ featured: "desc" }, { deadline: "asc" }],
      take: 4,
    }),
    prisma.hackathon.findMany({
      where: { status: { in: ["PUBLISHED", "APPROVED"] }, endDate: { gte: now } },
      orderBy: { startDate: "asc" },
      take: 3,
      include: {
        _count: { select: { registrations: true, teams: true, submissions: true } },
      },
    }),
    prisma.event.findMany({
      orderBy: { eventDate: "desc" },
      take: 3,
    }),
    prisma.hackathonWinner.findMany({
      orderBy: { announcedAt: "desc" },
      take: 4,
      include: {
        hackathon: { select: { title: true, slug: true } },
        team: { select: { name: true } },
        submission: { select: { title: true } },
      },
    }),
    prisma.galleryAlbum.findMany({
      where: { isPublished: true, isArchived: false },
      orderBy: [{ isFeatured: "desc" }, { eventDate: "desc" }],
      take: 3,
      include: {
        _count: { select: { photos: true } },
      },
    }),
    prisma.blogPost.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      take: 3,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        category: true,
        readingTimeMin: true,
        publishedAt: true,
        coverImage: true,
      },
    }),
    prisma.hackathonSponsor.findMany({
      distinct: ["name"],
      take: 8,
      select: { id: true, name: true, logo: true, websiteUrl: true, tier: true },
    }),
    prisma.opportunity.groupBy({
      by: ["category"],
      where: { status: "APPROVED", deadline: { gte: now } },
      _count: { id: true },
    }),
    prisma.opportunity.count({ where: { status: "APPROVED" } }),
    prisma.opportunity.findMany({
      where: { status: "APPROVED" },
      select: { organization: true },
      distinct: ["organization"],
    }),
    prisma.hackathon.count({
      where: { status: { in: ["PUBLISHED", "APPROVED", "COMPLETED"] } },
    }),
    prisma.event.count(),
    prisma.certificate.count(),
    prisma.hackathonCertificate.count(),
    prisma.issuedCertificate.count({ where: { verificationStatus: "VALID" } }),
    now.getTime() < QUIZ_END ? prisma.opportunity.findFirst({
      where: { slug: AI_QUIZ_SLUG, status: "APPROVED", isExternal: false },
      select: { id: true },
    }) : Promise.resolve(null),
  ]);

  const countMap: Record<string, number> = {};
  categoryCounts.forEach((c) => {
    countMap[c.category.toLowerCase()] = c._count.id;
  });

  const sixTargetSlugs = [
    "internships",
    "jobs",
    "hackathons",
    "workshops",
    "events",
    "scholarships",
  ];
  const sixCategories = sixTargetSlugs
    .map((slug) => CATEGORIES.find((c) => c.slug === slug))
    .filter(Boolean);

  const shortcuts = [
    { label: "Internships", href: "/internships", icon: Briefcase },
    { label: "Jobs", href: "/jobs", icon: Building2 },
    { label: "Hackathons", href: "/hackathons", icon: Code },
    { label: "Scholarships", href: "/scholarships", icon: GraduationCap },
    { label: "Competitions", href: "/competitions", icon: Trophy },
    { label: "Workshops", href: "/workshops", icon: Sparkles },
    { label: "Certificates", href: "/certificates", icon: Award },
    { label: "Gallery", href: "/gallery", icon: Images },
  ];

  const totalOrganizationsCount = distinctOrgs.length;
  const totalHackathonsAndEventsCount = hackathonsCount + eventsCount;
  const totalIssuedCredentialsCount =
    legacyCertsCount + legacyHackCertsCount + issuedCertsCount;

  const websiteSchema = generateWebsiteSchema();
  const orgSchema = generateOrganizationSchema();

  return (
    <div className="relative min-h-screen bg-[#090B0B] text-[#F5F1E8] overflow-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
      />

      {/* Subtle Ambient Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[520px] pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-15%] left-1/2 -translate-x-1/2 w-[780px] h-[400px] bg-gold-radial opacity-60 blur-[100px] rounded-full" />
      </div>

      {/* 1. HERO SECTION */}
      <section className="relative z-10 pt-14 sm:pt-20 pb-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-white/[0.04] border border-white/[0.08] text-[#A9AAA5] text-[11px] font-mono tracking-wider uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D8B77A]" />
              <span>TECHNOLOGY • INNOVATION • COMMUNITY</span>
            </div>

            <h1 className="text-[36px] sm:text-[50px] lg:text-[58px] font-bold text-[#F5F1E8] tracking-[-0.035em] leading-[1.06]">
              Your Future Starts With{" "}
              <span className="text-[#D8B77A]">the Right Opportunity.</span>
            </h1>

            <p className="text-[15px] sm:text-[17px] text-[#A9AAA5] leading-relaxed max-w-xl font-normal">
              Discover internships, jobs, hackathons, scholarships, learning opportunities and communities personalized for your career journey.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/opportunities"
                className="inline-flex items-center space-x-2 px-6 py-3 rounded-[9px] text-[14px] font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] shadow-sm transition-all"
              >
                <span>Explore Opportunities</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/ai"
                className="inline-flex items-center space-x-2 px-5 py-3 rounded-[9px] text-[14px] font-medium text-[#F5F1E8] bg-[#151A18] hover:bg-[#181F1C] border border-white/[0.08] hover:border-white/[0.15] transition-all"
              >
                <Sparkles className="w-4 h-4 text-[#D8B77A]" />
                <span>Find My AI Matches</span>
              </Link>
            </div>

            {nativeQuiz && (
              <Link href={AI_QUIZ_URL} className="flex max-w-xl items-center justify-between gap-4 rounded-xl border border-[#D8B77A]/30 bg-[#D8B77A]/5 px-4 py-3 hover:bg-[#D8B77A]/10">
                <span><span className="block text-sm font-semibold text-[#F5F1E8]">AI Quiz: From Prompts to Predictions</span>
                  <span className="text-xs text-[#D8B77A]">{now.getTime() < REGISTRATION_CLOSE ? "Free registration closes 1 Jan, 11:59 PM IST" : "Quiz window: 3 Jan, 6–9 PM IST"}</span></span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#D8B77A]" aria-hidden />
              </Link>
            )}

            {/* Global Search Bar */}
            <div className="pt-2 max-w-2xl space-y-2.5">
              <SearchBar largeHero />
              <div className="flex items-center flex-wrap gap-1.5 text-[11px]">
                <span className="text-[#7E807B] font-mono mr-1">Popular:</span>
                {POPULAR_SUGGESTIONS.map(({ label, href }) => (
                  <Link
                    key={href}
                    href={href}
                    className="px-2 py-0.5 rounded bg-[#111615] border border-white/[0.06] text-[#A9AAA5] hover:text-[#D8B77A] hover:border-[#D8B77A]/30 transition-colors"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Category Shortcuts */}
            <div className="flex items-center flex-wrap gap-2 pt-1">
              {shortcuts.map((sc) => (
                <Link
                  key={sc.label}
                  href={sc.href}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-[8px] bg-[#111615] hover:bg-[#151A18] border border-white/[0.06] hover:border-white/[0.15] text-[#A9AAA5] hover:text-[#F5F1E8] transition-colors text-xs font-medium"
                >
                  <sc.icon className="w-3.5 h-3.5 text-[#D8B77A]" />
                  <span>{sc.label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Right Column Visual */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-[20px] overflow-hidden border border-white/[0.08] bg-[#111615] shadow-2xl">
              <div className="absolute inset-0 bg-gradient-to-t from-[#090B0B] via-transparent to-transparent opacity-50 z-10 pointer-events-none" />
              <Image
                src="/hero-workspace.jpg"
                alt="NIMBLUX Student Opportunity and Career Ecosystem"
                width={720}
                height={540}
                priority
                className="w-full h-[380px] sm:h-[460px] lg:h-[520px] object-cover object-center"
              />
              <div className="absolute bottom-4 left-4 right-4 z-20 p-3.5 rounded-[14px] bg-[#111615]/95 backdrop-blur-md border border-white/[0.08] flex items-center justify-between gap-2">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-[8px] bg-[#8FA58E]/15 border border-[#8FA58E]/30 flex items-center justify-center text-[#8FA58E]">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[12.5px] font-semibold text-[#F5F1E8]">
                      Verified Source Registry
                    </div>
                    <div className="text-[11px] text-[#A9AAA5]">
                      Official links • Auditable credentials
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono font-medium text-[#D8B77A]">
                  Free to browse
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. VERIFIED PLATFORM STATISTICS (REAL DB COUNTS) */}
      <section className="border-y border-white/[0.08] bg-[#0E1110] py-10 px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-bold text-[#F5F1E8] tracking-tight">
              {totalApprovedCount.toLocaleString()}
            </div>
            <div className="text-xs text-[#A9AAA5] uppercase tracking-wider font-medium">
              Verified Opportunities
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-bold text-[#D8B77A] tracking-tight">
              {totalOrganizationsCount.toLocaleString()}
            </div>
            <div className="text-xs text-[#A9AAA5] uppercase tracking-wider font-medium">
              Listed Organizations
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-bold text-[#8FA58E] tracking-tight">
              {totalHackathonsAndEventsCount.toLocaleString()}
            </div>
            <div className="text-xs text-[#A9AAA5] uppercase tracking-wider font-medium">
              Hackathons & Events
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-bold text-[#F5F1E8] tracking-tight">
              {totalIssuedCredentialsCount.toLocaleString()}
            </div>
            <div className="text-xs text-[#A9AAA5] uppercase tracking-wider font-medium">
              Issued Credentials
            </div>
          </div>
        </div>
      </section>

      {/* PERSONALIZED RECOMMENDATIONS (Authenticated Users Only) */}
      <RecommendedOpportunitiesStrip />

      {/* 3. TRENDING OPPORTUNITIES */}
      {trendingOpportunities.length > 0 && (
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A] mb-1">
                <Flame className="w-3.5 h-3.5" />
                <span>High Student Interest</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                Trending opportunities
              </h2>
            </div>
            <Link
              href="/opportunities?sort=popular"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
            >
              <span>View all trending</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {trendingOpportunities.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp as any} />
            ))}
          </div>
        </section>
      )}

      {/* 4. CLOSING SOON & RECENTLY ADDED */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06] space-y-14">
        {closingSoonOpportunities.length > 0 && (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
              <div>
                <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-rose-400 mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Closing Within 7 Days</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                  Closing soon opportunities
                </h2>
              </div>
              <Link
                href="/opportunities?sort=deadline&deadline=7d"
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
              >
                <span>See all deadlines</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {closingSoonOpportunities.map((opp) => (
                <OpportunityCard key={opp.id} opportunity={opp as any} />
              ))}
            </div>
          </div>
        )}

        {recentOpportunities.length > 0 && (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                  Recently added opportunities
                </h2>
                <p className="mt-1 text-sm text-[#A9AAA5]">
                  Latest verified internships, jobs, scholarships, and student programs.
                </p>
              </div>
              <Link
                href="/opportunities?sort=latest"
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
              >
                <span>Browse latest</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recentOpportunities.map((opp) => (
                <OpportunityCard key={opp.id} opportunity={opp as any} />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 5. PAID INTERNSHIPS */}
      {featuredInternships.length > 0 && (
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                Paid internships
              </h2>
              <p className="mt-1 text-sm text-[#A9AAA5]">
                Verified engineering, AI/ML, product, and remote student internships with transparent stipends.
              </p>
            </div>
            <Link
              href="/internships?comp=paid"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
            >
              <span>All paid internships</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredInternships.map((opp) => (
              <OpportunityCard key={opp.id} opportunity={opp as any} />
            ))}
          </div>
        </section>
      )}

      {/* 5B. FREE HACKATHONS & SCHOLARSHIPS */}
      {(freeHackathonOpportunities.length > 0 || scholarshipsList.length > 0) && (
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06] space-y-12">
          {freeHackathonOpportunities.length > 0 && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                    Free hackathons
                  </h2>
                  <p className="mt-1 text-sm text-[#A9AAA5]">
                    Zero registration fee coding sprints, AI builds, and university challenges.
                  </p>
                </div>
                <Link
                  href="/hackathons?fee=free"
                  className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
                >
                  <span>Browse free hackathons</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {freeHackathonOpportunities.map((opp) => (
                  <OpportunityCard key={opp.id} opportunity={opp as any} />
                ))}
              </div>
            </div>
          )}

          {scholarshipsList.length > 0 && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                    Scholarships &amp; grants
                  </h2>
                  <p className="mt-1 text-sm text-[#A9AAA5]">
                    Verified tuition awards, merit fellowships, and academic research support.
                  </p>
                </div>
                <Link
                  href="/scholarships"
                  className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
                >
                  <span>All scholarships</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {scholarshipsList.map((opp) => (
                  <OpportunityCard key={opp.id} opportunity={opp as any} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 5C. INDEPENDENT NIMBLUX AI & LEARNING SHOWCASE */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A] mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Independent NIMBLUX AI Suite</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
              AI tools built inside NIMBLUX for your career
            </h2>
          </div>
          <Link
            href="/ai"
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
          >
            <span>Open NIMBLUX AI Hub</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { title: "Explainable AI Matcher", desc: "Transparent fit breakdown with strict eligibility gates across internships, jobs, and scholarships.", href: "/ai?tab=matcher" },
            { title: "Private Resume Analyzer", desc: "Upload PDF/DOCX/TXT privately inside NIMBLUX for ATS readiness, structure, and keyword gap insights.", href: "/ai?tab=resume" },
            { title: "Career Roadmap & Skill Gap", desc: "Turn your target engineering or AI role into weekly actionable milestones and project ideas.", href: "/ai?tab=roadmap" },
            { title: "Learn, Showcase & Ambassadors", desc: "Explore structured tracks, publish student projects, and join campus ambassadors.", href: "/learn" },
          ].map((tool) => (
            <Link
              key={tool.title}
              href={tool.href}
              className="p-5 rounded-[15px] bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 transition-colors flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1.5">
                <h3 className="font-semibold text-sm text-[#F5F1E8]">{tool.title}</h3>
                <p className="text-xs text-[#A9AAA5] leading-relaxed">{tool.desc}</p>
              </div>
              <span className="text-xs font-semibold text-[#D8B77A]">Launch tool →</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. EXPLORE BY CATEGORY */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
              Explore opportunities by category
            </h2>
            <p className="mt-1 text-sm text-[#A9AAA5]">
              Browse verified tracks across internships, hackathons, jobs, scholarships, and courses.
            </p>
          </div>
          <Link
            href="/opportunities"
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
          >
            <span>Browse all categories</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {sixCategories.map((cat) => (
            <CategoryCard
              key={cat!.slug}
              category={cat!}
              count={countMap[cat!.slug] || 0}
            />
          ))}
        </div>
      </section>

      {/* 7. UPCOMING HACKATHONS & NIMBLUX-HOSTED EVENTS */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06] space-y-12">
        {hackathonsList.length > 0 && (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
              <div>
                <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A] mb-1">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Hackathon Arena</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                  Upcoming hackathons
                </h2>
              </div>
              <Link
                href="/hackathons"
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
              >
                <span>Explore all hackathons</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {hackathonsList.map((hack) => (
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
          </div>
        )}

        {nimbluxEvents.length > 0 && (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4">
              <div>
                <h2 className="text-2xl font-bold text-[#F5F1E8] tracking-tight">
                  NIMBLUX-hosted events & workshops
                </h2>
                <p className="mt-1 text-sm text-[#A9AAA5]">
                  Community summits, builder sprints, and hands-on workshops hosted by NIMBLUX.
                </p>
              </div>
              <Link
                href="/events"
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
              >
                <span>View events</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {nimbluxEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-[15px] bg-[#111615] border border-white/[0.08] p-5 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#D8B77A]">
                      <span>{ev.organizer}</span>
                      <span>{formatDate(ev.eventDate)}</span>
                    </div>
                    <h3 className="font-semibold text-base text-[#F5F1E8] line-clamp-2">
                      {ev.title}
                    </h3>
                    <p className="text-xs text-[#A9AAA5] line-clamp-2">{ev.description}</p>
                  </div>
                  <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs">
                    <span className="text-[#7E807B]">{ev.location}</span>
                    {isSafeUrl(ev.registrationUrl) && (
                      <a
                        href={ev.registrationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#D8B77A] font-semibold hover:underline"
                      >
                        Details →
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 8. PREVIOUS EVENT WINNERS & COMMUNITY ACHIEVEMENTS (REAL DB DATA) */}
      {recentWinners.length > 0 && (
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A] mb-1">
                <Trophy className="w-3.5 h-3.5" />
                <span>Hall of Builders</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                Previous event winners
              </h2>
            </div>
            <Link
              href="/community"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
            >
              <span>Community achievements</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentWinners.map((w) => (
              <Link
                key={w.id}
                href={`/hackathon/${w.hackathon.slug}`}
                className="rounded-[15px] bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/35 p-5 space-y-2.5 transition-colors"
              >
                <div className="inline-flex items-center px-2 py-0.5 rounded bg-[#D8B77A]/15 text-[#D8B77A] text-[10.5px] font-mono font-bold">
                  Rank #{w.rank} • {w.title}
                </div>
                <div className="font-semibold text-sm text-[#F5F1E8] line-clamp-1">
                  {w.submission.title}
                </div>
                <div className="text-xs text-[#A9AAA5]">
                  {w.team?.name ? `Team ${w.team.name}` : "Solo Builder"} • {w.hackathon.title}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 9. EVENT GALLERY PREVIEW */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A] mb-1">
              <Images className="w-3.5 h-3.5" />
              <span>Event Moments</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
              NIMBLUX Event Gallery
            </h2>
            <p className="mt-1 text-sm text-[#A9AAA5]">
              Highlights from hackathons, summits, and campus builder gatherings.
            </p>
          </div>
          <Link
            href="/gallery"
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
          >
            <span>Open full gallery</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {galleryAlbums.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {galleryAlbums.map((album) => (
              <Link
                key={album.id}
                href={`/gallery/${album.slug}`}
                className="group rounded-[16px] overflow-hidden bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 transition-all"
              >
                <div className="aspect-[16/10] bg-[#0E1110] relative overflow-hidden">
                  {album.coverImage ? (
                    <img
                      src={album.coverImage}
                      alt={album.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#7E807B]">
                      <Images className="w-8 h-8" />
                    </div>
                  )}
                  <span className="absolute top-3 right-3 px-2 py-0.5 rounded bg-[#090B0B]/80 text-[10.5px] font-mono text-[#F5F1E8] border border-white/[0.1]">
                    {album._count.photos} photos
                  </span>
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-[11px] font-mono text-[#D8B77A] uppercase">{album.category}</div>
                  <h3 className="font-semibold text-base text-[#F5F1E8] group-hover:text-[#D8B77A] transition-colors">
                    {album.title}
                  </h3>
                  {album.location && (
                    <p className="text-xs text-[#A9AAA5]">{album.location}</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-[16px] bg-[#111615] border border-white/[0.08] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-semibold text-base text-[#F5F1E8]">
                Official event albums (ORVIX, Innovathon & Community Meetups)
              </div>
              <p className="text-xs text-[#A9AAA5]">
                Verified photographs published by NIMBLUX administrators will appear here.
              </p>
            </div>
            <Link
              href="/gallery"
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] whitespace-nowrap"
            >
              <span>Visit Gallery</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </section>

      {/* 10. CERTIFICATE VERIFICATION SHORTCUT */}
      <section className="py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10">
        <QuickVerifyCertificate />
      </section>

      {/* 11. LATEST CAREER RESOURCES (REAL DB BLOG POSTS) */}
      {latestArticles.length > 0 && (
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A] mb-1">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Career Resources</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                Latest career guides & insights
              </h2>
            </div>
            <Link
              href="/blog"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
            >
              <span>Read all articles</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {latestArticles.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="rounded-[15px] bg-[#111615] border border-white/[0.08] hover:border-white/[0.16] p-5 flex flex-col justify-between space-y-3 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#D8B77A] uppercase">
                    <span>{post.category}</span>
                    <span className="text-[#7E807B]">{post.readingTimeMin} min read</span>
                  </div>
                  <h3 className="font-semibold text-base text-[#F5F1E8] line-clamp-2">
                    {post.title}
                  </h3>
                  <p className="text-xs text-[#A9AAA5] line-clamp-2 leading-relaxed">
                    {post.excerpt}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#D8B77A]">Read guide →</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 12. CONFIRMED EVENT SPONSORS (ONLY IF PRESENT IN DB) */}
      {sponsorsList.length > 0 && (
        <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
          <div className="text-center mb-6">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#7E807B]">
              Confirmed Hackathon & Event Sponsors
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {sponsorsList.map((s) => (
              <div
                key={s.id}
                className="px-4 py-2 rounded-xl bg-[#111615] border border-white/[0.08] text-xs font-medium text-[#F5F1E8] flex items-center space-x-2"
              >
                {s.logo && (
                  <img src={s.logo} alt={s.name} className="w-5 h-5 rounded object-contain" />
                )}
                <span>{s.name}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 13. TRUST & VERIFICATION POLICY */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
        <div className="text-center max-w-3xl mx-auto mb-10 space-y-2.5">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#8FA58E]/10 border border-[#8FA58E]/25 text-[#8FA58E] text-[11px] font-mono tracking-wider uppercase font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>NIMBLUX TRUST SYSTEM</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
            Clean, verified, zero-scam student discovery
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-2.5">
            <FileCheck2 className="w-5 h-5 text-[#D8B77A]" />
            <h3 className="text-[15px] font-semibold text-[#F5F1E8]">Official Source Verification</h3>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Every listing is reviewed for official company career portals, recognized university hosts, and transparent eligibility.
            </p>
          </div>
          <div className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-2.5">
            <Lock className="w-5 h-5 text-[#8FA58E]" />
            <h3 className="text-[15px] font-semibold text-[#F5F1E8]">Zero Application Fees</h3>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Internships and jobs demanding fees or mandatory training purchases are rejected. Compensation and entry fees are always separated clearly.
            </p>
          </div>
          <div className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-2.5">
            <Calendar className="w-5 h-5 text-[#D8B77A]" />
            <h3 className="text-[15px] font-semibold text-[#F5F1E8]">Clear Expiry & Reporting</h3>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Expired roles clearly show Closed status and stop accepting applications. Community reports trigger moderator review.
            </p>
          </div>
        </div>
      </section>

      {/* 14. ORGANIZER CTA */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10">
        <div className="rounded-[20px] p-8 sm:p-12 border border-white/[0.08] bg-gradient-to-b from-[#151A18] to-[#111615] text-center shadow-card">
          <div className="max-w-2xl mx-auto space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
              Hosting a hackathon, internship, or workshop?
            </h2>
            <p className="text-sm text-[#A9AAA5] leading-relaxed">
              Reach student developers and builders across India. Publish verified opportunities, manage judging, and issue verifiable certificates on NIMBLUX.
            </p>
            <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/submit-opportunity"
                className="px-6 py-2.5 rounded-[9px] text-[13px] font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
              >
                Post an Opportunity →
              </Link>
              <Link
                href="/partners"
                className="px-5 py-2.5 rounded-[9px] text-[13px] font-medium text-[#D8B77A] bg-[#0E1110] hover:bg-[#151A18] border border-[#D8B77A]/30 transition-colors"
              >
                Partner With Us →
              </Link>
              <Link
                href="/organize-hackathon"
                className="px-5 py-2.5 rounded-[9px] text-[13px] font-medium text-[#F5F1E8] bg-[#0E1110] hover:bg-[#151A18] border border-white/[0.08] transition-colors"
              >
                Organize a Hackathon →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 15. NEWSLETTER SIGNUP */}
      <NewsletterSignupSection />

      {/* 16. FREQUENTLY ASKED QUESTIONS */}
      <HomeFaqSection />
    </div>
  );
}
