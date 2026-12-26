import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getBlogIndexPublicData } from "@/lib/public-discovery";
import { BookOpen, Calendar, Clock, ChevronRight, User, Sparkles, Tag } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 300;

const baseBlogMetadata: Metadata = {
  title: "NIMBLUX Blog — Career Insights, Hackathons & Student Guides",
  description:
    "In-depth guides, opportunity roundups, technical interview blueprints, and hackathon tutorials for engineering students and collegiate builders.",
  alternates: {
    canonical: "https://www.nimblux.in/blog",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    
    title: "NIMBLUX Editorial Blog — Knowledge for Ambitious Students",
    description:
      "Actionable engineering career guides, hackathon strategies, and internship roadmaps.",
    url: "https://www.nimblux.in/blog",
    images: ["/og-image.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "NIMBLUX Editorial Blog — Knowledge for Ambitious Students",
    description: "Actionable engineering career guides, hackathon strategies, and internship roadmaps.",
    images: ["/og-image.png"],
  },
};

interface BlogPageProps {
  searchParams: Promise<{ category?: string; q?: string }>;
}

export async function generateMetadata({ searchParams: searchParamsPromise }: BlogPageProps): Promise<Metadata> {
  const searchParams = await searchParamsPromise;
  const hasFilters = Boolean((searchParams.category && searchParams.category !== "all") || searchParams.q);
  return {
    ...baseBlogMetadata,
    ...(hasFilters ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function BlogIndexPage({ searchParams: searchParamsPromise }: BlogPageProps) {
  const searchParams = await searchParamsPromise;
  const { category, q } = searchParams;
  const res = await getBlogIndexPublicData(category, q);
  const posts = res.data ?? [];

  const categories = [
    { label: "All Insights", slug: "all" },
    { label: "Internships", slug: "internships" },
    { label: "Hackathons", slug: "hackathons" },
    { label: "Career & Resume", slug: "career" },
    { label: "Scholarships", slug: "scholarships" },
    { label: "Guides", slug: "guides" },
  ];

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in" },
    { name: "Blog", url: "https://www.nimblux.in/blog" },
  ]);

  return (
    <div className="min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbs) }}
      />

      {/* Header */}
      <section className="pt-20 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.06]">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] text-[11px] font-mono tracking-wider uppercase font-semibold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>NIMBLUX EDITORIAL DESK</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-[700] text-[#F5F1E8] tracking-tight">
            Knowledge for builders & <br className="hidden sm:inline" />
            <span className="text-[#D8B77A]">future engineers.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#A9AAA5] leading-relaxed max-w-2xl font-normal">
            Actionable blueprints on landing technical internships, winning collegiate hackathons, securing engineering scholarships, and building production-grade software portfolios.
          </p>
        </div>

        {/* Category Filters */}
        <div className="flex items-center flex-wrap gap-2 pt-8">
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={c.slug === "all" ? "/blog" : `/blog?category=${c.slug}`}
              className={`px-3.5 py-1.5 rounded-[8px] text-xs font-medium transition-colors ${
                (category || "all") === c.slug
                  ? "bg-[#D8B77A] text-[#090B0B] font-semibold"
                  : "bg-[#111615] text-[#A9AAA5] hover:text-[#F5F1E8] border border-white/[0.08]"
              }`}
            >
              {c.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Posts Grid */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        {res.status === "stale_fallback" && (
          <DiscoveryStatusBanner
            status="stale_fallback"
            fetchedAt={res.fetchedAt}
            retryHref="/blog"
            sectionName="articles"
          />
        )}

        {res.status === "unavailable" ? (
          <DiscoveryStatusBanner
            status="unavailable"
            retryHref="/blog"
            sectionName="articles"
          />
        ) : posts.length === 0 ? (
          <div className="p-12 rounded-[20px] bg-[#111615] border border-white/[0.08] text-center space-y-3">
            <BookOpen className="w-8 h-8 text-[#D8B77A] mx-auto" />
            <h3 className="text-base font-semibold text-[#F5F1E8]">Articles Coming Soon</h3>
            <p className="text-xs text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
              Our editorial researchers are finalizing comprehensive guides. Check back shortly or browse active opportunities.
            </p>
            <div className="pt-2">
              <Link
                href="/opportunities"
                className="inline-block px-5 py-2 rounded-[8px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
              >
                Explore Opportunities
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((post) => (
              <article
                key={post.id}
                className="group rounded-[18px] bg-[#111615] border border-white/[0.08] hover:border-white/[0.18] transition-all flex flex-col justify-between overflow-hidden shadow-card"
              >
                {post.coverImage && (
                  <div className="relative h-48 w-full overflow-hidden bg-[#0E1110]">
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                    <div className="absolute top-3 left-3 px-2.5 py-0.5 rounded-[6px] bg-[#090B0B]/85 backdrop-blur-md border border-white/[0.1] text-[10.5px] font-mono font-medium text-[#D8B77A] uppercase">
                      {post.category}
                    </div>
                  </div>
                )}

                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    {!post.coverImage && (
                      <span className="inline-block px-2.5 py-0.5 rounded-[6px] bg-white/[0.05] border border-white/[0.08] text-[10px] font-mono font-medium text-[#D8B77A] uppercase">
                        {post.category}
                      </span>
                    )}

                    <Link href={`/blog/${post.slug}`} className="block focus:outline-none">
                      <h2 className="text-lg font-semibold text-[#F5F1E8] group-hover:text-[#D8B77A] transition-colors line-clamp-2 leading-snug">
                        {post.title}
                      </h2>
                    </Link>

                    <p className="text-xs text-[#A9AAA5] line-clamp-3 leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#7E807B] font-mono">
                    <div className="flex items-center space-x-2">
                      <Clock className="w-3.5 h-3.5 text-[#A9AAA5]" />
                      <span>{post.readingTimeMin} min read</span>
                    </div>

                    <Link
                      href={`/blog/${post.slug}`}
                      className="text-xs font-semibold text-[#D8B77A] group-hover:text-[#E7D5B2] flex items-center space-x-1"
                    >
                      <span>Read Guide</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
