import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import HackathonDetailClient from "./HackathonDetailClient";
import { generateHackathonSchema } from "@/lib/structured-data";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params: paramsPromise }: PageProps): Promise<Metadata> {
  const params = await paramsPromise;
  const hackathon = await prisma.hackathon.findFirst({
    where: {
      OR: [{ slug: params.slug }, { id: params.slug }],
      status: { in: ["PUBLISHED", "APPROVED", "COMPLETED"] },
    },
  });

  if (!hackathon) {
    return {
      title: "Hackathon Not Found",
      robots: { index: false, follow: false },
    };
  }

  const canonicalUrl = `https://www.nimblux.in/hackathon/${hackathon.slug}`;
  const isExpired = new Date(hackathon.endDate).getTime() < Date.now();
  const title = `${hackathon.title} — Organized by ${hackathon.organizerName}${isExpired ? " (Completed)" : ""}`;
  const desc = hackathon.shortDescription.slice(0, 160);

  return {
    title,
    description: desc,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "NIMBLUX",
      title,
      description: desc,
      url: canonicalUrl,
      images: hackathon.coverImage ? [hackathon.coverImage] : ["/og-image.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: hackathon.coverImage ? [hackathon.coverImage] : ["/og-image.png"],
    },
  };
}

export default async function HackathonDetailPage({ params: paramsPromise }: PageProps) {
  const params = await paramsPromise;
  const currentUser = await getCurrentUser();

  const hackathon = await prisma.hackathon.findFirst({
    where: {
      OR: [{ slug: params.slug }, { id: params.slug }],
    },
    include: {
      createdBy: {
        select: { id: true, name: true, profileImage: true, college: true },
      },
      tracks: { orderBy: { createdAt: "asc" } },
      prizes: { orderBy: { displayOrder: "asc" } },
      criteria: { orderBy: { createdAt: "asc" } },
      sponsors: { orderBy: { createdAt: "asc" } },
      announcements: { orderBy: [{ pinned: "desc" }, { createdAt: "desc" }] },
      winners: {
        include: {
          prize: true,
          team: {
            include: {
              members: {
                include: { user: { select: { id: true, name: true, profileImage: true, college: true } } },
              },
            },
          },
          submission: true,
        },
        orderBy: { rank: "asc" },
      },
      _count: {
        select: {
          registrations: true,
          teams: true,
          submissions: true,
        },
      },
    },
  });

  if (!hackathon) {
    notFound();
  }

  const isPublicHackathon = ["PUBLISHED", "APPROVED", "COMPLETED"].includes(hackathon.status);
  const canViewPrivate =
    currentUser && (currentUser.role === "ADMIN" || currentUser.id === hackathon.createdById);

  if (!isPublicHackathon && !canViewPrivate) {
    notFound();
  }

  let userRegistration = null;
  let userTeam = null;
  let userSubmission = null;
  let isJudge = false;

  if (currentUser) {
    userRegistration = await prisma.hackathonRegistration.findUnique({
      where: {
        hackathonId_userId: {
          hackathonId: hackathon.id,
          userId: currentUser.id,
        },
      },
      include: {
        team: {
          include: {
            members: {
              include: { user: { select: { id: true, name: true, profileImage: true, college: true } } },
            },
            leader: true,
            submission: true,
          },
        },
      },
    });

    if (userRegistration?.team) {
      userTeam = userRegistration.team;
      userSubmission = userRegistration.team.submission;
    } else {
      userSubmission = await prisma.hackathonSubmission.findFirst({
        where: {
          hackathonId: hackathon.id,
          userId: currentUser.id,
        },
      });
    }

    const judgeRecord = await prisma.hackathonJudge.findUnique({
      where: {
        hackathonId_userId: {
          hackathonId: hackathon.id,
          userId: currentUser.id,
        },
      },
    });
    isJudge = Boolean(judgeRecord);
  }

  const isOrganizer = currentUser ? currentUser.id === hackathon.createdById : false;
  const isAdmin = currentUser ? currentUser.role === "ADMIN" : false;

  // JSON-LD structured schema for search engines
  const schemas = generateHackathonSchema(hackathon);

  return (
    <>
      {schemas.map((s, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(s) }}
        />
      ))}
      <HackathonDetailClient
        hackathon={{
          ...hackathon,
          registrationCount: hackathon._count.registrations,
          teamCount: hackathon._count.teams,
          submissionCount: hackathon._count.submissions,
        }}
        userState={{
          isRegistered: Boolean(userRegistration),
          registration: userRegistration,
          team: userTeam,
          submission: userSubmission,
          isOrganizer,
          isAdmin,
          isJudge,
        }}
        currentUser={currentUser}
      />
    </>
  );
}
