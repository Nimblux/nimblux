import QRCode from "qrcode";
import { CERTIFICATE_VERIFY_URL } from "@/lib/site-origin";
import {
  CertificateLayoutConfig,
  PlaceholderValues,
  resolvePlaceholders,
} from "./constants";

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    if (!src.startsWith("/") && !src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function resolveCssFont(family?: string): string {
  if (!family) return "'Inter', 'Noto Sans', sans-serif";
  if (family.startsWith("Sig")) return `"${family}", cursive`;
  if (family === "Times" || family === "Serif") return "Georgia, 'Noto Serif', serif";
  if (family === "Courier" || family === "Mono") return "'JetBrains Mono', monospace";
  return "'Inter', 'Noto Sans', sans-serif";
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

/**
 * Exports a canonical CertificateLayoutConfig directly to a crisp 2x print-quality PNG DataURL / Blob.
 */
export async function exportCertificateLayoutToPngBlob(params: {
  layout: CertificateLayoutConfig;
  width: number;
  height: number;
  backgroundAsset?: string | null;
  values: PlaceholderValues;
  scale?: number;
  isSample?: boolean;
}): Promise<Blob | null> {
  const scale = params.scale || 2;
  if (typeof document === "undefined") return null;

  await (document as any).fonts?.ready?.catch(() => {});

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(params.width * scale);
  canvas.height = Math.round(params.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.save();
  ctx.scale(scale, scale);

  // 1. Background Color & Image
  ctx.fillStyle = params.layout.backgroundColor || "#FFFFFF";
  ctx.fillRect(0, 0, params.width, params.height);

  const bgSrc = resolvePlaceholders(
    params.backgroundAsset || params.layout.backgroundImage || "",
    params.values
  ).trim();
  if (bgSrc && !bgSrc.toLowerCase().endsWith(".pdf")) {
    const bgImg = await loadCanvasImage(bgSrc);
    if (bgImg) {
      const fit = Math.min(params.width / bgImg.width, params.height / bgImg.height);
      const dw = bgImg.width * fit;
      const dh = bgImg.height * fit;
      ctx.drawImage(bgImg, (params.width - dw) / 2, (params.height - dh) / 2, dw, dh);
    }
  }

  // 2. Borders
  if ((params.layout.borderWidth || 0) > 0) {
    ctx.strokeStyle = params.layout.borderColor || "#D8B77A";
    ctx.lineWidth = params.layout.borderWidth;
    ctx.strokeRect(16, 16, params.width - 32, params.height - 32);
  }
  if (params.layout.innerBorderColor) {
    ctx.strokeStyle = params.layout.innerBorderColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(28, 28, params.width - 56, params.height - 56);
  }

  // 3. Elements
  const sorted = [...(params.layout.elements || [])]
    .filter((el) => !el.hidden)
    .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

  for (const el of sorted) {
    if (el.id === "verify-caption" && params.layout.showQrLabel === false) continue;
    ctx.save();
    ctx.globalAlpha = el.opacity ?? 1;
    if (el.rotation) {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      ctx.translate(cx, cy);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }

    if (el.type === "shape") {
      if (el.fillColor) {
        ctx.fillStyle = el.fillColor;
        ctx.fillRect(el.x, el.y, el.width, el.height);
      }
      if (el.borderWidth && el.borderColor) {
        ctx.strokeStyle = el.borderColor;
        ctx.lineWidth = el.borderWidth;
        ctx.strokeRect(el.x, el.y, el.width, el.height);
      }
    } else if (el.type === "qr") {
      const verifyUrl =
        resolvePlaceholders(el.content || "{{verification_url}}", params.values).trim() ||
        params.values.verification_url ||
        CERTIFICATE_VERIFY_URL;
      const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
        width: 300,
        margin: 2,
        color: { dark: el.color || "#090B0B", light: el.bgColor || "#FFFFFF" },
        errorCorrectionLevel: "M",
      });
      const qrImg = await loadCanvasImage(qrDataUrl);
      const size = Math.min(el.width, el.height);
      const qrX = el.x + (el.width - size) / 2;
      ctx.fillStyle = el.bgColor || "#FFFFFF";
      ctx.fillRect(qrX - 3, el.y - 3, size + 6, size + 6);
      if (qrImg) ctx.drawImage(qrImg, qrX, el.y, size, size);
    } else if (el.type === "image") {
      const src = resolvePlaceholders(el.src || "", params.values).trim();
      if (src) {
        const img = await loadCanvasImage(src);
        if (img) {
          let dw = el.width;
          let dh = el.height;
          let dx = el.x;
          let dy = el.y;
          if ((el.objectFit || "contain") === "contain") {
            const fit = Math.min(el.width / img.width, el.height / img.height);
            dw = img.width * fit;
            dh = img.height * fit;
            dx = el.x + (el.width - dw) / 2;
            dy = el.y + (el.height - dh) / 2;
          }
          if (el.cropZoom && el.cropZoom > 1) {
            const sw = dw * el.cropZoom;
            const sh = dh * el.cropZoom;
            dx -= (sw - dw) / 2;
            dy -= (sh - dh) / 2;
            dw = sw;
            dh = sh;
          }
          ctx.drawImage(img, dx, dy, dw, dh);
        }
      }
    } else if (el.type === "text") {
      const text = resolvePlaceholders(el.content || "", params.values).trim();
      if (text) {
        const family = resolveCssFont(el.fontFamily);
        const weight = el.fontWeight === "bold" ? "700" : "400";
        const fontSize = el.fontSize || 16;
        const lineHeight = el.lineHeight || 1.35;
        ctx.font = `${weight} ${fontSize}px ${family}`;
        ctx.fillStyle = el.color || "#111827";
        ctx.textBaseline = "top";
        const lines = wrapCanvasText(ctx, text, el.width);
        lines.forEach((line, idx) => {
          const m = ctx.measureText(line).width;
          let tx = el.x;
          if (el.textAlign === "center") tx = el.x + (el.width - m) / 2;
          else if (el.textAlign === "right") tx = el.x + el.width - m;
          ctx.fillText(line, tx, el.y + idx * fontSize * lineHeight);
        });
      }
    }

    ctx.restore();
  }

  if (params.isSample) {
    ctx.save();
    ctx.translate(params.width / 2, params.height / 2);
    ctx.rotate((-24 * Math.PI) / 180);
    ctx.font = "700 34px 'Inter', sans-serif";
    ctx.fillStyle = "rgba(180, 134, 54, 0.25)";
    ctx.textAlign = "center";
    ctx.fillText("SAMPLE PREVIEW — NOT AN OFFICIAL CREDENTIAL", 0, 0);
    ctx.restore();
  }

  ctx.restore();

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
  });
}
