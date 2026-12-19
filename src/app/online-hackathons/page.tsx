import React from "react";
import type { Metadata } from "next";
import { getClusterOpportunitiesData } from "@/lib/public-discovery";
import OpportunityLandingPage from "@/components/common/OpportunityLandingPage";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Online Hackathons for College Students in India",
  description:
    "Browse open online hackathons for students in India. Compare published deadlines and visit the organizer’s page for eligibility, fees and team rules.",
  alternates: {
    canonical: "https://www.nimblux.xyz/online-hackathons",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Online Hackathons for Students | NIMBLUX",
    description:
      "Compete in virtual student hackathons with verified prize pools and direct mentor access.",
    url: "https://www.nimblux.xyz/online-hackathons",
  },
  twitter: {
    card: "summary_large_image",
    title: "Online Hackathons for Students | NIMBLUX",
    description: "Compete in virtual student hackathons with verified prize pools and direct mentor access.",
    images: ["/og-image.png"],
  },
};

export default async function OnlineHackathonsPage() {
  const res = await getClusterOpportunitiesData({
    cacheKey: "online-hackathons:v1",
    route: "/online-hackathons",
    buildWhere: (now) => ({
      category: "hackathons",
      mode: "REMOTE",
      status: "APPROVED",
      deadline: { gte: now },
    }),
  });

  return (
    <OpportunityLandingPage
      title="Online Hackathons for College Students"
      eyebrow="ONLINE EVENTS • REGISTRATION DEADLINES"
      description="Find online hackathons that are currently accepting applications. Check each organizer’s eligibility, team size, entry fees and registration deadline before you apply."
      canonicalUrl="https://www.nimblux.xyz/online-hackathons"
      opportunities={res.data ?? []}
      status={res.status}
      fetchedAt={res.fetchedAt}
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
          answer: "No. Prizes, certificates and eligibility vary by event. Check the official organizer’s rules and rewards before registering.",
        },
      ]}
      relatedLinks={[
        { title: "Browse All Hackathons", href: "/hackathons" },
        {
          title: "Free Hackathons for 1st & 2nd Year Students",
          href: "/free-hackathons-for-first-and-second-year-students-india",
        },
        { title: "Coding Competitions", href: "/coding-competitions" },
        { title: "Software Development Internships", href: "/software-development-internships" },
        { title: "Student Ambassador Programs", href: "/student-ambassador-programs" },
      ]}
    />
  );
}
