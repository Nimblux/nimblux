import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Briefcase,
  Code,
  Sparkles,
  ArrowRight,
  BookOpen,
  HelpCircle,
  Clock,
  Compass,
} from "lucide-react";
import OpportunityCard from "@/components/cards/OpportunityCard";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export interface FAQItem {
  question: string;
  answer: string;
}

export interface OpportunityLandingPageProps {
  title: string;
  eyebrow: string;
  description: string;
  canonicalUrl: string;
  opportunities: any[];
  status?: "ok" | "stale_fallback" | "unavailable";
  fetchedAt?: string | null;
  bookmarkedIds?: Set<string>;
  guideSection: {
    heading: string;
    subheading: string;
    points: { title: string; desc: string }[];
  };
  faqs: FAQItem[];
  relatedLinks: { title: string; href: string }[];
}

export default function OpportunityLandingPage({
  title,
  eyebrow,
  description,
  canonicalUrl,
  opportunities,
  status = "ok",
  fetchedAt,
  bookmarkedIds = new Set(),
  guideSection,
  faqs,
  relatedLinks,
}: OpportunityLandingPageProps) {
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "Opportunities", url: "https://www.nimblux.xyz/opportunities" },
    { name: title, url: canonicalUrl },
  ]);

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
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

      {/* Header Section */}
      <section className="pt-16 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-white/[0.06]">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-white/[0.04] border border-white/[0.08] text-[#A9AAA5] text-[11px] font-mono tracking-wider uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D8B77A]" />
            <span>{eyebrow}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-[700] text-[#F5F1E8] tracking-tight leading-tight">
            {title}
          </h1>

          <p className="text-sm sm:text-base text-[#A9AAA5] leading-relaxed font-normal">
            {description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-[#7E807B] font-mono">
            <span className="flex items-center space-x-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8FA58E]" />
              <span>Official Portals Only</span>
            </span>
            <span>•</span>
            <span className="flex items-center space-x-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#8FA58E]" />
              <span>Zero Application Fees</span>
            </span>
            <span>•</span>
            <span className="flex items-center space-x-1.5">
              <Clock className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span>Verified Deadlines</span>
            </span>
          </div>
        </div>
      </section>

      {/* Opportunity Listings Grid */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        {status === "stale_fallback" && (
          <DiscoveryStatusBanner
            status="stale_fallback"
            fetchedAt={fetchedAt}
            retryHref={canonicalUrl.replace("https://www.nimblux.xyz", "") || "/opportunities"}
            sectionName="listings"
          />
        )}

        <div className="flex items-center justify-between mb-8 pb-3 border-b border-white/[0.06]">
          <div>
            <h2 className="text-lg font-semibold text-[#F5F1E8]">Active Openings & Verified Listings</h2>
            <p className="text-xs text-[#A9AAA5]">Open opportunities meeting verification standards</p>
          </div>
          <span className="text-xs font-mono text-[#D8B77A] bg-[#D8B77A]/10 px-2.5 py-1 rounded-[6px] border border-[#D8B77A]/20">
            {opportunities.length} Listings Available
          </span>
        </div>

        {status === "unavailable" ? (
          <DiscoveryStatusBanner
            status="unavailable"
            retryHref={canonicalUrl.replace("https://www.nimblux.xyz", "") || "/opportunities"}
            sectionName="listings"
          />
        ) : opportunities.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {opportunities.map((opp) => (
              <OpportunityCard
                key={opp.id}
                opportunity={{
                  ...opp,
                  isBookmarked: bookmarkedIds.has(opp.id),
                } as any}
              />
            ))}
          </div>
        ) : (
          <div className="p-8 sm:p-12 rounded-[18px] bg-[#111615] border border-white/[0.08] text-center space-y-3">
            <Compass className="w-8 h-8 text-[#D8B77A] mx-auto" />
            <h3 className="text-base font-semibold text-[#F5F1E8]">New Openings Currently Being Verified</h3>
            <p className="text-xs text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
              Our moderation team reviews student opportunities daily. You can subscribe to our weekly digest or explore all categories while new roles are being screened.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link
                href="/opportunities"
                className="px-5 py-2 rounded-[8px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
              >
                Browse All Opportunities
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Evergreen Guide & Strategy Section (High-Value SEO Content) */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
        <div className="max-w-4xl space-y-6">
          <div>
            <div className="inline-flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#D8B77A] font-semibold mb-2">
              <BookOpen className="w-3.5 h-3.5" />
              <span>STUDENT APPLICATION BLUEPRINT</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-[700] text-[#F5F1E8] tracking-tight">
              {guideSection.heading}
            </h2>
            <p className="mt-2 text-sm text-[#A9AAA5] leading-relaxed">
              {guideSection.subheading}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4">
            {guideSection.points.map((pt, idx) => (
              <div
                key={idx}
                className="p-5 rounded-[15px] bg-[#111615] border border-white/[0.08] space-y-2"
              >
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-full bg-[#D8B77A]/15 text-[#D8B77A] font-mono font-bold text-xs flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <h3 className="text-sm font-semibold text-[#F5F1E8]">{pt.title}</h3>
                </div>
                <p className="text-xs text-[#A9AAA5] leading-relaxed pl-8">
                  {pt.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions (FAQ Section with Schema) */}
      {faqs.length > 0 && (
        <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
          <div className="max-w-3xl space-y-6">
            <div>
              <h2 className="text-2xl font-[700] text-[#F5F1E8] tracking-tight flex items-center space-x-2">
                <HelpCircle className="w-5 h-5 text-[#D8B77A]" />
                <span>Frequently Asked Questions</span>
              </h2>
              <p className="mt-1 text-xs text-[#A9AAA5]">
                Answers to common questions regarding eligibility, verification, and application timelines.
              </p>
            </div>

            <div className="space-y-4">
              {faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-[14px] bg-[#111615] border border-white/[0.08] space-y-2"
                >
                  <h3 className="text-sm font-semibold text-[#F5F1E8]">{faq.question}</h3>
                  <p className="text-xs text-[#A9AAA5] leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Related Search Intents & Internal Links */}
      {relatedLinks.length > 0 && (
        <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-white/[0.06]">
          <h3 className="text-xs font-mono uppercase tracking-wider text-[#A9AAA5] mb-4">
            Related Opportunity Tracks & Guides
          </h3>
          <div className="flex flex-wrap gap-2">
            {relatedLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-3.5 py-1.5 rounded-[8px] bg-[#111615] border border-white/[0.08] hover:border-white/[0.2] text-xs text-[#A9AAA5] hover:text-[#F5F1E8] transition-colors"
              >
                {link.title} →
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
