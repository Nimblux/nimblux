import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DiscoverHome from "@/components/discover/DiscoverHome";
import DiscoverNavigation from "@/components/discover/DiscoverNavigation";
import type { DiscoverCard } from "@/lib/discover-data";

const session = vi.hoisted(() => ({
  sessionLoaded: true,
  user: null as null | { role: "USER" },
  bookmarkedIds: new Set<string>(),
}));

vi.mock("@/components/common/SessionAndBookmarkProvider", () => ({
  useClientSession: () => session,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  usePathname: () => "/",
}));

const navigation = () => renderToStaticMarkup(React.createElement(DiscoverNavigation));
const card: DiscoverCard = {
  id: "example", slug: "example", title: "Example", organization: "Example College",
  category: "hackathon", categoryLabel: "Hackathon", deadline: "2099-01-01T12:00:00Z",
  mode: "REMOTE", featured: true, verified: true, free: true, tags: [], keywords: "",
};

describe("Discover controls", () => {
  beforeEach(() => {
    session.user = null;
    session.sessionLoaded = true;
  });

  it("gives a guest a direct sign-in link outside the collapsed menu", () => {
    const actions = navigation().split('<nav id="extras"')[0];
    expect(actions).toContain('aria-label="Sign in"');
    expect(actions).toContain('href="/login"');
  });

  it("keeps the existing dashboard destination for a signed-in visitor", () => {
    session.user = { role: "USER" };
    const actions = navigation().split('<nav id="extras"')[0];
    expect(actions).toContain('aria-label="My dashboard"');
    expect(actions).toContain('href="/dashboard"');
    expect(actions).not.toContain('href="/login"');
  });

  it.each([[0, "0 featured matches."], [1, "1 featured match."], [2, "2 featured matches."]] as const)(
    "announces the result count for %i listings",
    (count, expected) => {
      const items = Array.from({ length: count }, (_, i) => ({ ...card, id: String(i) }));
      const html = renderToStaticMarkup(
        React.createElement(DiscoverHome, { items, dataStatus: "ok", fetchedAt: null })
      );
      expect(html).toContain(expected);
      expect(html).toContain('aria-label="Search by skill, role or company"');
    }
  );
});
