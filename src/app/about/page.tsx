import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ShieldCheck,
  Compass,
  Code,
  Briefcase,
  Users,
  Award,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Lock,
  FileCheck2,
} from "lucide-react";
import { generateBreadcrumbSchema, generateOrganizationSchema } from "@/lib/structured-data";

export const revalidate = 86400; // 24 hours cache

export const metadata: Metadata = {
  title: "About NIMBLUX — India's Student Opportunity Discovery Platform",
  description:
    "Learn about NIMBLUX's mission to help students discover verified internships, hackathons, scholarships, and technical opportunities without spam, paywalls, or misleading listings.",
  alternates: {
    canonical: "https://www.nimblux.xyz/about",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    
    title: "About NIMBLUX — Technology • Innovation • Community",
    description:
      "NIMBLUX is built to connect ambitious students and developers with verified career openings, hackathons, and credentials.",
    url: "https://www.nimblux.xyz/about",
    images: ["/og-image.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "About NIMBLUX — Technology • Innovation • Community",
    description: "NIMBLUX is built to connect ambitious students and developers with verified career openings, hackathons, and credentials.",
    images: ["/og-image.png"],
  },
};

export default function AboutPage() {
  const schemas = [
    generateOrganizationSchema(),
    generateBreadcrumbSchema([
      { name: "Home", url: "https://www.nimblux.xyz" },
      { name: "About", url: "https://www.nimblux.xyz/about" },
    ]),
  ];

  return (
    <div className="relative min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      {schemas.map((s, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(s) }}
        />
      ))}

      {/* Hero Section */}
      <section className="relative z-10 pt-20 pb-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto text-center">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-white/[0.04] border border-white/[0.08] text-[#A9AAA5] text-[11px] font-mono tracking-wider uppercase mb-6">
          <span className="w-1.5 h-1.5 rounded-full bg-[#D8B77A]" />
          <span>ABOUT NIMBLUX</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-[700] tracking-tight leading-[1.1] text-[#F5F1E8]">
          Democratizing opportunity discovery for <br className="hidden sm:inline" />
          <span className="text-[#D8B77A]">every ambitious student.</span>
        </h1>

        <p className="mt-6 text-base sm:text-lg text-[#A9AAA5] leading-relaxed max-w-3xl mx-auto font-normal">
          NIMBLUX was founded to solve a pervasive problem: students spend countless hours navigating clickbait job boards, misleading registration scams, and paywalled application portals. We provide a single, verified, and 100% free discovery platform.
        </p>
      </section>

      {/* Core Mission & Pillars */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-[18px] bg-[#111615] border border-white/[0.08] space-y-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#D8B77A]/10 border border-[#D8B77A]/20 flex items-center justify-center text-[#D8B77A]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-[#F5F1E8]">Human-Verified Listings</h2>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Every opening published on NIMBLUX is screened by our editorial moderators. We confirm official source URLs, eligibility criteria, and true compensation before publishing.
            </p>
          </div>

          <div className="p-6 rounded-[18px] bg-[#111615] border border-white/[0.08] space-y-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#8FA58E]/10 border border-[#8FA58E]/20 flex items-center justify-center text-[#8FA58E]">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-[#F5F1E8]">Strict Zero-Fee Guarantee</h2>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Students never pay to apply on NIMBLUX. We strictly reject and ban any posting that asks candidates for application fees, security deposits, or mandatory paid training programs.
            </p>
          </div>

          <div className="p-6 rounded-[18px] bg-[#111615] border border-white/[0.08] space-y-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#D8B77A]/10 border border-[#D8B77A]/20 flex items-center justify-center text-[#D8B77A]">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-[#F5F1E8]">Direct Official Applications</h2>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              We link students directly to official career pages, greenhouse/lever portals, or recognized hackathon arenas. No intermediate affiliate links or ad redirect loops.
            </p>
          </div>
        </div>
      </section>

      {/* What We Cover */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto border-t border-white/[0.06]">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-[700] text-[#F5F1E8] tracking-tight">
            What you can discover on NIMBLUX
          </h2>
          <p className="mt-2 text-sm text-[#A9AAA5]">
            Curated specifically for engineering students, developers, designers, and collegiate builders.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { title: "Internships", desc: "Remote, hybrid, and summer tech internships with real stipends." },
            { title: "Hackathons", desc: "Online and collegiate hackathons with prize pools and team tools." },
            { title: "Scholarships", desc: "Merit and need-based engineering scholarships and fellowship grants." },
            { title: "Competitions", desc: "Algorithmic contests, coding sprints, and project challenges." },
            { title: "Campus Programs", desc: "Student ambassador, developer campus lead, and club roles." },
            { title: "Free Courses", desc: "Top university courses and certifications in AI, Cloud & Systems." },
            { title: "Workshops", desc: "Hands-on engineering workshops and founder fireside keynotes." },
            { title: "Fellowships", desc: "Open-source cohorts, research apprenticeships, and VC fellowships." },
          ].map((item) => (
            <div
              key={item.title}
              className="p-4 rounded-[14px] bg-[#111615] border border-white/[0.06] space-y-1.5"
            >
              <h3 className="text-sm font-semibold text-[#F5F1E8]">{item.title}</h3>
              <p className="text-xs text-[#A9AAA5] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Community CTA */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto border-t border-white/[0.06]">
        <div className="rounded-[20px] p-8 sm:p-12 border border-white/[0.08] bg-gradient-to-b from-[#151A18] to-[#111615] text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-[700] text-[#F5F1E8] tracking-tight">
            Join the NIMBLUX Student Network
          </h2>
          <p className="text-sm text-[#A9AAA5] max-w-xl mx-auto leading-relaxed">
            Discover verified openings, track your application journey, and get deadline reminders before opportunities close.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/opportunities"
              className="px-6 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
            >
              Explore Opportunities
            </Link>
            <Link
              href="/verification-policy"
              className="px-5 py-2.5 rounded-[9px] text-xs font-medium text-[#F5F1E8] bg-[#111615] hover:bg-[#151A18] border border-white/[0.08] transition-colors"
            >
              Our Verification Policy
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
