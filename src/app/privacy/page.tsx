import { PUBLIC_CONTACT_EMAIL } from "@/lib/site-origin";
import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Lock, Eye, FileText, ArrowLeft } from "lucide-react";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Review NIMBLUX's Privacy Policy. Understand what student data we collect, how we protect user information, our cookie practices, and zero-sale data commitments.",
  alternates: {
    canonical: "https://www.nimblux.in/privacy",
  },
};

export default function PrivacyPolicyPage() {
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in" },
    { name: "Privacy Policy", url: "https://www.nimblux.in/privacy" },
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
            <Lock className="w-3.5 h-3.5 text-[#D8B77A]" />
            <span>LEGAL & DATA PROTECTION</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-[700] text-[#F5F1E8] tracking-tight">
            NIMBLUX Privacy Policy
          </h1>
          <p className="text-xs font-mono text-[#A9AAA5]">
            Last Updated: November 2026 • Effective Date: November 2026
          </p>
        </div>

        <div className="prose prose-invert max-w-none space-y-8 text-sm text-[#A9AAA5] leading-relaxed">
          <section className="space-y-3 p-6 rounded-[16px] bg-[#111615] border border-white/[0.08]">
            <h2 className="text-lg font-semibold text-[#F5F1E8] flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-[#8FA58E]" />
              <span>1. Our Fundamental Commitment</span>
            </h2>
            <p>
              At NIMBLUX (<a href="https://www.nimblux.in" className="text-[#D8B77A] underline">https://www.nimblux.in</a>), we believe opportunity discovery should never compromise student privacy. <strong>We do not sell student personal data</strong>, we do not package candidate profiles for third-party advertisers, and we never monetize your resume without your explicit consent.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">2. Information We Collect</h2>
            <p>We collect information in three ways:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Account & Profile Information:</strong> When you register on NIMBLUX, you provide your name, email address, password hash, and optional profile details (college, graduation year, degree, technical skills, GitHub/LinkedIn links).
              </li>
              <li>
                <strong>In-Platform Submissions & Registrations:</strong> When you register for hackathons or submit applications hosted directly on NIMBLUX, relevant application fields (resume URL, project details, answers to screening questions) are collected to facilitate the event.
              </li>
              <li>
                <strong>Technical & Usage Information:</strong> When you browse NIMBLUX, our systems automatically log anonymous telemetry, including browser type, operating system, pages viewed, referral URLs, and interactions via Google Analytics 4 (Measurement ID: G-H4WEYZ57EL).
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">3. How We Use Your Information</h2>
            <p>Your information is used strictly to:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Provide, maintain, and personalize the opportunity discovery experience.</li>
              <li>Enable hackathon team formation, project submissions, and verifiable credential generation.</li>
              <li>Deliver requested opportunity newsletters, deadline alerts, and verification OTPs via secure SMTP.</li>
              <li>Detect and prevent fraud, spam registrations, and unauthorized platform manipulation.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">4. Cookies & Analytics</h2>
            <p>
              NIMBLUX uses essential session cookies to keep you signed in securely and aggregate analytics cookies via Google Analytics 4 to evaluate platform speed and visitor demand across categories. You can disable non-essential cookies through your browser settings without losing access to public opportunity listings.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">5. Data Retention & Deletion Rights</h2>
            <p>
              You retain full ownership of your data. You may request account deletion, data export, or correction at any time by contacting our data protection officer at <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="text-[#D8B77A] underline">{PUBLIC_CONTACT_EMAIL}</a>. Upon verified request, all personal data is deleted within 30 days.
            </p>
          </section>

          <section className="space-y-3 p-6 rounded-[16px] bg-[#111615] border border-white/[0.08]">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">6. Contact & Grievance Officer</h2>
            <p>
              In accordance with the Information Technology Act 2000 and rules made thereunder, questions or grievances regarding data processing may be addressed to:
            </p>
            <div className="font-mono text-xs text-[#F5F1E8] space-y-1 pt-1">
              <div>NIMBLUX Data Privacy Team</div>
              <div>Email: <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="text-[#D8B77A] underline">{PUBLIC_CONTACT_EMAIL}</a></div>
              <div>Platform: https://www.nimblux.in</div>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
