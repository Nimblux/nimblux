import { MetadataRoute } from "next";
import { AI_QUIZ_LISTING_URL, AI_QUIZ_URL } from "@/lib/ai-quiz";
import { CATEGORIES } from "@/lib/constants";
import { getResilientSitemapDynamicRoutes } from "@/lib/public-discovery";

// Refresh published URLs without requiring a new deployment.
export const revalidate = 3600;

const STATIC_LAST_MODIFIED = new Date("2026-12-01T00:00:00.000Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://www.nimblux.xyz";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/opportunities`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}${AI_QUIZ_URL}` },
    { url: `${baseUrl}/hackathons`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/gallery`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/certificates`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/certificates/verify`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/community`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/daily`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/guides`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/learn`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/leaderboard`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/showcase`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/ambassador`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.75 },
    { url: `${baseUrl}/partners`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/blog`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/about`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/contact`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/verification-policy`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.85 },
    { url: `${baseUrl}/privacy`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "yearly", priority: 0.5 },
    { url: `${baseUrl}/terms`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "yearly", priority: 0.5 },
    { url: `${baseUrl}/submit-opportunity`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.75 },
    { url: `${baseUrl}/organize-hackathon`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.75 },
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
  ].map((slug) => ({
    url: `${baseUrl}${slug}`,
    lastModified: STATIC_LAST_MODIFIED,
    changeFrequency: "daily" as const,
    priority: 0.9,
  }));

  const categoryRoutes: MetadataRoute.Sitemap = CATEGORIES.map((cat) => ({
    url: `${baseUrl}/${cat.slug}`,
    lastModified: STATIC_LAST_MODIFIED,
    changeFrequency: "daily",
    priority: 0.85,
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
