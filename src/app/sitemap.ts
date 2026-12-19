import { MetadataRoute } from "next";
import { AI_QUIZ_LISTING_URL, AI_QUIZ_URL } from "@/lib/ai-quiz";
import { CATEGORIES } from "@/lib/constants";
import { getResilientSitemapDynamicRoutes } from "@/lib/public-discovery";

// Refresh published URLs without requiring a new deployment.
export const revalidate = 21600;

// Static routes carry no lastModified: a hard-coded date goes stale and
// Google ignores changeFrequency/priority, so both are omitted.

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://www.nimblux.xyz";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/` },
    { url: `${baseUrl}/opportunities` },
    { url: `${baseUrl}${AI_QUIZ_URL}` },
    { url: `${baseUrl}/hackathons` },
    { url: `${baseUrl}/gallery` },
    { url: `${baseUrl}/certificates` },
    { url: `${baseUrl}/certificates/verify` },
    { url: `${baseUrl}/community` },
    { url: `${baseUrl}/daily` },
    { url: `${baseUrl}/guides` },
    { url: `${baseUrl}/learn` },
    { url: `${baseUrl}/leaderboard` },
    { url: `${baseUrl}/showcase` },
    { url: `${baseUrl}/ambassador` },
    { url: `${baseUrl}/partners` },
    { url: `${baseUrl}/blog` },
    { url: `${baseUrl}/about` },
    { url: `${baseUrl}/contact` },
    { url: `${baseUrl}/verification-policy` },
    { url: `${baseUrl}/privacy` },
    { url: `${baseUrl}/terms` },
  ];

  const clusterLandingPages: MetadataRoute.Sitemap = [
    "/remote-internships",
    "/paid-internships",
    "/software-development-internships",
    "/ai-ml-internships",
    "/student-ambassador-programs",
    "/online-hackathons",
    "/free-hackathons-for-first-and-second-year-students-india",
    "/coding-competitions",
    "/open-source-programs",
    "/free-courses-with-certificates",
    "/engineering-scholarships",
  ].map((slug) => ({ url: `${baseUrl}${slug}` }));

  const categoryRoutes: MetadataRoute.Sitemap = CATEGORIES.map((cat) => ({
    url: `${baseUrl}/${cat.slug}`,
  }));

  const dynamicRes = await getResilientSitemapDynamicRoutes(baseUrl);
  const dynamicRoutes = dynamicRes.data ?? [];

  const routes = [
    ...staticRoutes,
    ...clusterLandingPages,
    ...categoryRoutes,
    ...dynamicRoutes.filter(({ url }) => url !== `${baseUrl}${AI_QUIZ_LISTING_URL}`),
  ];
  const unique = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const route of routes) {
    if (!unique.has(route.url)) unique.set(route.url, route);
  }
  return Array.from(unique.values());
}
