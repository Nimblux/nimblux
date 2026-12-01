import { PDFDocument, rgb, StandardFonts, PDFFont } from "pdf-lib";
import QRCode from "qrcode";
import {
  BUILT_IN_TEMPLATES,
  CertificateLayoutConfig,
  PlaceholderValues,
  resolvePlaceholders,
} from "./constants";
import { computeDocumentHash, isSafeUrl } from "../security";

function hexToRgb(hex: string | undefined, fallback = { r: 0.96, g: 0.95, b: 0.91 }) {
  if (!hex || typeof hex !== "string") return rgb(fallback.r, fallback.g, fallback.b);
  const cleaned = hex.replace("#", "").trim();
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16) / 255;
    const g = parseInt(cleaned[1] + cleaned[1], 16) / 255;
    const b = parseInt(cleaned[2] + cleaned[2], 16) / 255;
    return rgb(r, g, b);
  }
  if (cleaned.length !== 6) return rgb(fallback.r, fallback.g, fallback.b);
  const r = parseInt(cleaned.slice(0, 2), 16) / 255;
  const g = parseInt(cleaned.slice(2, 4), 16) / 255;
  const b = parseInt(cleaned.slice(4, 6), 16) / 255;
  if ([r, g, b].some((n) => Number.isNaN(n))) return rgb(fallback.r, fallback.g, fallback.b);
  return rgb(r, g, b);
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(test, fontSize) <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export async function generateQrCodeDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    width: 300,
    margin: 1,
    color: { dark: "#090B0B", light: "#FFFFFF" },
    errorCorrectionLevel: "M",
  });
}

export async function generateCertificatePdf(params: {
  layout?: CertificateLayoutConfig | null;
  canvasWidth?: number;
  canvasHeight?: number;
  orientation?: "LANDSCAPE" | "PORTRAIT" | string;
  backgroundAsset?: string | null;
  values: PlaceholderValues;
}): Promise<{ pdfBytes: Uint8Array; buffer: Buffer; documentHash: string }> {
  const fallbackLayout = BUILT_IN_TEMPLATES[0].layout;
  const layout = params.layout || fallbackLayout;
  const canvasW = params.canvasWidth || 1123;
  const canvasH = params.canvasHeight || 794;

  // Standard printable A4 dimensions in PDF points (72 dpi)
  const isPortrait = params.orientation === "PORTRAIT" || canvasH > canvasW;
  const pageW = isPortrait ? 595.28 : 841.89;
  const pageH = isPortrait ? 841.89 : 595.28;

  const scaleX = pageW / canvasW;
  const scaleY = pageH / canvasH;
  const scale = Math.min(scaleX, scaleY);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(params.values.certificate_title || "NIMBLUX Certificate");
  pdfDoc.setAuthor(params.values.organization_name || "NIMBLUX");
  pdfDoc.setCreator("NIMBLUX Credential Engine");

  const page = pdfDoc.addPage([pageW, pageH]);

  // Background fill
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageW,
    height: pageH,
    color: hexToRgb(layout.backgroundColor, { r: 0.04, g: 0.05, b: 0.05 }),
  });

  // Optional background image (PNG/JPEG)
  const bgUrl = params.backgroundAsset || layout.backgroundImage;
  if (bgUrl && isSafeUrl(bgUrl) && bgUrl.startsWith("http")) {
    try {
      const imgRes = await fetch(bgUrl);
      if (imgRes.ok) {
        const bytes = new Uint8Array(await imgRes.arrayBuffer());
        const contentType = imgRes.headers.get("content-type") || "";
        const embedded = contentType.includes("png")
          ? await pdfDoc.embedPng(bytes)
          : await pdfDoc.embedJpg(bytes);
        page.drawImage(embedded, { x: 0, y: 0, width: pageW, height: pageH });
      }
    } catch {}
  }

  // Outer & inner decorative borders
  if ((layout.borderWidth || 0) > 0) {
    const bw = layout.borderWidth * scale;
    page.drawRectangle({
      x: 16 * scale,
      y: 16 * scale,
      width: pageW - 32 * scale,
      height: pageH - 32 * scale,
      borderColor: hexToRgb(layout.borderColor, { r: 0.85, g: 0.72, b: 0.48 }),
      borderWidth: bw,
    });
  }

  if (layout.innerBorderColor) {
    page.drawRectangle({
      x: 28 * scale,
      y: 28 * scale,
      width: pageW - 56 * scale,
      height: pageH - 56 * scale,
      borderColor: hexToRgb(layout.innerBorderColor),
      borderWidth: 1.2 * scale,
    });
  }

  // Embed standard PDF fonts
  const fonts = {
    Helvetica: await pdfDoc.embedFont(StandardFonts.Helvetica),
    HelveticaBold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    Times: await pdfDoc.embedFont(StandardFonts.TimesRoman),
    TimesBold: await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
    Courier: await pdfDoc.embedFont(StandardFonts.Courier),
    CourierBold: await pdfDoc.embedFont(StandardFonts.CourierBold),
  };

  const sortedElements = [...(layout.elements || [])].sort(
    (a, b) => (a.zIndex || 0) - (b.zIndex || 0)
  );

  for (const el of sortedElements) {
    const x = el.x * scaleX;
    const w = el.width * scaleX;
    const h = el.height * scaleY;
    // PDF y-axis originates at bottom-left
    const pdfTopY = pageH - el.y * scaleY;

    if (el.type === "shape") {
      page.drawRectangle({
        x,
        y: pdfTopY - h,
        width: w,
        height: h,
        color: el.fillColor ? hexToRgb(el.fillColor) : undefined,
        borderColor: el.borderColor ? hexToRgb(el.borderColor) : undefined,
        borderWidth: el.borderWidth ? el.borderWidth * scale : undefined,
        opacity: el.opacity ?? 1,
      });
      continue;
    }

    if (el.type === "qr") {
      const verifyUrl =
        resolvePlaceholders(el.content || "{{verification_url}}", params.values) ||
        params.values.verification_url ||
        "https://www.nimblux.xyz/certificates/verify";
      const qrPng = await QRCode.toBuffer(verifyUrl, {
        width: 280,
        margin: 1,
        color: { dark: "#090B0B", light: "#FFFFFF" },
        errorCorrectionLevel: "M",
      });
      const embeddedQr = await pdfDoc.embedPng(qrPng);
      const size = Math.min(w, h);
      page.drawRectangle({
        x: x - 3,
        y: pdfTopY - size - 3,
        width: size + 6,
        height: size + 6,
        color: rgb(1, 1, 1),
      });
      page.drawImage(embeddedQr, {
        x,
        y: pdfTopY - size,
        width: size,
        height: size,
      });
      continue;
    }

    if (el.type === "image" && el.src && isSafeUrl(el.src) && el.src.startsWith("http")) {
      try {
        const res = await fetch(el.src);
        if (res.ok) {
          const bytes = new Uint8Array(await res.arrayBuffer());
          const ct = res.headers.get("content-type") || "";
          const img = ct.includes("png") ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
          page.drawImage(img, { x, y: pdfTopY - h, width: w, height: h });
        }
      } catch {}
      continue;
    }

    if (el.type === "text") {
      const resolved = resolvePlaceholders(el.content || "", params.values).trim();
      if (!resolved) continue;

      const family = el.fontFamily || "Helvetica";
      const isBold = el.fontWeight === "bold";
      const font =
        family === "Times"
          ? isBold
            ? fonts.TimesBold
            : fonts.Times
          : family === "Courier"
          ? isBold
            ? fonts.CourierBold
            : fonts.Courier
          : isBold
          ? fonts.HelveticaBold
          : fonts.Helvetica;

      const fontSize = Math.max(7, (el.fontSize || 16) * scale);
      const lines = wrapText(resolved, font, fontSize, w);
      const lineStep = fontSize * (el.lineHeight || 1.35);
      const color = hexToRgb(el.color);

      lines.forEach((line, idx) => {
        const textWidth = font.widthOfTextAtSize(line, fontSize);
        let drawX = x;
        if (el.textAlign === "center") {
          drawX = x + (w - textWidth) / 2;
        } else if (el.textAlign === "right") {
          drawX = x + w - textWidth;
        }
        const drawY = pdfTopY - fontSize - idx * lineStep;
        if (drawY > 12) {
          page.drawText(line, {
            x: drawX,
            y: drawY,
            size: fontSize,
            font,
            color,
            opacity: el.opacity ?? 1,
          });
        }
      });
    }
  }

  const pdfBytes = await pdfDoc.save();
  const buffer = Buffer.from(pdfBytes);
  const documentHash = computeDocumentHash(buffer);

  return { pdfBytes, buffer, documentHash };
}
