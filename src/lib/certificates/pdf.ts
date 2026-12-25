import "regenerator-runtime/runtime";
import fs from "fs";
import path from "path";
import {
  PDFDocument,
  rgb,
  StandardFonts,
  PDFFont,
  degrees,
  PDFName,
  PDFString,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";
import { CERTIFICATE_VERIFY_URL } from "@/lib/site-origin";
import {
  BUILT_IN_TEMPLATES,
  CertificateElement,
  CertificateLayoutConfig,
  PageDimensionsSpec,
  PlaceholderValues,
  resolvePageDimensions,
  resolvePlaceholders,
  SIGNATURE_HANDWRITTEN_FONTS,
} from "./constants";
import { computeDocumentHash, isSafeUrl } from "../security";
import { getSignedSignatureUrl } from "../cloudinary";

function hexToRgb(hex: string | undefined, fallback = { r: 0.09, g: 0.09, b: 0.11 }) {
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

const FONT_BYTES_CACHE = new Map<string, Uint8Array>();
const PUBLIC_ASSET_CACHE = new Map<string, Uint8Array>();

function loadFontBytesCached(fileName: string): Uint8Array | null {
  const hit = FONT_BYTES_CACHE.get(fileName);
  if (hit) return hit;
  try {
    const pathsToTry = [
      path.join(process.cwd(), "src", "assets", "fonts", fileName),
      path.join(process.cwd(), "public", "fonts", "signatures", fileName),
    ];
    for (const fullPath of pathsToTry) {
      if (fs.existsSync(fullPath)) {
        const bytes = new Uint8Array(fs.readFileSync(fullPath));
        FONT_BYTES_CACHE.set(fileName, bytes);
        return bytes;
      }
    }
  } catch {}
  return null;
}

function getCenterRotatedOrigin(
  x: number,
  yBottomLeft: number,
  w: number,
  h: number,
  angleDeg?: number
): { x: number; y: number } {
  if (!angleDeg) return { x, y: yBottomLeft };
  const theta = (-angleDeg * Math.PI) / 180;
  const cx = x + w / 2;
  const cy = yBottomLeft + h / 2;
  const dx = -w / 2;
  const dy = -h / 2;
  return {
    x: cx + dx * Math.cos(theta) - dy * Math.sin(theta),
    y: cy + dx * Math.sin(theta) + dy * Math.cos(theta),
  };
}

export async function validateSignatureImageLoadable(src: string): Promise<boolean> {
  if (!src?.trim()) return false;
  const asset = await fetchBinaryAsset(src.trim());
  if (!asset) return false;
  return isPngBytes(asset.bytes) || isJpgBytes(asset.bytes);
}

function loadPublicAssetBytes(relativePath: string): Uint8Array | null {
  const hit = PUBLIC_ASSET_CACHE.get(relativePath);
  if (hit) return hit;
  try {
    const clean = relativePath.replace(/^\/+/, "").split("?")[0];
    if (clean.includes("..")) return null;
    const fullPath = path.join(process.cwd(), "public", clean);
    if (fs.existsSync(fullPath)) {
      const bytes = new Uint8Array(fs.readFileSync(fullPath));
      PUBLIC_ASSET_CACHE.set(relativePath, bytes);
      return bytes;
    }
  } catch {}
  return null;
}

/**
 * Ensures Cloudinary image URLs return PNG bytes compatible with pdf-lib
 * even if uploaded originally as WebP, SVG, or AVIF.
 */
function normalizeImageUrlForPdf(url: string): string {
  if (
    url.includes("res.cloudinary.com") &&
    url.includes("/image/upload/") &&
    !/\/image\/upload\/[^/]*f_png/.test(url)
  ) {
    return url.replace("/image/upload/", "/image/upload/f_png,q_100/");
  }
  return url;
}

function isPngBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length > 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  );
}

function isJpgBytes(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function isPdfBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length > 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

async function fetchBinaryAsset(src: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  if (!src) return null;

  // 1. Local public asset path (e.g. /nimblux-logo-dark.png)
  if (src.startsWith("/") && !src.startsWith("//")) {
    const localBytes = loadPublicAssetBytes(src);
    if (localBytes) {
      return {
        bytes: localBytes,
        contentType: src.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png",
      };
    }
    return null;
  }

  // 2. Data URI (base64 PNG/JPEG/PDF)
  const dataMatch = src.match(/^data:([^;]+);base64,(.+)$/);
  if (dataMatch) {
    try {
      const bytes = new Uint8Array(Buffer.from(dataMatch[2], "base64"));
      return { bytes, contentType: dataMatch[1].toLowerCase() };
    } catch {
      return null;
    }
  }

  // 3. Remote HTTPS/HTTP asset
  if (!isSafeUrl(src) || !src.startsWith("http")) return null;

  // Re-sign authenticated Cloudinary assets server-side so protected signatures always resolve even if old URL token expired
  let effectiveSrc = src;
  const authMatch = src.match(/res\.cloudinary\.com\/[^/]+\/image\/authenticated\/(?:s--[^/]+--\/)?(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?$/i);
  if (authMatch && authMatch[1]) {
    const freshSigned = getSignedSignatureUrl(authMatch[1], "png", 600);
    if (freshSigned) effectiveSrc = freshSigned;
  }

  const isPdfLike = effectiveSrc.toLowerCase().endsWith(".pdf") || effectiveSrc.includes("/raw/upload/");
  const targetUrl = isPdfLike ? effectiveSrc : normalizeImageUrlForPdf(effectiveSrc);

  try {
    const res = await fetch(targetUrl, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    return { bytes, contentType };
  } catch {
    return null;
  }
}

function measureLineWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  letterSpacingPt: number
): number {
  const baseWidth = font.widthOfTextAtSize(text, fontSize);
  if (!letterSpacingPt || text.length <= 1) return baseWidth;
  return baseWidth + letterSpacingPt * (text.length - 1);
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
  letterSpacingPt = 0
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (measureLineWidth(test, font, fontSize, letterSpacingPt) <= maxWidth) {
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

function safeEncodeString(text: string, font: PDFFont): string {
  try {
    font.encodeText(text);
    return text;
  } catch {
    let out = "";
    for (const ch of Array.from(text)) {
      try {
        font.encodeText(ch);
        out += ch;
      } catch {
        out += "?";
      }
    }
    return out;
  }
}

function addClickableLinkAnnotation(
  pdfDoc: PDFDocument,
  page: ReturnType<PDFDocument["addPage"]>,
  rect: [number, number, number, number],
  url: string
) {
  if (!url || !isSafeUrl(url)) return;
  try {
    const linkAnnot = pdfDoc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: rect,
      Border: [0, 0, 0],
      A: {
        Type: "Action",
        S: "URI",
        URI: PDFString.of(url),
      },
    });
    const ref = pdfDoc.context.register(linkAnnot);
    const annots = page.node.Annots();
    if (annots) {
      annots.push(ref);
    } else {
      page.node.set(PDFName.of("Annots"), pdfDoc.context.obj([ref]));
    }
  } catch {}
}

export async function generateQrCodeDataUrl(
  url: string,
  colors?: { dark?: string; light?: string }
): Promise<string> {
  return QRCode.toDataURL(url, {
    width: 400,
    margin: 2,
    color: {
      dark: colors?.dark || "#090B0B",
      light: colors?.light || "#FFFFFF",
    },
    errorCorrectionLevel: "M",
  });
}

export async function generateCertificatePdf(params: {
  layout?: CertificateLayoutConfig | null;
  canvasWidth?: number;
  canvasHeight?: number;
  orientation?: "LANDSCAPE" | "PORTRAIT" | string;
  pagePreset?: string | null;
  backgroundAsset?: string | null;
  category?: string | null;
  isSample?: boolean;
  values: PlaceholderValues;
}): Promise<{ pdfBytes: Uint8Array; buffer: Buffer; documentHash: string; dimensions: PageDimensionsSpec }> {
  const fallbackLayout = BUILT_IN_TEMPLATES[0].layout;
  const layout = params.layout || fallbackLayout;
  const dimensions = resolvePageDimensions({
    pagePreset: params.pagePreset,
    orientation: params.orientation,
    width: params.canvasWidth,
    height: params.canvasHeight,
  });

  const canvasW = dimensions.canvasWidth;
  const canvasH = dimensions.canvasHeight;
  const pageW = dimensions.pdfWidth;
  const pageH = dimensions.pdfHeight;

  const scaleX = pageW / canvasW;
  const scaleY = pageH / canvasH;
  const scale = Math.min(scaleX, scaleY);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  // Set clean public-safe PDF metadata (never leak private recipient emails/phones)
  pdfDoc.setTitle(params.values.certificate_title || "NIMBLUX Certificate");
  pdfDoc.setSubject(
    [params.category, params.values.event_name].filter(Boolean).join(" — ") || "Official Credential"
  );
  pdfDoc.setAuthor(params.values.organization_name || "NIMBLUX");
  pdfDoc.setCreator("NIMBLUX Unified Credential Engine");
  pdfDoc.setProducer("NIMBLUX Verification Platform");
  pdfDoc.setCreationDate(new Date());

  const page = pdfDoc.addPage([pageW, pageH]);

  // 1. Background fill
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageW,
    height: pageH,
    color: hexToRgb(layout.backgroundColor, { r: 1, g: 1, b: 1 }),
  });

  // 2. Optional custom background asset (PDF vector OR PNG/JPEG/Cloudinary)
  const rawBg = params.backgroundAsset || layout.backgroundImage || "";
  const resolvedBg = resolvePlaceholders(rawBg, params.values).trim();
  let renderedPdfBg = false;
  if (resolvedBg) {
    const bgAsset = await fetchBinaryAsset(resolvedBg);
    if (bgAsset) {
      if (isPdfBytes(bgAsset.bytes) || bgAsset.contentType.includes("pdf")) {
        try {
          const [embeddedPage] = await pdfDoc.embedPdf(bgAsset.bytes, [0]);
          const ebSize = embeddedPage.size();
          const fitScale = Math.min(pageW / ebSize.width, pageH / ebSize.height);
          const drawW = ebSize.width * fitScale;
          const drawH = ebSize.height * fitScale;
          page.drawPage(embeddedPage, {
            x: (pageW - drawW) / 2,
            y: (pageH - drawH) / 2,
            width: drawW,
            height: drawH,
          });
          renderedPdfBg = true;
        } catch {}
      } else {
        try {
          const embedded = isPngBytes(bgAsset.bytes)
            ? await pdfDoc.embedPng(bgAsset.bytes)
            : isJpgBytes(bgAsset.bytes)
            ? await pdfDoc.embedJpg(bgAsset.bytes)
            : null;
          if (embedded) {
            // Preserve aspect ratio cleanly while filling page without distortion
            const imgRatio = embedded.width / embedded.height;
            const pageRatio = pageW / pageH;
            let drawW = pageW;
            let drawH = pageH;
            if (Math.abs(imgRatio - pageRatio) > 0.02) {
              const fitScale = Math.min(pageW / embedded.width, pageH / embedded.height);
              drawW = embedded.width * fitScale;
              drawH = embedded.height * fitScale;
            }
            page.drawImage(embedded, {
              x: (pageW - drawW) / 2,
              y: (pageH - drawH) / 2,
              width: drawW,
              height: drawH,
            });
          }
        } catch {}
      }
    }
  }

  // Only draw procedural outer/inner border when borderWidth > 0 (custom backgrounds typically set borderWidth = 0)
  if (!renderedPdfBg && (layout.borderWidth || 0) > 0) {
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

  if (!renderedPdfBg && layout.innerBorderColor) {
    page.drawRectangle({
      x: 28 * scale,
      y: 28 * scale,
      width: pageW - 56 * scale,
      height: pageH - 56 * scale,
      borderColor: hexToRgb(layout.innerBorderColor),
      borderWidth: 1.2 * scale,
    });
  }

  // 3. Embed bundled OFL Unicode TTF fonts via fontkit, falling back cleanly if unavailable
  const embedWithFallback = async (
    ttfFile: string,
    stdFont: StandardFonts
  ): Promise<PDFFont> => {
    const bytes = loadFontBytesCached(ttfFile);
    if (bytes) {
      try {
        return await pdfDoc.embedFont(bytes, { subset: false });
      } catch {}
    }
    return pdfDoc.embedFont(stdFont);
  };

  const fonts = {
    Sans: await embedWithFallback("NotoSans-Regular.ttf", StandardFonts.Helvetica),
    SansBold: await embedWithFallback("NotoSans-Bold.ttf", StandardFonts.HelveticaBold),
    Serif: await embedWithFallback("NotoSerif-Regular.ttf", StandardFonts.TimesRoman),
    SerifBold: await embedWithFallback("NotoSerif-Bold.ttf", StandardFonts.TimesRomanBold),
    Mono: await embedWithFallback("JetBrainsMono-Regular.ttf", StandardFonts.Courier),
    MonoBold: await embedWithFallback("JetBrainsMono-Bold.ttf", StandardFonts.CourierBold),
  };

  let devanagariFont: PDFFont | null = null;
  const getDevanagariFont = async () => {
    if (devanagariFont) return devanagariFont;
    const bytes = loadFontBytesCached("NotoSansDevanagari-Regular.ttf");
    if (bytes) {
      try {
        devanagariFont = await pdfDoc.embedFont(bytes, { subset: false });
        return devanagariFont;
      } catch {}
    }
    return null;
  };

  const customSigFonts = new Map<string, PDFFont>();
  const getHandwrittenFont = async (fontId: string): Promise<PDFFont | null> => {
    if (customSigFonts.has(fontId)) return customSigFonts.get(fontId)!;
    const spec = SIGNATURE_HANDWRITTEN_FONTS.find((f) => f.id === fontId);
    if (!spec) return null;
    const bytes = loadFontBytesCached(spec.ttfFile);
    if (!bytes) return null;
    try {
      const embedded = await pdfDoc.embedFont(bytes, { subset: false });
      customSigFonts.set(fontId, embedded);
      return embedded;
    } catch {
      return null;
    }
  };

  const resolveFontForElement = async (
    el: CertificateElement,
    textValue: string
  ): Promise<PDFFont> => {
    // Multilingual Devanagari auto-routing so Hindi/Sanskrit recipient names render crisply
    if (/[\u0900-\u097F]/.test(textValue)) {
      const dev = await getDevanagariFont();
      if (dev) return dev;
    }

    const family = el.fontFamily || "Sans";
    if (family.startsWith("Sig")) {
      const sigFont = await getHandwrittenFont(family);
      if (sigFont) return sigFont;
    }
    const isBold = el.fontWeight === "bold";
    if (family === "Times" || family === "Serif") {
      return isBold ? fonts.SerifBold : fonts.Serif;
    }
    if (family === "Courier" || family === "Mono") {
      return isBold ? fonts.MonoBold : fonts.Mono;
    }
    return isBold ? fonts.SansBold : fonts.Sans;
  };

  const sortedElements = [...(layout.elements || [])]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

  for (const el of sortedElements) {
    if (el.id === "verify-caption" && layout.showQrLabel === false) continue;

    const x = el.x * scaleX;
    const w = el.width * scaleX;
    const h = el.height * scaleY;
    const pdfTopY = pageH - el.y * scaleY;
    const rotateAngle = el.rotation ? degrees(-el.rotation) : undefined;

    if (el.type === "shape") {
      const shapeOrigin = getCenterRotatedOrigin(x, pdfTopY - h, w, h, el.rotation);
      page.drawRectangle({
        x: shapeOrigin.x,
        y: shapeOrigin.y,
        width: w,
        height: h,
        color: el.fillColor ? hexToRgb(el.fillColor) : undefined,
        borderColor: el.borderColor ? hexToRgb(el.borderColor) : undefined,
        borderWidth: el.borderWidth ? el.borderWidth * scale : undefined,
        opacity: el.opacity ?? 1,
        rotate: rotateAngle,
      });
      continue;
    }

    if (el.type === "qr") {
      const verifyUrl =
        resolvePlaceholders(el.content || "{{verification_url}}", params.values).trim() ||
        params.values.verification_url ||
        CERTIFICATE_VERIFY_URL;
      const qrDark = el.color || "#090B0B";
      const qrLight = el.bgColor || "#FFFFFF";
      const qrPng = await QRCode.toBuffer(verifyUrl, {
        width: 400,
        margin: 2,
        color: { dark: qrDark, light: qrLight },
        errorCorrectionLevel: "M",
      });
      const embeddedQr = await pdfDoc.embedPng(qrPng);
      const size = Math.min(w, h);
      const qrX = x + (w - size) / 2;
      const qrY = pdfTopY - size;
      page.drawRectangle({
        x: qrX - 3,
        y: qrY - 3,
        width: size + 6,
        height: size + 6,
        color: hexToRgb(qrLight, { r: 1, g: 1, b: 1 }),
      });
      page.drawImage(embeddedQr, {
        x: qrX,
        y: qrY,
        width: size,
        height: size,
      });
      // Clickable PDF hyperlink annotation over the QR block
      addClickableLinkAnnotation(pdfDoc, page, [qrX, qrY, qrX + size, qrY + size], verifyUrl);
      continue;
    }

    if (el.type === "image") {
      const resolvedSrc = resolvePlaceholders(el.src || "", params.values).trim();
      if (!resolvedSrc) continue;
      const asset = await fetchBinaryAsset(resolvedSrc);
      if (!asset) continue;
      try {
        const img = isPngBytes(asset.bytes)
          ? await pdfDoc.embedPng(asset.bytes)
          : isJpgBytes(asset.bytes)
          ? await pdfDoc.embedJpg(asset.bytes)
          : null;
        if (!img) continue;

        let drawW = w;
        let drawH = h;
        let drawX = x;
        let drawY = pdfTopY - h;

        if ((el.objectFit || "contain") === "contain") {
          const fit = Math.min(w / img.width, h / img.height);
          drawW = img.width * fit;
          drawH = img.height * fit;
          drawX = x + (w - drawW) / 2;
          drawY = pdfTopY - h + (h - drawH) / 2;
        }

        if (el.cropZoom && el.cropZoom > 1) {
          const scaledW = drawW * el.cropZoom;
          const scaledH = drawH * el.cropZoom;
          drawX -= (scaledW - drawW) / 2;
          drawY -= (scaledH - drawH) / 2;
          drawW = scaledW;
          drawH = scaledH;
        }

        const imgOrigin = getCenterRotatedOrigin(drawX, drawY, drawW, drawH, el.rotation);
        page.drawImage(img, {
          x: imgOrigin.x,
          y: imgOrigin.y,
          width: drawW,
          height: drawH,
          opacity: el.opacity ?? 1,
          rotate: rotateAngle,
        });
      } catch {}
      continue;
    }

    if (el.type === "text") {
      const resolved = resolvePlaceholders(el.content || "", params.values).trim();
      if (!resolved) continue;

      const font = await resolveFontForElement(el, resolved);
      const safeText = safeEncodeString(resolved, font);
      const baseFontSize = Math.max(7, (el.fontSize || 16) * scale);
      const minFontSize = Math.max(6, (el.minFontSize || Math.min(12, el.fontSize || 12)) * scale);
      const letterSpacingPt = (el.letterSpacing || 0) * scale;
      const lineHeightFactor = el.lineHeight || 1.35;

      let chosenFontSize = baseFontSize;
      let lines = wrapText(safeText, font, chosenFontSize, w, letterSpacingPt);

      // Auto-fit long names or statements cleanly inside the element bounding box
      while (chosenFontSize > minFontSize) {
        const totalTextHeight = lines.length * chosenFontSize * lineHeightFactor;
        const maxSingleLineWidth = Math.max(
          ...lines.map((l) => measureLineWidth(l, font, chosenFontSize, letterSpacingPt)),
          0
        );
        if (totalTextHeight <= h * 1.15 && maxSingleLineWidth <= w * 1.01) {
          break;
        }
        chosenFontSize = Math.max(minFontSize, chosenFontSize - 1);
        lines = wrapText(safeText, font, chosenFontSize, w, letterSpacingPt);
        if (chosenFontSize === minFontSize) break;
      }

      const lineStep = chosenFontSize * lineHeightFactor;
      const topLeadingOffset = Math.max(0, (lineStep - chosenFontSize) / 2);
      const color = hexToRgb(el.color);

      lines.forEach((line, idx) => {
        const textWidth = measureLineWidth(line, font, chosenFontSize, letterSpacingPt);
        let drawX = x;
        if (el.textAlign === "center") {
          drawX = x + (w - textWidth) / 2;
        } else if (el.textAlign === "right") {
          drawX = x + w - textWidth;
        }
        const drawY = pdfTopY - chosenFontSize * 0.86 - topLeadingOffset - idx * lineStep;
        if (drawY > 8) {
          const textOrigin = getCenterRotatedOrigin(
            drawX,
            drawY,
            textWidth,
            chosenFontSize * 0.78,
            el.rotation
          );
          if (letterSpacingPt > 0.2) {
            let cursorX = el.rotation ? textOrigin.x : drawX;
            const cursorY = el.rotation ? textOrigin.y : drawY;
            for (const ch of Array.from(line)) {
              page.drawText(ch, {
                x: cursorX,
                y: cursorY,
                size: chosenFontSize,
                font,
                color,
                opacity: el.opacity ?? 1,
                rotate: rotateAngle,
              });
              cursorX += font.widthOfTextAtSize(ch, chosenFontSize) + letterSpacingPt;
            }
          } else {
            page.drawText(line, {
              x: textOrigin.x,
              y: textOrigin.y,
              size: chosenFontSize,
              font,
              color,
              opacity: el.opacity ?? 1,
              rotate: rotateAngle,
            });
          }
        }
      });

      // Attach clickable PDF verification URI annotation if element defines href
      if (el.href) {
        const resolvedHref = resolvePlaceholders(el.href, params.values).trim();
        if (resolvedHref) {
          addClickableLinkAnnotation(
            pdfDoc,
            page,
            [x, pdfTopY - h, x + w, pdfTopY],
            resolvedHref
          );
        }
      }
    }
  }

  if (params.isSample) {
    page.drawText("SAMPLE PREVIEW — NOT AN OFFICIAL CREDENTIAL", {
      x: pageW * 0.14,
      y: pageH * 0.28,
      size: Math.max(22, Math.round(pageW * 0.032)),
      font: fonts.SansBold,
      color: rgb(0.7, 0.55, 0.25),
      opacity: 0.22,
      rotate: degrees(28),
    });
  }

  const pdfBytes = await pdfDoc.save();
  const buffer = Buffer.from(pdfBytes);
  const documentHash = computeDocumentHash(buffer);

  return { pdfBytes, buffer, documentHash, dimensions };
}
