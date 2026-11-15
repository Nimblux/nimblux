"use client";

import React, { useState } from "react";
import { Send, CheckCircle2, AlertCircle } from "lucide-react";

export default function ContactFormClient() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "GENERAL",
    message: "",
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit message.");
      }

      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred. Please try again.");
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
        <h3 className="text-lg font-semibold text-[#F5F1E8]">Message Received</h3>
        <p className="text-xs text-[#A9AAA5] max-w-sm mx-auto leading-relaxed">
          Thank you for reaching out to NIMBLUX. Our team will review your message and reply to <span className="text-[#D8B77A] font-mono">{formData.email}</span> within 24 to 48 hours.
        </p>
        <button
          onClick={() => {
            setSubmitted(false);
            setFormData({ name: "", email: "", subject: "GENERAL", message: "" });
          }}
          className="text-xs font-semibold text-[#D8B77A] hover:underline pt-2"
        >
          Send another inquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="p-7 rounded-[18px] bg-[#111615] border border-white/[0.08] space-y-5">
      <h3 className="text-base font-semibold text-[#F5F1E8]">Send a Direct Message</h3>

      {error && (
        <div className="flex items-center space-x-2 p-3 rounded-[9px] bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-[#A9AAA5] mb-1.5 font-medium">Your Name *</label>
          <input
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. Priyanshu Sharma"
            className="w-full px-3.5 py-2.5 rounded-[9px] bg-[#0E1110] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
          />
        </div>

        <div>
          <label className="block text-xs text-[#A9AAA5] mb-1.5 font-medium">Email Address *</label>
          <input
            type="email"
            required
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="you@college.edu or gmail"
            className="w-full px-3.5 py-2.5 rounded-[9px] bg-[#0E1110] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#A9AAA5] mb-1.5 font-medium">Topic / Inquiry Type *</label>
        <select
          value={formData.subject}
          onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-[9px] bg-[#0E1110] border border-white/[0.08] text-xs text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
        >
          <option value="GENERAL">General Question</option>
          <option value="PARTNERSHIP">College Club / Hackathon Partnership</option>
          <option value="AMBASSADOR">Campus Ambassador Program</option>
          <option value="EMPLOYER">Employer / Opportunity Provider Inquiry</option>
          <option value="FEEDBACK">Platform Feedback / Bug Report</option>
        </select>
      </div>

      <div>
        <label className="block text-xs text-[#A9AAA5] mb-1.5 font-medium">Your Message *</label>
        <textarea
          required
          rows={5}
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          placeholder="How can we help? Please provide details..."
          className="w-full px-3.5 py-2.5 rounded-[9px] bg-[#0E1110] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors resize-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors disabled:opacity-50 shadow-sm"
      >
        <span>{loading ? "Sending Message..." : "Send Message"}</span>
        <Send className="w-3.5 h-3.5" />
      </button>
    </form>
  );
}
