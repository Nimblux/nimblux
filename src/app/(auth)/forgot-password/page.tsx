"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ArrowLeft, AlertCircle } from "lucide-react";
import NimbluxLogo from "@/components/common/NimbluxLogo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to send reset email.");
      }
      setSent(true);
    } catch (err: any) {
      setError(err.message || "Unable to process request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center">
          <div className="mb-4 flex justify-center">
            <NimbluxLogo size="md" href="/" />
          </div>
          <Link
            href="/login"
            className="inline-flex items-center space-x-1.5 text-xs text-[#A9AAA5] hover:text-[#D8B77A] font-mono mb-3 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to sign in</span>
          </Link>
          <h1 className="font-bold text-2xl sm:text-3xl text-[#F5F1E8] tracking-tight">
            Reset Password
          </h1>
          <p className="mt-1 text-xs text-[#A9AAA5]">
            Enter your account email and we will send a single-use password reset link.
          </p>
        </div>

        <div className="rounded-2xl bg-[#111615] p-6 sm:p-8 border border-white/[0.08] shadow-card">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {sent ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#8FA58E]/20 text-[#8FA58E] flex items-center justify-center mx-auto border border-[#8FA58E]/30">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#F5F1E8]">Check Your Inbox</h2>
              <p className="text-xs text-[#A9AAA5] leading-relaxed">
                If an account exists for <span className="text-[#F5F1E8] font-medium">{email}</span>, a secure reset link (valid for 30 minutes) has been sent.
              </p>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="text-xs text-[#D8B77A] hover:underline font-mono"
                >
                  Return to Sign In →
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#F5F1E8] block mb-1.5 font-mono">
                  Account Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@university.edu"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center space-x-2 py-3 rounded-xl font-bold text-xs text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-all disabled:opacity-50"
              >
                <span>{loading ? "Sending..." : "Send Reset Link"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
