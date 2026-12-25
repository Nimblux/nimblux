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
      { url: "https://www.nimblux.in" + AI_QUIZ_LISTING_URL },
      { url: "https://www.nimblux.in/opportunity/sample-internship" },
    ],
  })),
}));
import {
  generateWebsiteSchema,
  generateOrganizationSchema,
  generateGalleryAlbumSchema,
  generateOpportunitySchema,
  generateHackathonSchema,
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
    expect(config.sitemap).toBe("https://www.nimblux.in/sitemap.xml");
  });

  it("generates valid WebSite and Organization JSON-LD schemas", () => {
    const website = generateWebsiteSchema();
    const org = generateOrganizationSchema();
    expect(website["@type"]).toBe("WebSite");
    expect(website.url).toBe("https://www.nimblux.in");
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
      location: "Remote, India",
      status: "APPROVED",
      isNimbluxHosted: true,
      applicationUrl: "https://www.nimblux.in/apply",
      deadline: new Date(Date.now() + 86400000),
      createdAt: new Date(Date.now() - 86400000),
    });
    const job = schemas.find((item) => item["@type"] === "JobPosting");
    expect(job).toBeDefined();
    expect((job as { employmentType: string }).employmentType).toBe("INTERN");
    expect(job).not.toHaveProperty("jobLocation");
    expect(job).not.toHaveProperty("hiringOrganization.sameAs");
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

  it("does not publish JobPosting for curated, expired, unpublished, or location-ambiguous listings", () => {
    const job = {
      title: "Engineer", slug: "engineer", category: "jobs",
      description: "Build scalable systems.", organization: "Example",
      mode: "REMOTE", location: "Remote, India", applicationUrl: "https://example.com/apply",
      isNimbluxHosted: true, status: "APPROVED",
      deadline: new Date(Date.now() + 86400000), createdAt: new Date(Date.now() - 86400000),
      salary: "Up to ₹1,000 performance based", minCompensation: 1000,
    };
    const types = (value: object) => generateOpportunitySchema(value).map((x) => x["@type"]);
    expect(types({...job, isNimbluxHosted: false})).not.toContain("JobPosting");
    expect(types({...job, isExternal: true})).not.toContain("JobPosting");
    expect(types({...job, status: "PENDING"})).not.toContain("JobPosting");
    expect(types({...job, deadline: new Date(Date.now() - 86400000)})).not.toContain("JobPosting");
    expect(types({...job, createdAt: null})).not.toContain("JobPosting");
    expect(types({...job, location: "Remote"})).not.toContain("JobPosting");
    const schema = generateOpportunitySchema(job).find((x) => x["@type"] === "JobPosting");
    expect(schema).toBeDefined();
    expect(schema).not.toHaveProperty("employmentType");
    expect(schema).not.toHaveProperty("baseSalary");
  });

  it("does not invent event dates, attendance details, ticket stock or completion from application cutoff", () => {
    const event = {
      title: "Engineering workshop", slug: "workshop", category: "workshops",
      description: "Practical workshop.", organization: "Example", status: "APPROVED",
      mode: "ONSITE", venue: "Engineering Hall", location: "Agra, India",
      createdAt: new Date(Date.now() - 86400000),
      deadline: new Date(Date.now() - 3600000),
      startDate: new Date(Date.now() + 3600000), endDate: new Date(Date.now() + 86400000),
      applicationUrl: "https://example.com/apply", feeType: "PAID", registrationFee: "₹100",
    };
    const schema = generateOpportunitySchema(event).find((x) => x["@type"] === "Event");
    expect(schema).toBeDefined();
    expect(schema).toHaveProperty("startDate", event.startDate.toISOString());
    expect(schema).not.toHaveProperty("eventStatus");
    expect(schema).not.toHaveProperty("offers");
    expect(generateOpportunitySchema({...event, startDate: null}).map(x=>x["@type"])).not.toContain("Event");
    expect(generateOpportunitySchema({...event, venue: ""}).map(x=>x["@type"])).not.toContain("Event");
    expect(generateOpportunitySchema({...event, mode: "REMOTE", meetingUrl: "https://private.example"}).map(x=>x["@type"])).not.toContain("Event");
    expect(generateHackathonSchema({title:"Hackathon",slug:"hackathon",mode:"ONLINE",startDate:event.startDate,endDate:event.endDate}).map(x=>x["@type"])).not.toContain("Event");
    const hack = generateHackathonSchema({title:"Hackathon",slug:"hackathon",mode:"OFFLINE",location:"Engineering Hall, Agra, India",startDate:event.startDate,endDate:event.endDate,registrationFee:"Unknown",isPaid:true}).find(x=>x["@type"]==="Event");
    expect(hack).toBeDefined();
    expect(hack).not.toHaveProperty("offers");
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
    expect(partnersMeta.alternates?.canonical).toBe("https://www.nimblux.in/partners");
    expect(leaderboardMeta.alternates?.canonical).toBe("https://www.nimblux.in/leaderboard");
    expect(ambassadorMeta.alternates?.canonical).toBe("https://www.nimblux.in/ambassador");
    expect(showcaseMeta.alternates?.canonical).toBe("https://www.nimblux.in/showcase");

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

    const submitReq = new NextRequest("https://www.nimblux.in/submit-opportunity");
    const submitRes = middleware(submitReq);
    expect(submitRes.headers.get("X-Robots-Tag")).toContain("noindex");

    const organizeReq = new NextRequest("https://www.nimblux.in/organize-hackathon");
    const organizeRes = middleware(organizeReq);
    expect(organizeRes.headers.get("X-Robots-Tag")).toContain("noindex");

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain("https://www.nimblux.in/partners");
    expect(urls).toContain("https://www.nimblux.in/leaderboard");
    expect(urls).toContain("https://www.nimblux.in/ambassador");
    expect(urls).toContain("https://www.nimblux.in/showcase");
    expect(urls).toContain("https://www.nimblux.in" + AI_QUIZ_URL);
    expect(urls).not.toContain("https://www.nimblux.in/submit-opportunity");
    expect(urls).not.toContain("https://www.nimblux.in/organize-hackathon");
    expect(urls).not.toContain("https://www.nimblux.in" + AI_QUIZ_LISTING_URL);
  });
});
