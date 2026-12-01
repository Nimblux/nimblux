import { permanentRedirect } from "next/navigation";

/**
 * Consolidates duplicate article URLs onto the canonical /blog/[slug] route via 308 redirect.
 */
export default function GuideDetailRedirectPage({
  params,
}: {
  params: { slug: string };
}) {
  permanentRedirect(`/blog/${params.slug}`);
}
