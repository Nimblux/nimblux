import React from "react";
import Link from "next/link";
import { Compass, ArrowLeft, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-16 bg-[#090B0B] text-[#F5F1E8]">
      <div className="max-w-md w-full text-center space-y-6 rounded-2xl bg-[#111615] border border-white/[0.08] p-8 shadow-card">
        <div className="w-14 h-14 rounded-2xl bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] flex items-center justify-center mx-auto font-mono font-bold text-lg">
          404
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-[#F5F1E8]">
            Page Not Found
          </h1>
          <p className="text-xs sm:text-sm text-[#A9AAA5] leading-relaxed">
            The opportunity, album, certificate, or page you requested could not be found or is no longer publicly available.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back Home</span>
          </Link>
          <Link
            href="/opportunities"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-[9px] text-xs font-medium text-[#F5F1E8] bg-[#151A18] hover:bg-[#181F1C] border border-white/[0.08] transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-[#D8B77A]" />
            <span>Explore Opportunities</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
