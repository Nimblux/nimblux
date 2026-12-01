"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  BUILT_IN_TEMPLATES,
  CertificateLayoutConfig,
  PlaceholderValues,
  resolvePlaceholders,
} from "@/lib/certificates/constants";

interface CertificatePreviewCanvasProps {
  layout?: CertificateLayoutConfig | null;
  width?: number;
  height?: number;
  backgroundAsset?: string | null;
  values: PlaceholderValues;
  showPlaceholdersRaw?: boolean;
  className?: string;
}

export default function CertificatePreviewCanvas({
  layout,
  width = 1123,
  height = 794,
  backgroundAsset,
  values,
  showPlaceholdersRaw = false,
  className = "",
}: CertificatePreviewCanvasProps) {
  const effectiveLayout = layout || BUILT_IN_TEMPLATES[0].layout;
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const verifyUrl =
    values.verification_url || "https://www.nimblux.xyz/certificates/verify";

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(verifyUrl, {
      width: 260,
      margin: 2,
      color: { dark: "#090B0B", light: "#FFFFFF" },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [verifyUrl]);

  const rawBg = backgroundAsset || effectiveLayout.backgroundImage || "";
  const bgImage = showPlaceholdersRaw ? rawBg : resolvePlaceholders(rawBg, values).trim();
  const isPdfBg =
    Boolean(bgImage) &&
    (bgImage.toLowerCase().endsWith(".pdf") || bgImage.includes("/raw/upload/"));

  return (
    <div className={`w-full overflow-hidden ${className}`}>
      <div
        className="relative w-full mx-auto shadow-2xl overflow-hidden select-none rounded-sm"
        style={{
          aspectRatio: `${width} / ${height}`,
          backgroundColor: effectiveLayout.backgroundColor || "#FFFFFF",
          containerType: "inline-size",
        }}
      >
        {bgImage && isPdfBg && (
          <object
            data={`${bgImage}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`}
            type="application/pdf"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-label="Custom PDF Certificate Background"
          >
            <div className="absolute inset-0 flex items-center justify-center bg-black/10 text-[11px] font-mono text-zinc-700 p-4 text-center">
              Vector PDF background attached (embedded in generated PDF download)
            </div>
          </object>
        )}

        {bgImage && !isPdfBg && (
          <img
            src={bgImage}
            alt="Certificate Background"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
          />
        )}

        {/* Outer Border (same proportions as pdf.ts) */}
        {!isPdfBg && (effectiveLayout.borderWidth || 0) > 0 && (
          <div
            className="absolute pointer-events-none"
            style={{
              inset: `${(16 / height) * 100}% ${(16 / width) * 100}%`,
              borderWidth: `${((effectiveLayout.borderWidth || 0) / width) * 100}cqw`,
              borderStyle: "solid",
              borderColor: effectiveLayout.borderColor || "#D8B77A",
            }}
          />
        )}

        {/* Inner Border */}
        {!isPdfBg && effectiveLayout.innerBorderColor && (
          <div
            className="absolute pointer-events-none"
            style={{
              inset: `${(28 / height) * 100}% ${(28 / width) * 100}%`,
              borderWidth: `${(1.2 / width) * 100}cqw`,
              borderStyle: "solid",
              borderColor: effectiveLayout.innerBorderColor,
            }}
          />
        )}

        {/* Canonical Elements */}
        {[...(effectiveLayout.elements || [])]
          .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
          .map((el) => {
            const leftPct = (el.x / width) * 100;
            const topPct = (el.y / height) * 100;
            const widthPct = (el.width / width) * 100;
            const heightPct = (el.height / height) * 100;
            const transform = el.rotation ? `rotate(${el.rotation}deg)` : undefined;

            if (el.type === "shape") {
              return (
                <div
                  key={el.id}
                  style={{
                    position: "absolute",
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                    backgroundColor: el.fillColor || "transparent",
                    border: el.borderWidth
                      ? `${((el.borderWidth || 1) / width) * 100}cqw solid ${
                          el.borderColor || "#D8B77A"
                        }`
                      : undefined,
                    borderRadius: el.borderRadius ? `${el.borderRadius}px` : undefined,
                    opacity: el.opacity ?? 1,
                    transform,
                    zIndex: el.zIndex || 1,
                  }}
                />
              );
            }

            if (el.type === "qr") {
              const size = Math.min(el.width, el.height);
              const innerLeft = leftPct + ((el.width - size) / 2 / width) * 100;
              return (
                <div
                  key={el.id}
                  style={{
                    position: "absolute",
                    left: `${innerLeft}%`,
                    top: `${topPct}%`,
                    width: `${(size / width) * 100}%`,
                    height: `${(size / height) * 100}%`,
                    transform,
                    zIndex: el.zIndex || 5,
                  }}
                  className="bg-white p-[2px] rounded-sm shadow-sm flex items-center justify-center"
                >
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Verification QR Code"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-[8px] font-mono text-black">QR</span>
                  )}
                </div>
              );
            }

            if (el.type === "image") {
              const resolvedSrc = showPlaceholdersRaw
                ? el.src || ""
                : resolvePlaceholders(el.src || "", values).trim();
              if (!resolvedSrc) return null;

              const zoomFactor = el.cropZoom && el.cropZoom > 1 ? el.cropZoom : undefined;
              return (
                <div
                  key={el.id}
                  style={{
                    position: "absolute",
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                    opacity: el.opacity ?? 1,
                    transform,
                    zIndex: el.zIndex || 3,
                    overflow: "hidden",
                    borderRadius: el.borderRadius ? `${el.borderRadius}px` : undefined,
                  }}
                >
                  <img
                    src={resolvedSrc}
                    alt={el.label || "Certificate asset"}
                    className={`w-full h-full ${
                      el.objectFit === "cover" ? "object-cover" : "object-contain"
                    }`}
                    style={zoomFactor ? { transform: `scale(${zoomFactor})` } : undefined}
                  />
                </div>
              );
            }

            if (el.type === "text") {
              const rawText = showPlaceholdersRaw
                ? el.content || ""
                : resolvePlaceholders(el.content || "", values).trim();
              if (!rawText) return null;

              const family = el.fontFamily || "Sans";
              const fontFamily =
                family === "Times" || family === "Serif"
                  ? "Georgia, 'Noto Serif', 'Times New Roman', serif"
                  : family === "Courier" || family === "Mono"
                  ? "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace"
                  : "var(--font-inter), 'Noto Sans', -apple-system, sans-serif";

              const cqwSize = ((el.fontSize || 16) / width) * 100;
              const letterCqw = el.letterSpacing ? (el.letterSpacing / width) * 100 : 0;

              return (
                <div
                  key={el.id}
                  style={{
                    position: "absolute",
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    minHeight: `${heightPct}%`,
                    fontFamily,
                    fontSize: `${cqwSize.toFixed(3)}cqw`,
                    fontWeight: el.fontWeight === "bold" ? 700 : 400,
                    color: el.color || "#111827",
                    textAlign: el.textAlign || "left",
                    lineHeight: el.lineHeight || 1.35,
                    letterSpacing: letterCqw ? `${letterCqw.toFixed(3)}cqw` : undefined,
                    opacity: el.opacity ?? 1,
                    transform,
                    zIndex: el.zIndex || 4,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                  }}
                >
                  {rawText}
                </div>
              );
            }

            return null;
          })}
      </div>
    </div>
  );
}
