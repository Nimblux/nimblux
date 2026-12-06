import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://www.nimblux.xyz";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/gallery", "/certificates", "/certificates/verify"],
        disallow: [
          "/admin/",
          "/api/",
          "/ai/",
          "/dashboard/",
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
          "/organizer/opportunities",
          "/organizer/applications",
          "/organizer/registrations",
          "/organizer/participants",
          "/organizer/hackathons",
          "/organizer/events",
          "/organizer/analytics",
          "/organizer/organization",
          "/organizer/onboarding",
          "/organizer/certificates",
          "/applications/",
          "/profile/",
          "/saved/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
