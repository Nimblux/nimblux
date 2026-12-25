import { PUBLIC_CONTACT_EMAIL } from "@/lib/site-origin";
import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { FileText, ShieldAlert, CheckCircle2, ArrowLeft } from "lucide-react";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Review the Terms of Service for NIMBLUX. Guidelines for students, job seekers, and hackathon organizers utilizing the platform.",
  alternates: {
    canonical: "https://www.nimblux.in/terms",
  },
};

export default function TermsOfServicePage() {
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in" },
    { name: "Terms of Service", url: "https://www.nimblux.in/terms" },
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
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-white/[0.04] border border-white/[0.08] text-[#A9AAA5] text-[11px] font-mono tracking-wider uppercase">
            <FileText className="w-3.5 h-3.5 text-[#D8B77A]" />
            <span>TERMS OF SERVICE</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-[700] text-[#F5F1E8] tracking-tight">
            NIMBLUX Terms of Service
          </h1>
          <p className="text-xs font-mono text-[#A9AAA5]">
            Last Updated: November 2026 • Effective Date: November 2026
          </p>
        </div>

        <div className="space-y-8 text-sm text-[#A9AAA5] leading-relaxed">
          <section className="space-y-3 p-6 rounded-[16px] bg-[#111615] border border-white/[0.08]">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">1. Acceptance of Terms</h2>
            <p>
              By accessing or using NIMBLUX (<a href="https://www.nimblux.in" className="text-[#D8B77A] underline">https://www.nimblux.in</a>), you agree to be bound by these Terms of Service and all applicable laws and regulations. If you do not agree with any part of these terms, you must discontinue platform use immediately.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">2. Student & User Conduct</h2>
            <p>
              NIMBLUX is provided free of charge for students, developers, and early-career builders. In using the platform, you agree:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>To provide accurate and truthful information in your profile, team registrations, and applications.</li>
              <li>Not to submit plagiarized source code, pre-existing proprietary assets, or malicious payloads in hackathons.</li>
              <li>Not to scrape, harvest, or automate queries against NIMBLUX endpoints without prior written authorization.</li>
              <li>Not to create multiple fake or bot accounts to artificially game hackathon leaderboards or referral incentives.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">3. Organizer Responsibilities & Zero-Fee Guarantee</h2>
            <p>
              Any individual or organization posting opportunities or hosting competitions on NIMBLUX represents and warrants that:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>No Application Fees:</strong> Internships, fellowships, and student jobs listed on NIMBLUX must NEVER require applicants to pay an application fee, processing fee, security deposit, or mandatory course/training purchase.
              </li>
              <li>
                <strong>Legitimate Employment:</strong> Postings must correspond to genuine hiring needs or legitimate student competition events.
              </li>
              <li>
                <strong>Prizes & Awards:</strong> Hackathon organizers must honor published prize amounts, tracks, and official certificate commitments.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">4. Intellectual Property & Credentials</h2>
            <p>
              All projects, source code, and intellectual property submitted by students in hackathons remain 100% the intellectual property of the student team. NIMBLUX claims zero ownership over participant projects. Digital certificates issued via the NIMBLUX registry are cryptographically indexed and verifiable by prospective employers.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">5. Limitation of Liability</h2>
            <p>
              NIMBLUX curates and reviews opportunities in good faith. However, external employment contracts, interview processes, and final hiring decisions are conducted exclusively between candidates and hiring organizations. NIMBLUX is not liable for disputes arising between employers and candidates.
            </p>
          </section>

          <section className="space-y-3 p-6 rounded-[16px] bg-[#111615] border border-white/[0.08]">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">6. Governing Law & Contact</h2>
            <p>
              These Terms shall be governed by and construed in accordance with the laws of India. For any inquiries regarding these Terms, contact <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="text-[#D8B77A] underline">{PUBLIC_CONTACT_EMAIL}</a>.
            </p>
          </section>
        </div>
      </section>
    </div>
  );
}
