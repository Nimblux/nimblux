import { normalizeDiscoveryParams } from "@/lib/discovery-query-limits";
import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES } from "@/lib/constants";
import {
  normalizeCompParam,
  normalizeDeadlineParam,
  normalizeEducationParam,
  normalizeExperienceParam,
  normalizeFeeParam,
  normalizeModeParam,
  normalizeSortParam,
  normalizeVerifiedParam,
} from "@/lib/opportunity-filters";
import ListingView from "@/components/cards/ListingView";
import OpportunityCard from "@/components/cards/OpportunityCard";
import FilterSidebar from "@/components/filters/FilterSidebar";
import SearchBar from "@/components/filters/SearchBar";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getCategoryDirectoryData } from "@/lib/public-discovery";
import { Inbox, ArrowLeft, ChevronLeft, ChevronRight, Clock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { generateBreadcrumbSchema, generateItemListSchema } from "@/lib/structured-data";

export const revalidate = 1800;

interface CategoryPageProps {
  params: Promise<{ category: string }>;
  searchParams: Promise<{
    q?: string;
    mode?: string;
    paid?: string;
    comp?: string;
    fee?: string;
    verified?: string;
    skills?: string;
    location?: string;
    experience?: string;
    education?: string;
    deadline?: string;
    sort?: string;
    page?: string;
    status?: string;
  }>;
}

export async function generateMetadata({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: CategoryPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const categoryMeta = CATEGORIES.find(
    (c) => c.slug.toLowerCase() === params.category.toLowerCase()
  );

  if (!categoryMeta) {
    return { title: "Category Not Found" };
  }

  const page = Number(searchParams.page);
  const hasFilters = Boolean(
    searchParams.q ||
      searchParams.mode ||
      searchParams.paid ||
      searchParams.comp ||
      searchParams.fee ||
      searchParams.verified ||
      searchParams.skills ||
      searchParams.location ||
      searchParams.experience ||
      searchParams.education ||
      searchParams.deadline ||
      searchParams.sort ||
      searchParams.status
  );

  const paginated = !hasFilters && Number.isInteger(page) && page > 1 && page <= 500;
  const canonicalUrl = `https://www.nimblux.in/${categoryMeta.slug}${paginated ? "?page="+page : ""}`;
  return {
    title: paginated ? `${categoryMeta.name} for Students – Page ${page}` : categoryMeta.slug === "internships"
      ? "Internships for College Students in India"
      : `${categoryMeta.name} for Students`,
    description: `${categoryMeta.description} Compare listings, eligibility, deadlines and fees.`,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: hasFilters
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "NIMBLUX",
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
      title: `${categoryMeta.name} for Students`,
      description: categoryMeta.description,
      url: canonicalUrl,
    },
    twitter: {
      card: "summary_large_image",
      title: `${categoryMeta.name} for Students`,
      description: categoryMeta.description,
      images: ["/og-image.png"],
    },
  };
}

export default async function CategoryPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: CategoryPageProps) {
  const params = await paramsPromise;
  let searchParams = await searchParamsPromise;
  searchParams = normalizeDiscoveryParams(searchParams);
  const categorySlug = params.category.toLowerCase();
  const categoryMeta = CATEGORIES.find((c) => c.slug === categorySlug);

  if (!categoryMeta) {
    notFound();
  }

  const {
    q,
    mode,
    paid,
    comp,
    fee,
    verified,
    skills,
    location,
    experience,
    education,
    deadline,
    sort = "latest",
    page = "1",
    status = "open",
  } = searchParams;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const effectiveDeadline = normalizeDeadlineParam(deadline, status);
  const normalizedMode = normalizeModeParam(mode);
  const normalizedComp = normalizeCompParam(comp);
  const normalizedFee = normalizeFeeParam(fee, paid);
  const normalizedExperience = normalizeExperienceParam(experience);
  const normalizedEducation = normalizeEducationParam(education);
  const normalizedVerified = normalizeVerifiedParam(verified);
  const normalizedSort = normalizeSortParam(sort);

  const res = await getCategoryDirectoryData(categorySlug, searchParams);
  const opportunities = res.data?.opportunities ?? [];
  const totalCount = res.data?.totalCount ?? 0;
  const communityEvents = res.data?.communityEvents ?? [];
  const pageSize = res.data?.pageSize ?? 12;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const buildCategoryHref = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    Object.entries(searchParams).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    Object.entries(overrides).forEach(([k, v]) => {
      if (!v) params.delete(k);
      else params.set(k, v);
    });
    const qs = params.toString();
    return qs ? `/${categorySlug}?${qs}` : `/${categorySlug}`;
  };

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in" },
    { name: categoryMeta.name, url: `https://www.nimblux.in/${categoryMeta.slug}` },
  ]);

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbs) }}
      />

      {opportunities.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(
          generateItemListSchema(categoryMeta.name,
            `https://www.nimblux.in/${categorySlug}${pageNum>1 ? "?page="+pageNum : ""}`,
            opportunities.map(opp => ({
              name: opp.title,
              url: `https://www.nimblux.in/opportunity/${encodeURIComponent(opp.slug)}`,
            }))
          )
        ) }} />
      )}
      {/* Category Header */}
      <div data-category={categorySlug} className="nmx-category-hero nmx-listing-hero mb-6 rounded-2xl p-6 sm:p-8 bg-[#111615] border border-white/[0.08]">
        <Link
          href="/opportunities"
          className="inline-flex items-center space-x-1.5 text-xs text-[#A9AAA5] hover:text-[#D8B77A] font-mono mb-3 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Opportunities</span>
        </Link>
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="max-w-3xl">
            <p className="nmx-hero-kicker text-sm font-semibold mb-2">Explore {categoryMeta.name.toLowerCase()}</p>
            <h1 className="font-[700] text-3xl sm:text-4xl text-[#F5F1E8] tracking-tight">
              {categoryMeta.name} for Students{["internships","jobs"].includes(categorySlug) ? " & Freshers" : ""}
            </h1>
            <p className="mt-3 text-sm text-[#A9AAA5] max-w-2xl leading-relaxed">
              {categoryMeta.description} Compare eligibility, deadlines and registration requirements before applying.
            </p>
          </div>
          {res.status !== "unavailable" && (
            <div className="nmx-hero-insight rounded-xl p-4 lg:min-w-[205px] flex items-center gap-3">
              <span className="nmx-hero-icon"><ShieldCheck className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <p className="nmx-hero-count">{totalCount}</p>
                <p className="text-sm text-[#A9AAA5]">Matching listings</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {categorySlug === "workshops" && (
        <section aria-labelledby="workshop-guide" className="mb-8 rounded-xl border border-white/10 bg-[#111615] p-5">
          <h2 id="workshop-guide" className="mb-2 text-lg font-semibold text-[#F5F1E8]">How to choose a student tech workshop</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[#A9AAA5]">
            Check the experience level and prerequisites first, then compare the workshop format, equipment
            requirements and registration fee. The organizer’s page has the latest venue, schedule and certificate
            details. If there are no open workshops, check past listings for examples or browse other student events.
          </p>
          <Link href="/events" className="mt-3 inline-block text-sm text-[#D8B77A] underline">Browse student events</Link>
        </section>
      )}

      {/* Top Search Bar */}
      <div className="mb-6">
        <SearchBar
          initialQuery={q}
          initialCategory={categorySlug}
          initialMode={normalizedMode}
        />
      </div>

      {/* Main Layout: Sidebar Filters + Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        <div className="lg:col-span-1">
          <FilterSidebar
            selectedCategory={categorySlug}
            selectedMode={normalizedMode}
            selectedPaid={paid || "all"}
            selectedComp={normalizedComp}
            selectedFee={normalizedFee}
            selectedExperience={normalizedExperience}
            selectedEducation={normalizedEducation}
            selectedDeadline={effectiveDeadline}
            selectedSkill={skills || ""}
            selectedLocation={location || ""}
            selectedVerified={normalizedVerified}
            selectedSort={normalizedSort}
          />
        </div>

        <div className="listing-results min-w-0 lg:col-span-3">
          <h2 className="sr-only">{categoryMeta.name} listings</h2>
          {/* Results Summary Bar */}
          <div className="listing-summary flex flex-col sm:flex-row sm:items-center justify-between mb-6 pb-3 border-b border-white/[0.08] text-xs text-[#A9AAA5] font-mono gap-3">
            <div>
              Showing <span className="font-bold text-[#F5F1E8]">{opportunities.length}</span> of{" "}
              <span className="font-bold text-[#F5F1E8]">{totalCount}</span> {categoryMeta.name.toLowerCase()}
            </div>
            
            <div className="flex items-center space-x-3">
                <Link
                  href={buildCategoryHref({ status: "open", deadline: undefined, page: undefined })}
                  className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                    effectiveDeadline === "open"
                      ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                      : "text-[#7E807B] hover:text-[#F5F1E8]"
                  }`}
                >
                  Open Only
                </Link>
                <Link
                  href={buildCategoryHref({ status: undefined, deadline: "all", page: undefined })}
                  className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                    effectiveDeadline === "all"
                      ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                      : "text-[#7E807B] hover:text-[#F5F1E8]"
                  }`}
                >
                  Include Past / Closed
                </Link>
            </div>
            {opportunities.length > 0 && <ListingView />}
          </div>

          {res.status === "stale_fallback" && (
            <DiscoveryStatusBanner
              status="stale_fallback"
              fetchedAt={res.fetchedAt}
              retryHref={buildCategoryHref({})}
              sectionName={categoryMeta.name.toLowerCase()}
            />
          )}

          {communityEvents.length > 0 && (
            <div className="mb-8 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#F5F1E8]">
                  {communityEvents.some((ev: any) => !ev.isPastEvent)
                    ? "NIMBLUX Community & Live Events"
                    : "Past NIMBLUX Event Recaps"}
                </h2>
                <Link href="/hackathons" className="text-xs font-mono text-[#D8B77A] hover:underline">
                  View Hackathons →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {communityEvents.map((ev: any) => (
                  <div
                    key={ev.id}
                    className="p-5 rounded-[14px] bg-[#111615] border border-white/[0.08] flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#8FA58E]">
                        <span>{ev.organizer}{ev.isPastEvent ? " • Past Recap" : ""}</span>
                        <span>{ev.mode}</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#F5F1E8]">{ev.title}</h3>
                      <p className="text-xs text-[#A9AAA5] line-clamp-2">{ev.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs font-mono text-[#A9AAA5]">
                      <span>{new Date(ev.eventDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })} • {ev.location}</span>
                      {ev.isPastEvent ? (
                        <span className="text-[11px] text-[#7E807B]">Event completed</span>
                      ) : /^https?:\/\/|^\//i.test(ev.registrationUrl) && (
                        <a
                          href={ev.registrationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#D8B77A] hover:underline font-semibold"
                        >
                          Register on NIMBLUX ↗
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {res.status === "unavailable" ? (
            <DiscoveryStatusBanner
              status="unavailable"
              retryHref={buildCategoryHref({})}
              sectionName={categoryMeta.name.toLowerCase()}
            />
          ) : opportunities.length === 0 ? (
            <div className="text-center py-20 rounded-[20px] bg-[#111615] border border-white/[0.08] p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#0E1110] border border-white/[0.08] flex items-center justify-center mx-auto text-[#A9AAA5]">
                <Inbox className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#F5F1E8]">
                No active opportunities found in this category
              </h3>
              <p className="text-xs text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
                {effectiveDeadline === "open"
                  ? "Check past listings for reference or come back for new verified openings."
                  : "Our moderation team reviews opportunities continuously. You can submit an opening or check back shortly."}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                {effectiveDeadline === "open" && (
                  <Link
                    href={`/${categorySlug}?deadline=all`}
                    className="inline-flex items-center rounded-[9px] border border-white/15 px-5 py-2.5 text-xs font-semibold text-[#F5F1E8] hover:border-[#D8B77A]"
                  >
                    Browse past listings
                  </Link>
                )}
                <Link
                  href="/submit-opportunity"
                  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-[9px] font-semibold text-xs text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-all"
                >
                  <span>Post an Opportunity</span>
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

              {/* Server-Side Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center space-x-2 pt-10">
                    {pageNum > 1 && (
                      <Link
                        href={buildCategoryHref({ page: pageNum - 1 <= 1 ? undefined : String(pageNum - 1) })}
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
                      href={buildCategoryHref({ page: String(pageNum + 1) })}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-[8px] bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8] hover:bg-[#151A18] transition-colors"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
