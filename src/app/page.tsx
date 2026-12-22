import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Clock,
  Flame,
  Trophy,
  ShieldCheck,
  Sparkles,
  ChevronRight,
  BookOpen,
  Lock,
  FileCheck2,
  Images,
} from "lucide-react";
import { AI_QUIZ_URL, REGISTRATION_CLOSE, QUIZ_END } from "@/lib/ai-quiz";
import { getHomePublicData } from "@/lib/public-discovery";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import SearchBar from "@/components/filters/SearchBar";
import OpportunityCard from "@/components/cards/OpportunityCard";
import CategoryCard from "@/components/cards/CategoryCard";
import HackathonCard from "@/components/cards/HackathonCard";
import QuickVerifyCertificate from "@/components/home/QuickVerifyCertificate";
import RecommendedOpportunitiesStrip from "@/components/home/RecommendedOpportunitiesStrip";
import HomeFaqSection from "@/components/home/HomeFaqSection";
import { CATEGORIES } from "@/lib/constants";
import { formatDate, getWorkModeBadge } from "@/lib/utils";
import { deriveFinancialDisplay } from "@/lib/compensation";
import { isSafeUrl } from "@/lib/url-safety";
import { generateOrganizationSchema, generateWebsiteSchema } from "@/lib/structured-data";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "NIMBLUX — Verified Internships, Hackathons & Scholarships",
  description:
    "Find verified internships, hackathons, jobs and scholarships for students in India — eligibility, fees and deadlines clear before you apply.",
  alternates: {
    canonical: "https://www.nimblux.xyz/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    title: "NIMBLUX — Verified Internships, Hackathons & Scholarships",
    description:
      "Find verified internships, hackathons, jobs and scholarships for students in India — eligibility, fees and deadlines clear before you apply.",
    url: "https://www.nimblux.xyz/",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "NIMBLUX — Verified Internships, Hackathons & Scholarships",
    description:
      "Find verified internships, hackathons, jobs and scholarships for students in India — eligibility, fees and deadlines clear before you apply.",
    images: ["/og-image.png"],
  },
};

const QUICK_DISCOVERY_LINKS = [
  {
    label: "Paid remote internships",
    href: "/opportunities?category=internships&mode=remote&comp=paid&deadline=open",
    highlight: true,
  },
  {
    label: "Free hackathons for 1st & 2nd year students",
    href: "/free-hackathons-for-first-and-second-year-students-india",
    highlight: true,
  },
  { label: "Closing in 7 days", href: "/opportunities?deadline=7d&sort=deadline", highlight: false },
  { label: "Open scholarships", href: "/scholarships", highlight: false },
  { label: "AI ML Internships", href: "/ai-ml-internships", highlight: false },
];

export default async function HomePage() {
  const now = new Date();
  const homeRes = await getHomePublicData();
  const homeData = homeRes.data ?? {
    trendingOpportunities: [],
    recentOpportunities: [],
    closingSoonOpportunities: [],
    featuredInternships: [],
    scholarshipsList: [],
    freeHackathonOpportunities: [],
    hackathonsList: [],
    nimbluxEvents: [],
    upcomingEvents: [],
    pastEvents: [],
    recentWinners: [],
    galleryAlbums: [],
    latestArticles: [],
    sponsorsList: [],
    categoryCounts: [],
    totalApprovedCount: 0,
    totalOrganizationsCount: 0,
    hackathonsCount: 0,
    eventsCount: 0,
    totalIssuedCredentialsCount: 0,
    hasNativeQuiz: true,
  };

  const {
    hackathonsList,
    upcomingEvents,
    pastEvents,
    recentWinners,
    galleryAlbums,
    latestArticles,
    sponsorsList,
    categoryCounts,
    totalApprovedCount,
    totalOrganizationsCount,
    hackathonsCount,
    eventsCount,
    totalIssuedCredentialsCount,
    hasNativeQuiz,
  } = homeData;

  const countMap: Record<string, number> = {};
  categoryCounts.forEach((c: { category: string; _count: { id: number } }) => {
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

  const totalHackathonsAndEventsCount = hackathonsCount + eventsCount;

  // Hero live cards: reuse already-fetched (cached) home data — no extra query.
  // Closing-soon first so the deadline is the hook, then trending/recent.
  const heroSeen = new Set<string>();
  const heroOpportunities = [
    ...homeData.closingSoonOpportunities,
    ...homeData.trendingOpportunities,
    ...homeData.recentOpportunities,
  ]
    .filter((opp) => {
      if (!opp?.slug || heroSeen.has(opp.slug)) return false;
      heroSeen.add(opp.slug);
      return true;
    })
    .slice(0, 3);

  // No repeated cards: each opportunity appears once on homepage.
  // Hero wins first, then sections in display order.
  const seenSlugs = new Set(heroOpportunities.map((o) => o.slug));
  const takeUnique = <T extends { slug?: string | null; id?: string }>(list: T[] = []) =>
    list.filter((opp) => {
      const key = opp.slug || opp.id;
      if (!key || seenSlugs.has(key)) return false;
      seenSlugs.add(key);
      return true;
    });
  // Featured poster cards: admin-flagged featured first, then trending/closing/recent.
  // Still no repeats — featured slugs are reserved before other sections render.
  const featuredPool = [
    ...homeData.trendingOpportunities,
    ...homeData.closingSoonOpportunities,
    ...homeData.recentOpportunities,
    ...homeData.featuredInternships,
    ...homeData.freeHackathonOpportunities,
    ...homeData.scholarshipsList,
  ].filter((opp) => opp?.slug && !seenSlugs.has(opp.slug));
  const featuredSeen = new Set<string>();
  const featuredOpportunities = featuredPool
    .filter((opp) => {
      if (featuredSeen.has(opp.slug)) return false;
      featuredSeen.add(opp.slug);
      return true;
    })
    .sort((a, b) => Number(Boolean((b as any).featured)) - Number(Boolean((a as any).featured)))
    .slice(0, 3);
  featuredOpportunities.forEach((opp) => seenSlugs.add(opp.slug));

  const trendingOpportunities = takeUnique(homeData.trendingOpportunities);
  const closingSoonOpportunities = takeUnique(homeData.closingSoonOpportunities);
  const recentOpportunities = takeUnique(homeData.recentOpportunities);
  const featuredInternships = takeUnique(homeData.featuredInternships);
  const freeHackathonOpportunities = takeUnique(homeData.freeHackathonOpportunities);
  const scholarshipsList = takeUnique(homeData.scholarshipsList);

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
      <section className="relative z-10 pt-8 sm:pt-14 pb-10 sm:pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-white/[0.04] border border-white/[0.08] text-[#A9AAA5] text-[11px] font-mono tracking-wider uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D8B77A]" aria-hidden="true" />
              <span>VERIFIED STUDENT OPPORTUNITIES • INDIA &amp; REMOTE</span>
            </div>

            <h1 className="text-[32px] sm:text-[46px] lg:text-[52px] font-bold text-[#F5F1E8] tracking-[-0.035em] leading-[1.08]">
              Verified Internships, Hackathons{" "}
              <span className="text-[#D8B77A]">&amp; Scholarships.</span>
            </h1>

            <p className="text-[14px] sm:text-[16px] text-[#A9AAA5] leading-relaxed max-w-xl font-normal">
              Discover open student roles, beginner hackathons, and fellowships with source-checked pay, transparent registration fees, and direct official links.
            </p>

            {/* Primary Action */}
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              <Link
                href="/opportunities"
                className="inline-flex items-center justify-center space-x-2 min-h-[44px] px-6 py-2.5 rounded-[9px] text-[14px] font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] shadow-sm transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8B77A]"
              >
                <span>Explore Opportunities</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            {/* Global Search Bar + Direct Discovery Links */}
            <div className="pt-1 w-full max-w-[680px] space-y-3">
              <SearchBar largeHero />
              <nav aria-label="Direct discovery paths" className="flex items-center flex-wrap gap-2">
                <span className="text-[11px] text-[#7E807B] font-mono mr-0.5">Popular:</span>
                {QUICK_DISCOVERY_LINKS.map(({ label, href, highlight }) => (
                  <Link
                    key={href}
                    href={href}
                    className={`inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-lg border text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A] ${
                      highlight
                        ? "bg-[#151A18] border-[#D8B77A]/40 text-[#F5F1E8] hover:border-[#D8B77A] hover:text-[#D8B77A] font-medium"
                        : "bg-[#111615] border-white/[0.08] text-[#A9AAA5] hover:text-[#D8B77A] hover:border-[#D8B77A]/35"
                    }`}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            </div>

            {/* Compact NIMBLUX AI Entry */}
            <div className="max-w-[680px] rounded-xl border border-white/[0.1] bg-[#111615]/90 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#D8B77A]/15 border border-[#D8B77A]/30 flex items-center justify-center text-[#D8B77A] shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-[#F5F1E8]">
                    NIMBLUX AI Career Tools
                  </div>
                  <p className="text-[11.5px] sm:text-xs text-[#A9AAA5] leading-snug mt-0.5">
                    Analyze a résumé, build one from scratch, or find matching jobs.
                  </p>
                </div>
              </div>
              <Link
                href="/ai"
                className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#151A18] hover:bg-[#181F1C] border border-[#D8B77A]/35 text-xs font-semibold text-[#D8B77A] whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
              >
                <span>Open NIMBLUX AI</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {hasNativeQuiz && now.getTime() < QUIZ_END && (
              <Link
                href={AI_QUIZ_URL}
                className="flex max-w-xl items-center justify-between gap-4 rounded-xl border border-[#D8B77A]/30 bg-[#D8B77A]/5 px-4 py-2.5 hover:bg-[#D8B77A]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
              >
                <span>
                  <span className="block text-xs sm:text-sm font-semibold text-[#F5F1E8]">
                    AI Quiz: From Prompts to Predictions
                  </span>
                  <span className="text-[11px] sm:text-xs text-[#D8B77A]">
                    {now.getTime() < REGISTRATION_CLOSE
                      ? "Free registration closes 1 Jan, 11:59 PM IST"
                      : "Quiz window: 3 Jan, 6–9 PM IST"}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#D8B77A]" aria-hidden="true" />
              </Link>
            )}
          </div>

          {/* Right Column: live opportunity cards (no stock image) */}
          <div className="lg:col-span-5 relative">
            <div className="rounded-[20px] border border-white/[0.08] bg-[#111615]/95 shadow-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 pb-3">
                <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#F5F1E8]">
                  <span className="w-2 h-2 rounded-full bg-[#8FA58E] animate-pulse" aria-hidden="true" />
                  Live now — fee &amp; deadline clear
                </div>
                <Link
                  href="/opportunities?sort=deadline&deadline=open"
                  className="text-[12px] font-semibold text-[#D8B77A] hover:text-[#E7D5B2] whitespace-nowrap"
                >
                  View all →
                </Link>
              </div>

              {heroOpportunities.length > 0 ? (
                <ul className="space-y-3">
                  {heroOpportunities.map((opp) => {
                    const financial = deriveFinancialDisplay(opp as any);
                    const deadlineDate = opp.deadline ? new Date(opp.deadline as any) : null;
                    const daysLeft =
                      deadlineDate && !isNaN(deadlineDate.getTime())
                        ? Math.ceil((deadlineDate.getTime() - now.getTime()) / 86400000)
                        : null;
                    const reward =
                      financial.prizeLabel ||
                      (financial.compensationLabel !== "Compensation not disclosed"
                        ? financial.compensationLabel
                        : null);
                    return (
                      <li key={opp.id}>
                        <Link
                          href={`/opportunity/${opp.slug}`}
                          className="block rounded-[14px] border border-white/[0.08] bg-[#151A18] p-4 transition-colors hover:border-[#D8B77A]/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider">
                            <span className="text-[#D8B77A] truncate">
                              {(opp.opportunityType || opp.category || "Opportunity").replace(/_/g, " ")}
                            </span>
                            {daysLeft !== null && daysLeft >= 0 && (
                              <span className={daysLeft <= 7 ? "text-rose-300 font-semibold" : "text-[#A9AAA5]"}>
                                {daysLeft === 0 ? "Closes today" : daysLeft === 1 ? "1 day left" : `${daysLeft} days left`}
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 text-[15px] sm:text-base font-semibold leading-snug text-[#F5F1E8] line-clamp-2">
                            {opp.title}
                          </div>
                          <div className="mt-0.5 text-[13px] text-[#A9AAA5] truncate">{opp.organization}</div>
                          <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                            <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.05] border border-white/[0.08] px-2 py-1 text-[#F5F1E8]">
                              <Calendar className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                              Deadline: {formatDate(opp.deadline as any)}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-1 font-medium ${
                                financial.feeType === "FREE"
                                  ? "bg-[#8FA58E]/15 border-[#8FA58E]/35 text-[#B9CCB8]"
                                  : "bg-[#D8B77A]/10 border-[#D8B77A]/35 text-[#E7D5B2]"
                              }`}
                            >
                              {financial.feeLabel}
                            </span>
                            {reward && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.05] border border-white/[0.08] px-2 py-1 text-[#F5F1E8]">
                                <Trophy className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                                {reward}
                              </span>
                            )}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="rounded-[14px] border border-white/[0.08] bg-[#151A18] p-5 text-sm text-[#A9AAA5]">
                  Fresh verified listings are being checked. Browse all open opportunities with fees
                  and deadlines shown upfront.
                </div>
              )}

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                <div className="flex items-center gap-2 text-[12.5px] text-[#A9AAA5]">
                  <ShieldCheck className="w-4 h-4 text-[#8FA58E]" aria-hidden="true" />
                  Verified sources • Official apply links
                </div>
                <span className="text-[12px] font-mono font-medium text-[#D8B77A]">Free to browse</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. VERIFIED PLATFORM STATISTICS (REAL DB COUNTS) */}
      {homeRes.status !== "unavailable" && totalApprovedCount > 0 && (
      <section className="border-y border-white/[0.08] bg-[#0E1110] py-6 px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-bold text-[#F5F1E8] tracking-tight">
              {totalApprovedCount.toLocaleString()}
            </div>
            <div className="text-xs text-[#A9AAA5] uppercase tracking-wider font-medium">
              Live Verified Opportunities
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
      )}

      {/* PERSONALIZED RECOMMENDATIONS (Authenticated Users Only) */}
      <RecommendedOpportunitiesStrip />

      {homeRes.status !== "ok" && (
        <section className="pt-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10">
          <DiscoveryStatusBanner
            status={homeRes.status}
            fetchedAt={homeRes.fetchedAt}
            retryHref="/"
            sectionName="featured opportunities"
          />
        </section>
      )}

      {/* 2B. FEATURED OPPORTUNITIES — portrait poster cards, NIMBLUX design */}
      {featuredOpportunities.length > 0 && (
        <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A] mb-1">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Handpicked for students</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                Featured opportunities
              </h2>
              <p className="mt-1 text-sm text-[#A9AAA5]">
                Fee, mode and deadline clear before you apply.
              </p>
            </div>
            <Link
              href="/opportunities"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
            >
              <span>View all opportunities</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
            {featuredOpportunities.map((opp, index) => {
              const financial = deriveFinancialDisplay(opp as any);
              const modeBadge = getWorkModeBadge((opp as any).mode || "");
              const deadlineDate = opp.deadline ? new Date(opp.deadline as any) : null;
              const daysLeft =
                deadlineDate && !isNaN(deadlineDate.getTime())
                  ? Math.ceil((deadlineDate.getTime() - now.getTime()) / 86400000)
                  : null;
              const reward =
                financial.prizeLabel ||
                (financial.compensationLabel !== "Compensation not disclosed"
                  ? financial.compensationLabel
                  : null);
              const posterGradients = [
                "from-[#2A2113] via-[#17130C] to-[#111615]",
                "from-[#16211A] via-[#101713] to-[#111615]",
                "from-[#1D1A14] via-[#14120E] to-[#111615]",
              ];
              return (
                <Link
                  key={opp.id}
                  href={`/opportunity/${opp.slug}`}
                  className="group w-[78vw] max-w-[340px] shrink-0 snap-start overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#111615] transition-colors hover:border-[#D8B77A]/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A] md:w-auto md:max-w-none"
                >
                  {/* Portrait poster area */}
                  <div className={`relative aspect-[4/5] overflow-hidden bg-gradient-to-b ${posterGradients[index % posterGradients.length]}`}>
                    {(opp as any).banner ? (
                      <img
                        src={(opp as any).banner}
                        alt={opp.title}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="absolute inset-0 flex flex-col justify-between p-5">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#D8B77A]">
                          {(opp.opportunityType || opp.category || "Opportunity").replace(/_/g, " ")}
                        </span>
                        <div>
                          <div className="text-[26px] font-bold leading-[1.12] tracking-tight text-[#F5F1E8] line-clamp-4">
                            {opp.title}
                          </div>
                          <div className="mt-2 text-sm text-[#A9AAA5] truncate">{opp.organization}</div>
                        </div>
                      </div>
                    )}
                    <div className="absolute inset-x-0 top-0 flex flex-wrap items-center gap-2 p-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur ${
                          financial.feeType === "FREE"
                            ? "bg-[#8FA58E]/20 border-[#8FA58E]/40 text-[#D7E8D6]"
                            : "bg-[#090B0B]/70 border-[#D8B77A]/40 text-[#E7D5B2]"
                        }`}
                      >
                        {financial.feeLabel}
                      </span>
                      <span className="inline-flex items-center rounded-full border border-white/[0.16] bg-[#090B0B]/70 px-2.5 py-1 text-[11px] font-semibold text-[#F5F1E8] backdrop-blur">
                        {modeBadge.label}
                      </span>
                      {daysLeft !== null && daysLeft >= 0 && daysLeft <= 7 && (
                        <span className="inline-flex items-center rounded-full border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200 backdrop-blur">
                          {daysLeft === 0 ? "Closes today" : daysLeft === 1 ? "1 day left" : `${daysLeft} days left`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 p-4">
                    <h3 className="text-[17px] font-bold leading-snug text-[#F5F1E8] line-clamp-2 group-hover:text-[#D8B77A] transition-colors">
                      {opp.title}
                    </h3>
                    <div className="text-[13px] text-[#A9AAA5] truncate">{opp.organization}</div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[12px] text-[#A9AAA5]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                        {formatDate(opp.deadline as any)}
                      </span>
                      {reward && (
                        <span className="inline-flex items-center gap-1 text-[#F5F1E8]">
                          <Trophy className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                          {reward}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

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
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                {scholarshipsList.map((opp) => (
                  <OpportunityCard key={opp.id} opportunity={opp as any} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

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
                    startDate: String(hack.startDate),
                    endDate: String(hack.endDate),
                    regEndDate: String(hack.regEndDate),
                    submissionDeadline: String(hack.submissionDeadline),
                    registrationCount: hack._count?.registrations ?? 0,
                    teamCount: hack._count?.teams ?? 0,
                    submissionCount: hack._count?.submissions ?? 0,
                  } as any}
                />
              ))}
            </div>
          </div>
        )}

        {upcomingEvents.length > 0 && (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4">
              <div>
                <h2 className="text-2xl font-bold text-[#F5F1E8] tracking-tight">
                  Upcoming NIMBLUX-hosted events &amp; workshops
                </h2>
                <p className="mt-1 text-sm text-[#A9AAA5]">
                  Open builder summits, developer sprints, and hands-on workshops hosted by NIMBLUX.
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
              {upcomingEvents.map((ev) => (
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
                        Register on NIMBLUX →
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {pastEvents.length > 0 && (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#F5F1E8] tracking-tight">
                  Past NIMBLUX event recaps
                </h2>
                <p className="mt-1 text-sm text-[#A9AAA5]">
                  Completed sessions preserved for archive reference (registration closed).
                </p>
              </div>
              <Link
                href="/gallery"
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
              >
                <span>Browse event gallery</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {pastEvents.slice(0, 3).map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-[15px] bg-[#111615]/80 border border-white/[0.06] p-5 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#A9AAA5]">
                      <span>{ev.organizer} • Past Recap</span>
                      <span>{formatDate(ev.eventDate)}</span>
                    </div>
                    <h3 className="font-semibold text-base text-[#F5F1E8] line-clamp-2">
                      {ev.title}
                    </h3>
                    <p className="text-xs text-[#A9AAA5] line-clamp-2">{ev.description}</p>
                  </div>
                  <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs">
                    <span className="text-[#7E807B]">{ev.location}</span>
                    <span className="text-[11px] font-mono text-[#7E807B]">Event completed</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 8. PREVIOUS EVENT WINNERS (REAL DB DATA) */}
      {recentWinners.length > 0 && (
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A] mb-1">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hall of Builders</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
                Previous event winners
              </h2>
            </div>
            <Link
              href="/hackathons"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2]"
            >
              <span>Explore hackathons</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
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
              Expired roles clearly show Closed status and stop accepting applications. User reports trigger moderator review.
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

      {/* 15. FREQUENTLY ASKED QUESTIONS (newsletter lives once in Footer below) */}
      <HomeFaqSection />
    </div>
  );
}
