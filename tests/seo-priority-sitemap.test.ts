import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { AI_QUIZ_LISTING_URL, AI_QUIZ_URL } from "@/lib/ai-quiz";
import { getResilientSitemapDynamicRoutes } from "@/lib/public-discovery";

vi.mock("@/lib/public-discovery", () => ({
  getResilientSitemapDynamicRoutes: vi.fn(),
}));

const origin = "https://www.nimblux.xyz";

describe("Canonical priority URLs in sitemap", () => {
  it("includes the quiz entry page once, not the duplicate listing, without dropping other listings", async () => {
    const otherUrl = origin + "/opportunity/another-student-opportunity";
    vi.mocked(getResilientSitemapDynamicRoutes).mockResolvedValue({
      status: "ok",
      data: [{ url: origin + AI_QUIZ_LISTING_URL }, { url: otherUrl }, { url: origin + AI_QUIZ_URL }],
      fetchedAt: new Date().toISOString(),
    });
    const urls = (await sitemap()).map(({ url }) => url);
    expect(urls.filter((url) => url === origin + AI_QUIZ_URL)).toHaveLength(1);
    expect(urls).not.toContain(origin + AI_QUIZ_LISTING_URL);
    expect(urls).toContain(otherUrl);
    expect(urls).toContain(origin + "/online-hackathons");
    expect(urls).toContain(origin + "/free-hackathons-for-first-and-second-year-students-india");
  });
});
