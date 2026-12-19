import React from "react";
import type { Metadata } from "next";
import { getClusterOpportunitiesData } from "@/lib/public-discovery";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Free Online Courses with Certificates for Students (AI, Cloud, Python)",
  description:
    "Discover verified free technical courses and official certifications from Google, IBM, Harvard CS50, and leading labs. Boost your resume with accredited learning.",
  alternates: {
    canonical: "https://www.nimblux.xyz/free-courses-with-certificates",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Free Online Courses with Certificates for Students | NIMBLUX",
    description:
      "Curated 100% free courses and certifications in AI, Software Engineering, Cloud Computing, and Cybersecurity.",
    url: "https://www.nimblux.xyz/free-courses-with-certificates",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Online Courses with Certificates for Students | NIMBLUX",
    description: "Curated 100% free courses and certifications in AI, Software Engineering, Cloud Computing, and Cybersecurity.",
    images: ["/og-image.png"],
  },
};

export default async function FreeCoursesWithCertificatesPage() {
  const res = await getClusterOpportunitiesData({
    cacheKey: "free-courses-with-certificates:v2",
    route: "/free-courses-with-certificates",
    buildWhere: (now) => ({
      category: "courses",
      feeType: "FREE",
      isPaid: false,
      status: "APPROVED",
      deadline: { gte: now },
    }),
    postFilter: (opp) => {
      const rawPrice = String(opp.price || "").trim();
      const numPrice = parseFloat(rawPrice.replace(/[^0-9.]/g, ""));
      return !(Number.isFinite(numPrice) && numPrice > 0);
    },
  });

  return (
    <OpportunityLandingPage
      title="Free Online Courses & Certifications for Students"
      eyebrow="100% FREE • VERIFIED CERTIFICATES • INDUSTRY LABS"
      description="Upgrade your technical abilities with verified free courses from top universities and global technology leaders. Learn Artificial Intelligence, Python, Cloud Infrastructure, and Web Development at your own pace."
      canonicalUrl="https://www.nimblux.xyz/free-courses-with-certificates"
      opportunities={res.data ?? []}
      status={res.status}
      fetchedAt={res.fetchedAt}
      guideSection={{
        heading: "How to Leverage Online Certifications on Your Tech Resume",
        subheading: "A certificate alone won't land an engineering job, but combining certificates with verified capstone projects creates an unbeatable portfolio:",
        points: [
          {
            title: "Focus on High-Credibility Providers",
            desc: "Prioritize courses from globally recognized institutions: Harvard (CS50), DeepLearning.AI (Andrew Ng), Google Cloud Skills Boost, AWS Educate, and Linux Foundation.",
          },
          {
            title: "Build the Capstone Independently",
            desc: "Instead of simply copying course code, modify the final capstone project to solve an original problem with a unique dataset and novel feature set.",
          },
          {
            title: "Add Verifiable Links to LinkedIn & Resumes",
            desc: "Include the direct digital verification badge URL on your LinkedIn certifications section and resume so hiring managers can verify your completion date instantly.",
          },
          {
            title: "Combine Certifications with Real Internships",
            desc: "Use certificates to demonstrate initial domain competence, then immediately apply for student internships and hackathons to prove production execution.",
          },
        ],
      }}
      faqs={[
        {
          question: "Are these courses truly free or are there hidden fees for the certificate?",
          answer: "We specifically curate opportunities that offer free access and either free digital credentials or recognized financial aid waivers. Any course demanding surprise charges is flagged.",
        },
        {
          question: "Which courses are most recommended for beginner coders?",
          answer: "CS50x: Introduction to Computer Science (Harvard), Python for Everybody (University of Michigan), and Google IT Automation with Python.",
        },
        {
          question: "How much time should I invest weekly in online technical learning?",
          answer: "5 to 10 hours of focused, hands-on coding weekly allows most college students to complete a rigorous technical specialization in 6 to 8 weeks.",
        },
      ]}
      relatedLinks={[
        { title: "Software Development Internships", href: "/software-development-internships" },
        { title: "AI & ML Internships", href: "/ai-ml-internships" },
        { title: "Engineering Scholarships", href: "/engineering-scholarships" },
        { title: "Online Hackathons", href: "/online-hackathons" },
      ]}
    />
  );
}
