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
      width: 220,
      margin: 1,
      color: { dark: "#090B0B", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [verifyUrl]);

  const bgImage = backgroundAsset || effectiveLayout.backgroundImage;

  return (
    <div className={`w-full overflow-hidden ${className}`}>
      <div
        className="relative w-full mx-auto shadow-2xl overflow-hidden select-none"
        style={{
          aspectRatio: `${width} / ${height}`,
          backgroundColor: effectiveLayout.backgroundColor || "#0B0E0D",
        }}
      >
        {bgImage && !bgImage.toLowerCase().endsWith(".pdf") && (
          <img
            src={bgImage}
            alt="Certificate Background"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
        )}

        {/* Outer Border */}
        {(effectiveLayout.borderWidth || 0) > 0 && (
          <div
            className="absolute pointer-events-none"
            style={{
              inset: `${(16 / height) * 100}% ${(16 / width) * 100}%`,
              border: `${Math.max(1, effectiveLayout.borderWidth * 0.6)}px solid ${
                effectiveLayout.borderColor || "#D8B77A"
              }`,
            }}
          />
        )}

        {/* Inner Border */}
        {effectiveLayout.innerBorderColor && (
          <div
            className="absolute pointer-events-none"
            style={{
              inset: `${(28 / height) * 100}% ${(28 / width) * 100}%`,
              border: `1px solid ${effectiveLayout.innerBorderColor}`,
            }}
          />
        )}

        {/* Elements */}
        {[...(effectiveLayout.elements || [])]
          .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
          .map((el) => {
            const leftPct = (el.x / width) * 100;
            const topPct = (el.y / height) * 100;
            const widthPct = (el.width / width) * 100;
            const heightPct = (el.height / height) * 100;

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
                      ? `${el.borderWidth}px solid ${el.borderColor || "#D8B77A"}`
                      : undefined,
                    borderRadius: el.borderRadius ? `${el.borderRadius}px` : undefined,
                    opacity: el.opacity ?? 1,
                    zIndex: el.zIndex || 1,
                  }}
                />
              );
            }

            if (el.type === "qr") {
              return (
                <div
                  key={el.id}
                  style={{
                    position: "absolute",
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                    zIndex: el.zIndex || 5,
                  }}
                  className="bg-white p-1 rounded shadow-sm flex items-center justify-center"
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

            if (el.type === "image" && el.src) {
              return (
                <img
                  key={el.id}
                  src={el.src}
                  alt={el.label || "Certificate asset"}
                  style={{
                    position: "absolute",
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                    opacity: el.opacity ?? 1,
                    zIndex: el.zIndex || 3,
                  }}
                  className="object-contain"
                />
              );
            }

            if (el.type === "text") {
              const text = showPlaceholdersRaw
                ? el.content || ""
                : resolvePlaceholders(el.content || "", values);
              const fontFamily =
                el.fontFamily === "Times"
                  ? "Georgia, 'Times New Roman', serif"
                  : el.fontFamily === "Courier"
                  ? "ui-monospace, SFMono-Regular, Menlo, monospace"
                  : "Inter, -apple-system, sans-serif";

              // Scale font size proportionally using container query / cqw fallback with clamp
              const vwRatio = ((el.fontSize || 16) / width) * 100;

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
                    fontSize: `clamp(8px, ${vwRatio.toFixed(2)}cqw, ${el.fontSize || 16}px)`,
                    fontWeight: el.fontWeight === "bold" ? 700 : 400,
                    color: el.color || "#F5F1E8",
                    textAlign: el.textAlign || "left",
                    lineHeight: el.lineHeight || 1.35,
                    letterSpacing: el.letterSpacing ? `${el.letterSpacing}px` : undefined,
                    opacity: el.opacity ?? 1,
                    zIndex: el.zIndex || 4,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {text}
                </div>
              );
            }

            return null;
          })}
      </div>
    </div>
  );
}
