import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import SearchBar from "@/components/filters/SearchBar";
import FilterSidebar from "@/components/filters/FilterSidebar";
import OpportunityCard from "@/components/cards/OpportunityCard";
import { CATEGORIES } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { Compass, Inbox, ChevronLeft, ChevronRight } from "lucide-react";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Explore Student Opportunities — Internships, Hackathons & Scholarships | NIMBLUX",
  description:
    "Browse verified student internships, coding competitions, hackathons, scholarships, and technical campus opportunities in India and remote. Zero fees.",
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
    sort?: string;
    featured?: string;
    page?: string;
    status?: string;
  };
}

export default async function OpportunitiesPage({ searchParams }: PageProps) {
  const {
    q,
    category,
    mode,
    paid,
    sort = "latest",
    featured,
    page = "1",
    status = "open",
  } = searchParams;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = 12;

  const currentUser = await getCurrentUser();

  // Query conditions
  const where: any = {
    status: "APPROVED",
  };

  if (status === "open") {
    where.deadline = { gte: new Date() };
  } else if (status === "closed") {
    where.deadline = { lt: new Date() };
  }

  if (category && category !== "all") {
    where.category = category.toLowerCase();
  }

  if (mode && mode !== "all") {
    where.mode = mode.toUpperCase();
  }

  if (paid === "paid") {
    where.isPaid = true;
  } else if (paid === "free") {
    where.isPaid = false;
  }

  if (featured === "true") {
    where.featured = true;
  }

  if (q && q.trim()) {
    const term = q.trim().toLowerCase();
    where.OR = [
      { title: { contains: term, mode: "insensitive" } },
      { organization: { contains: term, mode: "insensitive" } },
      { description: { contains: term, mode: "insensitive" } },
      { skills: { contains: term, mode: "insensitive" } },
      { location: { contains: term, mode: "insensitive" } },
      { eligibility: { contains: term, mode: "insensitive" } },
    ];
  }

  // Order conditions
  let orderBy: any = { createdAt: "desc" };
  if (sort === "deadline") {
    orderBy = { deadline: "asc" };
  } else if (sort === "popular") {
    orderBy = { clicksCount: "desc" };
  } else if (sort === "featured") {
    orderBy = [{ featured: "desc" }, { createdAt: "desc" }];
  }

  const [opportunities, totalCount] = await Promise.all([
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
  ]);

  const totalPages = Math.ceil(totalCount / pageSize);

  // User bookmarks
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
        <h1 className="font-[700] text-3xl sm:text-4xl text-[#F5F1E8] tracking-tight">
          {activeCategoryMeta
            ? activeCategoryMeta.name
            : "Explore All Verified Opportunities"}
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[#A9AAA5] max-w-2xl leading-relaxed">
          {activeCategoryMeta
            ? activeCategoryMeta.description
            : "Discover verified student tech opportunities, internships, hackathons, and scholarships with direct application portals and zero application fees."}
        </p>
      </div>

      {/* Top Search Bar */}
      <div className="mb-8">
        <SearchBar
          initialQuery={q}
          initialCategory={category}
          initialMode={mode}
        />
      </div>

      {/* Main Layout: Sidebar Filters + Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
        {/* Filter Sidebar */}
        <div className="lg:col-span-1">
          <FilterSidebar
            selectedCategory={category || "all"}
            selectedMode={mode || "all"}
            selectedPaid={paid || "all"}
            selectedSort={sort}
          />
        </div>

        {/* Results Grid */}
        <div className="lg:col-span-3">
          {/* Results Summary Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 pb-3 border-b border-white/[0.08] text-xs text-[#A9AAA5] font-mono gap-3">
            <div>
              Showing <span className="font-bold text-[#F5F1E8]">{opportunities.length}</span> of{" "}
              <span className="font-bold text-[#F5F1E8]">{totalCount}</span> opportunities
            </div>

            <div className="flex items-center space-x-3">
              <Link
                href={`/opportunities?status=open${category ? `&category=${category}` : ""}${mode ? `&mode=${mode}` : ""}${paid ? `&paid=${paid}` : ""}`}
                className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                  status === "open"
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                    : "text-[#7E807B] hover:text-[#F5F1E8]"
                }`}
              >
                Open Only
              </Link>
              <Link
                href={`/opportunities?status=all${category ? `&category=${category}` : ""}${mode ? `&mode=${mode}` : ""}${paid ? `&paid=${paid}` : ""}`}
                className={`px-2.5 py-1 rounded-[6px] transition-colors ${
                  status === "all"
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/30 font-semibold"
                    : "text-[#7E807B] hover:text-[#F5F1E8]"
                }`}
              >
                Include Closed
              </Link>
            </div>
          </div>

          {/* Cards Grid */}
          {opportunities.length === 0 ? (
            <div className="text-center py-20 rounded-[20px] bg-[#111615] border border-white/[0.08] p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#0E1110] border border-white/[0.08] flex items-center justify-center mx-auto text-[#A9AAA5]">
                <Inbox className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#F5F1E8]">
                No matching opportunities found
              </h3>
              <p className="text-xs text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
                Try adjusting your search query, clearing filter restrictions, or explore other category tracks.
              </p>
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
                      href={`/opportunities?page=${pageNum - 1}${q ? `&q=${q}` : ""}${category ? `&category=${category}` : ""}${mode ? `&mode=${mode}` : ""}${paid ? `&paid=${paid}` : ""}${sort ? `&sort=${sort}` : ""}`}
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
                      href={`/opportunities?page=${pageNum + 1}${q ? `&q=${q}` : ""}${category ? `&category=${category}` : ""}${mode ? `&mode=${mode}` : ""}${paid ? `&paid=${paid}` : ""}${sort ? `&sort=${sort}` : ""}`}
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
