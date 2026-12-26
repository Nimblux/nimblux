import type { Metadata } from "next";
import StudentAnswers from "@/components/discover/StudentAnswers";
import DiscoverHome from "@/components/discover/DiscoverHome";
import { getDiscoverPublicData } from "@/lib/discover-data";
import { generateOrganizationSchema, generateWebsiteSchema } from "@/lib/structured-data";
import { serializeJsonLd } from "@/lib/json-ld";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "NIMBLUX — Student Opportunities, Internships & Hackathons",
  description:
    "Explore student opportunities in India on NIMBLUX: internships, hackathons, jobs, scholarships, workshops and career guides. Compare eligibility, fees and deadlines.",
  alternates: {
    canonical: "https://www.nimblux.in/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    title: "NIMBLUX — Student Opportunities, Internships & Hackathons",
    description:
      "Explore student opportunities in India on NIMBLUX: internships, hackathons, jobs, scholarships, workshops and career guides. Compare eligibility, fees and deadlines.",
    url: "https://www.nimblux.in/",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "NIMBLUX — Student Opportunities, Internships & Hackathons",
    description:
      "Explore student opportunities in India on NIMBLUX: internships, hackathons, jobs, scholarships, workshops and career guides. Compare eligibility, fees and deadlines.",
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
      <StudentAnswers />
    </>
  );
}
