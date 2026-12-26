import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getPublicBlogPostBySlug } from "@/lib/public-discovery";
import { Clock, Calendar, ArrowLeft, User, Share2, Tag, Compass, Sparkles } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { generateArticleSchema } from "@/lib/structured-data";

export const revalidate = 600;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params: paramsPromise }: PageProps): Promise<Metadata> {
  const params = await paramsPromise;
  const res = await getPublicBlogPostBySlug(params.slug);
  const post = res.data?.post;

  if (!post) {
    if (res.status === "unavailable") {
      return { title: "Article Temporarily Unavailable" };
    }
    return { title: "Article Not Found" };
  }

  const canonicalUrl = `https://www.nimblux.in/blog/${post.slug}`;
  const title = (post.metaTitle || post.title).replace(/\s*\|\s*NIMBLUX\s*$/i, "");
  const description = post.metaDescription || post.excerpt.slice(0, 160);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "NIMBLUX",
      title,
      description,
      url: canonicalUrl,
      images: post.coverImage ? [post.coverImage] : ["/og-image.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: post.coverImage ? [post.coverImage] : ["/og-image.png"],
    },
  };
}

export default async function BlogPostDetailPage({ params: paramsPromise }: PageProps) {
  const params = await paramsPromise;
  const res = await getPublicBlogPostBySlug(params.slug);

  if (res.status === "unavailable" && !res.data) {
    return (
      <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <DiscoveryStatusBanner
          status="unavailable"
          retryHref={`/blog/${encodeURIComponent(params.slug)}`}
          sectionName="article"
        />
      </div>
    );
  }

  if (!res.data) {
    notFound();
  }

  const { post, relatedPosts, relatedOpportunities } = res.data;

  const schemas = generateArticleSchema({
    title: post.title,
    slug: post.slug,
    description: post.excerpt,
    content: post.content,
    coverImage: post.coverImage,
    authorName: post.authorName,
    createdAt: new Date(post.publishedAt || post.createdAt),
    updatedAt: new Date(post.updatedAt),
    categoryName: post.category,
  });

  const tagList = post.tags
    ? String(post.tags).split(",").map((t) => t.trim()).filter(Boolean)
    : [];

  return (
    <article className="min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      {schemas.map((s, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(s) }}
        />
      ))}
      {res.status === "stale_fallback" && (
        <div className="pt-6 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
          <DiscoveryStatusBanner
            status="stale_fallback"
            fetchedAt={res.fetchedAt}
            retryHref={`/blog/${encodeURIComponent(params.slug)}`}
            sectionName="article"
          />
        </div>
      )}

      {/* Header */}
      <header className="pt-20 pb-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto border-b border-white/[0.06]">
        <Link
          href="/blog"
          className="inline-flex items-center space-x-1.5 text-xs text-[#A9AAA5] hover:text-[#D8B77A] font-mono mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Articles</span>
        </Link>

        <div className="space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/10 border border-[#D8B77A]/20 text-[#D8B77A] text-[11px] font-mono tracking-wider uppercase font-semibold">
            <span>{post.category}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-[700] text-[#F5F1E8] tracking-tight leading-[1.15]">
            {post.title}
          </h1>

          <p className="text-base sm:text-lg text-[#A9AAA5] leading-relaxed font-normal">
            {post.excerpt}
          </p>

          <div className="pt-3 flex flex-wrap items-center gap-4 text-xs text-[#7E807B] font-mono border-t border-white/[0.06]">
            <div className="flex items-center space-x-2 text-[#F5F1E8]">
              <div className="w-7 h-7 rounded-full bg-[#151A18] border border-white/[0.1] flex items-center justify-center font-bold text-[#D8B77A] text-xs">
                {post.authorName.slice(0, 2).toUpperCase()}
              </div>
              <span className="font-semibold">{post.authorName}</span>
            </div>
            <span>•</span>
            <div className="flex items-center space-x-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>{formatDate(post.publishedAt || post.createdAt)}</span>
            </div>
            <span>•</span>
            <div className="flex items-center space-x-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{post.readingTimeMin} min read</span>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Cover Image */}
      {post.coverImage && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="rounded-[20px] overflow-hidden border border-white/[0.08] shadow-2xl">
            <img
              src={post.coverImage}
              alt={post.title}
              className="w-full h-[320px] sm:h-[420px] object-cover"
            />
          </div>
        </div>
      )}

      {/* Article Body */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <div className="prose prose-invert prose-emerald max-w-none space-y-6 text-sm sm:text-base text-[#D6D5CD] leading-relaxed whitespace-pre-wrap">
          {post.content}
        </div>

        {/* Tags */}
        {tagList.length > 0 && (
          <div className="pt-10 mt-10 border-t border-white/[0.08] flex items-center flex-wrap gap-2">
            <span className="text-xs font-mono text-[#7E807B] mr-2">Tags:</span>
            {tagList.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-[6px] text-xs font-mono bg-[#111615] border border-white/[0.08] text-[#A9AAA5]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Live Opportunities Recommendation Callout */}
      {relatedOpportunities.length > 0 && (
        <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto border-t border-white/[0.06]">
          <div className="p-6 rounded-[18px] bg-gradient-to-b from-[#151A18] to-[#111615] border border-white/[0.08] space-y-4">
            <div className="flex items-center space-x-2 text-xs font-mono text-[#D8B77A] font-semibold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>ACTIVE STUDENT OPENINGS</span>
            </div>
            <h3 className="text-lg font-semibold text-[#F5F1E8]">
              Ready to put this knowledge to work?
            </h3>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Discover verified technical internships, hackathons, and scholarships currently accepting applications.
            </p>
            <div className="pt-2">
              <Link
                href="/opportunities"
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
              >
                <span>Browse Verified Openings</span>
                <Compass className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Related Articles */}
      {relatedPosts.length > 0 && (
        <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto border-t border-white/[0.06]">
          <h2 className="text-xl font-bold text-[#F5F1E8] mb-6">Related Student Guides</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {relatedPosts.map((r) => (
              <Link
                key={r.id}
                href={`/blog/${r.slug}`}
                className="p-5 rounded-[15px] bg-[#111615] border border-white/[0.08] hover:border-white/[0.18] transition-all space-y-2 block group"
              >
                <span className="text-[10px] font-mono font-medium text-[#D8B77A] uppercase">
                  {r.category}
                </span>
                <h4 className="text-sm font-semibold text-[#F5F1E8] group-hover:text-[#D8B77A] transition-colors line-clamp-2">
                  {r.title}
                </h4>
                <p className="text-xs text-[#A9AAA5] line-clamp-2 leading-relaxed">
                  {r.excerpt}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
