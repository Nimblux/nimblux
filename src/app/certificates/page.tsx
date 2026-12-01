import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Award, ShieldCheck, QrCode, FileCheck2, ArrowRight } from "lucide-react";
import CertificateVerificationClient from "@/features/certificates/CertificateVerificationClient";

export const metadata: Metadata = {
  title: "NIMBLUX Certificates & Credential Verification",
  description:
    "Verify official NIMBLUX event, hackathon, internship, and workshop certificates with unique credential IDs and QR verification.",
  alternates: { canonical: "https://www.nimblux.xyz/certificates" },
};

export default function CertificatesLandingPage() {
  return (
    <div className="min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      <CertificateVerificationClient />

      <section className="pb-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-2">
            <QrCode className="w-5 h-5 text-[#D8B77A]" />
            <h2 className="font-semibold text-sm text-[#F5F1E8]">QR & ID Verification</h2>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Every issued credential carries a unique non-sequential identifier and scannable verification QR code.
            </p>
          </div>
          <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-2">
            <FileCheck2 className="w-5 h-5 text-[#8FA58E]" />
            <h2 className="font-semibold text-sm text-[#F5F1E8]">Audited Version Control</h2>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Corrections, reissuances, and revocations are recorded in an immutable audit log without erasing history.
            </p>
          </div>
          <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-2 flex flex-col justify-between">
            <div className="space-y-2">
              <Award className="w-5 h-5 text-[#D8B77A]" />
              <h2 className="font-semibold text-sm text-[#F5F1E8]">Student & Organizer Access</h2>
              <p className="text-xs text-[#A9AAA5] leading-relaxed">
                Students can download and share credentials from their workspace; organizers can issue event certificates.
              </p>
            </div>
            <Link
              href="/dashboard/certificates"
              className="inline-flex items-center space-x-1 text-xs font-semibold text-[#D8B77A] pt-3"
            >
              <span>My Certificates</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
