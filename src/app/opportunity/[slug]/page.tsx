import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import OpportunityDetailClient from "./OpportunityDetailClient";
import { generateOpportunitySchema } from "@/lib/structured-data";

export const revalidate = 600;

interface PageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const opportunity = await prisma.opportunity.findFirst({
    where: {
      OR: [{ slug: params.slug }, { id: params.slug }],
      status: "APPROVED",
    },
  });

  if (!opportunity) {
    return {
      title: "Opportunity Not Found | NIMBLUX",
      robots: { index: false, follow: false },
    };
  }

  const canonicalUrl = `https://www.nimblux.xyz/opportunity/${opportunity.slug}`;
  const isExpired = new Date(opportunity.deadline).getTime() < Date.now();
  const title = `${opportunity.title} at ${opportunity.organization}${isExpired ? " (Closed)" : ""} | NIMBLUX`;
  const desc = opportunity.description.slice(0, 160);

  return {
    title,
    description: desc,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description: desc,
      url: canonicalUrl,
      images: opportunity.banner ? [opportunity.banner] : ["/nimblux-logo.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: opportunity.banner ? [opportunity.banner] : ["/nimblux-logo.png"],
    },
  };
}

export default async function OpportunityDetailPage({ params }: PageProps) {
  const currentUser = await getCurrentUser();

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
    currentUser &&
    (currentUser.role === "ADMIN" || currentUser.id === opportunity.createdById);

  if (opportunity.status !== "APPROVED" && !canViewUnpublished) {
    notFound();
  }

  // Related opportunities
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

  let isBookmarked = false;
  if (currentUser) {
    const bookmark = await prisma.bookmark.findUnique({
      where: {
        userId_opportunityId: {
          userId: currentUser.id,
          opportunityId: opportunity.id,
        },
      },
    });
    isBookmarked = Boolean(bookmark);
  }

  // Generate compliant Schema.org JSON-LD (Breadcrumbs + JobPosting/Event/Course)
  const schemas = generateOpportunitySchema(opportunity);

  return (
    <>
      {schemas.map((s, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }}
        />
      ))}
      <OpportunityDetailClient
        opportunity={opportunity as any}
        related={related as any}
        initialSaved={isBookmarked}
        initialUser={currentUser ? JSON.parse(JSON.stringify(currentUser)) : null}
      />
    </>
  );
}
