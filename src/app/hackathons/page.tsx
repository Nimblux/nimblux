import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import HackathonsClient from "./HackathonsClient";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getHackathonsPublicData } from "@/lib/public-discovery";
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
  const res = await getHackathonsPublicData();
  const { referenceTime, hackathons, externalHackathons } = res.data ?? {
    referenceTime: Date.now(),
    hackathons: [],
    externalHackathons: [],
  };

  return (
    <>
      {res.status !== "ok" && (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <DiscoveryStatusBanner
            status={res.status}
            fetchedAt={res.fetchedAt}
            retryHref="/hackathons"
            sectionName="hackathons"
          />
        </div>
      )}
      {res.status !== "unavailable" && (
        <>
          <HackathonsClient initialHackathons={hackathons} referenceTime={referenceTime} />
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
                      Apply by <time dateTime={String(event.deadline)}>{formatDate(event.deadline)}</time>
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <nav aria-label="Browse hackathon collections" className="mt-5 flex flex-wrap gap-5 text-sm text-bronze-400">
              <Link href="/online-hackathons" className="underline">Browse online hackathons</Link>
              <Link href="/free-hackathons-for-first-and-second-year-students-india" className="underline">Free hackathons for 1st &amp; 2nd year students</Link>
              <Link href="/opportunities?category=hackathons" className="underline">Browse all listed hackathons</Link>
            </nav>
          </section>
        </>
      )}
    </>
  );
}
