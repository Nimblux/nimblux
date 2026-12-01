import { describe, it, expect } from "vitest";
import robots from "@/app/robots";
import {
  generateWebsiteSchema,
  generateOrganizationSchema,
  generateGalleryAlbumSchema,
  generateOpportunitySchema,
} from "@/lib/structured-data";
import { buildPlaceholderValues } from "@/lib/certificates/service";
import { BUILT_IN_TEMPLATES, CERTIFICATE_CATEGORIES, CERTIFICATE_PLACEHOLDERS } from "@/lib/certificates/constants";

describe("SEO & Structured Data", () => {
  it("disallows private dashboards and admin routes while allowing gallery and verification in robots.ts", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    expect(rules.allow).toContain("/gallery");
    expect(rules.allow).toContain("/certificates");
    expect(rules.disallow).toContain("/admin/");
    expect(rules.disallow).toContain("/api/");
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
});

describe("Certificate Ecosystem Constants & Placeholder Builder", () => {
  it("provides 15 categories, 20 placeholders, and 12 built-in templates", () => {
    expect(CERTIFICATE_CATEGORIES).toHaveLength(15);
    expect(CERTIFICATE_PLACEHOLDERS).toHaveLength(20);
    expect(BUILT_IN_TEMPLATES).toHaveLength(12);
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
});
