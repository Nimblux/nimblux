"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Send, ShieldAlert } from "lucide-react";

export default function ReportOpportunityClient() {
  const [formData, setFormData] = useState({
    opportunityIdentifier: "",
    reason: "FEES_REQUESTED",
    details: "",
    reporterEmail: "",
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opportunityIdentifier: formData.opportunityIdentifier,
          reason: formData.reason,
          details: `Reporter Email: ${formData.reporterEmail || "Anonymous"} | Details: ${formData.details}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit report.");
      }

      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="p-8 rounded-[18px] bg-[#111615] border border-[#8FA58E]/30 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-[#8FA58E]/15 border border-[#8FA58E]/30 text-[#8FA58E] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-semibold text-[#F5F1E8]">Report Submitted for Moderation</h3>
        <p className="text-xs text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
          Thank you for keeping NIMBLUX safe. Our editorial team will inspect this listing, test the application link, and take disciplinary action or remove the listing within 12 hours.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="p-7 rounded-[18px] bg-[#111615] border border-white/[0.08] space-y-5">
      {error && (
        <div className="flex items-center space-x-2 p-3 rounded-[9px] bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-xs text-[#A9AAA5] mb-1.5 font-medium">
          Opportunity URL or Title *
        </label>
        <input
          type="text"
          required
          value={formData.opportunityIdentifier}
          onChange={(e) => setFormData({ ...formData, opportunityIdentifier: e.target.value })}
          placeholder="e.g. https://www.nimblux.xyz/opportunity/python-developer-intern or Opportunity Title"
          className="w-full px-3.5 py-2.5 rounded-[9px] bg-[#0E1110] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
        />
      </div>

      <div>
        <label className="block text-xs text-[#A9AAA5] mb-1.5 font-medium">Reason for Report *</label>
        <select
          value={formData.reason}
          onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-[9px] bg-[#0E1110] border border-white/[0.08] text-xs text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
        >
          <option value="FEES_REQUESTED">Demands application / training fee (Prohibited)</option>
          <option value="EXPIRED">Deadline already passed / applications closed</option>
          <option value="BROKEN_LINK">Application link is broken or redirects to ad wall</option>
          <option value="MISLEADING">Misleading role details or compensation</option>
          <option value="SPAM">Spam or fraudulent organization</option>
          <option value="OTHER">Other compliance issue</option>
        </select>
      </div>

      <div>
        <label className="block text-xs text-[#A9AAA5] mb-1.5 font-medium">Additional Details *</label>
        <textarea
          required
          rows={4}
          value={formData.details}
          onChange={(e) => setFormData({ ...formData, details: e.target.value })}
          placeholder="Please describe what occurred (e.g., 'After applying on their site, they sent an email demanding Rs. 1,000 for certificate processing')..."
          className="w-full px-3.5 py-2.5 rounded-[9px] bg-[#0E1110] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors resize-none"
        />
      </div>

      <div>
        <label className="block text-xs text-[#A9AAA5] mb-1.5 font-medium">
          Your Email (Optional, if you wish to receive update)
        </label>
        <input
          type="email"
          value={formData.reporterEmail}
          onChange={(e) => setFormData({ ...formData, reporterEmail: e.target.value })}
          placeholder="you@example.com"
          className="w-full px-3.5 py-2.5 rounded-[9px] bg-[#0E1110] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-rose-400 hover:bg-rose-300 transition-colors disabled:opacity-50"
      >
        <ShieldAlert className="w-3.5 h-3.5" />
        <span>{loading ? "Submitting Report..." : "Submit Report to Moderation"}</span>
      </button>
    </form>
  );
}
