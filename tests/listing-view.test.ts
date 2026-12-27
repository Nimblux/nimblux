import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ListingView from "@/components/cards/ListingView";
import CategoryArt from "@/components/cards/CategoryArt";
import { CATEGORIES } from "@/lib/constants";
import { existsSync } from "node:fs";

describe("Listing presentation", () => {
  it("exposes the initial layout and names both controls before hydration", () => {
    const html = renderToStaticMarkup(React.createElement(ListingView));
    expect(html).toContain('aria-label="Listing layout"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>.*Grid<\/button>/);
    expect(html).toMatch(/data-view="list" aria-pressed="false"[^>]*>.*List<\/button>/);
  });
  it("uses available decorative artwork for every directory category", () => {
    for (const { slug } of CATEGORIES) {
      const html = renderToStaticMarkup(React.createElement(CategoryArt, { category: slug }));
      expect(html).toContain('alt=""');
      const path = html.match(/src="(\/discover\/[a-z]+\.svg)"/)?.[1];
      expect(path).toBeDefined();
      expect(existsSync("public" + path)).toBe(true);
    }
  });
});
