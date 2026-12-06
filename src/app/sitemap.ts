import { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { CATEGORIES } from "@/lib/constants";

// Refresh published URLs without requiring a new deployment.
export const revalidate = 3600;

const STATIC_LAST_MODIFIED = new Date("2026-12-01T00:00:00.000Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://www.nimblux.xyz";

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/opportunities`, lastModified: STATIC_LAST_MODIFIED, changeFrequency: "daily", priority: 0.95 },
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

  let opportunityRoutes: MetadataRoute.Sitemap = [];
  try {
    const opps = await prisma.opportunity.findMany({
      where: { status: "APPROVED" },
      select: { slug: true, updatedAt: true },
    });
    opportunityRoutes = opps.map((opp) => ({
      url: `${baseUrl}/opportunity/${opp.slug}`,
      lastModified: opp.updatedAt,
      changeFrequency: "weekly",
      priority: 0.75,
    }));
  } catch {}

  let hackathonRoutes: MetadataRoute.Sitemap = [];
  try {
    const hacks = await prisma.hackathon.findMany({
      where: { status: { in: ["PUBLISHED", "APPROVED", "COMPLETED"] } },
      select: { slug: true, updatedAt: true },
    });
    hackathonRoutes = hacks.map((hack) => ({
      url: `${baseUrl}/hackathon/${hack.slug}`,
      lastModified: hack.updatedAt,
      changeFrequency: "daily",
      priority: 0.85,
    }));
  } catch {}

  // Canonical article routes ONLY (/blog/[slug] — /guides/[slug] permanently redirects here)
  let blogRoutes: MetadataRoute.Sitemap = [];
  try {
    const posts = await prisma.blogPost.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, updatedAt: true },
    });
    blogRoutes = posts.map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));
  } catch {}

  let galleryRoutes: MetadataRoute.Sitemap = [];
  try {
    const albums = await prisma.galleryAlbum.findMany({
      where: { isPublished: true, isArchived: false },
      select: { slug: true, updatedAt: true },
    });
    galleryRoutes = albums.map((album) => ({
      url: `${baseUrl}/gallery/${album.slug}`,
      lastModified: album.updatedAt,
      changeFrequency: "weekly",
      priority: 0.75,
    }));
  } catch {}

  const routes = [
    ...staticRoutes,
    ...clusterLandingPages,
    ...categoryRoutes,
    ...opportunityRoutes,
    ...hackathonRoutes,
    ...blogRoutes,
    ...galleryRoutes,
  ];
  const unique = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const route of routes) {
    if (!unique.has(route.url)) unique.set(route.url, route);
  }
  return Array.from(unique.values());
}
