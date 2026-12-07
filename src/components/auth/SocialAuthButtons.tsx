"use client";

import React, { useState } from "react";
import GoogleSignInButton from "./GoogleSignInButton";

interface SocialAuthButtonsProps {
  originPath: "/login" | "/register";
  redirectUrl?: string;
  onError?: (msg: string) => void;
}

const KNOWN_ERROR_SLUGS: Record<string, string> = {
  oauth_cancelled: "Social sign-in was cancelled. You can retry with Google, Apple, LinkedIn, or email below.",
  apple_cancelled: "Apple sign-in was cancelled. You can retry with Apple or sign in with email below.",
  linkedin_cancelled: "LinkedIn sign-in was cancelled. You can retry with LinkedIn or sign in with email below.",
  oauth_expired: "Your sign-in session expired before completion. Please try again.",
  oauth_csrf: "Security verification failed during OAuth callback. Please start sign-in again from NIMBLUX.",
  oauth_invalid_state: "Sign-in state could not be verified. Please start authentication again from this page.",
  oauth_failed: "Unable to complete sign-in with Google right now. Please try again or use email.",
  oauth_no_code: "Authentication authorization code was not returned. Please retry.",
};

export function formatAuthErrorMessage(rawError?: string | null): string {
  if (!rawError) return "";
  const trimmed = rawError.trim();
  return KNOWN_ERROR_SLUGS[trimmed] || trimmed;
}

export default function SocialAuthButtons({
  originPath,
  redirectUrl = "/dashboard",
  onError,
}: SocialAuthButtonsProps) {
  const [activeProvider, setActiveProvider] = useState<"apple" | "linkedin" | null>(null);

  const startProviderRedirect = (provider: "apple" | "linkedin") => {
    if (activeProvider) return;
    setActiveProvider(provider);
    try {
      const target = `/api/auth/${provider}/redirect?redirect=${encodeURIComponent(
        redirectUrl
      )}&origin=${encodeURIComponent(originPath)}`;
      window.location.href = target;
    } catch {
      setActiveProvider(null);
      onError?.(`Unable to start ${provider === "apple" ? "Apple" : "LinkedIn"} sign-in. Please try again.`);
    }
  };

  return (
    <div className="w-full space-y-2.5" data-testid="social-auth-buttons">
      <GoogleSignInButton redirectUrl={redirectUrl} onError={onError} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Continue with Apple */}
        <button
          type="button"
          onClick={() => startProviderRedirect("apple")}
          disabled={activeProvider !== null}
          aria-busy={activeProvider === "apple"}
          aria-label="Continue with Apple"
          className="w-full min-h-[42px] flex items-center justify-center space-x-2.5 py-2.5 px-4 rounded-[10px] bg-[#0E1110] hover:bg-[#151A18] text-[#F5F1E8] border border-white/[0.12] hover:border-white/[0.25] font-medium text-xs shadow-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
        >
          {activeProvider === "apple" ? (
            <span className="w-4 h-4 rounded-full border-2 border-[#D8B77A] border-t-transparent animate-spin" aria-hidden="true" />
          ) : (
            <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
            </svg>
          )}
          <span className="font-semibold tracking-wide">
            {activeProvider === "apple" ? "Connecting to Apple..." : "Continue with Apple"}
          </span>
        </button>

        {/* Continue with LinkedIn */}
        <button
          type="button"
          onClick={() => startProviderRedirect("linkedin")}
          disabled={activeProvider !== null}
          aria-busy={activeProvider === "linkedin"}
          aria-label="Continue with LinkedIn"
          className="w-full min-h-[42px] flex items-center justify-center space-x-2.5 py-2.5 px-4 rounded-[10px] bg-[#0E1110] hover:bg-[#151A18] text-[#F5F1E8] border border-white/[0.12] hover:border-white/[0.25] font-medium text-xs shadow-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
        >
          {activeProvider === "linkedin" ? (
            <span className="w-4 h-4 rounded-full border-2 border-[#D8B77A] border-t-transparent animate-spin" aria-hidden="true" />
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#0A66C2"
                d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
              />
            </svg>
          )}
          <span className="font-semibold tracking-wide">
            {activeProvider === "linkedin" ? "Connecting to LinkedIn..." : "Continue with LinkedIn"}
          </span>
        </button>
      </div>
    </div>
  );
}
