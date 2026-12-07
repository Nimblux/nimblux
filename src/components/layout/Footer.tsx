"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Github,
  Twitter,
  Linkedin,
  Instagram,
  Youtube,
  Send,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import NimbluxLogo from "@/components/common/NimbluxLogo";
import { trackEvent } from "@/lib/analytics";

export default function Footer() {
  const [email, setEmail] = useState("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    if (!consentGiven) {
      setMessage({ type: "error", text: "Please check the consent box to subscribe." });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), consentGiven }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to subscribe. Please try again.");
      }

      setMessage({ type: "success", text: data.message || "Confirmation link sent to your inbox!" });
      trackEvent("newsletter_subscribe", { source: "footer_digest", frequency: "WEEKLY" });
      setEmail("");
      setConsentGiven(false);
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Subscription failed." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer className="bg-[#090B0B] border-t border-white/[0.08] text-[#A9AAA5] text-sm">
      {/* Newsletter Section */}
      <div className="border-b border-white/[0.06] bg-[#0E1110]/80 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="text-left max-w-xl">
            <h2 className="text-xl sm:text-2xl text-[#F5F1E8] font-semibold tracking-tight">
              Get verified student opportunities in your inbox.
            </h2>
            <p className="text-[#A9AAA5] text-xs sm:text-sm mt-1.5 leading-relaxed">
              Weekly digests of verified internships, hackathons, scholarships, and student programs — opt in explicitly and unsubscribe anytime.
            </p>
          </div>

          <div className="w-full md:w-auto max-w-md">
            <form onSubmit={handleSubscribe} className="space-y-2">
              <div className="flex items-center gap-2">
                <label htmlFor="footer-newsletter-email" className="sr-only">
                  Email address for weekly opportunity digests
                </label>
                <input
                  id="footer-newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your student or personal email"
                  aria-label="Email address for weekly opportunity digests"
                  className="w-full md:w-72 px-4 py-2.5 rounded-[9px] bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B77A]/60 focus:border-[#D8B77A]/50 transition-colors"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors whitespace-nowrap shadow-sm disabled:opacity-50"
                >
                  {loading ? "Subscribing..." : "Subscribe →"}
                </button>
              </div>

              <label className="flex items-start space-x-2 text-[11px] text-[#A9AAA5] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  className="mt-0.5 rounded bg-[#111615] border-white/[0.2] text-[#D8B77A] focus:ring-2 focus:ring-[#D8B77A]"
                />
                <span>I agree to receive weekly verified opportunity digests from NIMBLUX. Unsubscribe anytime.</span>
              </label>

              {message && (
                <div
                  className={`flex items-center space-x-2 px-3 py-2 rounded-[8px] text-xs mt-2 ${
                    message.type === "success"
                      ? "bg-[#8FA58E]/15 border border-[#8FA58E]/30 text-[#F5F1E8]"
                      : "bg-rose-500/10 border border-rose-500/20 text-rose-300"
                  }`}
                >
                  {message.type === "success" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#8FA58E] flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
                  )}
                  <span>{message.text}</span>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 lg:gap-12">
          {/* Brand Info */}
          <div className="col-span-2 space-y-4">
            <NimbluxLogo size="md" showTagline={false} href="/" />
            <div className="text-[12px] font-mono uppercase tracking-wider text-[#A9AAA5]">
              Technology • Innovation • Career Discovery
            </div>
            <p className="text-[#7E807B] text-xs sm:text-[13px] leading-relaxed max-w-sm">
              NIMBLUX is India's verified student opportunity discovery platform connecting ambitious engineering students, developers, and builders with internships, hackathons, and credentials.
            </p>
            <div className="flex items-center space-x-2 pt-2">
              <a
                href="https://www.linkedin.com/company/nimblux"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-[8px] bg-[#111615] border border-white/[0.08] flex items-center justify-center text-[#A9AAA5] hover:text-[#F5F1E8] hover:border-white/[0.15] transition-colors"
                aria-label="LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </a>
              <a
                href="https://x.com/joinimblux"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-[8px] bg-[#111615] border border-white/[0.08] flex items-center justify-center text-[#A9AAA5] hover:text-[#F5F1E8] hover:border-white/[0.15] transition-colors"
                aria-label="X"
              >
                <Twitter className="w-4 h-4" />
              </a>
              <a
                href="https://www.instagram.com/joinnimblux/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-[8px] bg-[#111615] border border-white/[0.08] flex items-center justify-center text-[#A9AAA5] hover:text-[#F5F1E8] hover:border-white/[0.15] transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://github.com/Nimblux"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-[8px] bg-[#111615] border border-white/[0.08] flex items-center justify-center text-[#A9AAA5] hover:text-[#F5F1E8] hover:border-white/[0.15] transition-colors"
                aria-label="GitHub"
              >
                <Github className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Explore Column */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8] mb-4">
              Explore
            </h3>
            <ul className="space-y-2.5 text-xs text-[#A9AAA5]">
              <li>
                <Link href="/opportunities" className="hover:text-[#F5F1E8] transition-colors">
                  All Opportunities
                </Link>
              </li>
              <li>
                <Link href="/internships" className="hover:text-[#F5F1E8] transition-colors">
                  Internships
                </Link>
              </li>
              <li>
                <Link href="/hackathons" className="hover:text-[#F5F1E8] transition-colors">
                  Hackathons
                </Link>
              </li>
              <li>
                <Link href="/jobs" className="hover:text-[#F5F1E8] transition-colors">
                  Fresher Jobs
                </Link>
              </li>
              <li>
                <Link href="/scholarships" className="hover:text-[#F5F1E8] transition-colors">
                  Scholarships
                </Link>
              </li>
              <li>
                <Link href="/competitions" className="hover:text-[#F5F1E8] transition-colors">
                  Coding Contests
                </Link>
              </li>
              <li>
                <Link href="/student-ambassador-programs" className="hover:text-[#F5F1E8] transition-colors">
                  Campus Programs
                </Link>
              </li>
              <li>
                <Link href="/daily" className="text-[#D8B77A] hover:text-[#E7D5B2] transition-colors">
                  NIMBLUX Daily
                </Link>
              </li>
            </ul>
          </div>

          {/* Resources & Guides Column */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8] mb-4">
              AI, Learn &amp; Ecosystem
            </h3>
            <ul className="space-y-2.5 text-xs text-[#A9AAA5]">
              <li>
                <Link href="/ai" className="text-[#D8B77A] hover:text-[#E7D5B2] font-medium transition-colors">
                  NIMBLUX AI Career Hub
                </Link>
              </li>
              <li>
                <Link href="/learn" className="hover:text-[#F5F1E8] transition-colors">
                  Learn Tracks &amp; Guides
                </Link>
              </li>
              <li>
                <Link href="/events" className="hover:text-[#F5F1E8] transition-colors">
                  Events &amp; Sessions
                </Link>
              </li>
              <li>
                <Link href="/leaderboard" className="hover:text-[#F5F1E8] transition-colors">
                  Student Leaderboard
                </Link>
              </li>
              <li>
                <Link href="/showcase" className="hover:text-[#F5F1E8] transition-colors">
                  Project Showcase
                </Link>
              </li>
              <li>
                <Link href="/ambassador" className="hover:text-[#F5F1E8] transition-colors">
                  Campus Ambassadors
                </Link>
              </li>
              <li>
                <Link href="/guides" className="hover:text-[#F5F1E8] transition-colors">
                  Student Guides
                </Link>
              </li>
              <li>
                <Link href="/blog" className="hover:text-[#F5F1E8] transition-colors">
                  Editorial Blog
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="hover:text-[#F5F1E8] transition-colors">
                  Event Gallery
                </Link>
              </li>
              <li>
                <Link href="/certificates/verify" className="hover:text-[#F5F1E8] transition-colors">
                  Verify Certificate
                </Link>
              </li>
              <li>
                <Link href="/partners" className="text-[#8FA58E] hover:underline font-medium transition-colors">
                  Partner With Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Trust Column */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F1E8] mb-4">
              Company &amp; Governance
            </h3>
            <ul className="space-y-2.5 text-xs text-[#A9AAA5]">
              <li>
                <Link href="/submit-opportunity" className="text-[#D8B77A] hover:text-[#E7D5B2] font-medium transition-colors">
                  Post Opportunity
                </Link>
              </li>
              <li>
                <Link href="/organize-hackathon" className="hover:text-[#F5F1E8] transition-colors">
                  Organize Hackathon
                </Link>
              </li>
              <li>
                <Link href="/organizer/onboarding" className="hover:text-[#F5F1E8] transition-colors">
                  Become an Organizer
                </Link>
              </li>
              <li>
                <Link href="/verification-policy" className="hover:text-[#F5F1E8] transition-colors">
                  Verification Policy
                </Link>
              </li>
              <li>
                <Link href="/report-opportunity" className="text-rose-400/80 hover:text-rose-300 transition-colors">
                  Report Listing
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#F5F1E8] transition-colors">
                  About NIMBLUX
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#F5F1E8] transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#F5F1E8] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#F5F1E8] transition-colors">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-white/[0.06] mt-12 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#7E807B]">
          <div className="flex items-center space-x-2">
            <span>© {new Date().getFullYear()} NIMBLUX. All rights reserved.</span>
            <span>•</span>
            <span className="text-[#D8B77A] italic">"Made for a brighter tomorrow."</span>
          </div>

          <div className="flex items-center space-x-6">
            <span className="inline-flex items-center text-[#8FA58E] text-[11px] font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-[#8FA58E] mr-1.5" />
              All systems verified
            </span>
            <Link href="/opportunities" className="hover:text-[#F5F1E8] transition-colors">
              Opportunities Directory
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
