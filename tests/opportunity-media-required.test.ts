import { describe, it, expect, beforeEach, vi } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { NextRequest } from "next/server";
import { externalRegistrationUrlError, optionalListingImageError, requiredListingMediaError, resolveHackathonListingMedia } from "@/lib/opportunity-media";

const LOGO = "https://res.cloudinary.com/demo/image/upload/logo.png";
const BANNER = "https://res.cloudinary.com/demo/image/upload/banner.jpg";
const { mockGetUser, mockPrisma } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockPrisma: {
    opportunity: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    hackathon: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    notification: { create: vi.fn() },
  },
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: mockGetUser }));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/revalidate-public", () => ({ revalidateOpportunityCaches: vi.fn() }));
import { POST as postOpportunity } from "@/app/api/opportunities/route";
import { POST as postHackathon } from "@/app/api/hackathons/route";

describe("required logo + recommended optional banner", () => {
  it("requires a usable logo regardless of the banner", () => {
    expect(requiredListingMediaError({})).toMatch(/organization logo is required/i);
    expect(requiredListingMediaError({ logo: "", banner: BANNER })).toMatch(/logo is required/i);
    expect(requiredListingMediaError({ logo: null, banner: undefined })).toMatch(/logo is required/i);
    expect(requiredListingMediaError({ logo: "javascript:alert(1)", banner: BANNER })).toMatch(/logo is required/i);
    expect(requiredListingMediaError({ logo: 123, banner: BANNER })).toMatch(/logo is required/i);
  });

  it.each([undefined, null, "", "  "])("accepts blank optional banner (%s)", (banner) => {
    expect(requiredListingMediaError({ logo: LOGO, banner })).toBeNull();
    expect(optionalListingImageError(banner, "Opportunity banner")).toBeNull();
  });

  it.each(["not-a-url", "javascript:alert(1)", "data:image/svg+xml;base64,AA",
    "//evil.test/a", "/\\evil.test/a", "https://u:p@example.com/file.png", 0, {}, ["a"]])(
    "rejects invalid provided banner (%s) rather than treating it as omitted",
    (banner) => {
      expect(requiredListingMediaError({ logo: LOGO, banner })).toMatch(/banner must be a valid image URL/i);
    },
  );

  it("accepts uploaded HTTPS and same-origin relative assets", () => {
    expect(requiredListingMediaError({ logo: LOGO, banner: BANNER })).toBeNull();
    expect(requiredListingMediaError({ logo: "/images/logo.png", banner: "/images/banner.png" })).toBeNull();
  });

  it("validates every historical hackathon image alias and normalizes missing covers to null", () => {
    expect(resolveHackathonListingMedia({ organizerLogo: LOGO })).toEqual({
      error: null, organizerLogo: LOGO, logo: LOGO, coverImage: null, banner: null,
    });
    expect(resolveHackathonListingMedia({ logo: LOGO, banner: BANNER })).toEqual({
      error: null, organizerLogo: LOGO, logo: LOGO, coverImage: BANNER, banner: BANNER,
    });
    expect(resolveHackathonListingMedia({ organizerLogo: LOGO, logo: "javascript:alert(1)" }).error).toMatch(/logo must be a valid image/i);
    expect(resolveHackathonListingMedia({ organizerLogo: LOGO, coverImage: BANNER, banner: "javascript:alert(1)" }).error).toMatch(/banner must be a valid image/i);
  });

  it("requires an actual absolute HTTP(S) external registration destination", () => {
    expect(externalRegistrationUrlError("https://example.com/apply")).toBeNull();
    expect(externalRegistrationUrlError("  ")).not.toBeNull();
    expect(externalRegistrationUrlError("/apply")).not.toBeNull();
    expect(externalRegistrationUrlError("https://evil.example@host.example/")).not.toBeNull();
  });
});

describe("creation APIs using mocked DB (no production operations)", () => {
  const opportunity = {
    title: "Example student workshop", category: "workshops", opportunityType: "WORKSHOP",
    organization: "Example Student Club", description: "Work on projects together.",
    deadline: "2027-01-10", logo: LOGO,
  };
  const hackathon = {
    title: "Example hackathon", shortDescription: "Example build event", organizerName: "Example Club",
    organizerLogo: LOGO, regEndDate: "2027-01-10", startDate: "2027-01-11",
    endDate: "2027-01-12", submissionDeadline: "2027-01-12", hasPrizePool: false,
  };
  const req = (path: string, body: unknown) => new NextRequest("https://www.nimblux.in" + path, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ id: "fixture", role: "USER" });
    mockPrisma.opportunity.findUnique.mockResolvedValue(null);
    mockPrisma.hackathon.findUnique.mockResolvedValue(null);
    mockPrisma.opportunity.create.mockImplementation(async ({ data }) => ({ id: "test-opportunity", ...data }));
    mockPrisma.hackathon.create.mockImplementation(async ({ data }) => ({ id: "test-hackathon", ...data }));
    mockPrisma.notification.create.mockResolvedValue({ id: "test-notification" });
  });

  it("creates a logo-only opportunity with banner null and moderation intact", async () => {
    const response = await postOpportunity(req("/api/opportunities", { ...opportunity, officialSourceUrl: "https://example.com/workshop" }));
    expect(response.status).toBe(200);
    expect(mockPrisma.opportunity.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ logo: LOGO, banner: null, status: "PENDING", officialSourceUrl: "https://example.com/workshop" }),
    }));
  });

  it("rejects missing logo, unsafe banner and external link before DB writes", async () => {
    for (const body of [
      { ...opportunity, logo: undefined, banner: BANNER },
      { ...opportunity, banner: "javascript:alert(1)" },
      { ...opportunity, isExternal: true },
    ]) {
      expect((await postOpportunity(req("/api/opportunities", body))).status).toBe(400);
    }
    expect(mockPrisma.opportunity.create).not.toHaveBeenCalled();
  });

  it("creates a logo-only hackathon and honors banner alias for a supplied cover", async () => {
    const response = await postHackathon(req("/api/hackathons", hackathon));
    expect(response.status).toBe(200);
    expect(mockPrisma.hackathon.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ organizerLogo: LOGO, logo: LOGO, coverImage: null, banner: null, status: "PENDING" }),
    }));
    expect((await postHackathon(req("/api/hackathons", { ...hackathon, banner: BANNER }))).status).toBe(200);
    expect(mockPrisma.hackathon.create).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({ coverImage: BANNER, banner: BANNER }),
    }));
  });

  it("validates the actual hackathon aliases and external registration", async () => {
    for (const body of [
      { ...hackathon, organizerLogo: undefined, coverImage: BANNER },
      { ...hackathon, logo: "javascript:alert(1)" },
      { ...hackathon, coverImage: BANNER, banner: "javascript:alert(1)" },
      { ...hackathon, isExternalRegistration: true },
    ]) {
      expect((await postHackathon(req("/api/hackathons", body))).status).toBe(400);
    }
    expect(mockPrisma.hackathon.create).not.toHaveBeenCalled();
  });

  it("preserves unauthenticated rejection on both APIs", async () => {
    mockGetUser.mockResolvedValue(null);
    expect((await postOpportunity(req("/api/opportunities", opportunity))).status).toBe(401);
    expect((await postHackathon(req("/api/hackathons", hackathon))).status).toBe(401);
    expect(mockPrisma.opportunity.create).not.toHaveBeenCalled();
    expect(mockPrisma.hackathon.create).not.toHaveBeenCalled();
  });
});

describe("branding UX and server enforcement wiring", () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

  it("puts media first in each basic-information section and calls the shared validator", () => {
    for (const path of [
      "src/app/submit-opportunity/SubmitOpportunityClient.tsx",
      "src/app/organize-hackathon/OrganizeHackathonClient.tsx",
    ]) {
      const source = read(path);
      expect(source).toContain("requiredListingMediaError");
      expect(source).toContain("uploadingMedia");
      expect(source.indexOf("<ListingBranding")).toBeGreaterThan(0);
      expect(source.indexOf("<ListingBranding")).toBeLessThan(source.indexOf(path.includes("submit-opportunity") ? "Opportunity Title *" : "Hackathon Title *"));
    }
  });

  it("labels only the logo as required and explicitly recommends an optional banner", () => {
    const source = read("src/components/organizer/ListingBranding.tsx");
    expect(source).toContain("Recommended · optional");
    expect(source).toContain("16:9 recommended");
    expect(source.match(/\srequired\n/g)).toHaveLength(1);
    expect(source).toContain("No banner?");
  });
});
