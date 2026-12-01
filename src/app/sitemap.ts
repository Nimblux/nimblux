import { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { CATEGORIES } from "@/lib/constants";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://www.nimblux.xyz";

  // Core Static & Trust Routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/opportunities`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/hackathons`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/gallery`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/certificates`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/certificates/verify`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/community`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/daily`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/guides`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/verification-policy`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/submit-opportunity`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.75,
    },
    {
      url: `${baseUrl}/organize-hackathon`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.75,
    },
  ];

  // High-Intent Cluster Landing Pages
  const clusterLandingPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/remote-internships`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/paid-internships`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/software-development-internships`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/ai-ml-internships`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/student-ambassador-programs`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/online-hackathons`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/coding-competitions`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/open-source-programs`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/free-courses-with-certificates`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/engineering-scholarships`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    },
  ];

  // Core Category Routes
  const categoryRoutes: MetadataRoute.Sitemap = CATEGORIES.map((cat) => ({
    url: `${baseUrl}/${cat.slug}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: 0.85,
  }));

  // Dynamic Opportunities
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

  // Dynamic Hackathons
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

  // Dynamic Blog & Guide Posts
  let blogRoutes: MetadataRoute.Sitemap = [];
  try {
    const posts = await prisma.blogPost.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, updatedAt: true },
    });

    blogRoutes = posts.flatMap((post) => [
      {
        url: `${baseUrl}/blog/${post.slug}`,
        lastModified: post.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      },
      {
        url: `${baseUrl}/guides/${post.slug}`,
        lastModified: post.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      },
    ]);
  } catch {}

  // Dynamic Public Gallery Albums (never include private certificates or unpublished albums)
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

  return [
    ...staticRoutes,
    ...clusterLandingPages,
    ...categoryRoutes,
    ...opportunityRoutes,
    ...hackathonRoutes,
    ...blogRoutes,
    ...galleryRoutes,
  ];
}
