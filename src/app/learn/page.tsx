import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getLearnPublicData } from "@/lib/public-discovery";
import { BookOpen, ArrowRight, Code, GraduationCap, Sparkles } from "lucide-react";

const learnTitle = "Learn Technology & Build Your Career";
const learnDescription = "Explore NIMBLUX engineering learning tracks, technical workshops and practical career guides for students in India.";
const learnUrl = "https://www.nimblux.in/learn";

export const metadata: Metadata = {
  title: learnTitle,
  description: learnDescription,
  alternates: { canonical: learnUrl },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    title: learnTitle + " | NIMBLUX",
    description: learnDescription,
    url: learnUrl,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
  },
  twitter: {
    card: "summary_large_image",
    title: learnTitle + " | NIMBLUX",
    description: learnDescription,
    images: ["/og-image.png"],
  },
};

export const revalidate = 300;

const LEARNING_TRACKS = [
  {
    title: "Backend, APIs & PostgreSQL Systems",
    level: "Intermediate Student Track",
    focus: "TypeScript, PostgreSQL Indexing, RBAC & IDOR Defense, Caching",
    outcomeHref: "/internships?skills=PostgreSQL",
  },
  {
    title: "Applied AI Engineering & Evaluation",
    level: "Beginner to Intermediate",
    focus: "Python, Retrieval Architecture, Determinism vs Probabilistic Benchmarks",
    outcomeHref: "/ai?tab=matcher",
  },
  {
    title: "National Hackathons & Team Delivery",
    level: "Hands-On Builder Playbook",
    focus: "Scoping 36h MVPs, Git Collaboration, Live Architecture Walkthroughs",
    outcomeHref: "/free-hackathons-for-first-and-second-year-students-india",
  },
];

export default async function LearnPage() {
  const res = await getLearnPublicData();
  const { articles, learningOpps } = res.data ?? {
    articles: [],
    learningOpps: [],
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12">
      {res.status !== "ok" && (
        <DiscoveryStatusBanner
          status={res.status}
          fetchedAt={res.fetchedAt}
          retryHref="/learn"
          sectionName="learning resources"
        />
      )}
      <div className="rounded-[20px] p-6 sm:p-8 bg-[#111615] border border-white/[0.08] space-y-3">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded bg-[#D8B77A]/15 text-[#D8B77A] text-[11px] font-mono font-semibold uppercase">
          <BookOpen className="w-3.5 h-3.5" />
          <span>NIMBLUX LEARN ECOSYSTEM</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-bold text-[#F5F1E8]">Career Tracks, Workshops &amp; Guides</h1>
        <p className="text-xs sm:text-sm text-[#A9AAA5] max-w-2xl">
          Connect skill acquisition directly to verified internships, fellowships, and AI-evaluated career roadmaps inside NIMBLUX.
        </p>
      </div>

      <section className="space-y-5">
        <h2 className="text-xl font-bold text-[#F5F1E8]">Structured Skill Tracks</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {LEARNING_TRACKS.map((track) => (
            <div key={track.title} className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <span className="text-[10.5px] font-mono uppercase text-[#D8B77A]">{track.level}</span>
                <h3 className="text-base font-semibold text-[#F5F1E8]">{track.title}</h3>
                <p className="text-xs text-[#A9AAA5] leading-relaxed">{track.focus}</p>
              </div>
              <Link href={track.outcomeHref} className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:underline">
                <span>Explore Matched Opportunities</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {learningOpps.length > 0 && (
        <section className="space-y-5 border-t border-white/[0.06] pt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#F5F1E8]">Live Workshops &amp; Courses</h2>
            <Link href="/workshops" className="text-xs font-semibold text-[#D8B77A] hover:underline">View all workshops →</Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {learningOpps.map((o) => (
              <Link key={o.id} href={`/opportunity/${o.slug}`} className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/35 space-y-2">
                <div className="text-[10.5px] font-mono text-[#8FA58E] uppercase">{o.category} • {o.feeType === "FREE" ? "Free" : "Check Details"}</div>
                <div className="text-sm font-semibold text-[#F5F1E8]">{o.title}</div>
                <div className="text-xs text-[#A9AAA5]">{o.organization}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {articles.length > 0 && (
        <section className="space-y-5 border-t border-white/[0.06] pt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#F5F1E8]">Editorial Career Guides</h2>
            <Link href="/blog" className="text-xs font-semibold text-[#D8B77A] hover:underline">Read all articles →</Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {articles.map((a) => (
              <Link key={a.id} href={`/blog/${a.slug}`} className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-white/[0.18] space-y-2">
                <div className="text-[10.5px] font-mono text-[#D8B77A] uppercase">{a.category} • {a.readingTimeMin} min</div>
                <div className="text-sm font-semibold text-[#F5F1E8]">{a.title}</div>
                <p className="text-xs text-[#A9AAA5] line-clamp-2">{a.excerpt}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
