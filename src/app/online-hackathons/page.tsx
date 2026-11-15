import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Online Hackathons for Students in India & Global | NIMBLUX",
  description:
    "Participate in verified virtual hackathons. Form teams, build AI and web applications, win cash prize pools, and earn digital certificates from home.",
  alternates: {
    canonical: "https://www.nimblux.xyz/online-hackathons",
  },
  openGraph: {
    title: "Online Hackathons for Students | NIMBLUX",
    description:
      "Compete in virtual student hackathons with verified prize pools and direct mentor access.",
    url: "https://www.nimblux.xyz/online-hackathons",
  },
};

export default async function OnlineHackathonsPage() {
  const currentUser = await getCurrentUser();

  const opportunities = await prisma.opportunity.findMany({
    where: {
      category: "hackathons",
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
      title="Online Hackathons for College Students"
      eyebrow="VIRTUAL ARENA • CASH PRIZES • VERIFIED CERTIFICATES"
      description="Compete in verified online hackathons from your dorm room or home. Form student teams, develop innovative software solutions, receive mentorship from industry engineers, and compete for verified prize pools."
      canonicalUrl="https://www.nimblux.xyz/online-hackathons"
      opportunities={opportunities}
      bookmarkedIds={bookmarkedIds}
      guideSection={{
        heading: "A Student's Guide to Winning Online Hackathons",
        subheading: "Winning hackathons isn't about writing the most code — it's about solving a real problem and delivering a convincing live demonstration:",
        points: [
          {
            title: "Solve a Painful, Specific Problem",
            desc: "Judges score heavily on originality and practical utility. Rather than building another generic todo list or e-commerce clone, target niche bottlenecks in education, healthcare, accessibility, or developer productivity.",
          },
          {
            title: "Balance Your Team Skills",
            desc: "The most successful hackathon teams pair complementary skills: 1 backend engineer (APIs & databases), 1 frontend specialist (responsive UI/UX), and 1 presenter/designer who crafts the demo story.",
          },
          {
            title: "Prioritize Working Demos Over Perfection",
            desc: "A polished 3-screen demo that actually functions live with real seed data will always defeat an ambitious 20-screen concept that crashes during judging.",
          },
          {
            title: "Master the 2-Minute Video Pitch",
            desc: "Most virtual hackathons require a Loom or YouTube walkthrough. Invest time in clear audio, an engaging opening hook, a live demonstration of the core workflow, and a concluding architectural summary.",
          },
        ],
      }}
      faqs={[
        {
          question: "Can beginners participate in online hackathons?",
          answer: "Absolutely. Hackathons are learning environments. Most competitions have beginner-friendly tracks, Discord mentorship channels, and workshops designed to help students submit their first project.",
        },
        {
          question: "How do teams communicate during virtual hackathons?",
          answer: "Teams typically coordinate using Discord, Slack, GitHub for version control, and Figma for collaborative UI wireframing.",
        },
        {
          question: "Are prizes and certificates guaranteed?",
          answer: "On NIMBLUX, all hackathon hosts must provide transparent judging criteria and verified prize fulfillment guarantees. Every participant receives an official verified certificate.",
        },
      ]}
      relatedLinks={[
        { title: "Browse All Hackathons", href: "/hackathons" },
        { title: "Coding Competitions", href: "/coding-competitions" },
        { title: "Software Development Internships", href: "/software-development-internships" },
        { title: "Student Ambassador Programs", href: "/student-ambassador-programs" },
      ]}
    />
  );
}
