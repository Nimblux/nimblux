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
  Briefcase,
  GraduationCap,
  Code2,
  BadgeCheck,
  IndianRupee,
  Users,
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
import { formatDate } from "@/lib/utils";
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
    trendingOpportunities,
    recentOpportunities,
    closingSoonOpportunities,
    featuredInternships,
    scholarshipsList,
    freeHackathonOpportunities,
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
    ...closingSoonOpportunities,
    ...trendingOpportunities,
    ...recentOpportunities,
  ]
    .filter((opp) => {
      if (!opp?.slug || heroSeen.has(opp.slug)) return false;
      heroSeen.add(opp.slug);
      return true;
    })
    .slice(0, 3);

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

      {/* Ambient glow + grid */}
      <div className="absolute inset-x-0 top-0 h-[640px] pointer-events-none overflow-hidden z-0" aria-hidden="true">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[480px] rounded-full bg-[#D8B77A]/[0.16] blur-[110px]" />
        <div className="absolute top-24 -left-32 w-[420px] h-[420px] rounded-full bg-emerald-500/[0.10] blur-[100px]" />
        <div className="absolute top-40 -right-32 w-[420px] h-[420px] rounded-full bg-violet-500/[0.10] blur-[100px]" />
        <div
          className="absolute inset-0 opacity-[0.35] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(245,241,232,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(245,241,232,0.045) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
      </div>

      {/* 1. HERO SECTION */}
      <section className="relative z-10 pt-10 sm:pt-16 pb-12 sm:pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-[#D8B77A]/30 text-[#E7D5B2] text-[11px] sm:text-xs font-semibold tracking-wide shadow-[0_0_24px_rgba(216,183,122,0.15)]">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              Tier-2 &amp; Tier-3 students ke liye banaya gaya
            </div>

            <h1 className="text-[38px] leading-[1.05] sm:text-[56px] lg:text-[64px] font-extrabold tracking-[-0.03em] text-[#F5F1E8]">
              Sahi opportunity,
              <br />
              <span className="bg-gradient-to-r from-[#D8B77A] via-[#F0D9A8] to-emerald-300 bg-clip-text text-transparent">
                bina confusion ke.
              </span>
            </h1>

            <p className="text-[15px] sm:text-lg text-[#C9CAC4] leading-relaxed max-w-xl mx-auto lg:mx-0">
              Internships, hackathons aur scholarships — <strong className="text-[#F5F1E8] font-semibold">fee, deadline aur eligibility pehle se clear</strong>, taaki tum bina time waste kiye seedha apply karo.
            </p>

            {/* Search */}
            <div className="w-full max-w-[680px] mx-auto lg:mx-0 space-y-3.5">
              <div className="rounded-2xl p-[1px] bg-gradient-to-r from-[#D8B77A]/60 via-white/15 to-emerald-400/40 shadow-[0_12px_44px_rgba(216,183,122,0.18)]">
                <SearchBar largeHero />
              </div>
              <nav aria-label="Categories" className="flex flex-wrap justify-center lg:justify-start gap-2">
                {[
                  { label: "Internships", href: "/internships", Icon: Briefcase },
                  { label: "Hackathons", href: "/hackathons", Icon: Code2 },
                  { label: "Scholarships", href: "/scholarships", Icon: GraduationCap },
                  { label: "Free only", href: "/opportunities?fee=free&deadline=open", Icon: IndianRupee },
                  { label: "Closing in 7 days", href: "/opportunities?deadline=7d&sort=deadline", Icon: Flame },
                ].map(({ label, href, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-white/[0.05] border border-white/[0.12] text-[13px] font-medium text-[#F5F1E8] backdrop-blur transition-all hover:border-[#D8B77A]/70 hover:bg-[#D8B77A]/10 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
                  >
                    <Icon className="w-4 h-4 text-[#D8B77A]" aria-hidden="true" />
                    {label}
                  </Link>
                ))}
              </nav>
            </div>

            {/* Trust stats — verified numbers only */}
            <dl className="flex flex-wrap justify-center lg:justify-start gap-x-8 gap-y-3 pt-1">
              <div>
                <dt className="sr-only">InnovaThon registrations</dt>
                <dd className="flex items-center gap-1.5 text-xl sm:text-2xl font-extrabold text-[#F5F1E8]">
                  <Users className="w-5 h-5 text-[#D8B77A]" aria-hidden="true" /> 2,091
                </dd>
                <dd className="text-[11px] uppercase tracking-wider text-[#A9AAA5] mt-0.5">InnovaThon registrations</dd>
              </div>
              {totalApprovedCount > 0 && (
                <div>
                  <dt className="sr-only">Live verified listings</dt>
                  <dd className="flex items-center gap-1.5 text-xl sm:text-2xl font-extrabold text-[#F5F1E8]">
                    <BadgeCheck className="w-5 h-5 text-emerald-300" aria-hidden="true" />
                    {totalApprovedCount.toLocaleString("en-IN")}
                  </dd>
                  <dd className="text-[11px] uppercase tracking-wider text-[#A9AAA5] mt-0.5">Live verified listings</dd>
                </div>
              )}
              <div>
                <dt className="sr-only">Cost to browse</dt>
                <dd className="flex items-center gap-1.5 text-xl sm:text-2xl font-extrabold text-[#F5F1E8]">
                  <ShieldCheck className="w-5 h-5 text-[#D8B77A]" aria-hidden="true" /> ₹0
                </dd>
                <dd className="text-[11px] uppercase tracking-wider text-[#A9AAA5] mt-0.5">Browse karna bilkul free</dd>
              </div>
            </dl>

            <div className="flex flex-wrap justify-center lg:justify-start items-center gap-3">
              <Link
                href="/opportunities"
                className="inline-flex items-center justify-center gap-2 min-h-[50px] px-7 py-3 rounded-xl text-[15px] font-bold text-[#090B0B] bg-gradient-to-r from-[#E7D5B2] to-[#D8B77A] shadow-[0_10px_32px_rgba(216,183,122,0.35)] transition-all hover:shadow-[0_14px_40px_rgba(216,183,122,0.5)] hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8B77A]"
              >
                Explore Opportunities
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </Link>
              <Link
                href="/ai"
                className="inline-flex items-center justify-center gap-2 min-h-[50px] px-6 py-3 rounded-xl text-[15px] font-semibold text-[#F5F1E8] bg-white/[0.05] border border-white/[0.14] backdrop-blur transition-all hover:border-[#D8B77A]/60 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
              >
                <Sparkles className="w-4 h-4 text-[#D8B77A]" aria-hidden="true" />
                NIMBLUX AI Tools
              </Link>
            </div>
          </div>

          {/* Right: floating live cards */}
          <div className="lg:col-span-5 relative">
            <div className="absolute inset-8 rounded-full bg-[#D8B77A]/[0.14] blur-[70px]" aria-hidden="true" />
            <div className="relative flex items-center justify-between gap-3 pb-4 px-1">
              <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-widest text-[#F5F1E8]">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                Live now
              </div>
              <Link href="/opportunities?sort=deadline&deadline=open" className="text-[13px] font-semibold text-[#D8B77A] hover:text-[#E7D5B2]">
                View all →
              </Link>
            </div>

            {heroOpportunities.length > 0 ? (
              <ul className="relative space-y-4">
                {heroOpportunities.map((opp, i) => {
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
                    <li key={opp.id} className={i === 1 ? "sm:ml-8" : i === 2 ? "sm:ml-3" : ""}>
                      <Link
                        href={`/opportunity/${opp.slug}`}
                        className="group block rounded-[20px] p-[1px] bg-gradient-to-br from-white/[0.22] via-white/[0.06] to-[#D8B77A]/[0.35] shadow-[0_20px_50px_rgba(0,0,0,0.45)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_60px_rgba(216,183,122,0.22)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
                      >
                        <div className="rounded-[19px] bg-[#121714]/95 backdrop-blur p-5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#D8B77A]">
                              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                              {(opp.opportunityType || opp.category || "Opportunity").replace(/_/g, " ")}
                            </span>
                            {daysLeft !== null && daysLeft >= 0 && (
                              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${daysLeft <= 7 ? "bg-rose-500/15 text-rose-300 border border-rose-400/30" : "bg-amber-400/10 text-amber-200 border border-amber-300/25"}`}>
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                {daysLeft === 0 ? "Closes today!" : daysLeft === 1 ? "1 day left" : `${daysLeft} days left`}
                              </span>
                            )}
                          </div>
                          <div className="mt-2.5 text-[17px] sm:text-lg font-bold leading-snug text-[#F5F1E8] line-clamp-2 group-hover:text-[#F0D9A8] transition-colors">
                            {opp.title}
                          </div>
                          <div className="mt-1 text-[13px] text-[#A9AAA5] truncate">{opp.organization}</div>
                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12.5px] font-bold ${financial.feeType === "FREE" ? "bg-emerald-400/15 text-emerald-300 border border-emerald-300/30" : "bg-[#D8B77A]/15 text-[#E7D5B2] border border-[#D8B77A]/40"}`}>
                              <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
                              {financial.feeLabel}
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/[0.1] px-3 py-1.5 text-[12.5px] font-medium text-[#F5F1E8]">
                              <Calendar className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                              {formatDate(opp.deadline as any)}
                            </span>
                            {reward && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/[0.1] px-3 py-1.5 text-[12.5px] font-medium text-[#F5F1E8]">
                                <Trophy className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                                {reward}
                              </span>
                            )}
                            <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-bold text-[#D8B77A]">
                              Apply <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="relative rounded-[20px] border border-white/[0.1] bg-[#121714]/95 p-6 text-sm text-[#A9AAA5]">
                Fresh verified listings check ho rahi hain. Saari open opportunities fee aur deadline ke saath dekho.
              </div>
            )}

            <div className="relative mt-5 flex items-center justify-center gap-2 text-[12.5px] text-[#A9AAA5]">
              <ShieldCheck className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              Verified sources • Official apply links • No hidden charges
            </div>
          </div>
        </div>

        {hasNativeQuiz && now.getTime() < QUIZ_END && (
          <Link
            href={AI_QUIZ_URL}
            className="mt-10 flex items-center justify-between gap-4 rounded-2xl border border-[#D8B77A]/35 bg-gradient-to-r from-[#D8B77A]/[0.12] to-emerald-400/[0.08] px-5 py-4 hover:border-[#D8B77A]/70 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
          >
            <span>
              <span className="block text-sm sm:text-base font-bold text-[#F5F1E8]">
                AI Quiz: From Prompts to Predictions
              </span>
              <span className="text-xs sm:text-sm text-[#D8B77A]">
                {now.getTime() < REGISTRATION_CLOSE
                  ? "Free registration closes 1 Jan, 11:59 PM IST"
                  : "Quiz window: 3 Jan, 6–9 PM IST"}
              </span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-[#D8B77A]" aria-hidden="true" />
          </Link>
        )}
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
