import React from "react";
import type { Metadata } from "next";
import { getClusterOpportunitiesData } from "@/lib/public-discovery";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Paid Internships for College Students & Freshers",
  description:
    "Explore verified paid internships in India and remote. Clear stipend disclosures, direct corporate applications, and zero fees for engineering, BCA, and MCA students.",
  alternates: {
    canonical: "https://www.nimblux.xyz/paid-internships",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Paid Internships for College Students & Freshers | NIMBLUX",
    description:
      "Find transparent, verified paid student internships. Avoid unpaid scams and connect directly with hiring organizations.",
    url: "https://www.nimblux.xyz/paid-internships",
  },
  twitter: {
    card: "summary_large_image",
    title: "Paid Internships for College Students & Freshers | NIMBLUX",
    description: "Find transparent, verified paid student internships. Avoid unpaid scams and connect directly with hiring organizations.",
    images: ["/og-image.png"],
  },
};

export default async function PaidInternshipsPage() {
  const res = await getClusterOpportunitiesData({
    cacheKey: "paid-internships:v2",
    route: "/paid-internships",
    buildWhere: (now) => ({
      category: "internships",
      compensationType: "PAID",
      status: "APPROVED",
      deadline: { gte: now },
    }),
  });

  return (
    <OpportunityLandingPage
      title="Paid Internships for College Students & Freshers"
      eyebrow="TRANSPARENT STIPENDS • ZERO SCAMS"
      description="Discover verified engineering, data, design, and product internships with guaranteed monthly stipends. Every opening is screened by our editorial team to ensure fair compensation and real mentorship."
      canonicalUrl="https://www.nimblux.xyz/paid-internships"
      opportunities={res.data ?? []}
      status={res.status}
      fetchedAt={res.fetchedAt}
      guideSection={{
        heading: "Navigating Paid Internships: What College Students Must Know",
        subheading: "Your skills have real market value. Here is how to evaluate stipend offers and protect yourself from exploitative training programs:",
        points: [
          {
            title: "Understand Industry Stipend Benchmarks",
            desc: "In India, technical internship stipends typically range from ₹15,000 to ₹60,000+ per month at venture-backed startups and MNC tech hubs. Research benchmarks on platform registries before accepting offers.",
          },
          {
            title: "Never Pay to Work",
            desc: "Any company that asks for 'registration fees', 'training costs', or 'certificate release charges' is violating basic labor ethics and NIMBLUX terms. Legitimate employers always compensate you, never the reverse.",
          },
          {
            title: "Focus on Production Contribution",
            desc: "The highest paying internships evaluate code quality: Git branching workflows, API integration, database schema design, and unit testing. Highlight production contributions in your resume.",
          },
          {
            title: "Pre-Placement Offer (PPO) Conversion",
            desc: "Ask during interviews about the team's historical PPO conversion rate. Paid internships at growing companies are the single most reliable pipeline to high-paying full-time fresher offers.",
          },
        ],
      }}
      faqs={[
        {
          question: "How are stipends verified on NIMBLUX?",
          answer: "Our team verifies stipend figures against official company job specifications, offer letters, or verified employer disclosures before publishing.",
        },
        {
          question: "Can B.Tech students in their 3rd year get paid summer internships?",
          answer: "Yes, 3rd-year summer (May to July) is the primary hiring window for internships across technology companies and startups in India.",
        },
        {
          question: "What should I do if an employer asks for money after I apply?",
          answer: "Immediately report the listing via our Report Opportunity form. We investigate all complaints within 12 hours and permanently blacklist offending organizations.",
        },
      ]}
      relatedLinks={[
        { title: "Remote Internships", href: "/remote-internships" },
        { title: "Software Development Internships", href: "/software-development-internships" },
        { title: "AI & ML Internships", href: "/ai-ml-internships" },
        { title: "Engineering Scholarships", href: "/engineering-scholarships" },
        { title: "How to Build a Student Portfolio", href: "/guides/how-to-build-a-student-portfolio" },
      ]}
    />
  );
}
