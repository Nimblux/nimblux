"use client";

import React, { useState } from "react";
import { Building2, CheckCircle2, ShieldCheck } from "lucide-react";

export default function PartnersPage() {
  const [form, setForm] = useState({
    organizationName: "",
    contactName: "",
    contactEmail: "",
    partnershipType: "HIRING",
    website: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch("/api/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to send inquiry");
      setResult({ ok: true, msg: d.message });
      setForm({ organizationName: "", contactName: "", contactEmail: "", partnershipType: "HIRING", website: "", message: "" });
    } catch (err: any) {
      setResult({ ok: false, msg: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-8">
      <div className="rounded-[20px] p-6 sm:p-8 bg-[#111615] border border-white/[0.08] space-y-3">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded bg-[#D8B77A]/15 text-[#D8B77A] text-[11px] font-mono font-semibold uppercase">
          <Building2 className="w-3.5 h-3.5" />
          <span>ORGANIZATIONS, UNIVERSITIES &amp; HIRING PARTNERS</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-bold text-[#F5F1E8]">Partner With NIMBLUX</h1>
        <p className="text-xs sm:text-sm text-[#A9AAA5] leading-relaxed">
          Collaborate to host verified student hackathons, run transparent technical hiring pipelines with custom screening forms, or issue auditable digital credentials.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-6 sm:p-8 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4">
        {result && (
          <div className={`p-3.5 rounded-xl border text-xs flex items-center space-x-2 ${result.ok ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-rose-500/10 border-rose-500/30 text-rose-300"}`}>
            {result.ok && <CheckCircle2 className="w-4 h-4" />}
            <span>{result.msg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Organization / University *</label>
            <input type="text" required value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
          </div>
          <div>
            <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Partnership Track</label>
            <select value={form.partnershipType} onChange={(e) => setForm({ ...form, partnershipType: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]">
              <option value="HIRING">Early-Career &amp; Internship Hiring</option>
              <option value="HACKATHON">Hackathon / Challenge Hosting</option>
              <option value="CAMPUS">University / Club Ecosystem</option>
              <option value="SPONSORSHIP">Sponsorship &amp; Grants</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Contact Name *</label>
            <input type="text" required value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
          </div>
          <div>
            <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Work Email *</label>
            <input type="email" required value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Official Website</label>
            <input type="url" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Goals &amp; Collaboration Scope *</label>
          <textarea rows={4} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Share role volume, target campus timeline, or event details..." className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="inline-flex items-center space-x-1.5 text-[11px] font-mono text-[#8FA58E]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Zero undisclosed student fees permitted</span>
          </span>
          <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-xl bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold disabled:opacity-50">
            {submitting ? "Sending..." : "Submit Partnership Inquiry"}
          </button>
        </div>
      </form>
    </div>
  );
}
