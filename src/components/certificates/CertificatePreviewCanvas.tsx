"use client";

import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { CERTIFICATE_VERIFY_URL } from "@/lib/site-origin";
import {
  BUILT_IN_TEMPLATES,
  CertificateLayoutConfig,
  PlaceholderValues,
  resolvePlaceholders,
  SignatureBlockInput,
} from "@/lib/certificates/constants";

interface CertificatePreviewCanvasProps {
  layout?: CertificateLayoutConfig | null;
  width?: number;
  height?: number;
  backgroundAsset?: string | null;
  values: PlaceholderValues;
  showPlaceholdersRaw?: boolean;
  showSampleWatermark?: boolean;
  interactiveSignatures?: SignatureBlockInput[];
  selectedSigIndex?: number | null;
  onSelectSigIndex?: (idx: number | null) => void;
  onUpdateSignatureBlock?: (idx: number, patch: Partial<SignatureBlockInput>) => void;
  className?: string;
}

export default function CertificatePreviewCanvas({
  layout,
  width = 1123,
  height = 794,
  backgroundAsset,
  values,
  showPlaceholdersRaw = false,
  showSampleWatermark = false,
  interactiveSignatures,
  selectedSigIndex = null,
  onSelectSigIndex,
  onUpdateSignatureBlock,
  className = "",
}: CertificatePreviewCanvasProps) {
  const effectiveLayout = layout || BUILT_IN_TEMPLATES[0].layout;
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragSigRef = useRef<{
    idx: number;
    mode: "move" | "resize";
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
  } | null>(null);
  const [snapGuide, setSnapGuide] = useState<{ xCenter?: boolean; yCenter?: boolean }>({});

  const qrEl = (effectiveLayout.elements || []).find((e) => e.type === "qr");
  const qrDark = qrEl?.color || "#090B0B";
  const qrLight = qrEl?.bgColor || "#FFFFFF";

  const verifyUrl =
    values.verification_url || CERTIFICATE_VERIFY_URL;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(verifyUrl, {
      width: 260,
      margin: 2,
      color: { dark: qrDark, light: qrLight },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [verifyUrl, qrDark, qrLight]);

  const handleSigPointerMove = (e: React.PointerEvent) => {
    if (!dragSigRef.current || !containerRef.current || !onUpdateSignatureBlock) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (!rect.width) return;
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;
    const { idx, mode, startClientX, startClientY, origX, origY, origW } = dragSigRef.current;
    const dx = Math.round((e.clientX - startClientX) * scaleX);
    const dy = Math.round((e.clientY - startClientY) * scaleY);

    if (mode === "move") {
      let nextX = Math.max(24, Math.min(width - origW - 24, origX + dx));
      let nextY = Math.max(24, Math.min(height - 96, origY + dy));
      const centerX = Math.round((width - origW) / 2);
      const snapX = Math.abs(nextX - centerX) <= 10;
      if (snapX) nextX = centerX;
      setSnapGuide({ xCenter: snapX });
      onUpdateSignatureBlock(idx, {
        x: nextX,
        y: nextY,
        customPosition: true,
      });
    } else {
      const nextW = Math.max(120, Math.min(360, origW + dx));
      onUpdateSignatureBlock(idx, {
        blockWidth: nextW,
        lineWidth: Math.min(nextW, Math.round(nextW * 0.85)),
      });
    }
  };

  const handleSigPointerUp = () => {
    dragSigRef.current = null;
    setSnapGuide({});
  };

  const rawBg = backgroundAsset || effectiveLayout.backgroundImage || "";
  const bgImage = showPlaceholdersRaw ? rawBg : resolvePlaceholders(rawBg, values).trim();
  const isPdfBg =
    Boolean(bgImage) &&
    (bgImage.toLowerCase().endsWith(".pdf") || bgImage.includes("/raw/upload/"));

  return (
    <div className={`w-full overflow-hidden ${className}`}>
      <div
        ref={containerRef}
        onPointerMove={handleSigPointerMove}
        onPointerUp={handleSigPointerUp}
        onPointerLeave={handleSigPointerUp}
        onClick={() => onSelectSigIndex?.(null)}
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
          .filter((el) => !el.hidden)
          .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
          .map((el) => {
            if (el.id === "verify-caption" && effectiveLayout.showQrLabel === false) {
              return null;
            }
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
                    backgroundColor: el.bgColor || "#FFFFFF",
                    transform,
                    zIndex: el.zIndex || 5,
                  }}
                  className="p-[2px] rounded-sm shadow-sm flex items-center justify-center"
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
              const fontFamily = family.startsWith("Sig")
                ? `"${family}", cursive`
                : family === "Times" || family === "Serif"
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

        {/* Center alignment guide while dragging signature blocks directly on issuance canvas */}
        {snapGuide.xCenter && (
          <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[1px] bg-[#D8B77A]/80 z-40" />
        )}

        {/* Interactive Drag & Resize Bounding Boxes for Signature Blocks */}
        {interactiveSignatures &&
          onUpdateSignatureBlock &&
          interactiveSignatures.map((sig, sIdx) => {
            if (sig.visible === false || !sig.name?.trim()) return null;
            const blockKey = sig.id || `sig-block-${sIdx}`;
            const blockElements = (effectiveLayout.elements || []).filter(
              (el) =>
                el.blockId === blockKey ||
                el.id === `sig-img-${sIdx + 1}` ||
                el.id === `sig-typed-${sIdx + 1}` ||
                el.id === `sig-line-${sIdx + 1}` ||
                el.id === `sig-name-${sIdx + 1}` ||
                el.id === `sig-desig-${sIdx + 1}` ||
                el.id === `sig-org-${sIdx + 1}`
            );
            if (blockElements.length === 0) return null;

            const minX = Math.min(...blockElements.map((b) => b.x));
            const minY = Math.min(...blockElements.map((b) => b.y));
            const maxX = Math.max(...blockElements.map((b) => b.x + b.width));
            const maxY = Math.max(...blockElements.map((b) => b.y + b.height));
            const bw = maxX - minX;
            const bh = maxY - minY;
            const isSelected = selectedSigIndex === sIdx;

            return (
              <div
                key={blockKey}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectSigIndex?.(sIdx);
                  dragSigRef.current = {
                    idx: sIdx,
                    mode: "move",
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origX: minX,
                    origY: minY,
                    origW: bw,
                  };
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSigIndex?.(sIdx);
                }}
                style={{
                  position: "absolute",
                  left: `${(minX / width) * 100}%`,
                  top: `${(minY / height) * 100}%`,
                  width: `${(bw / width) * 100}%`,
                  height: `${(bh / height) * 100}%`,
                  zIndex: 45,
                }}
                className={`cursor-move transition-colors ${
                  isSelected
                    ? "ring-2 ring-[#D8B77A] bg-[#D8B77A]/10"
                    : "hover:ring-1 hover:ring-[#D8B77A]/60"
                }`}
                title={`Drag Signatory ${sIdx + 1}: ${sig.name}`}
              >
                {isSelected && (
                  <>
                    <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-[#D8B77A] text-[#090B0B] text-[9px] font-mono font-bold whitespace-nowrap">
                      Sig {sIdx + 1} ({Math.round(minX)},{Math.round(minY)})
                    </span>
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        dragSigRef.current = {
                          idx: sIdx,
                          mode: "resize",
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          origX: minX,
                          origY: minY,
                          origW: bw,
                        };
                      }}
                      className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-[#D8B77A] border border-[#090B0B] cursor-ew-resize"
                      title="Drag horizontally to resize signature block width"
                    />
                  </>
                )}
              </div>
            );
          })}

        {showSampleWatermark && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
            <div
              className="font-mono font-bold tracking-widest uppercase text-[#B48636]/25 text-center select-none"
              style={{
                fontSize: "2.8cqw",
                transform: "rotate(-24deg)",
              }}
            >
              SAMPLE PREVIEW — NOT AN OFFICIAL CREDENTIAL
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
