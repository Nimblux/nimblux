import { redirect } from "next/navigation";
import { normalizeDiscoveryParams } from "@/lib/discovery-query-limits";
import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import SearchBar from "@/components/filters/SearchBar";
import FilterSidebar from "@/components/filters/FilterSidebar";
import ListingView from "@/components/cards/ListingView";
import OpportunityCard from "@/components/cards/OpportunityCard";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import SavedSearchesStrip from "@/components/opportunities/SavedSearchesStrip";
import { CATEGORIES } from "@/lib/constants";
import {
  normalizeCategoryParam,
  normalizeCompParam,
  normalizeDeadlineParam,
  normalizeEducationParam,
  normalizeExperienceParam,
  normalizeFeeParam,
  normalizeModeParam,
  normalizeSortParam,
  normalizeVerifiedParam,
} from "@/lib/opportunity-filters";
import { getOpportunitiesDirectoryData } from "@/lib/public-discovery";
import { Compass, Inbox, ChevronLeft, ChevronRight } from "lucide-react";
import { generateBreadcrumbSchema, generateItemListSchema } from "@/lib/structured-data";

export const revalidate = 900;

const directoryMetadata: Metadata = {
  title: "Student Opportunities — Internships & Hackathons",
  description:
    "Browse student internships, coding competitions, hackathons, scholarships, and technical campus opportunities in India and remote.",
  alternates: {
    canonical: "https://www.nimblux.in/opportunities",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Explore Opportunities on NIMBLUX",
    description:
      "Internships, hackathons, jobs, and student programs with direct application links.",
    url: "https://www.nimblux.in/opportunities",
  },
  twitter: {
    card: "summary_large_image",
    title: "Explore Opportunities on NIMBLUX",
    description: "Internships, hackathons, jobs, and student programs with direct application links.",
    images: ["/og-image.png"],
  },
};

interface PageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    mode?: string;
    paid?: string;
    comp?: string;
    fee?: string;
    skills?: string;
    location?: string;
    experience?: string;
    education?: string;
    deadline?: string;
    verified?: string;
    sort?: string;
    featured?: string;
    page?: string;
    status?: string;
  }>;
}

export async function generateMetadata({ searchParams: searchParamsPromise }: PageProps): Promise<Metadata> {
  const searchParams = await searchParamsPromise;
  // Keep the canonical directory indexable; do not index ad hoc filter/sort variants.
  const filterKeys: (keyof Awaited<PageProps["searchParams"]>)[] = [
    "q", "category", "mode", "paid", "comp", "fee", "skills", "location",
    "experience", "education", "deadline", "verified", "sort", "featured", "status",
  ];
  const hasFilters = filterKeys.some((key) => Boolean(searchParams[key]));
  const page = Number(searchParams.page);
  return {
    ...directoryMetadata,
    ...(!hasFilters && Number.isInteger(page) && page > 1 && page <= 500 ? {
      title: `Student Opportunities – Page ${page}`,
      alternates: { canonical: `https://www.nimblux.in/opportunities?page=${page}` },
    } : {}),
    ...(hasFilters ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function OpportunitiesPage({ searchParams: searchParamsPromise }: PageProps) {
  let searchParams = await searchParamsPromise;
  searchParams = normalizeDiscoveryParams(searchParams);
  const {
    q,
    category,
    mode,
    paid,
    comp,
    fee,
    skills,
    location,
    experience,
    education,
    deadline,
    verified,
    sort = "latest",
    featured,
    page = "1",
    status = "open",
  } = searchParams;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const effectiveDeadline = normalizeDeadlineParam(deadline, status);
  const normalizedCategory = normalizeCategoryParam(category);
  const normalizedMode = normalizeModeParam(mode);
  const normalizedComp = normalizeCompParam(comp);
  const normalizedFee = normalizeFeeParam(fee, paid);
  const normalizedExperience = normalizeExperienceParam(experience);
  const normalizedEducation = normalizeEducationParam(education);
  const normalizedVerified = normalizeVerifiedParam(verified);
  const normalizedSort = normalizeSortParam(sort);

  const res = await getOpportunitiesDirectoryData({
    q,
    category,
    mode,
    paid,
    comp,
    fee,
    skills,
    location,
    experience,
    education,
    deadline,
    verified,
    sort,
    featured,
    page,
    status,
  });

  const opportunities = res.data?.opportunities ?? [];
  const totalCount = res.data?.totalCount ?? 0;
  const pageSize = res.data?.pageSize ?? 12;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const activeCategoryMeta = CATEGORIES.find(
    (c) => c.slug.toLowerCase() === category?.toLowerCase()
  );

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in/" },
    { name: "Opportunities", url: "https://www.nimblux.in/opportunities" },
  ]);
  const itemList = generateItemListSchema(
    "Student Opportunities",
    `https://www.nimblux.in/opportunities${pageNum > 1 ? "?page=" + pageNum : ""}`,
    opportunities.map((opp: { title: string; slug: string }) => ({
      name: opp.title,
      url: `https://www.nimblux.in/opportunity/${opp.slug}`,
    }))
  );

  const buildPageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    Object.entries(searchParams).forEach(([k, v]) => {
      if (v && k !== "page") params.set(k, v);
    });
    if (targetPage > 1) {
      params.set("page", String(targetPage));
    }
    const qs = params.toString();
    return qs ? `/opportunities?${qs}` : "/opportunities";
  };

  if (res.data && totalCount > 0 && pageNum > totalPages) redirect(buildPageHref(totalPages));

  function chipHref(slug: string) {
    const params = new URLSearchParams(searchParams);
    params.delete("page");
    if (slug === "free") {
      params.delete("paid");
      if (normalizedFee === "free") params.delete("fee");
      else params.set("fee", "free");
    } else if (slug === "all") {
      params.delete("category");
    } else {
      params.set("category", slug);
    }
    const query = params.toString();
    return query ? "/opportunities?" + query : "/opportunities";
  }

  const buildDeadlineStatusHref = (nextDeadline: "open" | "all") => {
    const params = new URLSearchParams();
    Object.entries(searchParams).forEach(([k, v]) => {
      if (v && k !== "page" && k !== "deadline" && k !== "status") {
        params.set(k, v);
      }
    });
    params.set("deadline", nextDeadline);
    return `/opportunities?${params.toString()}`;
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbs) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(itemList) }}
      />

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-2 text-[#D8B77A] text-xs font-mono uppercase tracking-wider mb-2 font-semibold">
          <Compass className="w-3.5 h-3.5" />
          <span>Student Directory</span>
        </div>
        <h1 className="font-bold text-3xl sm:text-4xl text-[#F5F1E8] tracking-tight">
          {activeCategoryMeta
            ? activeCategoryMeta.name
            : "Explore student opportunities"}
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[#A9AAA5] max-w-2xl leading-relaxed">
          {activeCategoryMeta
            ? activeCategoryMeta.description
            : "Discover student internships, jobs, hackathons, scholarships, and learning programs with official source links."}
        </p>
      </div>

      {/* Category chips — one-tap browsing, scrollable on mobile */}
      <nav
        aria-label="Browse by category"
        className="mb-4 flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {[
          { name: "All categories", slug: "all", href: chipHref("all") },
          { name: normalizedFee === "free" ? "Free only ×" : "Free only", slug: "free", href: chipHref("free") },
          ...CATEGORIES.filter((c) => c.slug !== "other").map((c) => ({
            name: c.name,
            slug: c.slug,
            href: chipHref(c.slug),
          })),
        ].map((chip) => {
          const active =
            chip.slug === "free"
              ? normalizedFee === "free"
              : chip.slug === "all"
                ? normalizedCategory === "all"
                : normalizedCategory === chip.slug;
          return (
            <Link
              key={chip.slug}
              href={chip.href}
              aria-current={active && chip.slug !== "free" ? "page" : undefined}
              className={`flex-shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-[#D8B77A] text-[#090B0B] border-[#D8B77A]"
                  : "bg-[#111615] text-[#F5F1E8] border-white/10 hover:border-[#D8B77A]/50"
              }`}
            >
              {chip.name}
            </Link>
          );
        })}
      </nav>

      {!q && !category && !mode && !comp && !fee && !verified && (
        <nav aria-label="Quick opportunity filters" className="mb-4 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
          {[
            ["Closing in 7 days", "/opportunities?deadline=7d&sort=deadline"],
            ["Paid remote internships", "/opportunities?category=internships&mode=remote&comp=paid&deadline=open"],
            ["Open online hackathons", "/opportunities?category=hackathons&mode=remote&deadline=open"],
            ["Open scholarships", "/opportunities?category=scholarships&deadline=open"],
          ].map(([label, href]) => (
            <Link key={href} href={href} className="shrink-0 rounded-lg border border-white/10 bg-[#111615] px-3 py-2 text-sm text-[#F5F1E8] hover:border-[#D8B77A]/40">
              {label}
            </Link>
          ))}
        </nav>
      )}

      {/* Top Search Bar */}
      <div className="mb-5">
        <SearchBar
          initialQuery={q}
          initialCategory={normalizedCategory}
          initialMode={normalizedMode}
        />
      </div>

      {/* Saved Searches (signed-in users, client-fetched to keep SSR cacheable) */}
      <SavedSearchesStrip />

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
        <div className="lg:col-span-1">
          <FilterSidebar
            selectedCategory={normalizedCategory}
            selectedMode={normalizedMode}
            selectedPaid={paid || "all"}
            selectedComp={normalizedComp}
            selectedFee={normalizedFee}
            selectedExperience={normalizedExperience}
            selectedEducation={normalizedEducation}
            selectedDeadline={effectiveDeadline}
            selectedVerified={normalizedVerified}
            selectedSkill={skills || ""}
            selectedLocation={location || ""}
            selectedSort={normalizedSort}
          />
        </div>

        <div className="listing-results min-w-0 lg:col-span-3">
          <h2 className="sr-only">Matching opportunities</h2>
          <div className="listing-summary flex flex-col sm:flex-row sm:items-center justify-between mb-6 pb-3 border-b border-white/[0.08] text-xs text-[#A9AAA5] font-mono gap-3">
            <div role="status">
              Showing <span className="font-bold text-[#F5F1E8]">{opportunities.length}</span> of{" "}
              <span className="font-bold text-[#F5F1E8]">{totalCount}</span> opportunities
            </div>

            <div className="flex items-center space-x-2">
              <Link
                href={buildDeadlineStatusHref("open")}
                className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                  effectiveDeadline === "open"
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                    : "text-[#7E807B] hover:text-[#F5F1E8]"
                }`}
              >
                Open Only
              </Link>
              <Link
                href={buildDeadlineStatusHref("all")}
                className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                  effectiveDeadline === "all"
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                    : "text-[#7E807B] hover:text-[#F5F1E8]"
                }`}
              >
                Include Closed
              </Link>
            </div>
            {opportunities.length > 0 && <ListingView />}
          </div>

          {res.status === "stale_fallback" && (
            <DiscoveryStatusBanner
              status={res.status}
              fetchedAt={res.fetchedAt}
              retryHref={buildPageHref(pageNum)}
              sectionName="opportunities"
            />
          )}

          {res.status === "unavailable" ? (
            <DiscoveryStatusBanner
              status="unavailable"
              retryHref={buildPageHref(pageNum)}
              sectionName="opportunities"
            />
          ) : opportunities.length === 0 ? (
            <div className="text-center py-20 rounded-[20px] bg-[#111615] border border-white/[0.08] p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#0E1110] border border-white/[0.08] flex items-center justify-center mx-auto text-[#A9AAA5]">
                <Inbox className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#F5F1E8]">
                No matching opportunities
              </h3>
              <p className="text-sm text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
                Try a broader search or clear a filter to see more listings.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <Link
                  href="/opportunities"
                  className="inline-flex px-4 py-2.5 rounded-full bg-[#D8B77A] text-[#090B0B] text-sm font-semibold hover:bg-[#E7D5B2]"
                >
                  Clear filters
                </Link>
                <Link
                  href="/opportunities?fee=free&deadline=open&sort=deadline"
                  className="inline-flex px-4 py-2.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-sm font-semibold"
                >
                  Free registration
                </Link>
                <Link
                  href="/opportunities?deadline=7d&sort=deadline"
                  className="inline-flex px-4 py-2.5 rounded-full border border-white/10 bg-[#0E1110] text-[#F5F1E8] text-sm font-semibold"
                >
                  Closing within 7 days
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="listing-grid grid grid-cols-1 md:grid-cols-2 gap-5">
                {opportunities.map((opp) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp as any}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-center space-x-2 pt-10"
                >
                  {pageNum > 1 && (
                    <Link
                      href={buildPageHref(pageNum - 1)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-[8px] bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8] hover:bg-[#151A18] transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Previous</span>
                    </Link>
                  )}

                  <span className="px-3 py-1.5 text-xs text-[#A9AAA5] font-mono">
                    Page {pageNum} of {totalPages}
                  </span>

                  {pageNum < totalPages && (
                    <Link
                      href={buildPageHref(pageNum + 1)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-[8px] bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8] hover:bg-[#151A18] transition-colors"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
