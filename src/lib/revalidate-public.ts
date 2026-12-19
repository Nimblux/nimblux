import { revalidateTag } from "next/cache";

/**
 * Refresh public listing caches after a listing is created/approved/edited.
 * Tags match the cached data layer in src/lib/public-discovery.ts, so longer
 * TTLs (15-30 min) do not delay new listings.
 */
export function revalidateOpportunityCaches(categorySlug?: string | null) {
  try {
    revalidateTag("opportunities");
    revalidateTag("public-home");
    revalidateTag("hackathons");
    revalidateTag("sitemap");
    if (categorySlug) {
      revalidateTag(`category:${categorySlug}`);
    }
  } catch {
    // Cache refresh must never fail the underlying mutation.
  }
}
