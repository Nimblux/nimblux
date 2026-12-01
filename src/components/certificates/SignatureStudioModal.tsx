"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  X,
  Upload,
  PenTool,
  Eraser,
  Undo2,
  Redo2,
  Sparkles,
  Crop,
  CheckCircle2,
  AlertTriangle,
  Type,
  FileText,
} from "lucide-react";
import {
  findNonTransparentBounds,
  removeLightBackgroundRgba,
} from "@/lib/certificates/signature-canvas";
import {
  SIGNATURE_HANDWRITTEN_FONTS,
  SignatureFontId,
  SignatureMode,
} from "@/lib/certificates/constants";

export interface TypedSignatureConfig {
  typedText: string;
  typedFont: SignatureFontId;
  typedFontSize: number;
  typedColor: string;
  typedLetterSpacing: number;
  typedRotation: number;
  typedOpacity: number;
  width: number;
  height: number;
}

export interface SavedSignatureAsset {
  id: string;
  name: string;
  type: string;
  url: string;
  publicId?: string | null;
  width?: number | null;
  height?: number | null;
  format?: string | null;
  signatureMode?: SignatureMode | string | null;
  typedConfig?: string | null;
  signatoryName?: string | null;
  signatoryDesignation?: string | null;
  signatoryOrg?: string | null;
  visibility: string;
  isActive: boolean;
  isArchived?: boolean;
  version: number;
  uploadedBy?: string;
  uploader?: { id: string; name: string; organizationName?: string | null };
  createdAt?: string;
  updatedAt?: string;
}

interface SignatureStudioModalProps {
  open: boolean;
  isAdmin: boolean;
  replacingAsset?: SavedSignatureAsset | null;
  initialMode?: "upload" | "draw" | "type" | "text_only";
  onClose: () => void;
  onSaved: (asset: SavedSignatureAsset) => void;
}

interface Stroke {
  color: string;
  thickness: number;
  points: Array<{ x: number; y: number; pressure?: number }>;
}

const ROLE_PRESETS = [
  "Founder & CEO",
  "Head of Department",
  "Principal",
  "Head of Organising Committee",
  "Event Coordinator",
  "Program Organizer",
  "Judge",
  "Mentor",
  "Authorized Signatory",
];

const PEN_COLORS = [
  { label: "Obsidian Ink", hex: "#090B0B" },
  { label: "Executive Navy", hex: "#1E3A8A" },
  { label: "Bronze Gold", hex: "#9A6B21" },
  { label: "Charcoal", hex: "#374151" },
  { label: "White Ink (Dark Certs)", hex: "#FFFFFF" },
];

export default function SignatureStudioModal({
  open,
  isAdmin,
  replacingAsset = null,
  initialMode,
  onClose,
  onSaved,
}: SignatureStudioModalProps) {
  const [mode, setMode] = useState<"upload" | "draw" | "type" | "text_only">(initialMode || "upload");

  // Upload processing state
  const [dragActive, setDragActive] = useState(false);
  const [rawImageEl, setRawImageEl] = useState<HTMLImageElement | null>(null);
  const [rawSvgFile, setRawSvgFile] = useState<File | null>(null);
  const [removeBg, setRemoveBg] = useState(true);
  const [bgThreshold, setBgThreshold] = useState(224);
  const [autoTrim, setAutoTrim] = useState(true);
  const [cropTop, setCropTop] = useState(0);
  const [cropBottom, setCropBottom] = useState(0);
  const [cropLeft, setCropLeft] = useState(0);
  const [cropRight, setCropRight] = useState(0);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [qualityWarning, setQualityWarning] = useState("");

  // Draw pad state (with full Undo + Redo stack & preview toggle)
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redoStrokes, setRedoStrokes] = useState<Stroke[]>([]);
  const [drawPreviewUrl, setDrawPreviewUrl] = useState<string>("");
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [penColor, setPenColor] = useState("#090B0B");
  const [penThickness, setPenThickness] = useState(3);

  // Type signature state (8 bundled handwritten fonts)
  const [typedText, setTypedText] = useState("");
  const [typedFont, setTypedFont] = useState<SignatureFontId>("SigGreatVibes");
  const [typedFontSize, setTypedFontSize] = useState(34);
  const [typedColor, setTypedColor] = useState("#090B0B");
  const [typedLetterSpacing, setTypedLetterSpacing] = useState(0.5);
  const [typedRotation, setTypedRotation] = useState(-2);
  const [typedOpacity, setTypedOpacity] = useState(1);
  const [typedBoxWidth, setTypedBoxWidth] = useState(180);
  const [typedBoxHeight, setTypedBoxHeight] = useState(54);
  const [typedAuthConfirmed, setTypedAuthConfirmed] = useState(false);

  // Metadata & permissions state
  const [name, setName] = useState(replacingAsset?.name || "");
  const [signatoryName, setSignatoryName] = useState(replacingAsset?.signatoryName || "");
  const [signatoryDesignation, setSignatoryDesignation] = useState(
    replacingAsset?.signatoryDesignation || "Authorized Signatory"
  );
  const [signatoryOrg, setSignatoryOrg] = useState(replacingAsset?.signatoryOrg || "NIMBLUX");
  const [visibility, setVisibility] = useState<string>(
    replacingAsset?.visibility || (isAdmin ? "ADMIN_ONLY" : "PRIVATE")
  );
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (replacingAsset) {
      setName(replacingAsset.name);
      setSignatoryName(replacingAsset.signatoryName || "");
      setSignatoryDesignation(replacingAsset.signatoryDesignation || "Authorized Signatory");
      setSignatoryOrg(replacingAsset.signatoryOrg || "NIMBLUX");
      setVisibility(replacingAsset.visibility);
      const m = (replacingAsset.signatureMode || "UPLOAD").toLowerCase();
      if (m === "type") setMode("type");
      else if (m === "draw") setMode("draw");
      else if (m === "text_only") setMode("text_only");
      else setMode("upload");

      if (replacingAsset.typedConfig) {
        try {
          const cfg = JSON.parse(replacingAsset.typedConfig) as Partial<TypedSignatureConfig>;
          if (cfg.typedText) setTypedText(cfg.typedText);
          if (cfg.typedFont) setTypedFont(cfg.typedFont);
          if (cfg.typedFontSize) setTypedFontSize(cfg.typedFontSize);
          if (cfg.typedColor) setTypedColor(cfg.typedColor);
          if (cfg.typedLetterSpacing !== undefined) setTypedLetterSpacing(cfg.typedLetterSpacing);
          if (cfg.typedRotation !== undefined) setTypedRotation(cfg.typedRotation);
          if (cfg.typedOpacity !== undefined) setTypedOpacity(cfg.typedOpacity);
          if (cfg.width) setTypedBoxWidth(cfg.width);
          if (cfg.height) setTypedBoxHeight(cfg.height);
          setTypedAuthConfirmed(true);
        } catch {}
      }
    } else {
      setMode(initialMode || "upload");
      setName("");
      setSignatoryName("");
      setSignatoryDesignation("Authorized Signatory");
      setSignatoryOrg("NIMBLUX");
      setVisibility(isAdmin ? "ADMIN_ONLY" : "PRIVATE");
      setTypedText("");
      setTypedAuthConfirmed(false);
      setStrokes([]);
      setRedoStrokes([]);
      setDrawPreviewUrl("");
    }
    setError("");
    setQualityWarning("");
    setUploadProgress(0);
  }, [replacingAsset, initialMode, isAdmin, open]);

  // Process uploaded raster image with white-background removal & cropping
  useEffect(() => {
    if (!rawImageEl) return;
    const w = rawImageEl.naturalWidth || rawImageEl.width;
    const h = rawImageEl.naturalHeight || rawImageEl.height;
    if (!w || !h) return;

    const sx = Math.round((cropLeft / 100) * w);
    const sy = Math.round((cropTop / 100) * h);
    const ex = Math.max(sx + 10, Math.round(((100 - cropRight) / 100) * w));
    const ey = Math.max(sy + 10, Math.round(((100 - cropBottom) / 100) * h));
    const cw = ex - sx;
    const ch = ey - sy;

    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(rawImageEl, sx, sy, cw, ch, 0, 0, cw, ch);

    const imgData = ctx.getImageData(0, 0, cw, ch);
    if (removeBg) {
      removeLightBackgroundRgba(imgData.data, bgThreshold, 28);
      ctx.putImageData(imgData, 0, 0);
    }

    if (autoTrim) {
      const bounds = findNonTransparentBounds(imgData.data, cw, ch, 8);
      if (bounds.width >= 10 && bounds.height >= 10) {
        const trimmed = document.createElement("canvas");
        trimmed.width = bounds.width;
        trimmed.height = bounds.height;
        const tCtx = trimmed.getContext("2d");
        if (tCtx) {
          tCtx.drawImage(
            canvas,
            bounds.x,
            bounds.y,
            bounds.width,
            bounds.height,
            0,
            0,
            bounds.width,
            bounds.height
          );
          setPreviewDataUrl(trimmed.toDataURL("image/png"));
          return;
        }
      }
    }

    setPreviewDataUrl(canvas.toDataURL("image/png"));
  }, [rawImageEl, removeBg, bgThreshold, autoTrim, cropTop, cropBottom, cropLeft, cropRight]);

  // Redraw vector strokes onto Draw Canvas
  const renderStrokesToCanvas = useCallback(
    (strokeList: Stroke[], canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (const s of strokeList) {
        if (s.points.length === 0) continue;
        ctx.strokeStyle = s.color;
        ctx.fillStyle = s.color;
        if (s.points.length === 1) {
          ctx.beginPath();
          ctx.arc(s.points[0].x, s.points[0].y, s.thickness / 2, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) {
          const prev = s.points[i - 1];
          const curr = s.points[i];
          const midX = (prev.x + curr.x) / 2;
          const midY = (prev.y + curr.y) / 2;
          ctx.lineWidth = s.thickness * (curr.pressure ? 0.65 + curr.pressure * 0.7 : 1);
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        }
        ctx.stroke();
      }
    },
    []
  );

  useEffect(() => {
    if (mode !== "draw" || !drawCanvasRef.current) return;
    renderStrokesToCanvas(strokes, drawCanvasRef.current);
  }, [strokes, mode, renderStrokesToCanvas]);

  const handleFileSelected = (file: File) => {
    setError("");
    setQualityWarning("");
    setRawSvgFile(null);

    const allowed = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp", "image/svg+xml"]);
    if (!allowed.has(file.type.toLowerCase())) {
      setError("Unsupported format. Upload PNG, JPG, JPEG, WebP, or SVG.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Signature file exceeds 5MB limit.");
      return;
    }

    if (!name.trim()) {
      setName(file.name.replace(/\.[^.]+$/, ""));
    }

    if (file.type.toLowerCase() === "image/svg+xml") {
      setRawSvgFile(file);
      setRawImageEl(null);
      const url = URL.createObjectURL(file);
      setPreviewDataUrl(url);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth < 120 || img.naturalHeight < 30) {
          setQualityWarning(
            `Low resolution (${img.naturalWidth}×${img.naturalHeight}px). Use >= 300px wide for sharpest PDF print quality.`
          );
        }
        setRawImageEl(img);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      pressure: e.pressure && e.pressure > 0 ? e.pressure : 0.5,
    };
  };

  const handleDrawPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    const stroke: Stroke = { color: penColor, thickness: penThickness, points: [pt] };
    activeStrokeRef.current = stroke;
    setRedoStrokes([]);
    setDrawPreviewUrl("");
    setStrokes((prev) => [...prev, stroke]);
  };

  const handleDrawPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current || !drawCanvasRef.current) return;
    const pt = getCanvasPoint(e);
    activeStrokeRef.current.points.push(pt);
    const updated = [...strokes.slice(0, -1), { ...activeStrokeRef.current }];
    renderStrokesToCanvas(updated, drawCanvasRef.current);
  };

  const handleDrawPointerUp = () => {
    if (!activeStrokeRef.current) return;
    const finished = { ...activeStrokeRef.current };
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev.slice(0, -1), finished]);
  };

  const exportDrawnTransparentPng = (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const canvas = drawCanvasRef.current;
      if (!canvas || strokes.length === 0) return resolve(null);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);

      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const bounds = findNonTransparentBounds(data, canvas.width, canvas.height, 12);

      const outCanvas = document.createElement("canvas");
      outCanvas.width = Math.max(120, bounds.width);
      outCanvas.height = Math.max(40, bounds.height);
      const outCtx = outCanvas.getContext("2d");
      if (!outCtx) return resolve(null);

      outCtx.drawImage(
        canvas,
        bounds.x,
        bounds.y,
        bounds.width,
        bounds.height,
        0,
        0,
        bounds.width,
        bounds.height
      );
      outCanvas.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  const uploadBlobWithProgress = (file: Blob, fileName: string): Promise<any> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const fd = new FormData();
      fd.append("file", file, fileName);
      fd.append("assetType", "SIGNATURE");

      xhr.open("POST", "/api/certificates/assets/upload");
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          setUploadProgress(Math.round((ev.loaded / ev.total) * 90));
        }
      };
      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300) {
            setUploadProgress(100);
            resolve(json);
          } else {
            reject(new Error(json.error || "Upload failed"));
          }
        } catch {
          reject(new Error("Invalid server upload response"));
        }
      };
      xhr.onerror = () => reject(new Error("Network error during upload"));
      xhr.send(fd);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!signatoryName.trim()) {
      setError("Signatory name is required.");
      return;
    }

    if (mode === "type") {
      if (!(typedText.trim() || signatoryName.trim())) {
        setError("Enter text for your handwritten signature.");
        return;
      }
      if (!typedAuthConfirmed) {
        setError("Confirm authorization before creating a typed signature.");
        return;
      }
    }

    setSaving(true);
    setUploadProgress(10);
    try {
      let uploadResult: any = null;
      let serializedTypedConfig: string | null = null;
      const dbSignatureMode: SignatureMode =
        mode === "draw"
          ? "DRAW"
          : mode === "type"
          ? "TYPE"
          : mode === "text_only"
          ? "TEXT_ONLY"
          : "UPLOAD";

      if (mode === "draw") {
        const blob = await exportDrawnTransparentPng();
        if (!blob) {
          setError("Please draw a signature before saving.");
          setSaving(false);
          return;
        }
        uploadResult = await uploadBlobWithProgress(blob, "drawn-signature.png");
      } else if (mode === "type") {
        const cfg: TypedSignatureConfig = {
          typedText: typedText.trim() || signatoryName.trim(),
          typedFont,
          typedFontSize,
          typedColor,
          typedLetterSpacing,
          typedRotation,
          typedOpacity,
          width: typedBoxWidth,
          height: typedBoxHeight,
        };
        serializedTypedConfig = JSON.stringify(cfg);
      } else if (mode === "text_only") {
        // Text-only credential block without graphical asset
      } else if (rawSvgFile) {
        uploadResult = await uploadBlobWithProgress(rawSvgFile, rawSvgFile.name);
      } else if (previewDataUrl) {
        const res = await fetch(previewDataUrl);
        const blob = await res.blob();
        uploadResult = await uploadBlobWithProgress(blob, "processed-signature.png");
      } else if (!replacingAsset) {
        setError("Please upload, draw, type, or choose text-only signature mode.");
        setSaving(false);
        return;
      }

      const finalName = name.trim() || `${signatoryName.trim()} Signature`;

      if (replacingAsset) {
        const patchRes = await fetch(`/api/certificates/assets/${replacingAsset.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: finalName,
            signatureMode: dbSignatureMode,
            typedConfig: serializedTypedConfig,
            signatoryName: signatoryName.trim(),
            signatoryDesignation: signatoryDesignation.trim(),
            signatoryOrg: signatoryOrg.trim(),
            visibility: isAdmin ? visibility : undefined,
            ...(uploadResult
              ? {
                  url: uploadResult.url,
                  publicId: uploadResult.publicId,
                  width: uploadResult.width,
                  height: uploadResult.height,
                  format: uploadResult.format,
                }
              : {}),
          }),
        });
        const d = await patchRes.json();
        if (!patchRes.ok) throw new Error(d.error || "Failed to update signature");
        onSaved(d.asset);
      } else {
        const createRes = await fetch("/api/certificates/assets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: finalName,
            type: "SIGNATURE",
            signatureMode: dbSignatureMode,
            typedConfig: serializedTypedConfig,
            url: uploadResult?.url || "",
            publicId: uploadResult?.publicId || null,
            width: uploadResult?.width || (mode === "type" ? typedBoxWidth : null),
            height: uploadResult?.height || (mode === "type" ? typedBoxHeight : null),
            format: uploadResult?.format || (mode === "type" ? "font" : mode === "text_only" ? "text" : "png"),
            signatoryName: signatoryName.trim(),
            signatoryDesignation: signatoryDesignation.trim(),
            signatoryOrg: signatoryOrg.trim(),
            visibility: isAdmin ? visibility : "PRIVATE",
            isProtected: true,
          }),
        });
        const d = await createRes.json();
        if (!createRes.ok) throw new Error(d.error || "Failed to save signature to library");
        onSaved(d.asset);
      }
    } catch (err: any) {
      setError(err.message || "Failed to save signature.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-[#111615] border border-white/[0.12] p-6 space-y-5 my-8 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2 className="text-base font-bold text-[#F5F1E8]">
              {replacingAsset ? `Replace / Edit Signature — ${replacingAsset.name}` : "Signature Upload & Draw Studio"}
            </h2>
            <p className="text-[11px] text-[#A9AAA5] mt-0.5">
              Upload transparent PNG/JPG/WebP/SVG with automatic paper-background removal, or draw directly with mouse, touch, or stylus.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-[#090B0B] text-[#A9AAA5] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4-Mode Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#090B0B] p-1 rounded-xl">
          {[
            { id: "upload", label: "Upload Image", icon: Upload },
            { id: "draw", label: "Draw Pad", icon: PenTool },
            { id: "type", label: "Type Signature", icon: Type },
            { id: "text_only", label: "Text Only", icon: FileText },
          ].map((tabItem) => {
            const Icon = tabItem.icon;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setMode(tabItem.id as any)}
                className={`py-2 px-2 rounded-lg flex items-center justify-center space-x-1.5 font-semibold transition-colors ${
                  mode === tabItem.id ? "bg-[#D8B77A] text-[#090B0B]" : "text-[#A9AAA5] hover:text-[#F5F1E8]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tabItem.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "upload" ? (
            <div className="space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFileSelected(f);
                }}
                className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                  dragActive
                    ? "border-[#D8B77A] bg-[#D8B77A]/10"
                    : "border-white/[0.15] bg-[#090B0B]"
                }`}
              >
                <label className="cursor-pointer block space-y-1.5">
                  <Upload className="w-6 h-6 text-[#D8B77A] mx-auto" />
                  <div className="font-semibold text-[#F5F1E8]">
                    Drag & drop signature image or click to browse
                  </div>
                  <div className="text-[11px] text-[#7E807B]">
                    Supports PNG (transparent), JPG/JPEG, WebP, and sanitized SVG (max 5MB)
                  </div>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileSelected(f);
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {rawImageEl && (
                <div className="p-3 rounded-xl bg-[#090B0B] border border-white/[0.08] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center space-x-2 text-[#F5F1E8]">
                      <input
                        type="checkbox"
                        checked={removeBg}
                        onChange={(e) => setRemoveBg(e.target.checked)}
                      />
                      <Sparkles className="w-3.5 h-3.5 text-[#D8B77A]" />
                      <span>Remove White / Paper Background</span>
                    </label>

                    <label className="flex items-center space-x-2 text-[#F5F1E8]">
                      <input
                        type="checkbox"
                        checked={autoTrim}
                        onChange={(e) => setAutoTrim(e.target.checked)}
                      />
                      <Crop className="w-3.5 h-3.5 text-[#8FA58E]" />
                      <span>Auto-Crop Empty Margins</span>
                    </label>
                  </div>

                  {removeBg && (
                    <label className="block space-y-1">
                      <span className="text-[10.5px] text-[#A9AAA5]">
                        Background Sensitivity Threshold ({bgThreshold})
                      </span>
                      <input
                        type="range"
                        min={160}
                        max={250}
                        value={bgThreshold}
                        onChange={(e) => setBgThreshold(Number(e.target.value))}
                        className="w-full accent-[#D8B77A]"
                      />
                    </label>
                  )}

                  <div className="grid grid-cols-4 gap-2 text-[10.5px]">
                    <label>
                      <span className="text-[#7E807B]">Trim Top %</span>
                      <input type="number" min={0} max={40} value={cropTop} onChange={(e) => setCropTop(Number(e.target.value) || 0)} className="w-full px-2 py-1 rounded bg-[#111615] border border-white/[0.08]" />
                    </label>
                    <label>
                      <span className="text-[#7E807B]">Trim Bottom %</span>
                      <input type="number" min={0} max={40} value={cropBottom} onChange={(e) => setCropBottom(Number(e.target.value) || 0)} className="w-full px-2 py-1 rounded bg-[#111615] border border-white/[0.08]" />
                    </label>
                    <label>
                      <span className="text-[#7E807B]">Trim Left %</span>
                      <input type="number" min={0} max={40} value={cropLeft} onChange={(e) => setCropLeft(Number(e.target.value) || 0)} className="w-full px-2 py-1 rounded bg-[#111615] border border-white/[0.08]" />
                    </label>
                    <label>
                      <span className="text-[#7E807B]">Trim Right %</span>
                      <input type="number" min={0} max={40} value={cropRight} onChange={(e) => setCropRight(Number(e.target.value) || 0)} className="w-full px-2 py-1 rounded bg-[#111615] border border-white/[0.08]" />
                    </label>
                  </div>
                </div>
              )}

              {(previewDataUrl || replacingAsset?.url) && (
                <div className="space-y-1">
                  <span className="text-[10.5px] font-mono text-[#A9AAA5]">
                    Transparent Alpha Preview
                  </span>
                  <div
                    className="h-28 rounded-xl border border-white/[0.1] flex items-center justify-center p-3"
                    style={{
                      backgroundImage:
                        "linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)",
                      backgroundSize: "16px 16px",
                      backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
                      backgroundColor: "#f4f4f5",
                    }}
                  >
                    <img
                      src={previewDataUrl || replacingAsset?.url}
                      alt="Processed signature preview"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : mode === "draw" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#090B0B] p-2.5 rounded-xl border border-white/[0.08]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#7E807B] mr-1">Ink:</span>
                  {PEN_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setPenColor(c.hex)}
                      title={c.label}
                      className={`w-6 h-6 rounded-full border-2 ${
                        penColor === c.hex ? "border-[#D8B77A] scale-110" : "border-white/20"
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={penColor}
                    onChange={(e) => setPenColor(e.target.value)}
                    className="w-7 h-6 rounded bg-transparent border border-white/15"
                    title="Custom ink color"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#7E807B]">Width:</span>
                  <input
                    type="range"
                    min={1.5}
                    max={8}
                    step={0.5}
                    value={penThickness}
                    onChange={(e) => setPenThickness(Number(e.target.value))}
                    className="w-20 accent-[#D8B77A]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setStrokes((s) => {
                        if (s.length === 0) return s;
                        const last = s[s.length - 1];
                        setRedoStrokes((r) => [...r, last]);
                        return s.slice(0, -1);
                      });
                    }}
                    disabled={strokes.length === 0}
                    className="px-2 py-1 rounded bg-[#151A18] text-[#A9AAA5] disabled:opacity-40 inline-flex items-center space-x-1"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRedoStrokes((r) => {
                        if (r.length === 0) return r;
                        const last = r[r.length - 1];
                        setStrokes((s) => [...s, last]);
                        return r.slice(0, -1);
                      });
                    }}
                    disabled={redoStrokes.length === 0}
                    className="px-2 py-1 rounded bg-[#151A18] text-[#A9AAA5] disabled:opacity-40 inline-flex items-center space-x-1"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                    <span>Redo</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const blob = await exportDrawnTransparentPng();
                      if (blob) setDrawPreviewUrl(URL.createObjectURL(blob));
                    }}
                    disabled={strokes.length === 0}
                    className="px-2 py-1 rounded bg-[#D8B77A]/15 text-[#D8B77A] disabled:opacity-40"
                  >
                    Preview Export
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStrokes([]);
                      setRedoStrokes([]);
                      setDrawPreviewUrl("");
                    }}
                    className="px-2 py-1 rounded bg-rose-500/10 text-rose-400 inline-flex items-center space-x-1"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl overflow-hidden border border-white/[0.15] bg-white">
                <canvas
                  ref={drawCanvasRef}
                  width={760}
                  height={240}
                  onPointerDown={handleDrawPointerDown}
                  onPointerMove={handleDrawPointerMove}
                  onPointerUp={handleDrawPointerUp}
                  onPointerCancel={handleDrawPointerUp}
                  style={{ touchAction: "none" }}
                  className="w-full h-44 cursor-crosshair block"
                />
              </div>

              {drawPreviewUrl && (
                <div
                  className="h-20 rounded-xl border border-white/[0.1] flex items-center justify-center p-2"
                  style={{
                    backgroundImage:
                      "linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)",
                    backgroundSize: "14px 14px",
                    backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0px",
                    backgroundColor: "#f4f4f5",
                  }}
                >
                  <img src={drawPreviewUrl} alt="Transparent drawn export preview" className="max-h-full object-contain" />
                </div>
              )}

              <p className="text-[10.5px] font-mono text-[#7E807B]">
                Drawn signatures are trimmed and exported automatically as crisp transparent PNGs (mouse, touch & stylus supported).
              </p>
            </div>
          ) : mode === "type" ? (
            <div className="space-y-3 p-4 rounded-xl bg-[#090B0B] border border-white/[0.08]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[#A9AAA5]">Typed Signature Text *</span>
                  <input
                    type="text"
                    value={typedText}
                    onChange={(e) => setTypedText(e.target.value)}
                    placeholder={signatoryName || "Type your authorized name"}
                    className="w-full px-3 py-2 rounded-xl bg-[#111615] border border-white/[0.08] text-[#F5F1E8]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#A9AAA5]">Handwritten Style Font (8 Licensed Fonts)</span>
                  <select
                    value={typedFont}
                    onChange={(e) => setTypedFont(e.target.value as SignatureFontId)}
                    className="w-full px-3 py-2 rounded-xl bg-[#111615] border border-white/[0.08] text-[#F5F1E8]"
                  >
                    {SIGNATURE_HANDWRITTEN_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label} ({f.license})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
                <label className="space-y-1">
                  <span className="text-[#7E807B]">Ink Color</span>
                  <input
                    type="color"
                    value={typedColor}
                    onChange={(e) => setTypedColor(e.target.value)}
                    className="w-full h-8 rounded bg-[#111615] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#7E807B]">Font Size</span>
                  <input
                    type="number"
                    min={16}
                    max={68}
                    value={typedFontSize}
                    onChange={(e) => setTypedFontSize(Number(e.target.value) || 34)}
                    className="w-full px-2 py-1.5 rounded bg-[#111615] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#7E807B]">Spacing</span>
                  <input
                    type="number"
                    step={0.5}
                    min={-1}
                    max={12}
                    value={typedLetterSpacing}
                    onChange={(e) => setTypedLetterSpacing(Number(e.target.value) || 0)}
                    className="w-full px-2 py-1.5 rounded bg-[#111615] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#7E807B]">Rotate (°)</span>
                  <input
                    type="number"
                    min={-25}
                    max={25}
                    value={typedRotation}
                    onChange={(e) => setTypedRotation(Number(e.target.value) || 0)}
                    className="w-full px-2 py-1.5 rounded bg-[#111615] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#7E807B]">Width (px)</span>
                  <input
                    type="number"
                    min={80}
                    max={340}
                    value={typedBoxWidth}
                    onChange={(e) => setTypedBoxWidth(Number(e.target.value) || 180)}
                    className="w-full px-2 py-1.5 rounded bg-[#111615] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#7E807B]">Opacity</span>
                  <input
                    type="number"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={typedOpacity}
                    onChange={(e) => setTypedOpacity(Number(e.target.value) || 1)}
                    className="w-full px-2 py-1.5 rounded bg-[#111615] border border-white/[0.08]"
                  />
                </label>
              </div>

              <div
                className="h-24 rounded-xl border border-white/[0.1] flex items-center justify-center overflow-hidden"
                style={{
                  backgroundImage:
                    "linear-gradient(45deg, #e4e4e7 25%, transparent 25%), linear-gradient(-45deg, #e4e4e7 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e4e4e7 75%), linear-gradient(-45deg, transparent 75%, #e4e4e7 75%)",
                  backgroundSize: "14px 14px",
                  backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0px",
                  backgroundColor: "#ffffff",
                }}
              >
                <span
                  style={{
                    fontFamily: `"${typedFont}", cursive`,
                    fontSize: `${typedFontSize}px`,
                    color: typedColor,
                    letterSpacing: `${typedLetterSpacing}px`,
                    transform: `rotate(${typedRotation}deg)`,
                    opacity: typedOpacity,
                    width: `${typedBoxWidth}px`,
                    height: `${typedBoxHeight}px`,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {typedText.trim() || signatoryName.trim() || "Your Signature"}
                </span>
              </div>

              <label className="flex items-start space-x-2 text-[11px] text-[#A9AAA5]">
                <input
                  type="checkbox"
                  checked={typedAuthConfirmed}
                  onChange={(e) => setTypedAuthConfirmed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I attest that this typed signature represents my own authorized signature or explicitly authorized signatory approval for official certificates.
                </span>
              </label>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#090B0B] border border-white/[0.08] space-y-2 text-[#A9AAA5]">
              <div className="font-semibold text-[#F5F1E8]">Text-Only Signatory Record</div>
              <p className="text-[11px] leading-relaxed">
                Stores a reusable signatory profile (name, designation, organization, and permissions) without a graphical signature image or handwritten stroke.
              </p>
            </div>
          )}

          {qualityWarning && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center space-x-2 text-amber-300">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{qualityWarning}</span>
            </div>
          )}

          {/* Signatory Metadata & Access Control */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.08]">
            <label className="space-y-1">
              <span className="text-[#A9AAA5]">Signatory Full Name *</span>
              <input
                type="text"
                required
                value={signatoryName}
                onChange={(e) => setSignatoryName(e.target.value)}
                placeholder="e.g. Dev Yadav"
                className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#A9AAA5]">Designation *</span>
              <input
                type="text"
                required
                list="sig-role-presets"
                value={signatoryDesignation}
                onChange={(e) => setSignatoryDesignation(e.target.value)}
                placeholder="e.g. Founder & CEO"
                className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
              />
              <datalist id="sig-role-presets">
                {ROLE_PRESETS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </label>
            <label className="space-y-1">
              <span className="text-[#A9AAA5]">Organization Name</span>
              <input
                type="text"
                value={signatoryOrg}
                onChange={(e) => setSignatoryOrg(e.target.value)}
                placeholder="e.g. NIMBLUX"
                className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#A9AAA5]">Library Label</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Official CEO Signature"
                className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
              />
            </label>
          </div>

          {isAdmin && (
            <label className="space-y-1 block">
              <span className="text-[#A9AAA5]">Authorization Visibility</span>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
              >
                <option value="ADMIN_ONLY">Admin Only (Protected Global Library)</option>
                <option value="AUTHORIZED_ORGANIZERS">Authorized Organizers Only</option>
                <option value="PUBLIC">All Organizers (Approved Standard Signature)</option>
                <option value="PRIVATE">Private (Only Me)</option>
              </select>
            </label>
          )}

          {uploadProgress > 0 && uploadProgress < 100 && (
            <div className="space-y-1">
              <div className="text-[10.5px] font-mono text-[#D8B77A]">
                Uploading securely to Cloudinary... {uploadProgress}%
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-[#D8B77A]" style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-[#151A18] text-[#A9AAA5]">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-[#D8B77A] text-[#090B0B] font-semibold hover:bg-[#E7D5B2] disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? "Saving..." : replacingAsset ? "Update Signature" : "Save to Signature Library"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
