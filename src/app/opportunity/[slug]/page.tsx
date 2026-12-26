import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import OpportunityDetailClient from "./OpportunityDetailClient";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getPublicOpportunityBySlug } from "@/lib/public-discovery";
import { AI_QUIZ_SLUG, AI_QUIZ_URL } from "@/lib/ai-quiz";
import { generateOpportunitySchema } from "@/lib/structured-data";

export const revalidate = 600;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params: paramsPromise }: PageProps): Promise<Metadata> {
  const params = await paramsPromise;
  const res = await getPublicOpportunityBySlug(params.slug);
  const opportunity = res.data?.opportunity;

  if (!opportunity) {
    if (res.status === "unavailable") {
      return {
        title: "Opportunity Details Temporarily Unavailable",
      };
    }
    return {
      title: "Opportunity Not Found",
      robots: { index: false, follow: false },
    };
  }

  const canonicalPath = opportunity.slug === AI_QUIZ_SLUG
    ? AI_QUIZ_URL
    : `/opportunity/${opportunity.slug}`;
  const canonicalUrl = `https://www.nimblux.in${canonicalPath}`;
  const isExpired = new Date(opportunity.deadline).getTime() < Date.now();
  const title = `${opportunity.title} at ${opportunity.organization}${isExpired ? " (Closed)" : ""}`;
  const desc = opportunity.description.slice(0, 160);

  return {
    title,
    description: desc,
    alternates: {
      canonical: canonicalUrl,
    },
    ...(isExpired ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "NIMBLUX",
      title,
      description: desc,
      url: canonicalUrl,
      images: opportunity.banner ? [opportunity.banner] : ["/og-image.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: opportunity.banner ? [opportunity.banner] : ["/og-image.png"],
    },
  };
}

export default async function OpportunityDetailPage({ params: paramsPromise }: PageProps) {
  const params = await paramsPromise;
  const pubRes = await getPublicOpportunityBySlug(params.slug);

  if (pubRes.status === "unavailable" && !pubRes.data) {
    return (
      <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <DiscoveryStatusBanner
          status="unavailable"
          retryHref={`/opportunity/${encodeURIComponent(params.slug)}`}
          sectionName="opportunity details"
        />
      </div>
    );
  }

  if (pubRes.data) {
    const { opportunity, related } = pubRes.data;
    const schemas = generateOpportunitySchema(opportunity);
    return (
      <>
        {schemas.map((s, idx) => (
          <script
            key={idx}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(s) }}
          />
        ))}
        {pubRes.status === "stale_fallback" && (
          <div className="pt-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
            <DiscoveryStatusBanner
              status="stale_fallback"
              fetchedAt={pubRes.fetchedAt}
              retryHref={`/opportunity/${encodeURIComponent(params.slug)}`}
              sectionName="opportunity details"
            />
          </div>
        )}
        <OpportunityDetailClient
          opportunity={opportunity as any}
          related={related as any}
          initialSaved={false}
          initialUser={null}
        />
      </>
    );
  }

  // Fallback for admin/creator preview of unapproved listings
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    notFound();
  }

  const opportunity = await prisma.opportunity.findFirst({
    where: {
      OR: [{ slug: params.slug }, { id: params.slug }],
    },
    include: {
      createdBy: {
        select: { id: true, name: true, profileImage: true, college: true },
      },
    },
  });

  if (!opportunity) {
    notFound();
  }

  const canViewUnpublished =
    currentUser.role === "ADMIN" || currentUser.id === opportunity.createdById;

  if (opportunity.status !== "APPROVED" && !canViewUnpublished) {
    notFound();
  }

  const related = await prisma.opportunity.findMany({
    where: {
      category: opportunity.category,
      status: "APPROVED",
      id: { not: opportunity.id },
      deadline: { gte: new Date() },
    },
    take: 3,
    orderBy: { createdAt: "desc" },
  });

  const schemas = generateOpportunitySchema(opportunity);

  return (
    <>
      {schemas.map((s, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(s) }}
        />
      ))}
      <OpportunityDetailClient
        opportunity={opportunity as any}
        related={related as any}
        initialSaved={false}
        initialUser={JSON.parse(JSON.stringify(currentUser))}
      />
    </>
  );
}
