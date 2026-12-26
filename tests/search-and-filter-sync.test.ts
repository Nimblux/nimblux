import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SearchBar from "@/components/filters/SearchBar";
import FilterSidebar from "@/components/filters/FilterSidebar";
import OpportunitiesPage from "@/app/opportunities/page";
import {
  buildFilterNavigationUrl,
  buildSearchNavigationUrl,
  readCommittedSearchBarState,
} from "@/lib/opportunity-filters";

const navMock = vi.hoisted(() => ({
  pathname: "/opportunities",
  search: "",
  push: vi.fn(),
  getOpportunitiesDirectoryData: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navMock.push }),
  usePathname: () => navMock.pathname,
  useSearchParams: () => new URLSearchParams(navMock.search),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/lib/public-discovery", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/public-discovery")>();
  return {
    ...actual,
    getOpportunitiesDirectoryData: navMock.getOpportunitiesDirectoryData,
  };
});

describe("Task 1: Search & Filter URL Synchronization", () => {
  beforeEach(() => {
    navMock.pathname = "/opportunities";
    navMock.search = "";
    navMock.push.mockReset();
    navMock.getOpportunitiesDirectoryData.mockReset();
  });

  it("syncs visible top SearchBar and FilterSidebar controls to Paid remote internships URL params", () => {
    navMock.pathname = "/opportunities";
    navMock.search = "category=internships&mode=remote&comp=paid&deadline=open";

    const searchHtml = renderToStaticMarkup(React.createElement(SearchBar));
    expect(searchHtml).toMatch(/<option value="internships"[^>]*selected="">Internships<\/option>/);
    expect(searchHtml).toMatch(/<option value="REMOTE"[^>]*selected="">Remote<\/option>/);

    const sidebarHtml = renderToStaticMarkup(React.createElement(FilterSidebar));
    expect(sidebarHtml).toMatch(/bg-\[#D8B77A\]\/15[^>]*><span class="truncate">Internships<\/span>/);
    expect(sidebarHtml).toMatch(/<option value="paid"[^>]*selected="">Paid Stipend \/ Salary<\/option>/);
    expect(sidebarHtml).toMatch(/<option value="open"[^>]*selected="">All Open Deadlines<\/option>/);
    expect(sidebarHtml).toMatch(/aria-pressed="true"[^>]*>Remote</);
  });

  it("preserves paid & deadline facets when searching InternDoor and forwards exact facets to directory query", async () => {
    navMock.pathname = "/opportunities";
    navMock.search = "category=internships&mode=remote&comp=paid&deadline=open";

    const committedBefore = readCommittedSearchBarState({
      pathname: navMock.pathname,
      searchParams: new URLSearchParams(navMock.search),
    });
    expect(committedBefore).toEqual({ query: "", category: "internships", mode: "REMOTE" });

    const nextUrl = buildSearchNavigationUrl({
      pathname: navMock.pathname,
      searchParams: new URLSearchParams(navMock.search),
      query: "InternDoor",
      category: committedBefore.category,
      mode: committedBefore.mode,
    });
    const nextParams = new URLSearchParams(nextUrl.split("?")[1] || "");
    expect(nextParams.get("q")).toBe("InternDoor");
    expect(nextParams.get("category")).toBe("internships");
    expect(nextParams.get("mode")).toBe("remote");
    expect(nextParams.get("comp")).toBe("paid");
    expect(nextParams.get("deadline")).toBe("open");
    expect(nextParams.has("page")).toBe(false);

    // Simulate landing on the resulting URL during SSR + hydrated render
    navMock.search = nextParams.toString();
    navMock.getOpportunitiesDirectoryData.mockResolvedValue({
      status: "ok",
      fetchedAt: "2026-12-07T10:00:00.000Z",
      data: {
        opportunities: [
          {
            id: "interndoor_1",
            slug: "interndoor-remote-swe",
            title: "Frontend Intern — InternDoor",
            organization: "InternDoor",
            category: "internships",
            opportunityType: "Internship",
            mode: "REMOTE",
            location: "Remote",
            stipend: "₹15,000 / month",
            salary: null,
            price: null,
            currency: "INR",
            compensationType: "PAID",
            minCompensation: 15000,
            maxCompensation: 15000,
            registrationFee: "Free",
            feeType: "FREE",
            isPaid: false,
            deadline: new Date("2027-01-31T18:29:59.000Z"),
            description: "Paid remote frontend internship at InternDoor.",
            skills: "React, TypeScript",
            featured: false,
            verified: true,
            isExternal: true,
            experienceLevel: "ENTRY",
          },
        ],
        totalCount: 1,
      },
    });

    const pageEl = await OpportunitiesPage({
      searchParams: Promise.resolve({
        q: "InternDoor",
        category: "internships",
        mode: "remote",
        comp: "paid",
        deadline: "open",
      }),
    });
    const pageHtml = renderToStaticMarkup(pageEl);

    expect(navMock.getOpportunitiesDirectoryData).toHaveBeenCalledWith(
      expect.objectContaining({
        q: "InternDoor",
        category: "internships",
        mode: "remote",
        comp: "paid",
        deadline: "open",
        page: "1",
      })
    );
    expect(pageHtml).toContain("Frontend Intern — InternDoor");
    expect(pageHtml).toContain('value="InternDoor"');
    expect(pageHtml).toMatch(/<option value="internships"[^>]*selected="">Internships<\/option>/);
    expect(pageHtml).toMatch(/<option value="REMOTE"[^>]*selected="">Remote<\/option>/);
    expect(pageHtml).toMatch(/<option value="paid"[^>]*selected="">Paid Stipend \/ Salary<\/option>/);
    expect(pageHtml).toMatch(/<option value="open"[^>]*selected="">All Open Deadlines<\/option>/);
  });

  it("handles Back/Forward transitions, page-1 URL normalization, keyword clear, single-facet edits, and deadline=all", async () => {
    // 1. Changing keyword from page=2 resets pagination back to page 1 (omits page)
    const fromPage2 = buildSearchNavigationUrl({
      pathname: "/opportunities",
      searchParams: new URLSearchParams("category=internships&mode=remote&comp=paid&deadline=open&page=2&q=Old"),
      query: "InternDoor",
      category: "internships",
      mode: "REMOTE",
    });
    const p2Params = new URLSearchParams(fromPage2.split("?")[1] || "");
    expect(p2Params.get("q")).toBe("InternDoor");
    expect(p2Params.has("page")).toBe(false);
    expect(p2Params.get("comp")).toBe("paid");

    // 2. Clearing keyword retains all other active facets
    const clearedQ = buildSearchNavigationUrl({
      pathname: "/opportunities",
      searchParams: new URLSearchParams(fromPage2.split("?")[1] || ""),
      query: "   ",
      category: "internships",
      mode: "REMOTE",
    });
    const clearedParams = new URLSearchParams(clearedQ.split("?")[1] || "");
    expect(clearedParams.has("q")).toBe(false);
    expect(clearedParams.get("category")).toBe("internships");
    expect(clearedParams.get("mode")).toBe("remote");
    expect(clearedParams.get("comp")).toBe("paid");
    expect(clearedParams.get("deadline")).toBe("open");

    // 3. Editing one facet via FilterSidebar retains q & other facets; Include Closed keeps deadline=all
    const updatedComp = buildFilterNavigationUrl({
      pathname: "/opportunities",
      searchParams: new URLSearchParams(fromPage2.split("?")[1] || ""),
      key: "comp",
      value: "unpaid",
    });
    expect(updatedComp).toContain("q=InternDoor");
    expect(updatedComp).toContain("mode=remote");
    expect(updatedComp).toContain("comp=unpaid");
    expect(updatedComp).toContain("deadline=open");

    const includeClosed = buildFilterNavigationUrl({
      pathname: "/opportunities",
      searchParams: new URLSearchParams(fromPage2.split("?")[1] || ""),
      key: "deadline",
      value: "all",
    });
    expect(includeClosed).toContain("deadline=all");
    expect(includeClosed).toContain("q=InternDoor");

    // 4. Category route & Back/Forward case sync
    const catState = readCommittedSearchBarState({
      pathname: "/internships",
      searchParams: new URLSearchParams("mode=remote&comp=paid"),
    });
    expect(catState).toEqual({ query: "", category: "internships", mode: "REMOTE" });

    // 4b. Direct link with mixed/uppercase URL casing stays in sync across controls and search
    navMock.pathname = "/opportunities";
    navMock.search = "category=Internships&mode=Remote&comp=Paid&deadline=Open";
    const mixedCasingHtml = renderToStaticMarkup(React.createElement(SearchBar));
    expect(mixedCasingHtml).toMatch(/<option value="internships"[^>]*selected="">Internships<\/option>/);
    expect(mixedCasingHtml).toMatch(/<option value="REMOTE"[^>]*selected="">Remote<\/option>/);
    const mixedSidebarHtml = renderToStaticMarkup(React.createElement(FilterSidebar));
    expect(mixedSidebarHtml).toMatch(/<option value="paid"[^>]*selected="">Paid Stipend \/ Salary<\/option>/);
    expect(mixedSidebarHtml).toMatch(/<option value="open"[^>]*selected="">All Open Deadlines<\/option>/);
    const searchAfterMixed = buildSearchNavigationUrl({
      pathname: "/opportunities",
      searchParams: new URLSearchParams(navMock.search),
      query: "InternDoor",
      category: "internships",
      mode: "REMOTE",
    });
    const mixedParams = new URLSearchParams(searchAfterMixed.split("?")[1] || "");
    expect(mixedParams.get("q")).toBe("InternDoor");
    expect(mixedParams.get("category")).toBe("internships");
    expect(mixedParams.get("mode")?.toLowerCase()).toBe("remote");
    expect(mixedParams.get("comp")).toBe("Paid");
    expect(mixedParams.get("deadline")).toBe("Open");

    // 5. Pagination links on page 2 point to page 1 without ?page=1
    navMock.getOpportunitiesDirectoryData.mockResolvedValue({
      status: "ok",
      fetchedAt: "2026-12-07T10:00:00.000Z",
      data: {
        opportunities: Array.from({ length: 12 }, (_, idx) => ({
          id: `opp_${idx}`,
          slug: `opp-${idx}`,
          title: `Opportunity ${idx}`,
          organization: "Org",
          category: "internships",
          opportunityType: "Internship",
          mode: "REMOTE",
          location: "Remote",
          stipend: "₹10,000 / month",
          salary: null,
          price: null,
          currency: "INR",
          compensationType: "PAID",
          minCompensation: 10000,
          maxCompensation: 10000,
          registrationFee: "Free",
          feeType: "FREE",
          isPaid: false,
          deadline: new Date("2027-01-31T18:29:59.000Z"),
          description: "Remote paid internship.",
          skills: null,
          featured: false,
          verified: false,
          isExternal: true,
          experienceLevel: "ENTRY",
        })),
        totalCount: 25,
      },
    });
    const page2Html = renderToStaticMarkup(
      await OpportunitiesPage({
        searchParams: Promise.resolve({
          q: "InternDoor",
          category: "internships",
          mode: "remote",
          comp: "paid",
          deadline: "open",
          page: "2",
        }),
      })
    );
    expect(page2Html).not.toContain("page=1&");
    expect(page2Html).not.toContain("?page=1\"");
    expect(page2Html).toContain("Previous");
  });
});
