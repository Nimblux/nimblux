import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
const css=readFileSync(new URL("../src/app/globals.css",import.meta.url),"utf8");
const card=readFileSync(new URL("../src/components/cards/OpportunityCard.tsx",import.meta.url),"utf8");
describe("Consistent Discover typography",()=>{
  it("keeps search and category fields readable in the light theme",()=>{
    const search=readFileSync(new URL("../src/components/filters/SearchBar.tsx",import.meta.url),"utf8");
    expect(search.match(/nmx-search-control/g)).toHaveLength(3);
    expect(css).toContain("html.light .nmx-search-control {background:#f8f9fd!important");
  });
  it("matches exact color utility tokens rather than applying hover colors at rest",()=>{
    expect(css).not.toContain('[class*="text-[#D8B77A]"]');
    expect(css).not.toContain('[class*="text-[#F5F1E8]"]');
    expect(css).toContain('[class~="text-[#D8B77A]"]');
  });
  it("uses a consistent dark, readable directory title instead of blue default text",()=>{
    expect(css).toContain(".nmx-directory-card h3 {color:var(--nmx-ink)!important");
    expect(css).toContain("--nmx-display-font: Jakarta, DM");
    expect(card).not.toContain("group-hover/title:text-[#D8B77A]");
    expect(card).toContain("group-hover/title:underline");
  });
  it("does not use monospace for normal labels, and preserves real code typography",()=>{
    expect(css).toContain(":where(.font-mono):not(:where(pre,code,kbd,samp");
    expect(css).toContain("font-family:var(--nmx-ui-font)!important");
    expect(css).toContain(":where(pre,code,kbd,samp) {font-family:ui-monospace");
  });
});
