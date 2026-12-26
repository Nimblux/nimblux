import { permanentRedirect } from "next/navigation";

/**
 * Consolidates duplicate article URLs onto the canonical /blog/[slug] route via 308 redirect.
 */
export default async function GuideDetailRedirectPage({
  params: paramsPromise,
}: {
  params: Promise<{ slug: string }>;
}) {
  const params = await paramsPromise;
  permanentRedirect(`/blog/${params.slug}`);
}
