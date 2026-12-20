// Pure, client-safe referral helpers (no DB imports).

export const REFERRAL_COOKIE_NAME = "nimblux_ref";
export const REFERRAL_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const REFERRAL_BONUS_POINTS = 50;

/** Normalise a referral code from a URL/body; returns null when unusable. */
export function normalizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(cleaned)) return null;
  return cleaned;
}

/**
 * Capture ?ref=CODE from the current URL into a cookie so attribution
 * survives navigation and OAuth redirects. Works on any page URL, not
 * just /register. Returns the captured code, if any.
 */
export function captureReferralCodeFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const code = normalizeReferralCode(
      new URLSearchParams(window.location.search).get("ref")
    );
    if (!code) return null;
    document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(code)}; path=/; max-age=${REFERRAL_COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
    return code;
  } catch {
    return null;
  }
}

export function readReferralCookieClient(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${REFERRAL_COOKIE_NAME}=([^;]*)`)
  );
  return match ? normalizeReferralCode(decodeURIComponent(match[1])) : null;
}
