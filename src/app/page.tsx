import type { Metadata } from "next";
import DiscoverHome from "@/components/discover/DiscoverHome";
import { getDiscoverPublicData } from "@/lib/discover-data";
import { generateOrganizationSchema, generateWebsiteSchema } from "@/lib/structured-data";
import { serializeJsonLd } from "@/lib/json-ld";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "NIMBLUX — Verified Internships, Hackathons & Scholarships",
  description:
    "Find verified internships, hackathons, jobs and scholarships for students in India — eligibility, fees and deadlines clear before you apply.",
  alternates: {
    canonical: "https://www.nimblux.xyz/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    title: "NIMBLUX — Verified Internships, Hackathons & Scholarships",
    description:
      "Find verified internships, hackathons, jobs and scholarships for students in India — eligibility, fees and deadlines clear before you apply.",
    url: "https://www.nimblux.xyz/",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "NIMBLUX — Verified Internships, Hackathons & Scholarships",
    description:
      "Find verified internships, hackathons, jobs and scholarships for students in India — eligibility, fees and deadlines clear before you apply.",
    images: ["/og-image.png"],
  },
};

export default async function HomePage() {
  const result = await getDiscoverPublicData();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeJsonLd(generateOrganizationSchema())}}/>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeJsonLd(generateWebsiteSchema())}}/>
      <DiscoverHome items={result.data ?? []} dataStatus={result.status} fetchedAt={result.fetchedAt}/>
    </>
  );
}
