import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { AI_QUIZ_LISTING_URL, AI_QUIZ_URL } from "@/lib/ai-quiz";
import { getResilientSitemapDynamicRoutes } from "@/lib/public-discovery";

vi.mock("@/lib/public-discovery", () => ({
  getResilientSitemapDynamicRoutes: vi.fn(),
}));

const origin = "https://www.nimblux.in";

describe("Canonical priority URLs in sitemap", () => {
  it("rewrites stale legacy-host entries, rejects foreign hosts, and deduplicates new and old routes", async () => {
    vi.mocked(getResilientSitemapDynamicRoutes).mockResolvedValue({
      status:"stale_fallback",
      data:[{url:"https://www.nimblux.xyz/opportunity/old-cached-listing",lastModified:"2026-12-24T10:00:00Z"},{url:origin+"/opportunity/old-cached-listing"},{url:"https://evil.example/opportunity/not-ours"},{url:"https://nimblux.xyz"+AI_QUIZ_LISTING_URL}],
      fetchedAt:new Date().toISOString(),
    });
    const urls=(await sitemap()).map(x=>x.url);
    expect(urls.every(url=>url.startsWith(origin+"/"))).toBe(true);
    expect(urls.filter(url=>url===origin+"/opportunity/old-cached-listing")).toHaveLength(1);
    expect(urls).not.toContain(origin+AI_QUIZ_LISTING_URL);
    expect(urls.join(" ")).not.toContain("evil.example");
  });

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
