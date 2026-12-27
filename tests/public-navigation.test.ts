import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { isProjectLink } from "@/lib/project-links";

const db = vi.hoisted(() => ({
  user: { findFirst: vi.fn().mockResolvedValue(null) },
  opportunity: {
    groupBy: vi.fn().mockResolvedValue([{ organization: "Research & Design (India)" }]),
    findMany: vi.fn().mockResolvedValue([{ title: "Student challenge", slug: "challenge", organization: "Research & Design (India)", deadline: new Date("2027-01-01") }]),
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
import Organizer, { generateMetadata } from "@/app/organizer/[slug]/page";

describe("Public listing links", () => {
  it("resolves a punctuated external host without a user account", async () => {
    const props = { params: Promise.resolve({ slug: "research-and-design-india" }) };
    expect((await generateMetadata(props)).title).toBe("Research & Design (India) opportunities");
    const html = renderToStaticMarkup(await Organizer(props));
    expect(html).toContain('href="/opportunity/challenge"');
    expect(db.opportunity.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { status: "APPROVED", organization: { in: ["Research & Design (India)"] } },
    }));
  });
  it("keeps unknown and partial host names out of listings", async () => {
    await expect(Organizer({ params: Promise.resolve({ slug: "research" }) })).rejects.toThrow();
  });
  it("requires a full public web link for project actions", () => {
    expect(isProjectLink("https://example.org/demo")).toBe(true);
    for (const url of ["", "/other", "//example.org", "https://", "https://user@example.org", "mailto:test@example.org", null]) {
      expect(isProjectLink(url)).toBe(false);
    }
  });
});
