"use client";

import React, { useState } from "react";
import { Mail, ArrowRight, CheckCircle2 } from "lucide-react";
import { trackEvent } from "@/lib/analytics";

export default function NewsletterSignupSection() {
  const [email, setEmail] = useState("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (!consentGiven) {
      setStatus({ ok: false, msg: "Please check the consent box to receive weekly digests." });
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), frequency: "WEEKLY", consentGiven }),
      });
      const data = await res.json();
      if (res.ok) {
        trackEvent("newsletter_subscribe", { source: "homepage_digest", frequency: "WEEKLY" });
        setStatus({ ok: true, msg: data.message || "Please check your inbox to confirm your weekly digest subscription!" });
        setEmail("");
        setConsentGiven(false);
      } else {
        setStatus({ ok: false, msg: data.error || "Unable to subscribe. Check your email address." });
      }
    } catch {
      setStatus({ ok: false, msg: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
      <div className="rounded-[20px] p-7 sm:p-10 bg-[#111615] border border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center space-x-2 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A]">
            <Mail className="w-3.5 h-3.5" />
            <span>WEEKLY VERIFIED DIGEST</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#F5F1E8]">
            Get verified student opportunities in your inbox.
          </h2>
          <p className="text-xs sm:text-sm text-[#A9AAA5] leading-relaxed">
            Weekly digests of verified internships, hackathons, scholarships, and student programs — opt in explicitly and unsubscribe anytime.
          </p>
        </div>

        <form onSubmit={handleSubscribe} className="w-full lg:w-auto space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              aria-label="Email address for weekly digest"
              className="w-full sm:w-72 px-4 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.1] text-xs sm:text-sm text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-[10px] bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
            >
              <span>{submitting ? "Subscribing..." : "Subscribe"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <label className="flex items-start space-x-2 text-[11px] text-[#A9AAA5] cursor-pointer">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-0.5 rounded bg-[#090B0B] border-white/[0.2] text-[#D8B77A] focus:ring-2 focus:ring-[#D8B77A]"
            />
            <span>I agree to receive weekly verified opportunity digests from NIMBLUX. Unsubscribe anytime.</span>
          </label>
        </form>
      </div>
      {status && (
        <div
          className={`mt-3 p-3 rounded-xl text-xs flex items-center space-x-2 border ${
            status.ok
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          {status.ok && <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
          <span>{status.msg}</span>
        </div>
      )}
    </section>
  );
}
