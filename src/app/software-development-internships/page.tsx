import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Software Development Internships for Students & Freshers | NIMBLUX",
  description:
    "Find frontend, backend, and full-stack software development internships in India and remote. Verified tech stacks including React, Next.js, Python, Java, and Go.",
  alternates: {
    canonical: "https://www.nimblux.xyz/software-development-internships",
  },
  openGraph: {
    title: "Software Development Internships for Students & Freshers | NIMBLUX",
    description:
      "Verified software engineering and developer internships. Apply directly to tech teams building real products.",
    url: "https://www.nimblux.xyz/software-development-internships",
  },
};

export default async function SoftwareDevelopmentInternshipsPage() {
  const currentUser = await getCurrentUser();

  const opportunities = await prisma.opportunity.findMany({
    where: {
      category: "internships",
      status: "APPROVED",
      deadline: { gte: new Date() },
      OR: [
        { title: { contains: "software", mode: "insensitive" } },
        { title: { contains: "developer", mode: "insensitive" } },
        { title: { contains: "engineer", mode: "insensitive" } },
        { title: { contains: "frontend", mode: "insensitive" } },
        { title: { contains: "backend", mode: "insensitive" } },
        { title: { contains: "full stack", mode: "insensitive" } },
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
      title="Software Development Internships for Students & Freshers"
      eyebrow="FRONTEND • BACKEND • FULL-STACK ROLES"
      description="Discover software engineering internships across top product companies and venture-backed engineering teams. Work on real microservices, modern web apps, APIs, and scalable infrastructure."
      canonicalUrl="https://www.nimblux.xyz/software-development-internships"
      opportunities={opportunities}
      bookmarkedIds={bookmarkedIds}
      guideSection={{
        heading: "Core Technical Competencies Recruiters Look For in 2026",
        subheading: "Transitioning from college coursework to software engineering requires practical, demonstrable engineering skills:",
        points: [
          {
            title: "Data Structures & Algorithmic Foundations",
            desc: "Be comfortable with arrays, hash maps, trees, graphs, and two-pointer techniques. Technical screening rounds frequently test fundamental time-complexity trade-offs.",
          },
          {
            title: "Modern Full-Stack Architecture",
            desc: "Deep knowledge of TypeScript, React/Next.js, RESTful API and GraphQL design, relational databases (PostgreSQL/MySQL), and ORMs (Prisma/Drizzle) will set you apart from candidates with only HTML/CSS.",
          },
          {
            title: "Git Workflow & CI/CD",
            desc: "Demonstrate professional version control practices: clean commit messages, branch naming conventions, resolving merge conflicts, and automated GitHub Actions testing.",
          },
          {
            title: "System Thinking & Debugging",
            desc: "Understand how authentication (JWT, OAuth), caching (Redis), and asynchronous queues operate. Building full applications with authentication proves you understand end-to-end user flows.",
          },
        ],
      }}
      faqs={[
        {
          question: "Which programming languages are in highest demand for internships?",
          answer: "JavaScript/TypeScript, Python, Java, C++, and Go are the top languages requested by software engineering teams hiring student interns in India.",
        },
        {
          question: "How should I structure my resume for software roles?",
          answer: "Keep it strictly to one page. Put technical projects and GitHub links at the top, list specific technologies used in bullet points with measurable impact, followed by education and coursework.",
        },
        {
          question: "Do software internships convert to full-time engineering offers?",
          answer: "Yes, exceeding expectations during a 3 to 6-month internship is the single most common route to securing high-paying full-time software developer roles before graduation.",
        },
      ]}
      relatedLinks={[
        { title: "Remote Internships", href: "/remote-internships" },
        { title: "Paid Internships for Freshers", href: "/paid-internships" },
        { title: "AI & ML Internships", href: "/ai-ml-internships" },
        { title: "Coding Competitions", href: "/coding-competitions" },
        { title: "Open Source Programs", href: "/open-source-programs" },
      ]}
    />
  );
}
