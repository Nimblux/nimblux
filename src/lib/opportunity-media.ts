/**
 * New listings require an organizer/organization logo. A banner helps a
 * listing stand out, but can be omitted without blocking publication.
 * Every image that is provided must still be a valid HTTP(S) or same-origin
 * relative image URL. Actual file validation stays in the upload endpoint.
 */
export function isUsableImageUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || /[\\\x00-\x1f\x7f]/.test(trimmed)) return false;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return /^https?:\/\//i.test(trimmed) &&
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      Boolean(parsed.hostname) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function isOmittedListingImage(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === "string" && !value.trim());
}

export function optionalListingImageError(value: unknown, label: string): string | null {
  if (isOmittedListingImage(value) || isUsableImageUrl(value)) return null;
  return `${label} must be a valid image URL. Upload a supported image or remove it.`;
}

export interface RequiredListingMedia {
  logo?: unknown;
  banner?: unknown;
  logoLabel?: string;
  bannerLabel?: string;
}

export function requiredListingMediaError({
  logo,
  banner,
  logoLabel = "Organization logo",
  bannerLabel = "Opportunity banner",
}: RequiredListingMedia): string | null {
  if (!isUsableImageUrl(logo)) {
    return `${logoLabel} is required. Please upload a valid logo image before submitting.`;
  }
  return optionalListingImageError(banner, bannerLabel);
}

export interface HackathonListingMedia {
  organizerLogo?: unknown;
  logo?: unknown;
  coverImage?: unknown;
  banner?: unknown;
}

/**
 * Keep both historical asset aliases supported, validate each supplied field
 * (not merely the first truthy field) and canonicalize blank images to null.
 * In particular, a valid organizerLogo must never mask an invalid logo URL.
 */
export function resolveHackathonListingMedia(input: HackathonListingMedia) {
  for (const [value, label] of [
    [input.organizerLogo, "Organizer logo"],
    [input.logo, "Hackathon logo"],
    [input.coverImage, "Cover banner image"],
    [input.banner, "Hackathon banner"],
  ] as const) {
    const error = optionalListingImageError(value, label);
    if (error) return { error, organizerLogo: null, logo: null, coverImage: null, banner: null };
  }
  const organizerLogo = isUsableImageUrl(input.organizerLogo) ? input.organizerLogo.trim() : null;
  const logo = isUsableImageUrl(input.logo) ? input.logo.trim() : null;
  const coverImage = isUsableImageUrl(input.coverImage) ? input.coverImage.trim() : null;
  const banner = isUsableImageUrl(input.banner) ? input.banner.trim() : null;
  const error = requiredListingMediaError({
    logo: organizerLogo || logo,
    banner: coverImage || banner,
    logoLabel: "Organizer logo",
    bannerLabel: "Cover banner image",
  });
  return {
    error,
    organizerLogo: organizerLogo || logo,
    logo: logo || organizerLogo,
    coverImage: coverImage || banner,
    banner: banner || coverImage,
  };
}

/** External registration must point to an actual public HTTP(S) website. */
export function externalRegistrationUrlError(value: unknown): string | null {
  if (isUsableImageUrl(value) && /^https?:\/\//i.test(value.trim())) return null;
  return "Enter a valid external application or registration link (https:// or http://).";
}
