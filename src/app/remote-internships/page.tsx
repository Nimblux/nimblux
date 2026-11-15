import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Remote Internships for College Students & Freshers | NIMBLUX",
  description:
    "Discover verified remote software engineering, web development, data science, and design internships. Work from home with verified stipends and flexible student hours.",
  alternates: {
    canonical: "https://www.nimblux.xyz/remote-internships",
  },
  openGraph: {
    title: "Remote Internships for College Students & Freshers | NIMBLUX",
    description:
      "Find verified work-from-home internships at top tech companies, funded startups, and open-source labs. Zero fees, direct application links.",
    url: "https://www.nimblux.xyz/remote-internships",
  },
};

export default async function RemoteInternshipsPage() {
  const currentUser = await getCurrentUser();

  const opportunities = await prisma.opportunity.findMany({
    where: {
      category: "internships",
      mode: "REMOTE",
      status: "APPROVED",
      deadline: { gte: new Date() },
    },
    orderBy: { createdAt: "desc" },
    take: 12,
  });

  let bookmarkedIds = new Set<string>();
  if (currentUser) {
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: currentUser.id },
      select: { opportunityId: true },
    });
    bookmarkedIds = new Set(bookmarks.map((b) => b.opportunityId));
  }

  return (
    <OpportunityLandingPage
      title="Remote Internships for College Students & Freshers"
      eyebrow="WORK FROM HOME • VERIFIED STIPENDS"
      description="Find verified remote software development, AI, design, and product internships. Build real production systems, collaborate with global engineering teams, and earn verified stipends from anywhere in India."
      canonicalUrl="https://www.nimblux.xyz/remote-internships"
      opportunities={opportunities}
      bookmarkedIds={bookmarkedIds}
      guideSection={{
        heading: "How to Land a Competitive Remote Tech Internship in 2026",
        subheading: "Remote engineering managers look for self-directed builders who communicate cleanly. Here is how to stand out without prior corporate experience:",
        points: [
          {
            title: "Showcase Deployed Full-Stack Projects",
            desc: "Remote employers cannot gauge your code over a whiteboard. Host live applications on Vercel, Railway, or AWS with public GitHub repositories containing comprehensive READMEs and architectural diagrams.",
          },
          {
            title: "Demonstrate Asynchronous Communication",
            desc: "When collaborating remotely across time zones, clarity in pull request summaries, documentation, and issue trackers is paramount. Highlight your open-source contributions or collaborative team hackathons.",
          },
          {
            title: "Tailor for Core Tech Stacks",
            desc: "Most remote startups hire for specific execution speed: Next.js/React, TypeScript, Node.js/Python, and PostgreSQL/Prisma. Focus your portfolio on 2-3 deep, high-quality projects rather than shallow tutorials.",
          },
          {
            title: "Apply via Verified Direct Portals",
            desc: "Avoid unmonitored mass job boards where bots spam recruiters. Apply directly through official company career links within the first 48 hours of an opening being published.",
          },
        ],
      }}
      faqs={[
        {
          question: "Can first and second-year college students apply for remote internships?",
          answer: "Yes. Many startups and tech teams evaluate candidates based on functional GitHub projects and technical problem-solving ability rather than graduation year. Build deployable applications to prove your skills.",
        },
        {
          question: "Are remote internships on NIMBLUX paid?",
          answer: "Yes, our editorial policy strictly prioritizes paid internships. Unpaid internships requiring mandatory fees or certificate purchases are permanently prohibited and banned.",
        },
        {
          question: "What equipment or setup do I need for a remote internship?",
          answer: "Most remote software roles require a reliable laptop (8GB+ RAM recommended), a stable internet connection, Git/GitHub proficiency, and familiarity with team collaboration tools such as Slack, Discord, and Linear.",
        },
      ]}
      relatedLinks={[
        { title: "Paid Internships for Freshers", href: "/paid-internships" },
        { title: "Software Development Internships", href: "/software-development-internships" },
        { title: "AI & ML Internships", href: "/ai-ml-internships" },
        { title: "Online Hackathons", href: "/online-hackathons" },
        { title: "How to Write an Internship Resume", href: "/guides/how-to-write-an-internship-resume" },
      ]}
    />
  );
}
