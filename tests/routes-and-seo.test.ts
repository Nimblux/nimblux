import { describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { middleware } from "@/middleware";
import { metadata as partnersMeta } from "@/app/partners/page";
import { metadata as leaderboardMeta } from "@/app/leaderboard/page";
import { metadata as ambassadorMeta } from "@/app/ambassador/page";
import { metadata as showcaseMeta } from "@/app/showcase/page";
import { metadata as submitMeta } from "@/app/submit-opportunity/page";
import { metadata as organizeMeta } from "@/app/organize-hackathon/page";
import { AI_QUIZ_LISTING_URL, AI_QUIZ_URL } from "@/lib/ai-quiz";

vi.mock("@/lib/public-discovery", () => ({
  getResilientSitemapDynamicRoutes: vi.fn(async () => ({
    status: "ok",
    fetchedAt: "2026-12-07T10:00:00.000Z",
    data: [
      { url: "https://www.nimblux.xyz" + AI_QUIZ_LISTING_URL },
      { url: "https://www.nimblux.xyz/opportunity/sample-internship" },
    ],
  })),
}));
import {
  generateWebsiteSchema,
  generateOrganizationSchema,
  generateGalleryAlbumSchema,
  generateOpportunitySchema,
} from "@/lib/structured-data";
import { buildPlaceholderValues } from "@/lib/certificates/service";
import { BUILT_IN_TEMPLATES, CERTIFICATE_CATEGORIES, CERTIFICATE_PLACEHOLDERS } from "@/lib/certificates/constants";

describe("SEO & Structured Data", () => {
  it("disallows private dashboards, /ai, and admin routes while allowing gallery and verification in robots.ts; auth pages stay crawlable so Google can read their noindex", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    expect(rules.allow).toContain("/gallery");
    expect(rules.allow).toContain("/certificates");
    expect(rules.allow).toContain("/certificates/verify");
    expect(rules.disallow).toContain("/admin/");
    expect(rules.disallow).toContain("/api/");
    expect(rules.disallow).toContain("/ai/");
    expect(rules.disallow).not.toContain("/login");
    expect(rules.disallow).not.toContain("/register");
    expect(rules.disallow).toContain("/dashboard/");
    expect(config.sitemap).toBe("https://www.nimblux.xyz/sitemap.xml");
  });

  it("generates valid WebSite and Organization JSON-LD schemas", () => {
    const website = generateWebsiteSchema();
    const org = generateOrganizationSchema();
    expect(website["@type"]).toBe("WebSite");
    expect(website.url).toBe("https://www.nimblux.xyz");
    expect(org["@type"]).toBe("Organization");
    expect(org.name).toBe("NIMBLUX");
  });

  it("generates ImageGallery structured data with ImageObject items", () => {
    const schemas = generateGalleryAlbumSchema({
      title: "ORVIX 2026",
      slug: "orvix-2026",
      description: "Flagship builder showcase",
      photos: [
        {
          imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/sample.jpg",
          caption: "Opening Keynote",
          altText: "Opening keynote stage at ORVIX 2026",
          createdAt: "2026-04-01T10:00:00.000Z",
        },
      ],
    });
    expect(schemas).toHaveLength(2);
    expect(schemas[0]["@type"]).toBe("BreadcrumbList");
    expect(schemas[1]["@type"]).toBe("ImageGallery");
    expect((schemas[1] as { associatedMedia: Array<{ "@type": string }> }).associatedMedia[0]["@type"]).toBe(
      "ImageObject"
    );
  });

  it("generates JobPosting JSON-LD for internships", () => {
    const schemas = generateOpportunitySchema({
      title: "Software Engineer Intern",
      slug: "swe-intern",
      category: "internships",
      description: "Build scalable systems.",
      organization: "NIMBLUX",
      mode: "REMOTE",
      location: "Remote",
      deadline: "2027-01-15T00:00:00.000Z",
      createdAt: "2026-12-01T00:00:00.000Z",
    });
    const job = schemas.find((item) => item["@type"] === "JobPosting");
    expect(job).toBeDefined();
    expect((job as { employmentType: string }).employmentType).toBe("INTERN");
  });

  it("matches JSON-LD Course offers and JobPosting baseSalary strictly to visible pay/fee truth", () => {
    const paidCourseSchemas = generateOpportunitySchema({
      title: "Resume Review Course",
      slug: "course",
      category: "courses",
      description: "Workshop description",
      organization: "CareerLense",
      price: "199",
      currency: "INR",
      registrationFee: "Free",
      isPaid: true,
      deadline: "2026-12-12T00:00:00.000Z",
      createdAt: "2026-12-01T00:00:00.000Z",
    });
    const course = paidCourseSchemas.find((item) => item["@type"] === "Course") as any;
    expect(course?.offers?.category).toBe("Paid");
    expect(course?.offers?.price).toBe("199");

    const undisclosedJobSchemas = generateOpportunitySchema({
      title: "Data Scientist",
      slug: "ds-recro",
      category: "jobs",
      description: "ML role",
      organization: "Recro",
      salary: "Not-Disclosed",
      mode: "HYBRID",
      location: "Bengaluru",
      deadline: "2026-12-11T00:00:00.000Z",
      createdAt: "2026-12-01T00:00:00.000Z",
    });
    const undisclosedJob = undisclosedJobSchemas.find((item) => item["@type"] === "JobPosting") as any;
    expect(undisclosedJob?.baseSalary).toBeUndefined();
  });
});

describe("Certificate Ecosystem Constants & Placeholder Builder", () => {
  it("provides 15 categories, 20 placeholders, and 15 built-in templates", () => {
    expect(CERTIFICATE_CATEGORIES).toHaveLength(15);
    expect(CERTIFICATE_PLACEHOLDERS).toHaveLength(20);
    expect(BUILT_IN_TEMPLATES).toHaveLength(15);
  });

  it("builds complete placeholder maps including verification URL and signatory fallbacks", () => {
    const values = buildPlaceholderValues({
      credentialId: "NMX-2026-TEST0001",
      recipientName: "Aarav Sharma",
      eventName: "ORVIX 2026",
      certificateTitle: "Certificate of Excellence",
      organizationName: "NIMBLUX",
      teamName: "Quantum",
      rank: "1st Place",
      issueDate: new Date("2026-12-01T00:00:00.000Z"),
    });
    expect(values.recipient_name).toBe("Aarav Sharma");
    expect(values.team_name).toBe("Team Quantum");
    expect(values.verification_url).toContain("/certificates/verify/NMX-2026-TEST0001");
    expect(values.signatory_designation).toBe("Authorized Signatory");
  });

  it("assigns self-referencing canonicals to public informational pages and noindex to auth-gated studios", () => {
    expect(partnersMeta.alternates?.canonical).toBe("https://www.nimblux.xyz/partners");
    expect(leaderboardMeta.alternates?.canonical).toBe("https://www.nimblux.xyz/leaderboard");
    expect(ambassadorMeta.alternates?.canonical).toBe("https://www.nimblux.xyz/ambassador");
    expect(showcaseMeta.alternates?.canonical).toBe("https://www.nimblux.xyz/showcase");

    expect(partnersMeta.robots).toEqual({ index: true, follow: true });
    expect(submitMeta.robots).toEqual({ index: false, follow: false });
    expect(organizeMeta.robots).toEqual({ index: false, follow: false });
    expect(submitMeta.alternates?.canonical).toBeUndefined();
    expect(organizeMeta.alternates?.canonical).toBeUndefined();
  });

  it("sets X-Robots-Tag noindex on auth-gated pages, redirects apex domain with 308, and keeps sitemap aligned", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      const apexReq = new NextRequest("https://nimblux.xyz/partners", {
        headers: { host: "nimblux.xyz" },
      });
      const apexRes = middleware(apexReq);
      expect(apexRes.status).toBe(308);
      expect(apexRes.headers.get("location")).toBe("https://www.nimblux.xyz/partners");
    } finally {
      vi.unstubAllEnvs();
    }

    const submitReq = new NextRequest("https://www.nimblux.xyz/submit-opportunity");
    const submitRes = middleware(submitReq);
    expect(submitRes.headers.get("X-Robots-Tag")).toContain("noindex");

    const organizeReq = new NextRequest("https://www.nimblux.xyz/organize-hackathon");
    const organizeRes = middleware(organizeReq);
    expect(organizeRes.headers.get("X-Robots-Tag")).toContain("noindex");

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain("https://www.nimblux.xyz/partners");
    expect(urls).toContain("https://www.nimblux.xyz/leaderboard");
    expect(urls).toContain("https://www.nimblux.xyz/ambassador");
    expect(urls).toContain("https://www.nimblux.xyz/showcase");
    expect(urls).toContain("https://www.nimblux.xyz" + AI_QUIZ_URL);
    expect(urls).not.toContain("https://www.nimblux.xyz/submit-opportunity");
    expect(urls).not.toContain("https://www.nimblux.xyz/organize-hackathon");
    expect(urls).not.toContain("https://www.nimblux.xyz" + AI_QUIZ_LISTING_URL);
  });
});
