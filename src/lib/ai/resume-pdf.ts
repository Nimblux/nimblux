import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { ResumeDraft, normalizeResumeDraftForRender } from "./resume-types";

// ISO A4 physical dimensions, expressed in PDF points (72 points per inch).
export const RESUME_A4_WIDTH = 210 * 72 / 25.4;
export const RESUME_A4_HEIGHT = 297 * 72 / 25.4;
export const RESUME_PAGE_MARGIN = 46;

export interface ResumeLayoutText { type: "text"; text: string; x: number; y: number; size: number; weight: "regular" | "bold" | "italic"; color: string; width: number }
export interface ResumeLayoutRule { type: "rule"; x1: number; y1: number; x2: number; y2: number; thickness: number; color: string }
export type ResumeLayoutPage = Array<ResumeLayoutText | ResumeLayoutRule>;
export type ResumeLayout = { width: number; height: number; pages: ResumeLayoutPage[] };

/** Report unsupported text rather than silently removing someone's name or achievements. */
export class ResumeTextEncodingError extends Error {
  constructor() { super("The current selectable PDF font does not support some characters. Use Latin-script text (accented letters are supported), or replace unsupported symbols before exporting."); this.name = "ResumeTextEncodingError"; }
}

function toWinAnsiSafe(input: string): string {
  return input.normalize("NFC")
    .replace(/₹/g, "Rs. ")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapLine(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = toWinAnsiSafe(text);
  if (!safe) return [];
  const words = safe.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
        current = word;
      } else {
        // Hard-break long URLs/tokens cleanly
        let chunk = "";
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a single-column PDF with real selectable Helvetica vector text,
 * empty section omission, and orphan-heading prevention across page breaks.
 */
async function buildResumeDocument(draft: ResumeDraft, renderPdf: boolean): Promise<{doc: PDFDocument; layout: ResumeLayout}> {
  const data = normalizeResumeDraftForRender(draft);
  const doc = await docInit();

  async function docInit() {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle(`${data.fullName} - Resume`);
    pdfDoc.setCreator("NIMBLUX Resume Maker");
    return pdfDoc;
  }

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await doc.embedFont(StandardFonts.HelveticaOblique);

  // A4 portrait: share the same dimensions between the preview and PDF export.
  const PAGE_W = RESUME_A4_WIDTH;
  const PAGE_H = RESUME_A4_HEIGHT;
  const MARGIN_X = RESUME_PAGE_MARGIN;
  const MARGIN_TOP = RESUME_PAGE_MARGIN;
  const MARGIN_BOTTOM = RESUME_PAGE_MARGIN;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;

  const INK = rgb(0.1, 0.11, 0.12);
  const MUTED = rgb(0.32, 0.35, 0.36);
  const ACCENT = rgb(0.55, 0.39, 0.12);
  const RULE = rgb(0.82, 0.83, 0.84);

  const layout: ResumeLayout = { width: PAGE_W, height: PAGE_H, pages: [[]] };
  let page: PDFPage | undefined = renderPdf ? doc.addPage([PAGE_W, PAGE_H]) : undefined;
  let cursorY = PAGE_H - MARGIN_TOP;
  const toCss = (color: ReturnType<typeof rgb>) =>
    `rgb(${Math.round(color.red * 255)}, ${Math.round(color.green * 255)}, ${Math.round(color.blue * 255)})`;
  const drawText = (text: string, opts: { x: number; y: number; font: PDFFont; size: number; color: ReturnType<typeof rgb> }) => {
    const { x, y, font, size, color } = opts;
    if (!text) return;
    layout.pages[layout.pages.length - 1].push({ type: "text", text, x, y, size, color: toCss(color), width: font.widthOfTextAtSize(text, size), weight: font === fontBold ? "bold" : font === fontItalic ? "italic" : "regular" });
    page?.drawText(text, opts);
  };
  const drawLine = (opts: { start: {x:number; y:number}; end: {x:number; y:number}; thickness: number; color: ReturnType<typeof rgb> }) => {
    layout.pages[layout.pages.length - 1].push({type: "rule", x1: opts.start.x, y1: opts.start.y, x2: opts.end.x, y2: opts.end.y, thickness: opts.thickness, color: toCss(opts.color)});
    page?.drawLine(opts);
  };
  // Every normalized field is checked via the same PDF font before layout.
  const stringFields = (value: unknown): string[] => typeof value === "string" ? [value] :
    value && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => k === "id" ? [] : stringFields(v)) : [];
  try {
    for (const field of stringFields(data)) fontRegular.encodeText(toWinAnsiSafe(field));
  } catch { throw new ResumeTextEncodingError(); }


  const newPage = () => {
    layout.pages.push([]);
    page = renderPdf ? doc.addPage([PAGE_W, PAGE_H]) : undefined;
    cursorY = PAGE_H - MARGIN_TOP;
  };

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < MARGIN_BOTTOM) {
      newPage();
    }
  };

  const drawTextLines = (
    lines: string[],
    opts: { font: PDFFont; size: number; color: ReturnType<typeof rgb>; lineHeight: number; x?: number }
  ) => {
    const x = opts.x ?? MARGIN_X;
    for (const line of lines) {
      ensureSpace(opts.lineHeight);
      drawText(line, {
        x,
        y: cursorY - opts.size,
        size: opts.size,
        font: opts.font,
        color: opts.color,
      });
      cursorY -= opts.lineHeight;
    }
  };

  const drawSectionHeading = (title: string, minimumFollowHeight = 46) => {
    const headingHeight = 30;
    // Orphan heading guard: never start a section unless heading + first item/lines fit cleanly
    ensureSpace(headingHeight + minimumFollowHeight);
    cursorY -= 6;
    drawText(toWinAnsiSafe(title.toUpperCase()), {
      x: MARGIN_X,
      y: cursorY - 10,
      size: 10,
      font: fontBold,
      color: ACCENT,
    });
    cursorY -= 14;
    drawLine({
      start: { x: MARGIN_X, y: cursorY },
      end: { x: PAGE_W - MARGIN_X, y: cursorY },
      thickness: 0.75,
      color: RULE,
    });
    cursorY -= 10;
  };

  // Header (Name, Headline, Contact)
  const nameLines = wrapLine(data.fullName, fontBold, 18, CONTENT_W);
  drawTextLines(nameLines, { font: fontBold, size: 18, color: INK, lineHeight: 22 });

  if (data.headline) {
    const headlineLines = wrapLine(data.headline, fontRegular, 10.5, CONTENT_W);
    drawTextLines(headlineLines, { font: fontRegular, size: 10.5, color: MUTED, lineHeight: 14 });
  }

  if (data.contactItems.length > 0) {
    const contactStr = data.contactItems.join("  |  ");
    const contactLines = wrapLine(contactStr, fontRegular, 9, CONTENT_W);
    drawTextLines(contactLines, { font: fontRegular, size: 9, color: MUTED, lineHeight: 13 });
  }

  cursorY -= 4;

  type EntryBlock = {
    heading: string;
    meta?: string;
    subtitle?: string;
    details?: string;
    bullets?: string[];
  };
  const headingStyle = {font: fontBold, size: 10.2, color: INK, lineHeight: 14};
  const metaStyle = {font: fontRegular, size: 9, color: MUTED, lineHeight: 12};
  const bodyStyle = {font: fontRegular, size: 9.6, color: INK, lineHeight: 13};
  const paragraph = (title: string, text: string) => {
    const lines = wrapLine(text, bodyStyle.font, bodyStyle.size, CONTENT_W);
    if (!lines.length) return;
    drawSectionHeading(title, Math.min(2, lines.length) * bodyStyle.lineHeight);
    drawTextLines(lines, bodyStyle);
  };

  const prepareBlock = (block: EntryBlock) => ({
    heading: wrapLine(block.heading, fontBold, headingStyle.size, CONTENT_W),
    meta: wrapLine(block.meta || "", fontRegular, metaStyle.size, CONTENT_W),
    subtitle: wrapLine(block.subtitle || "", fontItalic, 9.5, CONTENT_W),
    details: wrapLine(block.details || "", fontRegular, bodyStyle.size, CONTENT_W),
    bullets: (block.bullets || []).map((b) => wrapLine(b, fontRegular, bodyStyle.size, CONTENT_W - 14)).filter((b) => b.length),
  });
  // Use the same stack of text lines for the HTML/SVG preview and PDF. Avoid
  // competing left/right columns which can collide with long URLs or date labels.
  const drawBlocks = (title: string, entries: EntryBlock[]) => {
    const blocks = entries.map(prepareBlock).filter((b) => b.heading.length || b.meta.length || b.details.length || b.subtitle.length || b.bullets.length);
    if (!blocks.length) return;
    const minLead = (b: typeof blocks[number]) => {
      const count = b.heading.length + b.meta.length + b.subtitle.length + b.details.length + (b.bullets[0]?.length || 0);
      return Math.min(3, count) * 14 + 4;
    };
    drawSectionHeading(title, minLead(blocks[0]));
    for (const block of blocks) {
      ensureSpace(minLead(block));
      drawTextLines(block.heading, headingStyle);
      drawTextLines(block.meta, metaStyle);
      drawTextLines(block.subtitle, {font:fontItalic,size:9.5,color:MUTED,lineHeight:13});
      drawTextLines(block.details, bodyStyle);
      for (const lines of block.bullets) {
        ensureSpace(Math.min(lines.length, 2) * bodyStyle.lineHeight);
        drawText("-", {x:MARGIN_X + 2,y:cursorY - bodyStyle.size,size:bodyStyle.size,font:fontBold,color:INK});
        drawTextLines(lines, {...bodyStyle, x:MARGIN_X + 12});
      }
      cursorY -= 5;
    }
  };

  paragraph("Summary", data.summary);
  drawBlocks("Education", data.education.map((edu) => ({
    heading: edu.institution || edu.degree,
    subtitle: edu.institution && edu.degree ? edu.degree : "",
    meta: [edu.period, edu.grade].filter(Boolean).join(" | "),
    details: edu.details,
  })));
  paragraph("Technical Skills", data.skillsList.join(", "));
  drawBlocks("Experience", data.experience.map((exp) => ({
    heading: [exp.role, exp.organization].filter(Boolean).join(" - "),
    meta: [exp.location, exp.period].filter(Boolean).join(" | "),
    bullets: exp.bulletList,
  })));
  drawBlocks("Projects", data.projects.map((proj) => ({
    heading: [proj.title, proj.techStack ? `(${proj.techStack})` : ""].filter(Boolean).join(" "),
    meta: [proj.period, proj.link].filter(Boolean).join(" | "),
    bullets: proj.bulletList,
  })));
  drawBlocks("Achievements & Certifications", data.achievements.map((ach) => ({
    heading: [ach.title, ach.issuer].filter(Boolean).join(" - "),
    meta: ach.year,
    details: ach.details,
  })));

  return {doc, layout};
}

export async function generateResumeLayout(draft: ResumeDraft): Promise<ResumeLayout> {
  const { layout } = await buildResumeDocument(draft, false);
  return layout;
}

export async function generateResumePdfBytes(draft: ResumeDraft): Promise<Uint8Array> {
  const { doc } = await buildResumeDocument(draft, true);
  return doc.save();
}
