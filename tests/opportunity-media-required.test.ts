import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { requiredListingMediaError } from "@/lib/opportunity-media";

const LOGO = "https://res.cloudinary.com/demo/image/upload/logo.png";
const BANNER = "https://res.cloudinary.com/demo/image/upload/banner.jpg";

describe("requiredListingMediaError", () => {
  it("requires both logo and banner", () => {
    expect(requiredListingMediaError({})).toMatch(/logo and .*banner are required/i);
    expect(requiredListingMediaError({ logo: "", banner: "  " })).toMatch(
      /upload both images/i
    );
    expect(requiredListingMediaError({ logo: null, banner: undefined })).toMatch(
      /are required/i
    );
  });

  it("names the single missing image", () => {
    expect(requiredListingMediaError({ banner: BANNER })).toMatch(
      /Organization logo is required/
    );
    expect(requiredListingMediaError({ logo: LOGO })).toMatch(
      /Opportunity banner is required/
    );
    expect(
      requiredListingMediaError({
        logo: LOGO,
        banner: "",
        logoLabel: "Organizer logo",
        bannerLabel: "Cover banner image",
      })
    ).toMatch(/Cover banner image is required/);
  });

  it("rejects unusable image values", () => {
    expect(requiredListingMediaError({ logo: "not-a-url", banner: BANNER })).toMatch(
      /logo is required/i
    );
    expect(
      requiredListingMediaError({ logo: LOGO, banner: "javascript:alert(1)" })
    ).toMatch(/banner is required/i);
    expect(requiredListingMediaError({ logo: 123, banner: BANNER })).toMatch(
      /logo is required/i
    );
  });

  it("accepts uploaded https and relative image URLs", () => {
    expect(requiredListingMediaError({ logo: LOGO, banner: BANNER })).toBeNull();
    expect(
      requiredListingMediaError({ logo: "/images/logo.png", banner: BANNER })
    ).toBeNull();
  });
});

describe("logo + banner enforcement is wired into forms and APIs", () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

  it("submit-opportunity form blocks step 2 and submit without media", () => {
    const source = read("src/app/submit-opportunity/SubmitOpportunityClient.tsx");
    expect(source).toContain("requiredListingMediaError");
    expect(source).toContain('label="Organization Logo"');
    expect(source).toContain('label="Opportunity Hero Banner"');
    expect(source.match(/required\n\s+sublabel="Required/g)).toHaveLength(2);
  });

  it("organize-hackathon form blocks next step and submit without media", () => {
    const source = read("src/app/organize-hackathon/OrganizeHackathonClient.tsx");
    expect(source).toContain("requiredListingMediaError");
    expect(source).toContain("onClick={goNextStep}");
    expect(source.match(/required\n\s+sublabel="Required/g)).toHaveLength(2);
  });

  it("creation APIs reject missing media with 400", () => {
    for (const path of [
      "src/app/api/opportunities/route.ts",
      "src/app/api/hackathons/route.ts",
    ]) {
      const source = read(path);
      expect(source).toContain("requiredListingMediaError");
      expect(source).toContain("status: 400");
    }
  });
});
