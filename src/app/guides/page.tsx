import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Compass, Code, Briefcase, GraduationCap, Trophy, ArrowRight, ShieldCheck, FileCheck2 } from "lucide-react";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Student Career & Hackathon Guides",
  description:
    "Comprehensive, step-by-step blueprints for engineering students. Learn how to write technical resumes, build portfolio projects, win hackathons, and pass coding interviews.",
  alternates: {
    canonical: "https://www.nimblux.xyz/guides",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Student Career & Hackathon Guides | NIMBLUX",
    description:
      "Actionable engineering blueprints for college students: resumes, portfolios, hackathon pitches, and internship preparation.",
    url: "https://www.nimblux.xyz/guides",
  },
  twitter: {
    card: "summary_large_image",
    title: "Student Career & Hackathon Guides | NIMBLUX",
    description: "Actionable engineering blueprints for college students: resumes, portfolios, hackathon pitches, and internship preparation.",
    images: ["/og-image.png"],
  },
};

export default function GuidesIndexPage() {
  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "Guides", url: "https://www.nimblux.xyz/guides" },
  ]);

  const coreGuides = [
    {
      title: "How to Land a Technical Internship Without Prior Experience",
      slug: "how-to-find-internships-without-experience",
      category: "INTERNSHIP BLUEPRINT",
      desc: "A proven blueprint for 1st, 2nd, and 3rd year engineering students. How to build deployable projects, cold email founders ethically, and leverage open source.",
      readTime: "8 min read",
    },
    {
      title: "The Engineering Student's Guide to Winning Your First Hackathon",
      slug: "how-to-prepare-for-your-first-hackathon",
      category: "HACKATHON STRATEGY",
      desc: "From idea ideation and team role allocation to live judging demo strategies. Everything you need to take home prizes from collegiate hackathons.",
      readTime: "7 min read",
    },
    {
      title: "How to Write a Software Engineering Internship Resume in 2026",
      slug: "how-to-write-an-internship-resume",
      category: "RESUME & INTERVIEWS",
      desc: "ATS-friendly formatting, action-oriented bullet points, quantifiable project impact metrics, and what tech recruiters actually review.",
      readTime: "6 min read",
    },
    {
      title: "How to Build a High-Impact Developer Portfolio That Gets You Hired",
      slug: "how-to-build-a-student-portfolio",
      category: "PORTFOLIO & GITHUB",
      desc: "Why generic tutorial clones fail to impress employers and how to build 3 deep production-grade systems that showcase systems thinking.",
      readTime: "7 min read",
    },
  ];

  return (
    <div className="min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbs) }}
      />

      <section className="pt-20 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.06]">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] text-[11px] font-mono tracking-wider uppercase font-semibold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>NIMBLUX STUDENT BLUEPRINTS</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-[700] text-[#F5F1E8] tracking-tight">
            Field guides for ambitious <br className="hidden sm:inline" />
            <span className="text-[#D8B77A]">collegiate builders.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#A9AAA5] leading-relaxed max-w-2xl font-normal">
            No fluff, no recycled advice. These are structured, practical engineering roadmaps written to help students navigate competitive technical internships, hackathons, and scholarships.
          </p>
        </div>
      </section>

      {/* Guides Grid */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {coreGuides.map((guide) => (
            <Link
              key={guide.slug}
              href={`/guides/${guide.slug}`}
              className="p-7 rounded-[18px] bg-[#111615] border border-white/[0.08] hover:border-white/[0.2] transition-all flex flex-col justify-between space-y-4 group shadow-card"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[#D8B77A] uppercase font-semibold">{guide.category}</span>
                  <span className="text-[#7E807B]">{guide.readTime}</span>
                </div>

                <h2 className="text-xl font-semibold text-[#F5F1E8] group-hover:text-[#D8B77A] transition-colors leading-snug">
                  {guide.title}
                </h2>

                <p className="text-xs sm:text-sm text-[#A9AAA5] leading-relaxed">
                  {guide.desc}
                </p>
              </div>

              <div className="pt-4 border-t border-white/[0.06] flex items-center text-xs font-semibold text-[#D8B77A] group-hover:text-[#E7D5B2] space-x-1.5">
                <span>Read Full Blueprint</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
