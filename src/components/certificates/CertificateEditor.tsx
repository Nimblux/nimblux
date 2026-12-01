"use client";

import React, { useState, useRef } from "react";
import {
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Grid,
  Type,
  QrCode,
  Square,
  Image as ImageIcon,
  Layers,
  Trash2,
  Eye,
  Save,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Upload,
} from "lucide-react";
import {
  BUILT_IN_TEMPLATES,
  CERTIFICATE_CATEGORIES,
  CERTIFICATE_PLACEHOLDERS,
  CertificateElement,
  CertificateLayoutConfig,
} from "@/lib/certificates/constants";
import CertificatePreviewCanvas from "./CertificatePreviewCanvas";

interface EditableTemplate {
  id?: string;
  name: string;
  description?: string | null;
  category: string;
  orientation: "LANDSCAPE" | "PORTRAIT";
  width: number;
  height: number;
  backgroundAsset?: string | null;
  layoutConfiguration: CertificateLayoutConfig;
  visibility?: "PUBLIC" | "APPROVED_ORGANIZERS" | "PRIVATE";
  approvalStatus?: string;
}

interface CertificateEditorProps {
  initialTemplate?: EditableTemplate;
  isAdmin: boolean;
  onSave: (payload: {
    id?: string;
    name: string;
    description?: string;
    category: string;
    orientation: "LANDSCAPE" | "PORTRAIT";
    width: number;
    height: number;
    backgroundAsset?: string | null;
    layoutConfiguration: CertificateLayoutConfig;
    visibility?: string;
    approvalStatus?: string;
  }) => Promise<void>;
  onCancel: () => void;
}

const SAMPLE_PREVIEW_VALUES = {
  recipient_name: "Aarav Sharma",
  event_name: "NIMBLUX Innovathon 2026",
  certificate_title: "Certificate of Excellence",
  achievement: "1st Place Winner in AI & Developer Tools",
  team_name: "Team Quantum",
  rank: "Rank #1",
  college_name: "IIT Delhi",
  organization_name: "NIMBLUX",
  organizer_name: "NIMBLUX",
  event_date: "Dec 1, 2026",
  issue_date: "Dec 2, 2026",
  credential_id: "NMX-2026-A8F29C1D4E7B",
  verification_url: "https://www.nimblux.xyz/certificates/verify/NMX-2026-A8F29C1D4E7B",
  qr_code: "https://www.nimblux.xyz/certificates/verify/NMX-2026-A8F29C1D4E7B",
  signatory_name: "NIMBLUX Program Lead",
  signatory_designation: "Director of Engineering",
  custom_message: "Recognized for exceptional engineering execution.",
};

export default function CertificateEditor({
  initialTemplate,
  isAdmin,
  onSave,
  onCancel,
}: CertificateEditorProps) {
  const defaultPreset = BUILT_IN_TEMPLATES[0];

  const [name, setName] = useState(initialTemplate?.name || "Custom Certificate Template");
  const [description, setDescription] = useState(initialTemplate?.description || "");
  const [category, setCategory] = useState(initialTemplate?.category || CERTIFICATE_CATEGORIES[0]);
  const [orientation, setOrientation] = useState<"LANDSCAPE" | "PORTRAIT">(
    initialTemplate?.orientation || "LANDSCAPE"
  );
  const [width, setWidth] = useState(initialTemplate?.width || 1123);
  const [height, setHeight] = useState(initialTemplate?.height || 794);
  const [backgroundAsset, setBackgroundAsset] = useState<string | null>(
    initialTemplate?.backgroundAsset || null
  );
  const [visibility, setVisibility] = useState<string>(
    initialTemplate?.visibility || (isAdmin ? "PUBLIC" : "PRIVATE")
  );

  const [layout, setLayout] = useState<CertificateLayoutConfig>(
    initialTemplate?.layoutConfiguration || defaultPreset.layout
  );
  const [history, setHistory] = useState<CertificateLayoutConfig[]>([
    initialTemplate?.layoutConfiguration || defaultPreset.layout,
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [selectedId, setSelectedId] = useState<string | null>(
    layout.elements[0]?.id || null
  );
  const [zoom, setZoom] = useState(0.75);
  const [showGrid, setShowGrid] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);

  const dragRef = useRef<{
    id: string;
    mode: "move" | "resize";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const commitLayout = (next: CertificateLayoutConfig) => {
    const trimmed = history.slice(0, historyIdx + 1);
    const nextHistory = [...trimmed, next].slice(-30);
    setLayout(next);
    setHistory(nextHistory);
    setHistoryIdx(nextHistory.length - 1);
  };

  const handleUndo = () => {
    if (historyIdx > 0) {
      const nextIdx = historyIdx - 1;
      setHistoryIdx(nextIdx);
      setLayout(history[nextIdx]);
    }
  };

  const handleRedo = () => {
    if (historyIdx < history.length - 1) {
      const nextIdx = historyIdx + 1;
      setHistoryIdx(nextIdx);
      setLayout(history[nextIdx]);
    }
  };

  const selectedElement = layout.elements.find((el) => el.id === selectedId) || null;

  const updateElement = (id: string, patch: Partial<CertificateElement>, recordHistory = true) => {
    const next: CertificateLayoutConfig = {
      ...layout,
      elements: layout.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    };
    if (recordHistory) commitLayout(next);
    else setLayout(next);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const { id, mode, startX, startY, origX, origY, origW, origH } = dragRef.current;
    const dx = Math.round((e.clientX - startX) / zoom);
    const dy = Math.round((e.clientY - startY) / zoom);

    if (mode === "move") {
      const snapX = showGrid ? Math.round((origX + dx) / 8) * 8 : origX + dx;
      const snapY = showGrid ? Math.round((origY + dy) / 8) * 8 : origY + dy;
      updateElement(id, { x: Math.max(0, snapX), y: Math.max(0, snapY) }, false);
    } else {
      updateElement(
        id,
        {
          width: Math.max(30, origW + dx),
          height: Math.max(12, origH + dy),
        },
        false
      );
    }
  };

  const handlePointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
      commitLayout(layout);
    }
  };

  const addElement = (type: CertificateElement["type"], presetContent?: string) => {
    const id = `el-${Date.now()}`;
    const maxZ = layout.elements.reduce((m, e) => Math.max(m, e.zIndex || 1), 1);
    const newEl: CertificateElement =
      type === "qr"
        ? {
            id,
            type: "qr",
            label: "QR Code",
            content: "{{verification_url}}",
            x: Math.round(width / 2 - 55),
            y: Math.round(height - 170),
            width: 110,
            height: 110,
            zIndex: maxZ + 1,
          }
        : type === "shape"
        ? {
            id,
            type: "shape",
            label: "Decorative Bar",
            x: Math.round(width / 2 - 150),
            y: Math.round(height / 2),
            width: 300,
            height: 4,
            fillColor: layout.accentColor || "#D8B77A",
            zIndex: maxZ + 1,
          }
        : {
            id,
            type: "text",
            label: presetContent ? "Placeholder" : "Text Block",
            content: presetContent || "Editable Certificate Text",
            x: Math.round(width / 2 - 220),
            y: Math.round(height / 2 - 24),
            width: 440,
            height: 40,
            fontFamily: "Helvetica",
            fontSize: 20,
            fontWeight: "bold",
            color: "#F5F1E8",
            textAlign: "center",
            lineHeight: 1.35,
            zIndex: maxZ + 1,
          };

    commitLayout({ ...layout, elements: [...layout.elements, newEl] });
    setSelectedId(id);
  };

  const handleUploadAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "background" | "image-element"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAsset(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/certificates/templates/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Upload failed");
        return;
      }
      if (target === "background") {
        setBackgroundAsset(data.url);
        commitLayout({ ...layout, backgroundImage: data.url });
      } else {
        const id = `img-${Date.now()}`;
        const maxZ = layout.elements.reduce((m, el) => Math.max(m, el.zIndex || 1), 1);
        commitLayout({
          ...layout,
          elements: [
            ...layout.elements,
            {
              id,
              type: "image",
              label: "Logo / Signature",
              src: data.url,
              x: 90,
              y: 64,
              width: 120,
              height: 70,
              zIndex: maxZ + 1,
            },
          ],
        });
        setSelectedId(id);
      }
    } finally {
      setUploadingAsset(false);
      e.target.value = "";
    }
  };

  const handleOrientationChange = (nextOrient: "LANDSCAPE" | "PORTRAIT") => {
    setOrientation(nextOrient);
    if (nextOrient === "LANDSCAPE") {
      setWidth(1123);
      setHeight(794);
    } else {
      setWidth(794);
      setHeight(1123);
    }
  };

  const handleSave = async (approvalStatus: "DRAFT" | "PENDING" | "APPROVED") => {
    setSaving(true);
    try {
      await onSave({
        id: initialTemplate?.id,
        name,
        description,
        category,
        orientation,
        width,
        height,
        backgroundAsset,
        layoutConfiguration: layout,
        visibility,
        approvalStatus,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Template name"
            className="px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs font-semibold text-[#F5F1E8] w-56"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
          >
            {CERTIFICATE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={orientation}
            onChange={(e) => handleOrientationChange(e.target.value as "LANDSCAPE" | "PORTRAIT")}
            className="px-2.5 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
          >
            <option value="LANDSCAPE">A4 Landscape (1123×794)</option>
            <option value="PORTRAIT">A4 Portrait (794×1123)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIdx <= 0}
            className="p-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5] disabled:opacity-30"
            title="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIdx >= history.length - 1}
            className="p-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5] disabled:opacity-30"
            title="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5]"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-[11px] font-mono text-[#A9AAA5] px-1">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5]"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowGrid(!showGrid)}
            className={`p-1.5 rounded-lg border ${
              showGrid
                ? "bg-[#D8B77A]/15 border-[#D8B77A]/40 text-[#D8B77A]"
                : "bg-[#090B0B] border-white/[0.08] text-[#A9AAA5]"
            }`}
            title="Toggle alignment grid"
          >
            <Grid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode(!previewMode)}
            className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border text-xs ${
              previewMode
                ? "bg-[#8FA58E]/20 border-[#8FA58E]/40 text-[#8FA58E]"
                : "bg-[#090B0B] border-white/[0.08] text-[#A9AAA5]"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{previewMode ? "Back to Edit" : "Live Preview"}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg bg-[#151A18] text-xs text-[#A9AAA5]"
          >
            Close
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("DRAFT")}
            className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#151A18] border border-white/[0.12] text-xs text-[#F5F1E8]"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(isAdmin ? "APPROVED" : "PENDING")}
            className="inline-flex items-center space-x-1 px-4 py-1.5 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2]"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isAdmin ? "Publish Template" : "Submit for Approval"}</span>
          </button>
        </div>
      </div>

      {/* Main Editor Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Elements & Placeholders Toolbox */}
        <div className="xl:col-span-3 rounded-2xl bg-[#111615] border border-white/[0.08] p-4 space-y-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] mb-2">
              Add Elements
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => addElement("text")}
                className="flex items-center space-x-1.5 px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40"
              >
                <Type className="w-3.5 h-3.5 text-[#D8B77A]" />
                <span>Add Text</span>
              </button>
              <button
                type="button"
                onClick={() => addElement("qr")}
                className="flex items-center space-x-1.5 px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40"
              >
                <QrCode className="w-3.5 h-3.5 text-[#D8B77A]" />
                <span>QR Code</span>
              </button>
              <button
                type="button"
                onClick={() => addElement("shape")}
                className="flex items-center space-x-1.5 px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40"
              >
                <Square className="w-3.5 h-3.5 text-[#D8B77A]" />
                <span>Divider / Shape</span>
              </button>
              <label className="cursor-pointer flex items-center space-x-1.5 px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40">
                <ImageIcon className="w-3.5 h-3.5 text-[#D8B77A]" />
                <span>{uploadingAsset ? "..." : "Logo / Sign"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => handleUploadAsset(e, "image-element")}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Dynamic Placeholders */}
          <div className="pt-3 border-t border-white/[0.06]">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5] mb-2">
              Dynamic Placeholders
            </div>
            <div className="flex flex-wrap gap-1 max-h-48 overflow-y-auto pr-1">
              {CERTIFICATE_PLACEHOLDERS.map((ph) => (
                <button
                  key={ph}
                  type="button"
                  onClick={() => {
                    if (selectedElement?.type === "text") {
                      updateElement(selectedElement.id, {
                        content: `${selectedElement.content || ""} ${ph}`.trim(),
                      });
                    } else {
                      addElement("text", ph);
                    }
                  }}
                  className="px-2 py-0.5 rounded bg-[#090B0B] border border-white/[0.08] text-[10.5px] font-mono text-[#D8B77A] hover:border-[#D8B77A]/50"
                >
                  {ph}
                </button>
              ))}
            </div>
          </div>

          {/* Background & Canvas Settings */}
          <div className="pt-3 border-t border-white/[0.06] space-y-2.5 text-xs">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5]">
              Canvas & Borders
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10.5px] text-[#7E807B]">Background</span>
                <input
                  type="color"
                  value={layout.backgroundColor || "#0B0E0D"}
                  onChange={(e) => commitLayout({ ...layout, backgroundColor: e.target.value })}
                  className="w-full h-8 rounded bg-[#090B0B] border border-white/[0.08]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] text-[#7E807B]">Border Color</span>
                <input
                  type="color"
                  value={layout.borderColor || "#D8B77A"}
                  onChange={(e) => commitLayout({ ...layout, borderColor: e.target.value })}
                  className="w-full h-8 rounded bg-[#090B0B] border border-white/[0.08]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10.5px] text-[#7E807B]">Width (px)</span>
                <input
                  type="number"
                  value={width}
                  min={400}
                  max={3000}
                  onChange={(e) => setWidth(Number(e.target.value) || 1123)}
                  className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08] text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10.5px] text-[#7E807B]">Height (px)</span>
                <input
                  type="number"
                  value={height}
                  min={400}
                  max={3000}
                  onChange={(e) => setHeight(Number(e.target.value) || 794)}
                  className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08] text-xs"
                />
              </label>
            </div>

            <label className="cursor-pointer flex items-center justify-center space-x-1.5 px-3 py-2 rounded-lg bg-[#090B0B] border border-dashed border-white/[0.15] text-xs text-[#A9AAA5] hover:text-[#F5F1E8]">
              <Upload className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span>Upload Custom Background (PNG/JPG/PDF/SVG)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,application/pdf"
                onChange={(e) => handleUploadAsset(e, "background")}
                className="hidden"
              />
            </label>

            {isAdmin && (
              <div className="space-y-1">
                <span className="text-[10.5px] text-[#7E807B]">Visibility</span>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#090B0B] border border-white/[0.08] text-xs"
                >
                  <option value="PUBLIC">Public (All Organizers)</option>
                  <option value="APPROVED_ORGANIZERS">Verified Organizers</option>
                  <option value="PRIVATE">Admin Only</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Center Interactive Canvas */}
        <div className="xl:col-span-6 rounded-2xl bg-[#090B0B] border border-white/[0.08] p-4 overflow-auto flex items-center justify-center min-h-[520px]">
          {previewMode ? (
            <div className="w-full max-w-4xl">
              <CertificatePreviewCanvas
                layout={layout}
                width={width}
                height={height}
                backgroundAsset={backgroundAsset}
                values={SAMPLE_PREVIEW_VALUES}
              />
            </div>
          ) : (
            <div
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              style={{
                width: width * zoom,
                height: height * zoom,
                backgroundColor: layout.backgroundColor,
                backgroundImage: showGrid
                  ? "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)"
                  : undefined,
                backgroundSize: showGrid ? `${16 * zoom}px ${16 * zoom}px` : undefined,
              }}
              className="relative shadow-2xl border border-white/10 overflow-hidden flex-shrink-0 select-none"
            >
              {(backgroundAsset || layout.backgroundImage) &&
                !(backgroundAsset || layout.backgroundImage || "").toLowerCase().endsWith(".pdf") && (
                  <img
                    src={backgroundAsset || layout.backgroundImage}
                    alt="Background"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  />
                )}

              {(layout.borderWidth || 0) > 0 && (
                <div
                  className="absolute pointer-events-none"
                  style={{
                    inset: `${16 * zoom}px`,
                    border: `${Math.max(1, layout.borderWidth * zoom)}px solid ${layout.borderColor}`,
                  }}
                />
              )}

              {layout.elements.map((el) => {
                const isSelected = el.id === selectedId;
                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedId(el.id);
                      dragRef.current = {
                        id: el.id,
                        mode: "move",
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: el.x,
                        origY: el.y,
                        origW: el.width,
                        origH: el.height,
                      };
                    }}
                    style={{
                      position: "absolute",
                      left: el.x * zoom,
                      top: el.y * zoom,
                      width: el.width * zoom,
                      height: el.height * zoom,
                      zIndex: el.zIndex || 1,
                      cursor: "move",
                    }}
                    className={`group ${
                      isSelected ? "ring-2 ring-[#D8B77A]" : "hover:ring-1 hover:ring-white/30"
                    }`}
                  >
                    {el.type === "shape" && (
                      <div
                        className="w-full h-full"
                        style={{
                          backgroundColor: el.fillColor || "#D8B77A",
                          opacity: el.opacity ?? 1,
                        }}
                      />
                    )}
                    {el.type === "qr" && (
                      <div className="w-full h-full bg-white text-black flex items-center justify-center font-mono text-[10px] font-bold">
                        QR CODE
                      </div>
                    )}
                    {el.type === "image" && el.src && (
                      <img src={el.src} alt={el.label || "Asset"} className="w-full h-full object-contain pointer-events-none" />
                    )}
                    {el.type === "text" && (
                      <div
                        style={{
                          fontFamily:
                            el.fontFamily === "Times"
                              ? "Georgia, serif"
                              : el.fontFamily === "Courier"
                              ? "monospace"
                              : "Inter, sans-serif",
                          fontSize: (el.fontSize || 16) * zoom,
                          fontWeight: el.fontWeight === "bold" ? 700 : 400,
                          color: el.color || "#F5F1E8",
                          textAlign: el.textAlign || "left",
                          lineHeight: el.lineHeight || 1.35,
                          letterSpacing: el.letterSpacing ? `${el.letterSpacing * zoom}px` : undefined,
                          whiteSpace: "pre-wrap",
                        }}
                        className="w-full h-full overflow-hidden"
                      >
                        {el.content}
                      </div>
                    )}

                    {/* Resize Handle */}
                    {isSelected && (
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          dragRef.current = {
                            id: el.id,
                            mode: "resize",
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: el.x,
                            origY: el.y,
                            origW: el.width,
                            origH: el.height,
                          };
                        }}
                        className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-[#D8B77A] cursor-nwse-resize"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Element Inspector & Layers */}
        <div className="xl:col-span-3 rounded-2xl bg-[#111615] border border-white/[0.08] p-4 space-y-4 text-xs">
          {selectedElement ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                <span className="font-mono uppercase text-[11px] text-[#D8B77A] font-semibold">
                  {selectedElement.label || selectedElement.type}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedElement.id, { zIndex: (selectedElement.zIndex || 1) + 1 })
                    }
                    className="p-1 rounded bg-[#090B0B] text-[#A9AAA5]"
                    title="Bring forward"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(selectedElement.id, {
                        zIndex: Math.max(1, (selectedElement.zIndex || 1) - 1),
                      })
                    }
                    className="p-1 rounded bg-[#090B0B] text-[#A9AAA5]"
                    title="Send backward"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      commitLayout({
                        ...layout,
                        elements: layout.elements.filter((e) => e.id !== selectedElement.id),
                      });
                      setSelectedId(null);
                    }}
                    className="p-1 rounded bg-rose-500/10 text-rose-400"
                    title="Remove element"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {selectedElement.type === "text" && (
                <>
                  <textarea
                    rows={3}
                    value={selectedElement.content || ""}
                    onChange={(e) => updateElement(selectedElement.id, { content: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selectedElement.fontFamily || "Helvetica"}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          fontFamily: e.target.value as any,
                        })
                      }
                      className="px-2 py-1.5 rounded bg-[#090B0B] border border-white/[0.08]"
                    >
                      <option value="Helvetica">Sans (Helvetica)</option>
                      <option value="Times">Serif (Times)</option>
                      <option value="Courier">Mono (Courier)</option>
                    </select>
                    <input
                      type="number"
                      value={selectedElement.fontSize || 16}
                      min={8}
                      max={96}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          fontSize: Number(e.target.value) || 16,
                        })
                      }
                      className="px-2 py-1.5 rounded bg-[#090B0B] border border-white/[0.08]"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="color"
                      value={selectedElement.color || "#F5F1E8"}
                      onChange={(e) => updateElement(selectedElement.id, { color: e.target.value })}
                      className="w-full h-8 rounded bg-[#090B0B] border border-white/[0.08]"
                    />
                    <select
                      value={selectedElement.fontWeight || "normal"}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          fontWeight: e.target.value as any,
                        })
                      }
                      className="px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                    >
                      <option value="normal">Regular</option>
                      <option value="bold">Bold</option>
                    </select>
                    <select
                      value={selectedElement.textAlign || "left"}
                      onChange={(e) =>
                        updateElement(selectedElement.id, {
                          textAlign: e.target.value as any,
                        })
                      }
                      className="px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10.5px] text-[#7E807B]">Line Height</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0.9}
                        max={2.5}
                        value={selectedElement.lineHeight || 1.35}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            lineHeight: Number(e.target.value) || 1.35,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10.5px] text-[#7E807B]">Letter Spacing</span>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={selectedElement.letterSpacing || 0}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            letterSpacing: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                      />
                    </label>
                  </div>
                </>
              )}

              {selectedElement.type === "shape" && (
                <label className="block space-y-1">
                  <span className="text-[10.5px] text-[#7E807B]">Fill Color</span>
                  <input
                    type="color"
                    value={selectedElement.fillColor || "#D8B77A"}
                    onChange={(e) => updateElement(selectedElement.id, { fillColor: e.target.value })}
                    className="w-full h-8 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06]">
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B]">X</span>
                  <input
                    type="number"
                    value={selectedElement.x}
                    onChange={(e) => updateElement(selectedElement.id, { x: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B]">Y</span>
                  <input
                    type="number"
                    value={selectedElement.y}
                    onChange={(e) => updateElement(selectedElement.id, { y: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B]">Width</span>
                  <input
                    type="number"
                    value={selectedElement.width}
                    onChange={(e) => updateElement(selectedElement.id, { width: Number(e.target.value) || 40 })}
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#7E807B]">Height</span>
                  <input
                    type="number"
                    value={selectedElement.height}
                    onChange={(e) => updateElement(selectedElement.id, { height: Number(e.target.value) || 20 })}
                    className="w-full px-2 py-1 rounded bg-[#090B0B] border border-white/[0.08]"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 text-[#7E807B]">
              Click any element on the canvas to edit its properties.
            </div>
          )}

          {/* Layers List */}
          <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
            <div className="flex items-center space-x-1.5 text-[11px] font-mono uppercase text-[#A9AAA5]">
              <Layers className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span>Layers</span>
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {layout.elements.map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => setSelectedId(el.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] truncate ${
                    selectedId === el.id
                      ? "bg-[#D8B77A]/15 text-[#D8B77A]"
                      : "bg-[#090B0B] text-[#A9AAA5] hover:text-[#F5F1E8]"
                  }`}
                >
                  {el.label || el.content || el.type}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
