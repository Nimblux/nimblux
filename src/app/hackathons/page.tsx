import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import HackathonsClient from "./HackathonsClient";
import { formatDate, getWorkModeBadge } from "@/lib/utils";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Upcoming Hackathons for College Students in India",
  description:
    "Find upcoming online and in-person hackathons for college students in India. Compare event dates, registration deadlines and participation modes before applying.",
  alternates: {
    canonical: "https://www.nimblux.xyz/hackathons",
  },
  openGraph: {
    title: "Upcoming Hackathons for College Students in India | NIMBLUX",
    description:
      "Find upcoming online and in-person hackathons for college students in India. Compare event dates, registration deadlines and participation modes before applying.",
    url: "https://www.nimblux.xyz/hackathons",
  },
};

export default async function HackathonsPage() {
  const now = new Date();
  const [currentUser, hackathons, externalHackathons] = await Promise.all([
    getCurrentUser(),
    prisma.hackathon.findMany({
      where: {
        status: { in: ["PUBLISHED", "APPROVED", "COMPLETED"] },
      },
      orderBy: { createdAt: "desc" },
      include: {
        tracks: { select: { id: true, name: true } },
        prizes: { select: { id: true, name: true, amount: true, currency: true } },
        _count: {
          select: {
            registrations: true,
            teams: true,
            submissions: true,
          },
        },
      },
    }),
    prisma.opportunity.findMany({
      where: {
        category: "hackathons",
        status: "APPROVED",
        isExternal: true,
        deadline: { gte: now },
      },
      orderBy: [{ deadline: "asc" }, { slug: "asc" }],
      take: 9,
      select: { slug: true, title: true, organization: true, mode: true, deadline: true },
    }),
  ]);

  let userRegisteredIds = new Set<string>();
  if (currentUser) {
    const userRegs = await prisma.hackathonRegistration.findMany({
      where: { userId: currentUser.id },
      select: { hackathonId: true },
    });
    userRegisteredIds = new Set(userRegs.map((r) => r.hackathonId));
  }

  const enrichedHackathons = hackathons.map((h) => ({
    id: h.id,
    title: h.title,
    slug: h.slug,
    tagline: h.tagline,
    shortDescription: h.shortDescription,
    coverImage: h.coverImage,
    logo: h.logo,
    organizerName: h.organizerName,
    organizerLogo: h.organizerLogo,
    mode: h.mode,
    location: h.location,
    startDate: h.startDate.toISOString(),
    endDate: h.endDate.toISOString(),
    regStartDate: h.regStartDate.toISOString(),
    regEndDate: h.regEndDate.toISOString(),
    isRegistrationOpen: h.isRegistrationOpen,
    submissionDeadline: h.submissionDeadline.toISOString(),
    hasPrizePool: h.hasPrizePool,
    totalPrizePool: h.totalPrizePool,
    prizeCurrency: h.prizeCurrency,
    status: h.status,
    featured: h.featured,
    verified: h.verified,
    registrationCount: h._count.registrations,
    teamCount: h._count.teams,
    submissionCount: h._count.submissions,
    isUserRegistered: userRegisteredIds.has(h.id),
    isExternalRegistration: h.isExternalRegistration,
    externalRegistrationUrl: h.externalRegistrationUrl,
  }));

  return (
    <>
      <HackathonsClient initialHackathons={enrichedHackathons} referenceTime={now.getTime()} />
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8" aria-labelledby="external-hackathons">
        <h2 id="external-hackathons" className="mb-2 text-2xl font-semibold text-ivory-100">
          Hackathons from other organizers
        </h2>
        <p className="mb-4 max-w-2xl text-sm text-ivory-400">
          Browse open student hackathons you can register for on the organizer’s website.
          Check the eligibility, team size and fee before you apply.
        </p>
        {externalHackathons.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {externalHackathons.map((event) => (
              <li key={event.slug} className="rounded-xl border border-charcoal-cardBorder bg-charcoal-card p-4">
                <Link href={`/opportunity/${event.slug}`} className="font-semibold text-ivory-100 hover:text-bronze-400">
                  {event.title}
                </Link>
                <p className="mt-1 text-sm text-ivory-400">{event.organization} · {getWorkModeBadge(event.mode).label}</p>
                <p className="mt-1 text-sm text-ivory-400">
                  Apply by <time dateTime={event.deadline.toISOString()}>{formatDate(event.deadline)}</time>
                </p>
              </li>
            ))}
          </ul>
        )}
        <nav aria-label="Browse hackathon collections" className="mt-5 flex flex-wrap gap-5 text-sm text-bronze-400">
          <Link href="/online-hackathons" className="underline">Browse online hackathons</Link>
          <Link href="/opportunities?category=hackathons" className="underline">Browse all listed hackathons</Link>
        </nav>
      </section>
    </>
  );
}
