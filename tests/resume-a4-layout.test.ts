import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { EMPTY_RESUME_DRAFT } from "../src/lib/ai/resume-types";
import { generateResumeLayout, generateResumePdfBytes, RESUME_A4_WIDTH, RESUME_A4_HEIGHT, RESUME_PAGE_MARGIN, ResumeTextEncodingError } from "../src/lib/ai/resume-pdf";

describe("A4 résumé layout and printable PDF parity", () => {
  it("uses true A4 portrait for every page and keeps long tokens within the printable area", async () => {
    const draft = {
      ...EMPTY_RESUME_DRAFT,
      fullName: "José Patel",
      headline: "Software Engineering Student",
      summary: "Student developing web applications and handling measurable outcomes.",
      projects: Array.from({ length: 18 }, (_, i) => ({
        id: `project-${i}`,
        title: `Project ${i + 1}`,
        techStack: "Next.js and Python",
        period: "2026",
        link: `https://example.org/${"long-url-section-".repeat(40)}`,
        bullets: "Created a prototype with verified feedback.\nAdded documented test cases.",
      })),
      achievements: [{id:"a", title:"Learning award",issuer:"Demo university",year:"2026",details:"Verified activity"}],
    };
    const layout = await generateResumeLayout(draft);
    const pdf = await PDFDocument.load(await generateResumePdfBytes(draft));
    expect(layout.width * 25.4 / 72).toBeCloseTo(210, 6);
    expect(layout.height * 25.4 / 72).toBeCloseTo(297, 6);
    expect(layout.pages.length).toBeGreaterThan(1);
    expect(pdf.getPageCount()).toBe(layout.pages.length);
    for (const page of pdf.getPages()) {
      expect(page.getWidth()).toBeCloseTo(RESUME_A4_WIDTH, 5);
      expect(page.getHeight()).toBeCloseTo(RESUME_A4_HEIGHT, 5);
    }
    for (const page of layout.pages) {
      expect(page.length).toBeGreaterThan(0);
      for (const op of page) {
        if (op.type === "text") {
          expect(op.x).toBeGreaterThanOrEqual(RESUME_PAGE_MARGIN);
          expect(op.x + op.width).toBeLessThanOrEqual(RESUME_A4_WIDTH - RESUME_PAGE_MARGIN + 0.001);
          expect(op.y).toBeGreaterThanOrEqual(RESUME_PAGE_MARGIN - 1);
          expect(op.y + op.size).toBeLessThanOrEqual(RESUME_A4_HEIGHT - RESUME_PAGE_MARGIN + 0.001);
        }
      }
      expect(page[page.length - 1].type).toBe("text");
      const last = page[page.length - 1];
      if (last.type === "text") expect(["SUMMARY", "EDUCATION", "TECHNICAL SKILLS", "PROJECTS", "EXPERIENCE", "ACHIEVEMENTS & CERTIFICATIONS"]).not.toContain(last.text);
    }
    expect(layout.pages[0].find((op) => op.type === "text" && op.text.includes("José Patel"))).toBeDefined();
  });

  it("rejects unsupported glyphs with an explicit warning instead of silently dropping personal details", async () => {
    const draft = {...EMPTY_RESUME_DRAFT, fullName: "देव कुमार"};
    await expect(generateResumeLayout(draft)).rejects.toBeInstanceOf(ResumeTextEncodingError);
    await expect(generateResumePdfBytes(draft)).rejects.toBeInstanceOf(ResumeTextEncodingError);
  });
});
