import React from "react";
import type { Metadata } from "next";
import { getClusterOpportunitiesData } from "@/lib/public-discovery";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Student Ambassador Programs in India (Google, Microsoft, Tech)",
  description:
    "Discover verified campus ambassador and student leadership programs in India. Represent leading developer communities, organize campus hackathons, and earn mentorship.",
  alternates: {
    canonical: "https://www.nimblux.xyz/student-ambassador-programs",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Student Ambassador Programs in India | NIMBLUX",
    description:
      "Find prestigious campus lead, developer community ambassador, and tech leadership programs for college students.",
    url: "https://www.nimblux.xyz/student-ambassador-programs",
  },
  twitter: {
    card: "summary_large_image",
    title: "Student Ambassador Programs in India | NIMBLUX",
    description: "Find prestigious campus lead, developer community ambassador, and tech leadership programs for college students.",
    images: ["/og-image.png"],
  },
};

export default async function StudentAmbassadorProgramsPage() {
  const res = await getClusterOpportunitiesData({
    cacheKey: "student-ambassador-programs:v1",
    route: "/student-ambassador-programs",
    buildWhere: (now) => ({
      category: "campus-opportunities",
      status: "APPROVED",
      deadline: { gte: now },
    }),
  });

  return (
    <OpportunityLandingPage
      title="Student Ambassador & Campus Lead Programs in India"
      eyebrow="CAMPUS LEADERSHIP • DEVELOPER COMMUNITIES"
      description="Lead developer initiatives at your college or university. Represent global tech companies, organize workshops and hackathons, build collegiate networks, and gain direct mentorship from industry advocates."
      canonicalUrl="https://www.nimblux.xyz/student-ambassador-programs"
      opportunities={res.data ?? []}
      status={res.status}
      fetchedAt={res.fetchedAt}
      guideSection={{
        heading: "Why Top Tech Companies Value Campus Ambassadors",
        subheading: "Campus ambassadorship is one of the most effective ways to build executive leadership and communication skills before graduation:",
        points: [
          {
            title: "Direct Access to Company Advocates & Mentors",
            desc: "Ambassadors work directly with developer advocates and engineering leaders at global tech companies, opening doors to direct internship referrals and exclusive technical workshops.",
          },
          {
            title: "Event Organization & Public Speaking",
            desc: "Leading on-campus tech workshops, hackathons, and study jams develops communication, budgeting, and event management abilities that impress hiring managers.",
          },
          {
            title: "Exclusive Developer Swag & Software Credits",
            desc: "Most programs grant ambassadors free cloud credits (Google Cloud, Azure, AWS), GitHub Pro/Copilot access, and verified credentials to validate leadership.",
          },
          {
            title: "National Student Builder Network",
            desc: "Connect with proactive collegiate builders, designers, and competitive coders from colleges across India, creating lifelong professional networks and co-founder opportunities.",
          },
        ],
      }}
      faqs={[
        {
          question: "What are the most popular student ambassador programs?",
          answer: "Microsoft Learn Student Ambassadors (MLSA), Google Developer Student Clubs (GDSC / Google Developer Groups on Campus), GitHub Campus Experts, Postman Student Leaders, and AWS Cloud Captains.",
        },
        {
          question: "Can first-year students apply for ambassador programs?",
          answer: "Yes, many programs actively seek first and second-year students so they can lead communities for several consecutive years across their academic degree.",
        },
        {
          question: "Is there any financial cost to join student ambassador programs?",
          answer: "None. Legitimate student programs from recognized tech organizations are 100% free. Any program asking for payment is fraudulent.",
        },
      ]}
      relatedLinks={[
        { title: "Open Source Programs for Students", href: "/open-source-programs" },
        { title: "Online Hackathons", href: "/online-hackathons" },
        { title: "Free Courses with Certificates", href: "/free-courses-with-certificates" },
        { title: "Engineering Scholarships", href: "/engineering-scholarships" },
      ]}
    />
  );
}
