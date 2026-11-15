import React from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Clock, Calendar, ArrowLeft, BookOpen, Compass, Sparkles, CheckCircle2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { generateArticleSchema } from "@/lib/structured-data";

export const revalidate = 600;

interface PageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const post = await prisma.blogPost.findUnique({
    where: { slug: params.slug },
  });

  if (!post) {
    return { title: "Guide Not Found | NIMBLUX" };
  }

  const canonicalUrl = `https://www.nimblux.xyz/guides/${post.slug}`;
  const title = `${post.title} | NIMBLUX Guides`;
  const description = post.metaDescription || post.excerpt.slice(0, 160);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      images: post.coverImage ? [post.coverImage] : ["/nimblux-logo.png"],
    },
  };
}

export default async function GuideDetailPage({ params }: PageProps) {
  const post = await prisma.blogPost.findUnique({
    where: { slug: params.slug },
  });

  if (!post || post.status !== "PUBLISHED") {
    notFound();
  }

  const schemas = generateArticleSchema({
    title: post.title,
    slug: `guides/${post.slug}`,
    description: post.excerpt,
    content: post.content,
    coverImage: post.coverImage,
    authorName: post.authorName,
    createdAt: post.publishedAt || post.createdAt,
    updatedAt: post.updatedAt,
    categoryName: post.category,
  });

  return (
    <article className="min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      {schemas.map((s, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }}
        />
      ))}

      <header className="pt-20 pb-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto border-b border-white/[0.06]">
        <Link
          href="/guides"
          className="inline-flex items-center space-x-1.5 text-xs text-[#A9AAA5] hover:text-[#D8B77A] font-mono mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Guides</span>
        </Link>

        <div className="space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/10 border border-[#D8B77A]/20 text-[#D8B77A] text-[11px] font-mono tracking-wider uppercase font-semibold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>STUDENT FIELD BLUEPRINT</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-[700] text-[#F5F1E8] tracking-tight leading-[1.15]">
            {post.title}
          </h1>

          <p className="text-base sm:text-lg text-[#A9AAA5] leading-relaxed font-normal">
            {post.excerpt}
          </p>

          <div className="pt-3 flex flex-wrap items-center gap-4 text-xs text-[#7E807B] font-mono border-t border-white/[0.06]">
            <span className="text-[#F5F1E8] font-semibold">{post.authorName}</span>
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

      {/* Guide Content */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <div className="prose prose-invert prose-emerald max-w-none space-y-6 text-sm sm:text-base text-[#D6D5CD] leading-relaxed whitespace-pre-wrap">
          {post.content}
        </div>

        {/* Action Callout */}
        <div className="mt-12 p-8 rounded-[18px] bg-[#111615] border border-white/[0.08] text-center space-y-4">
          <h3 className="text-lg font-semibold text-[#F5F1E8]">Ready to apply this guide?</h3>
          <p className="text-xs text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
            Discover verified internships, hackathons, and student programs accepting applications right now on NIMBLUX.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              href="/opportunities"
              className="px-6 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
            >
              Explore Opportunities
            </Link>
          </div>
        </div>
      </section>
    </article>
  );
}
