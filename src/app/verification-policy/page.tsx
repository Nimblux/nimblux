import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileCheck2,
  Lock,
  Calendar,
  ExternalLink,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Opportunity Verification & Moderation Policy",
  description:
    "Learn about NIMBLUX's 5-step human verification standard. How we vet student internships, detect application scams, verify stipends, and retire expired listings.",
  alternates: {
    canonical: "https://www.nimblux.xyz/verification-policy",
  },
};

export default function VerificationPolicyPage() {
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "Verification Policy", url: "https://www.nimblux.xyz/verification-policy" },
  ]);

  return (
    <div className="relative min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />

      <section className="relative z-10 pt-20 pb-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 text-xs text-[#A9AAA5] hover:text-[#F5F1E8] mb-8 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>

        <div className="space-y-4 mb-12">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#8FA58E]/10 border border-[#8FA58E]/25 text-[#8FA58E] text-[11px] font-mono tracking-wider uppercase">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>EDITORIAL INTEGRITY STANDARD</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-[700] text-[#F5F1E8] tracking-tight">
            NIMBLUX Opportunity Verification Policy
          </h1>
          <p className="text-sm text-[#A9AAA5] max-w-2xl leading-relaxed">
            Our comprehensive 5-step moderation protocol to ensure every opportunity listed on NIMBLUX is genuine, verified, and free for students.
          </p>
        </div>

        <div className="space-y-10 text-sm text-[#A9AAA5] leading-relaxed">
          {/* 5-Step Process */}
          <div className="space-y-5">
            <h2 className="text-xl font-semibold text-[#F5F1E8]">The 5-Step Verification Protocol</h2>

            <div className="grid grid-cols-1 gap-4">
              {[
                {
                  step: "01",
                  title: "Official Source Domain Verification",
                  desc: "We verify that the listing originates from an official corporate domain, recognized company career site (e.g. Lever, Greenhouse, Workday), or official collegiate organization. Aggregator reposts with ambiguous hosts are systematically rejected.",
                  icon: FileCheck2,
                },
                {
                  step: "02",
                  title: "Zero-Fee Compliance Check",
                  desc: "We test the application flow to ensure candidates are never asked for application fees, registration charges, document processing fees, or required to purchase training courses or software bundles as a condition of application.",
                  icon: Lock,
                },
                {
                  step: "03",
                  title: "Role & Compensation Authenticity",
                  desc: "Stipends and salaries are only published when verified against official job descriptions or company disclosures. We prohibit multi-level marketing (MLM), commission-only campus sales masquerading as technical internships, and unpaid speculative labor.",
                  icon: CheckCircle2,
                },
                {
                  step: "04",
                  title: "Eligibility & Deadline Validation",
                  desc: "Clear degree eligibility (e.g., B.Tech, M.Tech, BCA, MCA, batch year), branch restrictions, work authorization requirements, and hard application deadlines are confirmed.",
                  icon: Calendar,
                },
                {
                  step: "05",
                  title: "Automated Expiration & Deprecation",
                  desc: "Deadlines are tracked daily. Once an application deadline passes, the opportunity is automatically marked 'Closed', removed from active directory search queries, and updated in structured data schemas to prevent student time waste.",
                  icon: ShieldCheck,
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] flex items-start space-x-4"
                >
                  <div className="text-lg font-mono font-bold text-[#D8B77A] flex-shrink-0 pt-0.5">
                    {item.step}
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-[#F5F1E8]">{item.title}</h3>
                    <p className="text-xs text-[#A9AAA5] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Strictly Prohibited Content */}
          <section className="p-6 rounded-[18px] bg-rose-500/[0.03] border border-rose-500/20 space-y-4">
            <h2 className="text-base font-semibold text-rose-300 flex items-center space-x-2">
              <XCircle className="w-5 h-5 text-rose-400" />
              <span>Strictly Prohibited Listings (Automatic Rejection & Blacklisting)</span>
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-xs text-[#A9AAA5]">
              <li>Unpaid "internships" that demand payment for certificates or course completion.</li>
              <li>Fake company registrations with no verifiable web presence or corporate domain.</li>
              <li>Affiliate or link-shortened URLs designed solely to generate ad impressions.</li>
              <li>Opportunities requesting sensitive credentials, banking passwords, or personal identity documents upfront.</li>
              <li>Competitions with unannounced or undisclosed judging criteria and prize allocations.</li>
            </ul>
          </section>

          {/* Student Reporting */}
          <section className="p-6 rounded-[18px] bg-[#111615] border border-white/[0.08] space-y-4">
            <h2 className="text-base font-semibold text-[#F5F1E8]">How Students Help Us Maintain Quality</h2>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              If an external organizer changes an application URL to point to a paid course or closes applications earlier than scheduled, students can click the "Report" button on any opportunity page. Reports are prioritized by our editorial moderators and reviewed within 12 hours.
            </p>
            <div className="pt-2">
              <Link
                href="/report-opportunity"
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:underline"
              >
                <span>Report an opportunity or submit feedback</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
