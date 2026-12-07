"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, ArrowRight, Search } from "lucide-react";

export default function QuickVerifyCertificate() {
  const router = useRouter();
  const [credentialId, setCredentialId] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = credentialId.trim().toUpperCase();
    if (!cleaned) {
      router.push("/certificates/verify");
      return;
    }
    router.push(`/certificates/verify/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="rounded-[20px] bg-[#111615] border border-white/[0.08] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      <div className="space-y-2 max-w-xl">
        <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-[6px] bg-[#8FA58E]/10 border border-[#8FA58E]/25 text-[#8FA58E] text-[11px] font-mono uppercase tracking-wider font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>CREDENTIAL VERIFICATION</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#F5F1E8] tracking-tight">
          Verify any NIMBLUX Certificate instantly
        </h2>
        <p className="text-xs sm:text-sm text-[#A9AAA5] leading-relaxed">
          Enter a NIMBLUX credential ID (e.g. NMX-2026-...) or scan a certificate QR code to verify authenticity, issuing organization, and status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
        <div className="flex items-center space-x-2 px-3.5 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.08] focus-within:border-[#D8B77A]/50 min-w-0 w-full sm:w-auto sm:min-w-[240px]">
          <Search className="w-4 h-4 text-[#D8B77A] flex-shrink-0" />
          <input
            type="text"
            value={credentialId}
            onChange={(e) => setCredentialId(e.target.value)}
            placeholder="Enter Credential ID..."
            aria-label="Credential ID"
            className="w-full bg-transparent text-xs text-[#F5F1E8] placeholder-[#7E807B] font-mono focus:outline-none uppercase"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center space-x-1.5 px-5 py-2.5 rounded-[10px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors whitespace-nowrap"
        >
          <span>Verify Credential</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <Link
          href="/certificates"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-[10px] text-xs font-medium text-[#A9AAA5] hover:text-[#F5F1E8] bg-[#151A18] border border-white/[0.08] transition-colors whitespace-nowrap"
        >
          Portal
        </Link>
      </form>
    </div>
  );
}
