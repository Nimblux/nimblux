import React from "react";
import Link from "next/link";
import { AlertTriangle, Clock, RefreshCw } from "lucide-react";

interface DiscoveryStatusBannerProps {
  status: "ok" | "stale_fallback" | "unavailable";
  fetchedAt?: string | null;
  retryHref?: string;
  sectionName?: string;
}

function formatFreshnessIst(iso: string | null | undefined): string {
  if (!iso) return "recently";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "recently";
  return (
    new Intl.DateTimeFormat("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    }).format(d) + " IST"
  );
}

export default function DiscoveryStatusBanner({
  status,
  fetchedAt,
  retryHref,
  sectionName = "listings",
}: DiscoveryStatusBannerProps) {
  if (status === "ok") return null;

  if (status === "stale_fallback") {
    return (
      <div
        role="status"
        className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
      >
        <div className="flex items-start sm:items-center gap-2.5">
          <Clock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5 sm:mt-0" />
          <span>
            Showing last verified {sectionName} snapshot from{" "}
            <strong className="font-mono text-amber-200">{formatFreshnessIst(fetchedAt)}</strong>. Live updates are temporarily delayed — expired deadlines are automatically closed, and please confirm final details on the official portal.
          </span>
        </div>
        {retryHref && (
          <Link
            href={retryHref}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#090B0B]/70 border border-amber-400/30 text-amber-200 font-semibold whitespace-nowrap hover:bg-[#090B0B]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Link>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-500/30 bg-[#111615] p-8 text-center space-y-3"
    >
      <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-400 flex items-center justify-center mx-auto">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h2 className="text-base sm:text-lg font-bold text-[#F5F1E8]">
        Live {sectionName} are temporarily unavailable
      </h2>
      <p className="text-xs sm:text-sm text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
        We are experiencing a temporary database connection delay and cannot load fresh {sectionName} right now. No listings have been removed. Please retry in a few moments.
      </p>
      <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
        <Link
          href={retryHref || "/opportunities"}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Now</span>
        </Link>
        <Link
          href="/ai-quiz"
          className="inline-flex items-center px-4 py-2.5 rounded-[9px] text-xs font-medium text-[#F5F1E8] bg-[#151A18] border border-white/[0.08] hover:border-white/[0.18]"
        >
          NIMBLUX AI Quiz
        </Link>
      </div>
    </div>
  );
}
