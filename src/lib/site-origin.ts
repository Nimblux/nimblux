/** Primary public domain. Legacy domain remains available during the cutover. */
export const PRIMARY_SITE_ORIGIN = "https://www.nimblux.in";
export const LEGACY_SITE_ORIGIN = "https://www.nimblux.xyz";
export const CERTIFICATE_VERIFY_URL = `${PRIMARY_SITE_ORIGIN}/certificates/verify`;
export const PUBLIC_CONTACT_EMAIL = "admin@nimblux.in";

/** Only the exact, owned production host is accepted for new-host OAuth. */
export function isNewProductionHost(host: string | null | undefined): boolean {
  return host?.trim().toLowerCase() === "www.nimblux.in";
}
export function resolveGoogleCallbackUri(host: string, fallbackOrigin: string, override?: string): string {
  if (isNewProductionHost(host)) return `${PRIMARY_SITE_ORIGIN}/api/auth/google/callback`;
  return override?.trim() || `${fallbackOrigin.replace(/\/$/, "")}/api/auth/google/callback`;
}

/** Preserve explicit local/dev URLs for test email delivery, but not a stale public domain. */
export function publicSiteOrigin(configured?: string): string {
  if (!configured) return PRIMARY_SITE_ORIGIN;
  try {
    const value = new URL(configured);
    if (["nimblux.xyz", "www.nimblux.xyz", "nimblux.in", "www.nimblux.in"].includes(value.hostname)) {
      return PRIMARY_SITE_ORIGIN;
    }
    return value.origin;
  } catch {
    return PRIMARY_SITE_ORIGIN;
  }
}
