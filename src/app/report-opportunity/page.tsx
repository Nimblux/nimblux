import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, ShieldCheck } from "lucide-react";
import ReportOpportunityClient from "./ReportOpportunityClient";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Report an Opportunity | NIMBLUX Trust & Safety",
  description:
    "Report expired listings, broken application links, fee-demanding scams, or misleading opportunities to the NIMBLUX verification team.",
  alternates: {
    canonical: "https://www.nimblux.xyz/report-opportunity",
  },
};

export default function ReportOpportunityPage() {
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "Report Opportunity", url: "https://www.nimblux.xyz/report-opportunity" },
  ]);

  return (
    <div className="relative min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />

      <section className="relative z-10 pt-20 pb-16 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 text-xs text-[#A9AAA5] hover:text-[#F5F1E8] mb-8 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>

        <div className="space-y-4 mb-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px] font-mono tracking-wider uppercase">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>COMMUNITY SAFETY & QUALITY REPORT</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-[700] text-[#F5F1E8] tracking-tight">
            Report an Opportunity
          </h1>

          <p className="text-sm text-[#A9AAA5] leading-relaxed">
            Help us protect fellow students. If you encounter a listing asking for application fees, an expired deadline, a broken link, or suspicious company behavior, report it below for immediate editorial review.
          </p>
        </div>

        <ReportOpportunityClient />
      </section>
    </div>
  );
}
