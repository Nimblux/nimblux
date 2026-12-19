import React from "react";
import type { Metadata } from "next";
import { getClusterOpportunitiesData } from "@/lib/public-discovery";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Software Development Internships for Students & Freshers",
  description:
    "Find frontend, backend, and full-stack software development internships in India and remote. Verified tech stacks including React, Next.js, Python, Java, and Go.",
  alternates: {
    canonical: "https://www.nimblux.xyz/software-development-internships",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Software Development Internships for Students & Freshers | NIMBLUX",
    description:
      "Verified software engineering and developer internships. Apply directly to tech teams building real products.",
    url: "https://www.nimblux.xyz/software-development-internships",
  },
  twitter: {
    card: "summary_large_image",
    title: "Software Development Internships for Students & Freshers | NIMBLUX",
    description: "Verified software engineering and developer internships. Apply directly to tech teams building real products.",
    images: ["/og-image.png"],
  },
};

export default async function SoftwareDevelopmentInternshipsPage() {
  const res = await getClusterOpportunitiesData({
    cacheKey: "software-development-internships:v1",
    route: "/software-development-internships",
    buildWhere: (now) => ({
      category: "internships",
      status: "APPROVED",
      deadline: { gte: now },
      OR: [
        { title: { contains: "software", mode: "insensitive" } },
        { title: { contains: "developer", mode: "insensitive" } },
        { title: { contains: "engineer", mode: "insensitive" } },
        { title: { contains: "frontend", mode: "insensitive" } },
        { title: { contains: "backend", mode: "insensitive" } },
        { title: { contains: "full stack", mode: "insensitive" } },
      ],
    }),
  });

  return (
    <OpportunityLandingPage
      title="Software Development Internships for Students & Freshers"
      eyebrow="FRONTEND • BACKEND • FULL-STACK ROLES"
      description="Discover software engineering internships across top product companies and venture-backed engineering teams. Work on real microservices, modern web apps, APIs, and scalable infrastructure."
      canonicalUrl="https://www.nimblux.xyz/software-development-internships"
      opportunities={res.data ?? []}
      status={res.status}
      fetchedAt={res.fetchedAt}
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
