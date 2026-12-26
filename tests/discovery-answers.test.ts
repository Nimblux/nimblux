import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import StudentAnswers from "@/components/discover/StudentAnswers";
import { generateMetadata as category } from "@/app/[category]/page";
import { generateMetadata as directory } from "@/app/opportunities/page";
import { deadlineLabel } from "@/lib/discover-time";
import { normalizeDiscoveryParams } from "@/lib/discovery-query-limits";
import { generateWebsiteSchema, generateOrganizationSchema } from "@/lib/structured-data";

describe("Student discovery", () => {
  it("keeps every structured answer in the visible help section", () => {
    const html = renderToStaticMarkup(React.createElement(StudentAnswers));
    const [script, content] = html.split("</script>");
    const schema = JSON.parse(script.split('type="application/ld+json">')[1]);
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.mainEntity).toHaveLength(4);
    for (const question of schema.mainEntity) {
      expect(content).toContain(question.name);
      expect(content).toContain(question.acceptedAnswer.text);
    }
    expect(content).toContain('href="/certificates/verify"');
  });

  it("connects the site with its publisher", () => {
    expect(generateWebsiteSchema().publisher["@id"]).toBe(generateOrganizationSchema()["@id"]);
  });

  it("counts calendar days in India across midnight", () => {
    const now = Date.parse("2026-12-26T18:25:00Z");
    expect(deadlineLabel("2026-12-26T18:29:59Z", now)).toBe("Due today");
    expect(deadlineLabel("2026-12-26T18:30:00Z", now)).toBe("Due tomorrow");
    expect(deadlineLabel("2026-12-27T18:30:00Z", now)).toBe("2 days left");
    expect(deadlineLabel("2026-12-25T18:30:00Z", now)).toBeNull();
    expect(deadlineLabel("invalid", now)).toBeNull();
  });

  it("ignores unrelated URL keys without breaking filters", () => {
    expect(normalizeDiscoveryParams({constructor:"ignore",toString:"ignore",mode:"REMOTE"})).toEqual({mode:"remote"});
  });

  it("gives page two its own canonical and excludes custom results", async () => {
    const params = Promise.resolve({category:"internships"});
    const searchParams = Promise.resolve({page:"2"});
    const listings = await category({params, searchParams});
    expect(listings.alternates?.canonical).toBe("https://www.nimblux.in/internships?page=2");
    expect((await directory({searchParams})).alternates?.canonical).toBe("https://www.nimblux.in/opportunities?page=2");
    const filtered = Promise.resolve({...(await searchParams), q:"developer"});
    expect((await category({params,searchParams:filtered})).robots).toMatchObject({index:false});
    expect((await directory({searchParams:filtered})).robots).toMatchObject({index:false});
  });
});
