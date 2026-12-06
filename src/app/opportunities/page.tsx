import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import SearchBar from "@/components/filters/SearchBar";
import FilterSidebar from "@/components/filters/FilterSidebar";
import OpportunityCard from "@/components/cards/OpportunityCard";
import { CATEGORIES } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { Compass, Inbox, ChevronLeft, ChevronRight, Bookmark } from "lucide-react";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 120;

const directoryMetadata: Metadata = {
  title: "Explore Student Opportunities — Internships, Hackathons & Scholarships",
  description:
    "Browse verified student internships, coding competitions, hackathons, scholarships, and technical campus opportunities in India and remote.",
  alternates: {
    canonical: "https://www.nimblux.xyz/opportunities",
  },
  openGraph: {
    title: "Explore Opportunities on NIMBLUX",
    description:
      "Verified internships, hackathons, jobs, and student programs with direct application links.",
    url: "https://www.nimblux.xyz/opportunities",
  },
};

interface PageProps {
  searchParams: {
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
  };
}

export function generateMetadata({ searchParams }: PageProps): Metadata {
  // Keep the canonical directory indexable; do not index ad hoc filter/sort variants.
  const filterKeys: (keyof PageProps["searchParams"])[] = [
    "q", "category", "mode", "paid", "comp", "fee", "skills", "location",
    "experience", "education", "deadline", "verified", "sort", "featured", "status",
  ];
  const hasFilters = filterKeys.some((key) => Boolean(searchParams[key]));
  return {
    ...directoryMetadata,
    ...(hasFilters ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function OpportunitiesPage({ searchParams }: PageProps) {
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
  const pageSize = 12;
  const now = new Date();

  const currentUser = await getCurrentUser();

  const where: any = {
    status: "APPROVED",
  };
  const andClauses: any[] = [];

  const effectiveDeadline = deadline || status;
  if (effectiveDeadline === "24h") {
    where.deadline = { gte: now, lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) };
  } else if (effectiveDeadline === "7d") {
    where.deadline = { gte: now, lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) };
  } else if (effectiveDeadline === "30d") {
    where.deadline = { gte: now, lte: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) };
  } else if (effectiveDeadline === "open") {
    where.deadline = { gte: now };
  } else if (effectiveDeadline === "closed") {
    where.deadline = { lt: now };
  }

  if (category && category !== "all") {
    where.category = category.toLowerCase();
  }

  if (mode && mode !== "all") {
    where.mode = mode.toUpperCase();
  }

  if (experience && experience !== "ALL") {
    where.experienceLevel = { in: [experience.toUpperCase(), "ALL"] };
  }

  if (education && education !== "ANY") {
    where.educationLevel = { in: [education.toUpperCase(), "ANY"] };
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

  if (fee === "free" || paid === "free") {
    where.feeType = "FREE";
  } else if (fee === "paid" || paid === "paid") {
    where.feeType = "PAID";
  } else if (fee === "not_disclosed") {
    where.feeType = "NOT_DISCLOSED";
  }

  if (featured === "true") {
    where.featured = true;
  }

  if (skills && skills.trim()) {
    const s = skills.trim();
    andClauses.push({
      OR: [
        { skills: { contains: s, mode: "insensitive" } },
        { title: { contains: s, mode: "insensitive" } },
      ],
    });
  }

  if (location && location.trim()) {
    andClauses.push({
      location: { contains: location.trim(), mode: "insensitive" },
    });
  }

  if (q && q.trim()) {
    const term = q.trim();
    andClauses.push({
      OR: [
        { title: { contains: term, mode: "insensitive" } },
        { organization: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
        { skills: { contains: term, mode: "insensitive" } },
        { location: { contains: term, mode: "insensitive" } },
        { eligibility: { contains: term, mode: "insensitive" } },
      ],
    });
  }

  if (andClauses.length > 0) {
    where.AND = andClauses;
  }

  let orderBy: any = { createdAt: "desc" };
  if (sort === "deadline") {
    orderBy = { deadline: "asc" };
  } else if (sort === "popular") {
    orderBy = [{ clicksCount: "desc" }, { viewsCount: "desc" }];
  } else if (sort === "featured" || sort === "relevance") {
    orderBy = [{ featured: "desc" }, { clicksCount: "desc" }, { createdAt: "desc" }];
  }

  const [opportunities, totalCount, savedSearches] = await Promise.all([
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
    currentUser
      ? prisma.savedSearch.findMany({
          where: { userId: currentUser.id },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
      : Promise.resolve([]),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  let bookmarkedIds = new Set<string>();
  if (currentUser) {
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: currentUser.id },
      select: { opportunityId: true },
    });
    bookmarkedIds = new Set(bookmarks.map((b) => b.opportunityId));
  }

  const activeCategoryMeta = CATEGORIES.find(
    (c) => c.slug.toLowerCase() === category?.toLowerCase()
  );

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "Opportunities", url: "https://www.nimblux.xyz/opportunities" },
  ]);

  const buildPageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    Object.entries(searchParams).forEach(([k, v]) => {
      if (v && k !== "page") params.set(k, v);
    });
    params.set("page", String(targetPage));
    return `/opportunities?${params.toString()}`;
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center space-x-2 text-[#D8B77A] text-xs font-mono uppercase tracking-wider mb-2 font-semibold">
          <Compass className="w-3.5 h-3.5" />
          <span>Verified Student Directory</span>
        </div>
        <h1 className="font-bold text-3xl sm:text-4xl text-[#F5F1E8] tracking-tight">
          {activeCategoryMeta
            ? activeCategoryMeta.name
            : "Explore All Verified Opportunities"}
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[#A9AAA5] max-w-2xl leading-relaxed">
          {activeCategoryMeta
            ? activeCategoryMeta.description
            : "Discover verified student internships, jobs, hackathons, scholarships, and learning programs with official source links."}
        </p>
      </div>

      {!q && !category && !mode && !comp && !fee && !verified && (
        <nav aria-label="Quick opportunity filters" className="mb-4 flex flex-wrap gap-2">
          {[
            ["Closing in 7 days", "/opportunities?deadline=7d&sort=deadline"],
            ["Paid remote internships", "/opportunities?category=internships&mode=remote&comp=paid&deadline=open"],
            ["Open online hackathons", "/opportunities?category=hackathons&mode=remote&deadline=open"],
            ["Open scholarships", "/opportunities?category=scholarships&deadline=open"],
          ].map(([label, href]) => (
            <Link key={href} href={href} className="rounded-lg border border-white/10 bg-[#111615] px-3 py-2 text-sm text-[#F5F1E8] hover:border-[#D8B77A]/40">
              {label}
            </Link>
          ))}
        </nav>
      )}

      {/* Top Search Bar */}
      <div className="mb-5">
        <SearchBar
          initialQuery={q}
          initialCategory={category}
          initialMode={mode}
        />
      </div>

      {/* Saved Searches (if signed in & present) */}
      {savedSearches.length > 0 && (
        <div className="mb-6 flex items-center flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center space-x-1 text-[#7E807B] font-mono">
            <Bookmark className="w-3 h-3 text-[#D8B77A]" />
            <span>Saved Searches:</span>
          </span>
          {savedSearches.map((ss) => {
            let qs = "";
            try {
              const parsed = JSON.parse(ss.filters);
              qs = new URLSearchParams(parsed).toString();
            } catch {}
            return (
              <Link
                key={ss.id}
                href={`/opportunities${qs ? `?${qs}` : ""}`}
                className="px-2.5 py-1 rounded-lg bg-[#111615] border border-white/[0.08] text-[#A9AAA5] hover:text-[#D8B77A] hover:border-[#D8B77A]/40 transition-colors"
              >
                {ss.name}
              </Link>
            );
          })}
        </div>
      )}

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
        <div className="lg:col-span-1">
          <FilterSidebar
            selectedCategory={category || "all"}
            selectedMode={mode || "all"}
            selectedPaid={paid || "all"}
            selectedComp={comp || "all"}
            selectedFee={fee || (paid === "free" || paid === "paid" ? paid : "all")}
            selectedExperience={experience || "ALL"}
            selectedEducation={education || "ANY"}
            selectedDeadline={effectiveDeadline || "open"}
            selectedVerified={verified || "all"}
            selectedSkill={skills || ""}
            selectedLocation={location || ""}
            selectedSort={sort}
          />
        </div>

        <div className="lg:col-span-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 pb-3 border-b border-white/[0.08] text-xs text-[#A9AAA5] font-mono gap-3">
            <div>
              Showing <span className="font-bold text-[#F5F1E8]">{opportunities.length}</span> of{" "}
              <span className="font-bold text-[#F5F1E8]">{totalCount}</span> verified opportunities
            </div>

            <div className="flex items-center space-x-2">
              <Link
                href={`/opportunities?${new URLSearchParams({
                  ...(category ? { category } : {}),
                  ...(mode ? { mode } : {}),
                  deadline: "open",
                }).toString()}`}
                className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                  effectiveDeadline === "open"
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                    : "text-[#7E807B] hover:text-[#F5F1E8]"
                }`}
              >
                Open Only
              </Link>
              <Link
                href={`/opportunities?${new URLSearchParams({
                  ...(category ? { category } : {}),
                  ...(mode ? { mode } : {}),
                  deadline: "all",
                }).toString()}`}
                className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                  effectiveDeadline === "all"
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                    : "text-[#7E807B] hover:text-[#F5F1E8]"
                }`}
              >
                Include Closed
              </Link>
            </div>
          </div>

          {opportunities.length === 0 ? (
            <div className="text-center py-20 rounded-[20px] bg-[#111615] border border-white/[0.08] p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#0E1110] border border-white/[0.08] flex items-center justify-center mx-auto text-[#A9AAA5]">
                <Inbox className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#F5F1E8]">
                No matching opportunities found
              </h3>
              <p className="text-xs text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
                Try adjusting your search query, clearing filter restrictions, or explore other categories.
              </p>
              <Link
                href="/opportunities"
                className="inline-flex mt-2 px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2]"
              >
                Reset Filters
              </Link>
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
