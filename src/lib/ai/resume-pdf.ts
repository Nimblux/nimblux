import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { ResumeDraft, normalizeResumeDraftForRender } from "./resume-types";

function toWinAnsiSafe(input: string): string {
  return input
    .replace(/₹/g, "Rs. ")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E]/g, " ")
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
export async function generateResumePdfBytes(draft: ResumeDraft): Promise<Uint8Array> {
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

  // A4 portrait points (595.28 x 841.89)
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN_X = 46;
  const MARGIN_TOP = 46;
  const MARGIN_BOTTOM = 46;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;

  const INK = rgb(0.1, 0.11, 0.12);
  const MUTED = rgb(0.32, 0.35, 0.36);
  const ACCENT = rgb(0.55, 0.39, 0.12);
  const RULE = rgb(0.82, 0.83, 0.84);

  let page: PDFPage = doc.addPage([PAGE_W, PAGE_H]);
  let cursorY = PAGE_H - MARGIN_TOP;

  const newPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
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
      page.drawText(line, {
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
    const headingHeight = 22;
    // Orphan heading guard: never start a section unless heading + first item/lines fit cleanly
    ensureSpace(headingHeight + minimumFollowHeight);
    cursorY -= 6;
    page.drawText(toWinAnsiSafe(title.toUpperCase()), {
      x: MARGIN_X,
      y: cursorY - 10,
      size: 10,
      font: fontBold,
      color: ACCENT,
    });
    cursorY -= 14;
    page.drawLine({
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

  // 1. Summary
  if (data.summary) {
    const summaryLines = wrapLine(data.summary, fontRegular, 9.8, CONTENT_W);
    drawSectionHeading("Summary", Math.min(summaryLines.length, 2) * 13.5);
    drawTextLines(summaryLines, { font: fontRegular, size: 9.8, color: INK, lineHeight: 13.5 });
  }

  // 2. Education
  if (data.education.length > 0) {
    drawSectionHeading("Education", 42);
    for (const edu of data.education) {
      const titleText = edu.institution || edu.degree;
      const rightText = [edu.period, edu.grade].filter(Boolean).join(" | ");
      const subText = edu.institution && edu.degree ? edu.degree : "";
      const detailLines = edu.details ? wrapLine(edu.details, fontRegular, 9.4, CONTENT_W) : [];
      const blockHeight = 16 + (subText ? 13 : 0) + detailLines.length * 13 + 6;
      ensureSpace(Math.min(blockHeight, 56));

      if (titleText) {
        const rightWidth = rightText ? fontRegular.widthOfTextAtSize(toWinAnsiSafe(rightText), 9) : 0;
        const leftMax = CONTENT_W - (rightWidth ? rightWidth + 14 : 0);
        const leftLines = wrapLine(titleText, fontBold, 10.2, Math.max(120, leftMax));
        if (leftLines.length > 0) {
          page.drawText(leftLines[0], { x: MARGIN_X, y: cursorY - 10.2, size: 10.2, font: fontBold, color: INK });
          if (rightText) {
            page.drawText(toWinAnsiSafe(rightText), {
              x: PAGE_W - MARGIN_X - rightWidth,
              y: cursorY - 9.5,
              size: 9,
              font: fontRegular,
              color: MUTED,
            });
          }
          cursorY -= 14;
          if (leftLines.length > 1) {
            drawTextLines(leftLines.slice(1), { font: fontBold, size: 10.2, color: INK, lineHeight: 13.5 });
          }
        }
      }
      if (subText) {
        drawTextLines(wrapLine(subText, fontItalic, 9.5, CONTENT_W), {
          font: fontItalic,
          size: 9.5,
          color: MUTED,
          lineHeight: 13,
        });
      }
      if (detailLines.length > 0) {
        drawTextLines(detailLines, { font: fontRegular, size: 9.4, color: INK, lineHeight: 13 });
      }
      cursorY -= 5;
    }
  }

  // 3. Skills
  if (data.skillsList.length > 0) {
    const skillsLines = wrapLine(data.skillsList.join(", "), fontRegular, 9.6, CONTENT_W);
    drawSectionHeading("Skills", Math.min(skillsLines.length, 2) * 13.5);
    drawTextLines(skillsLines, { font: fontRegular, size: 9.6, color: INK, lineHeight: 13.5 });
  }

  // 4. Experience (omitted cleanly when empty)
  if (data.experience.length > 0) {
    drawSectionHeading("Experience", 48);
    for (const exp of data.experience) {
      const heading = [exp.role, exp.organization].filter(Boolean).join(" - ");
      const meta = [exp.location, exp.period].filter(Boolean).join(" | ");
      const metaWidth = meta ? fontRegular.widthOfTextAtSize(toWinAnsiSafe(meta), 9) : 0;
      const headLines = wrapLine(heading, fontBold, 10.2, Math.max(120, CONTENT_W - (metaWidth ? metaWidth + 14 : 0)));
      const firstBulletLines = exp.bulletList[0]
        ? wrapLine(`- ${exp.bulletList[0]}`, fontRegular, 9.5, CONTENT_W - 10)
        : [];
      ensureSpace(headLines.length * 14 + Math.min(2, firstBulletLines.length) * 13 + 8);

      if (headLines.length > 0) {
        page.drawText(headLines[0], { x: MARGIN_X, y: cursorY - 10.2, size: 10.2, font: fontBold, color: INK });
        if (meta) {
          page.drawText(toWinAnsiSafe(meta), {
            x: PAGE_W - MARGIN_X - metaWidth,
            y: cursorY - 9.5,
            size: 9,
            font: fontRegular,
            color: MUTED,
          });
        }
        cursorY -= 14;
        if (headLines.length > 1) {
          drawTextLines(headLines.slice(1), { font: fontBold, size: 10.2, color: INK, lineHeight: 13.5 });
        }
      }

      for (const bullet of exp.bulletList) {
        const bLines = wrapLine(bullet, fontRegular, 9.5, CONTENT_W - 14);
        if (bLines.length === 0) continue;
        ensureSpace(Math.min(bLines.length, 2) * 13);
        page.drawText("-", { x: MARGIN_X + 2, y: cursorY - 9.5, size: 9.5, font: fontBold, color: INK });
        drawTextLines(bLines, { font: fontRegular, size: 9.5, color: INK, lineHeight: 13, x: MARGIN_X + 12 });
      }
      cursorY -= 5;
    }
  }

  // 5. Projects
  if (data.projects.length > 0) {
    drawSectionHeading("Projects", 48);
    for (const proj of data.projects) {
      const heading = proj.title + (proj.techStack ? ` (${proj.techStack})` : "");
      const meta = [proj.period, proj.link].filter(Boolean).join(" | ");
      const metaWidth = meta ? fontRegular.widthOfTextAtSize(toWinAnsiSafe(meta), 8.8) : 0;
      const headLines = wrapLine(heading, fontBold, 10.2, Math.max(120, CONTENT_W - (metaWidth ? metaWidth + 14 : 0)));
      const firstBulletLines = proj.bulletList[0]
        ? wrapLine(proj.bulletList[0], fontRegular, 9.5, CONTENT_W - 14)
        : [];
      ensureSpace(headLines.length * 14 + Math.min(2, firstBulletLines.length) * 13 + 8);

      if (headLines.length > 0) {
        page.drawText(headLines[0], { x: MARGIN_X, y: cursorY - 10.2, size: 10.2, font: fontBold, color: INK });
        if (meta) {
          page.drawText(toWinAnsiSafe(meta), {
            x: PAGE_W - MARGIN_X - metaWidth,
            y: cursorY - 9.5,
            size: 8.8,
            font: fontRegular,
            color: MUTED,
          });
        }
        cursorY -= 14;
        if (headLines.length > 1) {
          drawTextLines(headLines.slice(1), { font: fontBold, size: 10.2, color: INK, lineHeight: 13.5 });
        }
      }

      for (const bullet of proj.bulletList) {
        const bLines = wrapLine(bullet, fontRegular, 9.5, CONTENT_W - 14);
        if (bLines.length === 0) continue;
        ensureSpace(Math.min(bLines.length, 2) * 13);
        page.drawText("-", { x: MARGIN_X + 2, y: cursorY - 9.5, size: 9.5, font: fontBold, color: INK });
        drawTextLines(bLines, { font: fontRegular, size: 9.5, color: INK, lineHeight: 13, x: MARGIN_X + 12 });
      }
      cursorY -= 5;
    }
  }

  // 6. Achievements & Certifications (omitted cleanly when empty)
  if (data.achievements.length > 0) {
    drawSectionHeading("Achievements & Certifications", 42);
    for (const ach of data.achievements) {
      const heading = [ach.title, ach.issuer].filter(Boolean).join(" - ");
      const rightWidth = ach.year ? fontRegular.widthOfTextAtSize(toWinAnsiSafe(ach.year), 9) : 0;
      const headLines = wrapLine(heading, fontBold, 10, Math.max(120, CONTENT_W - (rightWidth ? rightWidth + 14 : 0)));
      const detailLines = ach.details ? wrapLine(ach.details, fontRegular, 9.4, CONTENT_W) : [];
      ensureSpace(headLines.length * 14 + Math.min(2, detailLines.length) * 13 + 6);

      if (headLines.length > 0) {
        page.drawText(headLines[0], { x: MARGIN_X, y: cursorY - 10, size: 10, font: fontBold, color: INK });
        if (ach.year) {
          page.drawText(toWinAnsiSafe(ach.year), {
            x: PAGE_W - MARGIN_X - rightWidth,
            y: cursorY - 9.2,
            size: 9,
            font: fontRegular,
            color: MUTED,
          });
        }
        cursorY -= 14;
        if (headLines.length > 1) {
          drawTextLines(headLines.slice(1), { font: fontBold, size: 10, color: INK, lineHeight: 13.5 });
        }
      }
      if (detailLines.length > 0) {
        drawTextLines(detailLines, { font: fontRegular, size: 9.4, color: INK, lineHeight: 13 });
      }
      cursorY -= 4;
    }
  }

  return doc.save();
}
