"use client";

import React, { useState } from "react";
import { Lock, Mail, ShieldCheck, ArrowRight } from "lucide-react";

interface SocialAccountLinkCardProps {
  providerLabel: string;
  emailHint: string;
  hasPassword: boolean;
  onSuccess: (redirectUrl: string) => void;
  onCancel: () => void;
}

export default function SocialAccountLinkCard({
  providerLabel,
  emailHint,
  hasPassword,
  onSuccess,
  onCancel,
}: SocialAccountLinkCardProps) {
  const [method, setMethod] = useState<"password" | "otp">(hasPassword ? "password" : "otp");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const handleSendOtp = async () => {
    setError("");
    setInfo("");
    setSendingOtp(true);
    try {
      const res = await fetch("/api/auth/social/link/send-otp", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send verification code.");
      setOtpSent(true);
      setInfo(data.message || "A 6-digit verification code has been sent to your email.");
    } catch (err: any) {
      setError(err.message || "Failed to send verification code.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/social/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(method === "password" ? { method: "password", password } : { method: "otp", otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed.");
      onSuccess(data.redirectUrl || "/dashboard");
    } catch (err: any) {
      setError(err.message || "Could not verify ownership.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    await fetch("/api/auth/social/link", { method: "DELETE" }).catch(() => {});
    onCancel();
  };

  return (
    <div className="space-y-4">
      <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-md bg-[#D8B77A]/15 text-[#D8B77A] text-[11px] font-mono">
        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Verified Account Linking</span>
      </div>

      <div>
        <h2 className="font-bold text-xl text-[#F5F1E8] tracking-tight">
          Confirm existing account for {emailHint}
        </h2>
        <p className="text-xs text-[#A9AAA5] mt-1 leading-relaxed">
          An account already exists with this email. For your security, verify ownership of your existing NIMBLUX account before linking {providerLabel}.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-[9px] bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
          {error}
        </div>
      )}
      {info && (
        <div className="p-3 rounded-[9px] bg-[#8FA58E]/15 border border-[#8FA58E]/30 text-[#F5F1E8] text-xs">
          {info}
        </div>
      )}

      {hasPassword && (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setMethod("password");
              setError("");
            }}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
              method === "password"
                ? "bg-[#D8B77A]/15 border-[#D8B77A]/40 text-[#D8B77A]"
                : "bg-[#090B0B] border-white/[0.08] text-[#A9AAA5]"
            }`}
          >
            Use Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod("otp");
              setError("");
            }}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
              method === "otp"
                ? "bg-[#D8B77A]/15 border-[#D8B77A]/40 text-[#D8B77A]"
                : "bg-[#090B0B] border-white/[0.08] text-[#A9AAA5]"
            }`}
          >
            Use Email Code
          </button>
        </div>
      )}

      <form onSubmit={handleConfirm} className="space-y-3.5">
        {method === "password" ? (
          <div>
            <label htmlFor="link-existing-password" className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] block mb-1">
              Existing NIMBLUX Password
            </label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-[#7E807B] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="link-existing-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/60"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#A9AAA5]">Send a 6-digit code to {emailHint}</span>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={sendingOtp}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#151A18] border border-[#D8B77A]/35 text-xs font-semibold text-[#D8B77A] hover:bg-[#181F1C] disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{sendingOtp ? "Sending..." : otpSent ? "Resend code" : "Send code"}</span>
              </button>
            </div>
            <div>
              <label htmlFor="link-existing-otp" className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] block mb-1">
                6-Digit Email Code
              </label>
              <input
                id="link-existing-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] font-mono tracking-widest placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/60"
              />
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 flex items-center justify-center space-x-2 py-2.5 px-4 rounded-[9px] font-semibold text-xs text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] disabled:opacity-50 transition-all"
          >
            <span>{loading ? "Linking..." : `Verify & Link ${providerLabel}`}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="px-4 py-2.5 rounded-[9px] text-xs font-medium text-[#A9AAA5] hover:text-[#F5F1E8] bg-[#090B0B] border border-white/[0.08]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
