"use client";

import React, { useState } from "react";
import { Mail, ArrowRight, CheckCircle2 } from "lucide-react";

export default function NewsletterSignupSection() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), frequency: "WEEKLY" }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus({ ok: true, msg: data.message || "Subscribed to NIMBLUX weekly opportunity digest!" });
        setEmail("");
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
            Never miss high-signal deadlines
          </h2>
          <p className="text-xs sm:text-sm text-[#A9AAA5] leading-relaxed">
            Get verified internships, scholarships, and national hackathons delivered weekly — zero spam, unsubscribe anytime.
          </p>
        </div>

        <form onSubmit={handleSubscribe} className="w-full lg:w-auto flex flex-col sm:flex-row gap-2.5">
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
