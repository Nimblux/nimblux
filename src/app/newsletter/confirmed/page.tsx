import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, XCircle, ArrowRight, Mail } from "lucide-react";

export const metadata: Metadata = {
  title: "Newsletter Subscription Status",
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ status?: string }>;
}

export default async function NewsletterConfirmedPage({ searchParams: searchParamsPromise }: PageProps) {
  const searchParams = await searchParamsPromise;
  const { status } = searchParams;

  const isSuccess = status === "success";
  const isUnsubscribed = status === "unsubscribed";

  return (
    <div className="min-h-[70vh] bg-[#090B0B] text-[#F5F1E8] flex items-center justify-center px-4 py-20">
      <div className="max-w-md w-full p-8 rounded-[20px] bg-[#111615] border border-white/[0.08] text-center space-y-5">
        {isSuccess ? (
          <>
            <div className="w-14 h-14 rounded-full bg-[#8FA58E]/15 border border-[#8FA58E]/30 text-[#8FA58E] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-[700] text-[#F5F1E8]">Subscription Confirmed!</h1>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              You are now subscribed to the NIMBLUX Opportunity Digest. You'll receive weekly verified student openings, hackathon announcements, and scholarship alerts directly in your inbox.
            </p>
            <div className="pt-2">
              <Link
                href="/opportunities"
                className="inline-flex items-center space-x-1.5 px-6 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
              >
                <span>Explore Opportunities Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </>
        ) : isUnsubscribed ? (
          <>
            <div className="w-14 h-14 rounded-full bg-white/[0.05] border border-white/[0.1] text-[#A9AAA5] flex items-center justify-center mx-auto">
              <Mail className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-[700] text-[#F5F1E8]">Unsubscribed</h1>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              You have been successfully removed from our email digests. You won't receive further newsletter emails from NIMBLUX.
            </p>
            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex items-center space-x-1.5 px-6 py-2.5 rounded-[9px] text-xs font-medium text-[#F5F1E8] bg-[#151A18] hover:bg-[#181F1C] border border-white/[0.08] transition-colors"
              >
                <span>Return to Home</span>
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
              <XCircle className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-[700] text-[#F5F1E8]">Verification Link Expired</h1>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              The confirmation link is invalid or has already been used. Please subscribe again on our homepage or contact support.
            </p>
            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex items-center space-x-1.5 px-6 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors"
              >
                <span>Back to Homepage</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
