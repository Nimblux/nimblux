import React from "react";
import type { Metadata } from "next";
import { getClusterOpportunitiesData } from "@/lib/public-discovery";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Coding Competitions & Algorithmic Contests for Students",
  description:
    "Discover collegiate coding contests, algorithmic sprints, ICPC style competitions, and hack challenges. Test your data structures and problem-solving skills.",
  alternates: {
    canonical: "https://www.nimblux.xyz/coding-competitions",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Coding Competitions & Algorithmic Contests | NIMBLUX",
    description:
      "Compete in competitive programming contests and coding challenges across India.",
    url: "https://www.nimblux.xyz/coding-competitions",
  },
  twitter: {
    card: "summary_large_image",
    title: "Coding Competitions & Algorithmic Contests | NIMBLUX",
    description: "Compete in competitive programming contests and coding challenges across India.",
    images: ["/og-image.png"],
  },
};

export default async function CodingCompetitionsPage() {
  const res = await getClusterOpportunitiesData({
    cacheKey: "coding-competitions:v1",
    route: "/coding-competitions",
    buildWhere: (now) => ({
      category: "competitions",
      status: "APPROVED",
      deadline: { gte: now },
    }),
  });

  return (
    <OpportunityLandingPage
      title="Coding Competitions & Algorithmic Contests for Students"
      eyebrow="COMPETITIVE PROGRAMMING • DATA STRUCTURES • ALGORITHMS"
      description="Sharpen your analytical and algorithmic problem-solving abilities. Browse verified university coding sprints, national-level programming contests, and company hiring challenges."
      canonicalUrl="https://www.nimblux.xyz/coding-competitions"
      opportunities={res.data ?? []}
      status={res.status}
      fetchedAt={res.fetchedAt}
      guideSection={{
        heading: "Mastering Competitive Coding & Technical Contests",
        subheading: "Competitive programming builds rigorous mathematical thinking and rapid debugging under strict time constraints:",
        points: [
          {
            title: "Build Algorithmic Muscle Memory",
            desc: "Focus on pattern recognition: sliding window, prefix sums, binary search on answer, tree traversals, shortest path graph algorithms (Dijkstra), and dynamic programming paradigms.",
          },
          {
            title: "Time & Space Complexity Instincts",
            desc: "Learn to read problem constraints instantly: N ≤ 10^5 usually requires an O(N log N) or O(N) solution, while N ≤ 20 allows O(2^N) bitmask dynamic programming.",
          },
          {
            title: "Corner Case Hygiene",
            desc: "Before submitting, always test extreme bounds: empty inputs, single element arrays, maximum integer limits, negative numbers, and cyclic graph configurations.",
          },
          {
            title: "Direct Placement Fast-Tracks",
            desc: "High performers in verified collegiate coding contests often receive direct interview invitations from quantitative trading firms and tier-1 tech engineering teams.",
          },
        ],
      }}
      faqs={[
        {
          question: "Which language is best for coding competitions?",
          answer: "C++ is the global industry standard in competitive programming due to its speed and comprehensive Standard Template Library (STL). Java and Python are also widely supported.",
        },
        {
          question: "Can beginners participate in algorithmic contests?",
          answer: "Yes. Most national student contests feature Div 3 and Div 4 difficulty divisions tailored for beginners to practice fundamentals.",
        },
        {
          question: "Do coding competitions help with internship interviews?",
          answer: "Substantially. Solving technical problems under pressure translates directly into confidence during live technical coding and algorithmic interviews.",
        },
      ]}
      relatedLinks={[
        { title: "Online Hackathons", href: "/online-hackathons" },
        { title: "Software Development Internships", href: "/software-development-internships" },
        { title: "Free Courses with Certificates", href: "/free-courses-with-certificates" },
        { title: "Engineering Scholarships", href: "/engineering-scholarships" },
      ]}
    />
  );
}
