import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Open Source Programs & Fellowships for Students (GSoC, LFX, Hacktoberfest) | NIMBLUX",
  description:
    "Discover prestigious open-source fellowships, mentorship cohorts, and funded student contributor programs. Learn to contribute to global software infrastructure.",
  alternates: {
    canonical: "https://www.nimblux.xyz/open-source-programs",
  },
  openGraph: {
    title: "Open Source Programs & Fellowships for Students | NIMBLUX",
    description:
      "Find funded open source student fellowships including Google Summer of Code, LFX, and MLH Fellowship.",
    url: "https://www.nimblux.xyz/open-source-programs",
  },
};

export default async function OpenSourceProgramsPage() {
  const currentUser = await getCurrentUser();

  const opportunities = await prisma.opportunity.findMany({
    where: {
      status: "APPROVED",
      deadline: { gte: new Date() },
      OR: [
        { category: "fellowships" },
        { title: { contains: "open source", mode: "insensitive" } },
        { description: { contains: "open source", mode: "insensitive" } },
        { title: { contains: "fellowship", mode: "insensitive" } },
      ],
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
      title="Open Source Programs & Fellowships for Students"
      eyebrow="GLOBAL MENTORSHIP • FUNDED STIPENDS • PRODUCTION CODE"
      description="Contribute to real world software that powers global technology. Browse verified student open-source cohorts, remote fellowships, and funded mentorship programs including Google Summer of Code (GSoC) and LFX Mentorship."
      canonicalUrl="https://www.nimblux.xyz/open-source-programs"
      opportunities={opportunities}
      bookmarkedIds={bookmarkedIds}
      guideSection={{
        heading: "How to Land a Funded Open Source Mentorship as an Undergraduate",
        subheading: "Open-source fellowships evaluate existing public contributions and your ability to interact respectfully with project maintainers:",
        points: [
          {
            title: "Start With Good First Issues",
            desc: "Don't attempt massive architectural rewrites on day one. Search repositories for labels like 'good-first-issue', 'documentation', or 'beginner-friendly' to understand the project's codebase and CI test suite.",
          },
          {
            title: "Communicate Clearly on Issues & PRs",
            desc: "Before writing hundreds of lines of code, leave a comment on the issue explaining your proposed approach and asking maintainers for feedback. High quality asynchronous communication is prized above all else.",
          },
          {
            title: "Write Rigorous Unit & Integration Tests",
            desc: "Maintainers hesitate to merge code that lacks test coverage. Include unit tests demonstrating that your fix solves the bug without regressing existing features.",
          },
          {
            title: "Craft a Detailed Project Proposal",
            desc: "Programs like GSoC and LFX require a formal technical proposal. Include clear deliverables, architecture diagrams, weekly milestones, and contingency plans for mid-term reviews.",
          },
        ],
      }}
      faqs={[
        {
          question: "What are the most prestigious student open-source programs?",
          answer: "Google Summer of Code (GSoC), Linux Foundation Mentorship (LFX), MLH Fellowship, Outreachy, and GirlScript Summer of Code (GSSoC).",
        },
        {
          question: "Do open source programs provide stipends?",
          answer: "Yes, major programs such as GSoC, LFX Mentorship, and MLH provide substantial financial stipends directly to students for successful completion of their milestones.",
        },
        {
          question: "How do I prove my Git proficiency to maintainers?",
          answer: "Squash commits cleanly, write descriptive commit messages following the Conventional Commits specification (e.g. 'feat: add user session token validation'), and maintain an active GitHub profile.",
        },
      ]}
      relatedLinks={[
        { title: "Student Ambassador Programs", href: "/student-ambassador-programs" },
        { title: "Software Development Internships", href: "/software-development-internships" },
        { title: "Remote Internships", href: "/remote-internships" },
        { title: "Engineering Scholarships", href: "/engineering-scholarships" },
      ]}
    />
  );
}
