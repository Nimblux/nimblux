"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, CheckCircle2, ArrowRight } from "lucide-react";

export default function AmbassadorPage() {
  const [existing, setExisting] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [college, setCollege] = useState("");
  const [city, setCity] = useState("");
  const [graduationYear, setGraduationYear] = useState("2027");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [motivation, setMotivation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then(async (me) => {
        if (!me?.user) {
          setUnauthorized(true);
          return;
        }
        const r = await fetch("/api/ambassadors");
        if (r.status === 401) {
          setUnauthorized(true);
          return;
        }
        if (r.ok) {
          const d = await r.json();
          setExisting(d.application || null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/ambassadors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ college, city, graduationYear, linkedinUrl, motivation }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Unable to submit application");
      setExisting(d.application);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-8">
      <div className="rounded-[20px] p-6 sm:p-8 bg-[#111615] border border-white/[0.08] space-y-3">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded bg-[#D8B77A]/15 text-[#D8B77A] text-[11px] font-mono font-semibold uppercase">
          <Award className="w-3.5 h-3.5" />
          <span>CAMPUS LEADERSHIP</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-bold text-[#F5F1E8]">NIMBLUX Campus Ambassador Program</h1>
        <p className="text-xs sm:text-sm text-[#A9AAA5] leading-relaxed">
          Lead verified technical workshops, hackathons, and career discovery circles on your campus. Earn verifiable leadership credentials and direct organizer mentorship.
        </p>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#D8B77A] border-t-transparent animate-spin" />
        </div>
      ) : unauthorized ? (
        <div className="p-8 rounded-2xl bg-[#111615] border border-white/[0.08] text-center space-y-4">
          <p className="text-sm text-[#F5F1E8]">Sign in with your verified student account to apply as a Campus Ambassador.</p>
          <Link href="/login?redirect=/ambassador" className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold">
            <span>Sign In &amp; Apply</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : existing ? (
        <div className="p-6 sm:p-8 rounded-2xl bg-[#111615] border border-[#8FA58E]/35 space-y-3">
          <div className="flex items-center space-x-2 text-[#8FA58E] font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>Campus Ambassador Application Recorded — Status: {existing.status}</span>
          </div>
          <p className="text-xs text-[#A9AAA5]">
            Institution: <strong className="text-[#F5F1E8]">{existing.college}</strong> ({existing.city || "India"}) • Graduating {existing.graduationYear}
          </p>
          {existing.reviewerNote && (
            <p className="text-xs text-[#D8B77A]">Reviewer note: {existing.reviewerNote}</p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4">
          <h2 className="text-lg font-semibold text-[#F5F1E8]">Submit Ambassador Application</h2>
          {error && <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">College / University *</label>
              <input type="text" required value={college} onChange={(e) => setCollege(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
            </div>
            <div>
              <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">City</label>
              <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
            </div>
            <div>
              <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Graduation Year</label>
              <input type="text" value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
            </div>
            <div>
              <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">LinkedIn URL</label>
              <input type="url" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://linkedin.com/in/..." className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Campus Initiatives &amp; Motivation *</label>
            <textarea rows={4} required value={motivation} onChange={(e) => setMotivation(e.target.value)} placeholder="Share clubs you participate in, events you want to organize, and how you help classmates find verified opportunities..." className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
          </div>
          <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-xl bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold disabled:opacity-50">
            {submitting ? "Submitting..." : "Submit Application"}
          </button>
        </form>
      )}
    </div>
  );
}
