import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Code,
  Compass,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import OpportunityCard from "@/components/cards/OpportunityCard";
import HackathonCard from "@/components/cards/HackathonCard";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getFreeBeginnerHackathonsData } from "@/lib/public-discovery";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 300;

const CANONICAL_URL =
  "https://www.nimblux.xyz/free-hackathons-for-first-and-second-year-students-india";

export const metadata: Metadata = {
  title: "Free Hackathons for First- and Second-Year Students in India",
  description:
    "Browse current, source-checked hackathons with zero registration fees open to 1st-year and 2nd-year college students in India. Compare format, eligibility, and IST deadlines.",
  alternates: {
    canonical: CANONICAL_URL,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "Free Hackathons for First- and Second-Year Students in India | NIMBLUX",
    description:
      "Verified free hackathons open to undergraduate beginners in India — check eligibility, format, team rules, and official deadlines before applying.",
    url: CANONICAL_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Hackathons for First- and Second-Year Students in India | NIMBLUX",
    description: "Verified free hackathons open to undergraduate beginners in India — check eligibility, format, team rules, and official deadlines before applying.",
    images: ["/og-image.png"],
  },
};

const FAQS = [
  {
    question: "Can 1st-year and 2nd-year B.Tech, BCA, or B.Sc students participate in hackathons?",
    answer:
      "Yes. Most university and community hackathons allow any enrolled undergraduate student regardless of year or branch. Always confirm year-of-study, team-size, and student-ID rules on the organizer's official notice before applying.",
  },
  {
    question: "Do free hackathons require prior internship experience or deployment mastery?",
    answer:
      "No. Beginner-friendly sprints typically judge problem clarity, learning velocity, and a working demo or prototype. Having a GitHub repo, clear README, and short walkthrough video already puts first- and second-year teams ahead.",
  },
  {
    question: "Are travel reimbursements, cash prizes, or certificates guaranteed?",
    answer:
      "No. Eligibility for certificates, mentorship, or prizes varies by event. NIMBLUX separates registration fees from prize pools and never claims awards or perks that are not published in the organizer notice.",
  },
  {
    question: "What should a 1st- or 2nd-year team build in 24 to 36 hours?",
    answer:
      "Pick one concrete student or civic pain point, build 1–2 reliable end-to-end flows with clean UI/API separation, deploy a working link (or local reproducible demo), and reserve 3 hours before deadline for testing and a 2-minute demo video.",
  },
];

export default async function FreeHackathonsFirstSecondYearPage() {
  const res = await getFreeBeginnerHackathonsData();
  const opportunities = res.data?.opportunities ?? [];
  const nativeHackathons = res.data?.nativeHackathons ?? [];

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "Hackathons", url: "https://www.nimblux.xyz/hackathons" },
    {
      name: "Free Hackathons for 1st & 2nd Year Students",
      url: CANONICAL_URL,
    },
  ]);

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <div className="min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqSchema) }}
      />

      {/* Hero Header */}
      <section className="pt-16 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.06]">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] text-[11px] font-mono tracking-wider uppercase font-semibold">
            <Code className="w-3.5 h-3.5" />
            <span>ZERO ENTRY FEE • BEGINNER-FRIENDLY • INDIA</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F5F1E8] tracking-tight leading-tight">
            Free Hackathons for First- and Second-Year Students in India
          </h1>

          <p className="text-sm sm:text-base text-[#A9AAA5] leading-relaxed">
            Source-checked hackathons with confirmed free registration where college beginners can compete, ship real software prototypes, and learn collaboratively — with transparent eligibility, format, and IST deadlines.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-[#7E807B] font-mono">
            <span className="inline-flex items-center space-x-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#8FA58E]" />
              <span>Confirmed Zero Entry Fee</span>
            </span>
            <span>•</span>
            <span className="inline-flex items-center space-x-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8FA58E]" />
              <span>Direct Official Links</span>
            </span>
            <span>•</span>
            <span className="inline-flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span>Open to Freshers &amp; Sophomores</span>
            </span>
          </div>
        </div>
      </section>

      {/* Active Free Hackathons Directory */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10">
        {res.status === "stale_fallback" && (
          <DiscoveryStatusBanner
            status="stale_fallback"
            fetchedAt={res.fetchedAt}
            retryHref="/free-hackathons-for-first-and-second-year-students-india"
            sectionName="free hackathons"
          />
        )}

        {res.status === "unavailable" ? (
          <DiscoveryStatusBanner
            status="unavailable"
            retryHref="/free-hackathons-for-first-and-second-year-students-india"
            sectionName="free hackathons"
          />
        ) : (
          <>
            {nativeHackathons.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                  <div>
                    <h2 className="text-xl font-bold text-[#F5F1E8] flex items-center space-x-2">
                      <Trophy className="w-4.5 h-4.5 text-[#D8B77A]" />
                      <span>Open Free Hackathons Hosted on NIMBLUX</span>
                    </h2>
                    <p className="text-xs text-[#A9AAA5] mt-0.5">
                      Register directly on NIMBLUX with built-in team formation and project submission.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {nativeHackathons.map((hack) => (
                    <HackathonCard
                      key={hack.id}
                      hackathon={{
                        ...hack,
                        startDate: String(hack.startDate),
                        endDate: String(hack.endDate),
                        regEndDate: String(hack.regEndDate),
                        submissionDeadline: String(hack.submissionDeadline),
                        registrationCount: hack._count?.registrations ?? 0,
                        teamCount: hack._count?.teams ?? 0,
                        submissionCount: hack._count?.submissions ?? 0,
                      } as any}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-white/[0.06]">
                <div>
                  <h2 className="text-xl font-bold text-[#F5F1E8]">
                    Source-Checked Open Free Hackathons
                  </h2>
                  <p className="text-xs text-[#A9AAA5] mt-0.5">
                    Review each card&apos;s eligibility note, mode, registration fee status, and official cutoff before applying.
                  </p>
                </div>
                <span className="text-xs font-mono text-[#D8B77A] bg-[#D8B77A]/10 px-2.5 py-1 rounded-[6px] border border-[#D8B77A]/20">
                  {opportunities.length} Active Free Listings
                </span>
              </div>

              {opportunities.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {opportunities.map((opp) => (
                    <OpportunityCard key={opp.id} opportunity={opp as any} />
                  ))}
                </div>
              ) : (
                <div className="p-10 rounded-[18px] bg-[#111615] border border-white/[0.08] text-center space-y-3">
                  <Compass className="w-8 h-8 text-[#D8B77A] mx-auto" />
                  <h3 className="text-base font-semibold text-[#F5F1E8]">
                    No active free hackathons matching open deadlines right now
                  </h3>
                  <p className="text-xs text-[#A9AAA5] max-w-md mx-auto">
                    Explore all upcoming online and campus hackathons or set a filter alert in the directory.
                  </p>
                  <Link
                    href="/opportunities?category=hackathons&fee=free"
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2]"
                  >
                    <span>Browse Hackathon Directory</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* Playbook Section Specifically for 1st & 2nd Year Students */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
        <div className="max-w-4xl space-y-6">
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-[#D8B77A] font-semibold">
              FIRST &amp; SECOND YEAR HANDBOOK
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight mt-1">
              How Early-Year Students Succeed Without Prior Work Experience
            </h2>
            <p className="mt-2 text-sm text-[#A9AAA5] leading-relaxed">
              Your goal in semesters 1–4 is not beating senior engineers on complex infrastructure — it is shipping your first reliable prototype under time limits and learning how real teams ship.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                title: "1. Check Beginner Eligibility & Team Size First",
                desc: "Many college-hosted hackathons require 2–4 members or college ID verification, while open online sprints accept solo beginners. Confirm whether inter-college teams are allowed before forming a squad.",
              },
              {
                title: "2. Scope Down to One Working Core Workflow",
                desc: "First-year teams often fail by starting authentication, admin panels, and micro-services on hour 1. Hard-focus on the single problem flow judges will see in your 2-minute live demo.",
              },
              {
                title: "3. Avoid Unverified Paid 'Hackathon Bootcamps'",
                desc: "A genuine student hackathon should never require heavy training fees to compete. Look for Free registration badges and verify organizer domains (ac.in, edu, or established dev communities).",
              },
              {
                title: "4. Turn Every Submission into Portfolio Proof",
                desc: "Publish your public GitHub repository with setup instructions, architecture screenshots, and team credits. Even non-winning projects regularly help 2nd-year students land first internships.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="p-5 rounded-[15px] bg-[#111615] border border-white/[0.08] space-y-2"
              >
                <h3 className="text-sm font-semibold text-[#F5F1E8]">{item.title}</h3>
                <p className="text-xs text-[#A9AAA5] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
        <div className="max-w-3xl space-y-5">
          <h2 className="text-2xl font-bold text-[#F5F1E8] tracking-tight flex items-center space-x-2">
            <HelpCircle className="w-5 h-5 text-[#D8B77A]" />
            <span>Frequently Asked Questions</span>
          </h2>
          <div className="space-y-4">
            {FAQS.map((faq) => (
              <div
                key={faq.question}
                className="p-5 rounded-[14px] bg-[#111615] border border-white/[0.08] space-y-2"
              >
                <h3 className="text-sm font-semibold text-[#F5F1E8]">{faq.question}</h3>
                <p className="text-xs text-[#A9AAA5] leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Internal Cross Links */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
        <h3 className="text-xs font-mono uppercase tracking-wider text-[#A9AAA5] mb-4">
          Explore Related Discovery Pages
        </h3>
        <div className="flex flex-wrap gap-2">
          {[
            { label: "All Hackathons", href: "/hackathons" },
            { label: "Online Hackathons", href: "/online-hackathons" },
            { label: "Free Coding Competitions", href: "/coding-competitions" },
            { label: "Paid Internships for Freshers", href: "/paid-internships" },
            { label: "Free Online Courses", href: "/free-courses-with-certificates" },
            { label: "Learn Playbooks", href: "/learn" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="px-3.5 py-1.5 rounded-[8px] bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 text-xs text-[#A9AAA5] hover:text-[#F5F1E8] transition-colors"
            >
              {item.label} →
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
