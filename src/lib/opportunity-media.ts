/**
 * Every new organizer listing must carry both an organization logo and a
 * banner image, so cards/featured posters never render without artwork.
 * Existing listings are unaffected: this only runs on creation.
 */

function isUsableImageUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export interface RequiredListingMedia {
  logo?: unknown;
  banner?: unknown;
  logoLabel?: string;
  bannerLabel?: string;
}

/**
 * Returns a clear, user-facing error when the logo and/or banner is missing
 * or not a usable image URL, or null when both are present.
 */
export function requiredListingMediaError({
  logo,
  banner,
  logoLabel = "Organization logo",
  bannerLabel = "Opportunity banner",
}: RequiredListingMedia): string | null {
  const missingLogo = !isUsableImageUrl(logo);
  const missingBanner = !isUsableImageUrl(banner);

  if (missingLogo && missingBanner) {
    return `${logoLabel} and ${bannerLabel.toLowerCase()} are required. Please upload both images before submitting.`;
  }
  if (missingLogo) {
    return `${logoLabel} is required. Please upload a logo image before submitting.`;
  }
  if (missingBanner) {
    return `${bannerLabel} is required. Please upload a banner image before submitting.`;
  }
  return null;
}
