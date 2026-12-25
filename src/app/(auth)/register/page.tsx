"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles, Mail } from "lucide-react";
import NimbluxLogo from "@/components/common/NimbluxLogo";
import SocialAuthButtons, { formatAuthErrorMessage } from "@/components/auth/SocialAuthButtons";
import SocialAccountLinkCard from "@/components/auth/SocialAccountLinkCard";
import OtpVerificationCard from "@/components/auth/OtpVerificationCard";
import { useClientSession } from "@/components/common/SessionAndBookmarkProvider";
import { captureReferralCodeFromUrl, normalizeReferralCode, readReferralCookieClient } from "@/lib/referral-code";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get("redirect");
  const redirect =
    rawRedirect && rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") && !rawRedirect.startsWith("/\\")
      ? rawRedirect
      : "/dashboard";
  const urlError = searchParams.get("error");
  const linkPendingParam = searchParams.get("link_pending");
  const [referralCode, setReferralCode] = useState<string | null>(null);

  React.useEffect(() => {
    // ?ref=CODE on the invite link (or an earlier landing page cookie).
    const captured = captureReferralCodeFromUrl();
    setReferralCode(captured || normalizeReferralCode(searchParams.get("ref")) || readReferralCookieClient());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [step, setStep] = useState<"FORM" | "OTP" | "LINK">("FORM");
  const [pendingLinkInfo, setPendingLinkInfo] = useState<{
    providerLabel: string;
    emailHint: string;
    hasPassword: boolean;
  } | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    college: "",
    degree: "",
    graduationYear: "2026",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(formatAuthErrorMessage(urlError));

  React.useEffect(() => {
    if (urlError) setError(formatAuthErrorMessage(urlError));
  }, [urlError]);

  const { user: sessionUser, sessionLoaded } = useClientSession();
  React.useEffect(() => {
    // Already signed in: no point showing the auth form again.
    if (sessionLoaded && sessionUser && step === "FORM" && !linkPendingParam) {
      router.replace(redirect);
    }
  }, [sessionLoaded, sessionUser, step, linkPendingParam, redirect, router]);

  React.useEffect(() => {
    if (!linkPendingParam) return;
    fetch("/api/auth/social/link", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.pending) {
          setPendingLinkInfo({
            providerLabel: d.providerLabel,
            emailHint: d.emailHint,
            hasPassword: Boolean(d.hasPassword),
          });
          setStep("LINK");
        }
      })
      .catch(() => {});
  }, [linkPendingParam]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSendVerificationCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validate inputs
    if (!formData.name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!formData.email.trim()) {
      setError("Please enter a valid email address.");
      return;
    }

    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/verify-email/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formData, referralCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to send verification code.");
      }

      // Transition to OTP verification screen
      setStep("OTP");
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerificationSuccess = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("nimblux:auth-changed"));
    }
    router.push(redirect);
    router.refresh();
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="nmx-auth-card max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-[18px] bg-[#111615] border border-white/[0.08] shadow-2xl overflow-hidden">
        {/* Left Side: Brand Story */}
        <div className="nmx-auth-story lg:col-span-5 p-8 sm:p-10 bg-gradient-to-br from-[#0E1110] via-[#111615] to-[#090B0B] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col justify-between">
          <div>
            <NimbluxLogo size="md" showTagline={false} href="/" />
            <div className="mt-8 space-y-4">
              <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-[6px] bg-[#D8B77A]/10 text-[#D8B77A] text-[10.5px] font-mono">
                <Sparkles className="w-3 h-3" />
                <span>Builder Community</span>
              </div>
              <h1 className="text-2xl font-[700] text-[#F5F1E8] leading-snug tracking-tight">
                Create your student & builder profile.
              </h1>
              <p className="text-xs text-[#A9AAA5] leading-relaxed">
                Explore vetted internships, compete in hackathons, and build a record of verified credentials.
              </p>
            </div>
          </div>

          <img src="/discover/students.webp" alt="" className="nmx-auth-art hidden lg:block w-full h-auto mt-6" width={1536} height={1024} />
          <div className="nmx-auth-trust pt-6 border-t border-white/[0.06] mt-8 space-y-2">
            <div className="flex items-center space-x-2 text-xs text-[#A9AAA5]">
              <ShieldCheck className="w-4 h-4 text-[#8FA58E]" />
              <span>Free student account</span>
            </div>
            <div className="text-[11px] font-mono text-[#7E807B]">
              Technology • Innovation • Community
            </div>
          </div>
        </div>

        {/* Right Side: Form or OTP Screen */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          {step === "LINK" && pendingLinkInfo ? (
            <SocialAccountLinkCard
              providerLabel={pendingLinkInfo.providerLabel}
              emailHint={pendingLinkInfo.emailHint}
              hasPassword={pendingLinkInfo.hasPassword}
              onSuccess={(nextUrl) => {
                if (typeof window !== "undefined") {
                  window.dispatchEvent(new Event("nimblux:auth-changed"));
                }
                router.push(nextUrl);
                router.refresh();
              }}
              onCancel={() => {
                setPendingLinkInfo(null);
                setStep("FORM");
                router.replace(`/register${redirect !== "/dashboard" ? `?redirect=${encodeURIComponent(redirect)}` : ""}`);
              }}
            />
          ) : step === "OTP" ? (
            <OtpVerificationCard
              email={formData.email.trim().toLowerCase()}
              name={formData.name.trim()}
              initialCooldown={60}
              onSuccess={handleVerificationSuccess}
              onEditEmail={() => setStep("FORM")}
              submitButtonText="Verify & Join NIMBLUX"
              title="Verify Your Business / Student Email"
              subtitle="Enter the 6-digit code sent to"
            />
          ) : (
            <>
              <div className="mb-6">
                <h2 className="font-bold text-xl text-[#F5F1E8] tracking-tight">
                  Create an Account
                </h2>
                <p className="text-xs text-[#A9AAA5] mt-1">
                  Takes less than 60 seconds. Start with Google, LinkedIn, or email.
                </p>
              </div>

              {referralCode && (
                <div className="mb-4 p-3 rounded-[9px] bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs">
                  Invite code <span className="font-mono font-semibold">{referralCode}</span> applied — your friend gets credit when you join.
                </div>
              )}

              {error && (
                <div role="alert" className="mb-4 p-3 rounded-[9px] bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start justify-between gap-2">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      router.replace(`/register${redirect !== "/dashboard" ? `?redirect=${encodeURIComponent(redirect)}` : ""}`);
                    }}
                    className="text-[11px] font-semibold text-[#D8B77A] hover:underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Social Sign-In (Google, LinkedIn) */}
              <div className="mb-5 space-y-4">
                <SocialAuthButtons originPath="/register" redirectUrl={redirect} onError={(msg) => setError(msg)} />

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-white/[0.08] w-full" />
                  <span className="bg-[#111615] px-3 text-[10.5px] font-mono text-[#7E807B] uppercase tracking-wider">
                    OR
                  </span>
                  <div className="border-t border-white/[0.08] w-full" />
                </div>
              </div>

              <form onSubmit={handleSendVerificationCode} className="space-y-3.5">
                <div>
                  <label className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] block mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Aarav Sharma"
                    className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] block mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="aarav@university.edu"
                    className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] block mb-1">
                    Password * (min 6 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      required
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7E807B] hover:text-[#F5F1E8]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] block mb-1">
                      College / University
                    </label>
                    <input
                      type="text"
                      name="college"
                      value={formData.college}
                      onChange={handleChange}
                      placeholder="IIT, BITS, etc."
                      className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] block mb-1">
                      Graduation Year
                    </label>
                    <select
                      name="graduationYear"
                      value={formData.graduationYear}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50 cursor-pointer"
                    >
                      <option value="2025" className="bg-[#111615]">2025</option>
                      <option value="2026" className="bg-[#111615]">2026</option>
                      <option value="2027" className="bg-[#111615]">2027</option>
                      <option value="2028" className="bg-[#111615]">2028</option>
                      <option value="2029" className="bg-[#111615]">2029+</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] block mb-1">
                    Degree / Major
                  </label>
                  <input
                    type="text"
                    name="degree"
                    value={formData.degree}
                    onChange={handleChange}
                    placeholder="B.Tech Computer Science"
                    className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50 transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 flex items-center justify-center space-x-2 py-2.5 rounded-[9px] font-semibold text-xs text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] shadow-sm disabled:opacity-50 transition-all"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{loading ? "Sending Verification Code..." : "Send Verification Code"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="mt-6 pt-4 border-t border-white/[0.06] text-center text-xs text-[#7E807B]">
                Already have an account?{" "}
                <Link
                  href={`/login${redirect !== "/dashboard" ? `?redirect=${encodeURIComponent(redirect)}` : ""}`}
                  className="text-[#D8B77A] hover:text-[#E7D5B2] font-semibold"
                >
                  Sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[85vh] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#D8B77A] border-t-transparent animate-spin" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
