import React from "react";
import type { Metadata } from "next";
import { getClusterOpportunitiesData } from "@/lib/public-discovery";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Scholarships for Engineering Students in India (BTech/BE/Diploma)",
  description:
    "Discover verified merit-based and need-based engineering scholarships in India. Tuition support, female tech scholar grants, and education sponsorships.",
  alternates: {
    canonical: "https://www.nimblux.xyz/engineering-scholarships",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Scholarships for Engineering Students in India | NIMBLUX",
    description:
      "Find financial grants and merit scholarships for B.Tech, M.Tech, and diploma engineering students. Official application links only.",
    url: "https://www.nimblux.xyz/engineering-scholarships",
  },
  twitter: {
    card: "summary_large_image",
    title: "Scholarships for Engineering Students in India | NIMBLUX",
    description: "Find financial grants and merit scholarships for B.Tech, M.Tech, and diploma engineering students. Official application links only.",
    images: ["/og-image.png"],
  },
};

export default async function EngineeringScholarshipsPage() {
  const res = await getClusterOpportunitiesData({
    cacheKey: "engineering-scholarships:v1",
    route: "/engineering-scholarships",
    buildWhere: (now) => ({
      category: "scholarships",
      status: "APPROVED",
      deadline: { gte: now },
    }),
  });

  return (
    <OpportunityLandingPage
      title="Scholarships for Engineering Students in India"
      eyebrow="MERIT & NEED-BASED FINANCIAL GRANTS"
      description="Find verified engineering scholarships, corporate educational grants, and STEM funding for B.Tech, BE, and technical diploma students. Zero application fees and direct government and foundation portals."
      canonicalUrl="https://www.nimblux.xyz/engineering-scholarships"
      opportunities={res.data ?? []}
      status={res.status}
      fetchedAt={res.fetchedAt}
      guideSection={{
        heading: "A Complete Checklist for Engineering Scholarship Applications",
        subheading: "Scholarship committees evaluate academic performance, financial need, and extracurricular technical initiative. Here is how to prepare a winning application:",
        points: [
          {
            title: "Prepare Certified Documents in Advance",
            desc: "Gather income certificates issued by competent revenue authorities, bona fide student certificates from your college registrar, marksheets for 10th, 12th, and all completed college semesters, and caste/category certificates if applicable.",
          },
          {
            title: "Craft a Compelling Statement of Purpose (SOP)",
            desc: "Explain your passion for engineering clearly. Describe how financial constraints impact your studies, outline specific technical projects you are building, and express your career ambitions.",
          },
          {
            title: "Track Application Deadlines Diligently",
            desc: "Most national engineering scholarships open applications between July and October for the ongoing academic year. Apply early as scholarship budgets are often allocated on a rolling review basis.",
          },
          {
            title: "Explore Corporate & Foundation Grants",
            desc: "Beyond government portals, many leading technology corporations (Reliance, Tata Trusts, Adobe Women in Tech, Google Generation Scholarship) offer generous annual tuition grants.",
          },
        ],
      }}
      faqs={[
        {
          question: "Can private engineering college students apply for these scholarships?",
          answer: "Yes. The vast majority of national foundation grants and corporate scholarships are open to students enrolled in any AICTE-approved or UGC-recognized college in India, both public and private.",
        },
        {
          question: "What minimum CGPA is required for merit engineering scholarships?",
          answer: "Most merit-based scholarships require a minimum cumulative GPA of 7.0/10 (or 60-70% aggregate) in completed college semesters.",
        },
        {
          question: "Are there dedicated scholarships for women in engineering?",
          answer: "Yes, programs like the Google Generation Scholarship (APAC), Adobe India Women-in-Tech Scholarship, and Nutanix Advancing Women in Tech provide substantial tuition funding and mentorship.",
        },
      ]}
      relatedLinks={[
        { title: "Paid Internships for Freshers", href: "/paid-internships" },
        { title: "Free Courses with Certificates", href: "/free-courses-with-certificates" },
        { title: "Student Ambassador Programs", href: "/student-ambassador-programs" },
        { title: "Software Development Internships", href: "/software-development-internships" },
      ]}
    />
  );
}
