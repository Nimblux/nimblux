import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CATEGORIES } from "@/lib/constants";
import OpportunityCard from "@/components/cards/OpportunityCard";
import FilterSidebar from "@/components/filters/FilterSidebar";
import SearchBar from "@/components/filters/SearchBar";
import { getCurrentUser } from "@/lib/auth";
import { Sparkles, Inbox, ArrowLeft, ChevronLeft, ChevronRight, Clock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 300;

interface CategoryPageProps {
  params: { category: string };
  searchParams: {
    q?: string;
    mode?: string;
    paid?: string;
    comp?: string;
    fee?: string;
    verified?: string;
    skills?: string;
    location?: string;
    sort?: string;
    page?: string;
    status?: string;
  };
}

export async function generateMetadata({
  params,
  searchParams,
}: CategoryPageProps): Promise<Metadata> {
  const categoryMeta = CATEGORIES.find(
    (c) => c.slug.toLowerCase() === params.category.toLowerCase()
  );

  if (!categoryMeta) {
    return { title: "Category Not Found" };
  }

  const canonicalUrl = `https://www.nimblux.xyz/${categoryMeta.slug}`;
  const hasFilters = Boolean(searchParams.q || searchParams.mode || searchParams.paid || searchParams.page || searchParams.sort || searchParams.status);

  return {
    title: categoryMeta.slug === "internships"
      ? "Internships for College Students in India"
      : `${categoryMeta.name} for Students`,
    description: `${categoryMeta.description} Verified openings, direct applications, and zero fees.`,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: hasFilters
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title: `${categoryMeta.name} for Students `,
      description: categoryMeta.description,
      url: canonicalUrl,
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const categorySlug = params.category.toLowerCase();
  const categoryMeta = CATEGORIES.find((c) => c.slug === categorySlug);

  if (!categoryMeta) {
    notFound();
  }

  const { q, mode, paid, comp, fee, verified, skills, location, sort = "latest", page = "1", status = "open" } = searchParams;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = 12;

  const currentUser = await getCurrentUser();

  const where: any = {
    category: categorySlug,
    status: "APPROVED",
  };

  if (status === "open") {
    where.deadline = { gte: new Date() };
  } else if (status === "closed") {
    where.deadline = { lt: new Date() };
  }

  if (mode && mode !== "all") {
    where.mode = mode.toUpperCase();
  }

  if (verified === "true") {
    where.verified = true;
  }

  if (comp === "paid") {
    where.compensationType = "PAID";
  } else if (comp === "unpaid") {
    where.compensationType = "UNPAID";
  } else if (comp === "not_disclosed") {
    where.compensationType = "NOT_DISCLOSED";
  }

  if (fee === "paid" || paid === "paid") {
    where.feeType = "PAID";
  } else if (fee === "free" || paid === "free") {
    where.feeType = "FREE";
  }

  if (skills && skills.trim()) {
    where.skills = { contains: skills.trim(), mode: "insensitive" };
  }

  if (location && location.trim()) {
    where.location = { contains: location.trim(), mode: "insensitive" };
  }

  if (q && q.trim()) {
    const term = q.trim().toLowerCase();
    where.OR = [
      { title: { contains: term, mode: "insensitive" } },
      { organization: { contains: term, mode: "insensitive" } },
      { description: { contains: term, mode: "insensitive" } },
      { skills: { contains: term, mode: "insensitive" } },
      { location: { contains: term, mode: "insensitive" } },
    ];
  }

  let orderBy: any = { createdAt: "desc" };
  if (sort === "deadline") {
    orderBy = { deadline: "asc" };
  } else if (sort === "popular") {
    orderBy = { clicksCount: "desc" };
  } else if (sort === "featured") {
    orderBy = [{ featured: "desc" }, { createdAt: "desc" }];
  }

  const [opportunities, totalCount, communityEvents] = await Promise.all([
    prisma.opportunity.findMany({
      where,
      orderBy,
      skip: (pageNum - 1) * pageSize,
      take: pageSize,
      include: {
        createdBy: {
          select: { id: true, name: true, profileImage: true },
        },
      },
    }),
    prisma.opportunity.count({ where }),
    categorySlug === "events"
      ? prisma.event.findMany({ orderBy: { eventDate: "asc" }, take: 12 })
      : Promise.resolve([]),
  ]);

  const totalPages = Math.ceil(totalCount / pageSize);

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
    { name: categoryMeta.name, url: `https://www.nimblux.xyz/${categoryMeta.slug}` },
  ]);

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />

      {/* Category Header */}
      <div className="mb-8">
        <Link
          href="/opportunities"
          className="inline-flex items-center space-x-1.5 text-xs text-[#A9AAA5] hover:text-[#D8B77A] font-mono mb-3 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Opportunities</span>
        </Link>
        <div className="flex items-center space-x-2 text-[#D8B77A] text-xs font-mono uppercase tracking-wider mb-1.5 font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>VERIFIED TRACK</span>
        </div>
        <h1 className="font-[700] text-3xl sm:text-4xl text-[#F5F1E8] tracking-tight">
          {categoryMeta.name} for Students & Freshers
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[#A9AAA5] max-w-2xl leading-relaxed">
          {categoryMeta.description} All listings are reviewed for official sources, zero fees, and active deadlines.
        </p>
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
      <div className="mb-8">
        <SearchBar
          initialQuery={q}
          initialCategory={categorySlug}
          initialMode={mode}
        />
      </div>

      {/* Main Layout: Sidebar Filters + Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
        <div className="lg:col-span-1">
          <FilterSidebar
            selectedCategory={categorySlug}
            selectedMode={mode || "all"}
            selectedPaid={paid || "all"}
            selectedComp={comp || "all"}
            selectedFee={fee || "all"}
            selectedSkill={skills || ""}
            selectedLocation={location || ""}
            selectedVerified={verified === "true" ? "true" : "all"}
            selectedSort={sort}
          />
        </div>

        <div className="lg:col-span-3">
          {/* Results Summary Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 pb-3 border-b border-white/[0.08] text-xs text-[#A9AAA5] font-mono gap-3">
            <div>
              Showing <span className="font-bold text-[#F5F1E8]">{opportunities.length}</span> of{" "}
              <span className="font-bold text-[#F5F1E8]">{totalCount}</span> {categoryMeta.name.toLowerCase()}
            </div>
            
            <div className="flex items-center space-x-3">
              <Link
                href={`/${categorySlug}?status=open${mode ? `&mode=${mode}` : ""}${paid ? `&paid=${paid}` : ""}`}
                className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                  status === "open"
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                    : "text-[#7E807B] hover:text-[#F5F1E8]"
                }`}
              >
                Open Only
              </Link>
              <Link
                href={`/${categorySlug}?status=all${mode ? `&mode=${mode}` : ""}${paid ? `&paid=${paid}` : ""}`}
                className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                  status === "all"
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                    : "text-[#7E807B] hover:text-[#F5F1E8]"
                }`}
              >
                Include Past / Closed
              </Link>
            </div>
          </div>

          {communityEvents.length > 0 && (
            <div className="mb-8 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#F5F1E8]">
                  Featured NIMBLUX Community &amp; Live Events
                </h2>
                <Link href="/hackathons" className="text-xs font-mono text-[#D8B77A] hover:underline">
                  View Hackathons →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {communityEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-5 rounded-[14px] bg-[#111615] border border-white/[0.08] flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#8FA58E]">
                        <span>{ev.organizer}</span>
                        <span>{ev.mode}</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#F5F1E8]">{ev.title}</h3>
                      <p className="text-xs text-[#A9AAA5] line-clamp-2">{ev.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs font-mono text-[#A9AAA5]">
                      <span>{new Date(ev.eventDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} • {ev.location}</span>
                      {/^https?:\/\/|^\//i.test(ev.registrationUrl) && (
                        <a
                          href={ev.registrationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#D8B77A] hover:underline font-semibold"
                        >
                          RSVP ↗
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {opportunities.length === 0 ? (
            <div className="text-center py-20 rounded-[20px] bg-[#111615] border border-white/[0.08] p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#0E1110] border border-white/[0.08] flex items-center justify-center mx-auto text-[#A9AAA5]">
                <Inbox className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#F5F1E8]">
                No active opportunities found in this category
              </h3>
              <p className="text-xs text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
                {status === "open"
                  ? "Check past listings for reference or come back for new verified openings."
                  : "Our moderation team reviews opportunities continuously. You can submit an opening or check back shortly."}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                {status === "open" && (
                  <Link
                    href={`/${categorySlug}?status=all`}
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {opportunities.map((opp) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={{
                      ...opp,
                      isBookmarked: bookmarkedIds.has(opp.id),
                    } as any}
                  />
                ))}
              </div>

              {/* Server-Side Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center space-x-2 pt-10">
                  {pageNum > 1 && (
                    <Link
                      href={`/${categorySlug}?page=${pageNum - 1}${q ? `&q=${q}` : ""}${mode ? `&mode=${mode}` : ""}${paid ? `&paid=${paid}` : ""}${sort ? `&sort=${sort}` : ""}`}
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
                      href={`/${categorySlug}?page=${pageNum + 1}${q ? `&q=${q}` : ""}${mode ? `&mode=${mode}` : ""}${paid ? `&paid=${paid}` : ""}${sort ? `&sort=${sort}` : ""}`}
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
