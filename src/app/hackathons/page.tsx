import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import HackathonsClient from "./HackathonsClient";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getHackathonsPublicData } from "@/lib/public-discovery";
import { generateBreadcrumbSchema, generateItemListSchema } from "@/lib/structured-data";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Upcoming Hackathons for College Students in India",
  description:
    "Find upcoming online and in-person hackathons for college students in India. Compare event dates, registration deadlines and participation modes before applying.",
  alternates: {
    canonical: "https://www.nimblux.xyz/hackathons",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Upcoming Hackathons for College Students in India | NIMBLUX",
    description:
      "Find upcoming online and in-person hackathons for college students in India. Compare event dates, registration deadlines and participation modes before applying.",
    url: "https://www.nimblux.xyz/hackathons",
  },
  twitter: {
    card: "summary_large_image",
    title: "Upcoming Hackathons for College Students in India | NIMBLUX",
    description: "Find upcoming online and in-person hackathons for college students in India. Compare event dates, registration deadlines and participation modes before applying.",
    images: ["/og-image.png"],
  },
};

export default async function HackathonsPage() {
  const res = await getHackathonsPublicData();
  const { referenceTime, hackathons, externalHackathons } = res.data ?? {
    referenceTime: Date.now(),
    hackathons: [],
    externalHackathons: [],
  };

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz/" },
    { name: "Hackathons", url: "https://www.nimblux.xyz/hackathons" },
  ]);
  const itemList = generateItemListSchema(
    "Upcoming Hackathons for College Students in India",
    "https://www.nimblux.xyz/hackathons",
    [
      ...hackathons.map((h: { title: string; slug: string }) => ({
        name: h.title,
        url: `https://www.nimblux.xyz/hackathon/${h.slug}`,
      })),
      ...externalHackathons.map((h: { title: string; slug: string }) => ({
        name: h.title,
        url: `https://www.nimblux.xyz/opportunity/${h.slug}`,
      })),
    ].slice(0, 50)
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbs) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(itemList) }}
      />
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
          <HackathonsClient
            initialHackathons={hackathons}
            externalHackathons={externalHackathons}
            referenceTime={referenceTime}
          />
          <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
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
